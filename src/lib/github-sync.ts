import fs from "node:fs";
import path from "node:path";
import type { GitHubTelemetry, PinnedRepo, TelemetryDay } from "./telemetry";

const GRAPHQL_ENDPOINT = "https://api.github.com/graphql";
const REST_ENDPOINT = "https://api.github.com";

const QUERY_CALENDAR = `
query CalendarQuery($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            weekday
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

const QUERY_REVIEWS = `
query ReviewContributionsQuery($login: String!, $from: DateTime!, $to: DateTime!, $after: String) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      pullRequestReviewContributions(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes { occurredAt }
      }
    }
  }
}
`;

const QUERY_PRS = `
query PullRequestContributionsQuery($login: String!, $from: DateTime!, $to: DateTime!, $after: String) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      pullRequestContributions(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes { occurredAt }
      }
    }
  }
}
`;

const QUERY_PINNED = `
query PinnedReposQuery($login: String!) {
  user(login: $login) {
    pinnedItems(first: 6, types: REPOSITORY) {
      nodes {
        ... on Repository {
          name
          description
          url
          stargazerCount
          forkCount
          updatedAt
          primaryLanguage { name }
        }
      }
    }
  }
}
`;

export interface GitHubRepoItem {
  id: number;
  name: string;
  fullName: string;
  description: string;
  htmlUrl: string;
  homepage: string;
  stars: number;
  forks: number;
  language: string;
  topics: string[];
  isPrivate: boolean;
  isFork: boolean;
  pushedAt: string;
  updatedAt: string;
}

async function runGraphQL(
  token: string,
  query: string,
  variables: Record<string, unknown>
) {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "matrixfolio-admin-sync",
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${text.slice(0, 240)}`);
  }

  const json = (await res.json()) as { data?: unknown; errors?: unknown[] };
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${JSON.stringify(json.errors).slice(0, 300)}`);
  }
  return json.data;
}

async function fetchPaginatedDailyCounts(
  token: string,
  query: string,
  field: string,
  login: string,
  from: string,
  to: string
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  let after: string | null = null;

  for (let page = 0; page < 10; page++) {
    const data = (await runGraphQL(token, query, { login, from, to, after })) as {
      user?: {
        contributionsCollection?: Record<
          string,
          {
            pageInfo?: { hasNextPage?: boolean; endCursor?: string };
            nodes?: Array<{ occurredAt?: string }>;
          }
        >;
      };
    };

    const conn = data?.user?.contributionsCollection?.[field];
    if (!conn) break;

    for (const node of conn.nodes ?? []) {
      if (!node?.occurredAt) continue;
      const dayKey = String(node.occurredAt).slice(0, 10);
      counts.set(dayKey, (counts.get(dayKey) ?? 0) + 1);
    }

    if (!conn.pageInfo?.hasNextPage || !conn.pageInfo?.endCursor) break;
    after = conn.pageInfo.endCursor;
  }

  return counts;
}

function mapLevel(levelEnum: string | undefined, total: number): 0 | 1 | 2 | 3 | 4 {
  switch (levelEnum) {
    case "NONE":
      return 0;
    case "FIRST_QUARTILE":
      return 1;
    case "SECOND_QUARTILE":
      return 2;
    case "THIRD_QUARTILE":
      return 3;
    case "FOURTH_QUARTILE":
      return 4;
    default:
      if (total <= 0) return 0;
      if (total <= 2) return 1;
      if (total <= 5) return 2;
      if (total <= 9) return 3;
      return 4;
  }
}

/**
 * Executes split GitHub GraphQL queries and writes both public/data/github-telemetry.json
 * and exact 371-byte public/data/matrix-53x7.txt.
 */
export async function syncGitHubTelemetryNow(
  token: string,
  username: string
): Promise<GitHubTelemetry> {
  const toDate = new Date();
  const fromDate = new Date(toDate);
  fromDate.setUTCDate(fromDate.getUTCDate() - 370);
  const from = fromDate.toISOString();
  const to = toDate.toISOString();

  const calendarData = (await runGraphQL(token, QUERY_CALENDAR, {
    login: username,
    from,
    to,
  })) as {
    user?: {
      contributionsCollection?: {
        contributionCalendar?: {
          weeks: Array<{
            contributionDays: Array<{
              date: string;
              weekday: number;
              contributionCount: number;
              contributionLevel: string;
            }>;
          }>;
        };
      };
    };
  };

  const reviewMap = await fetchPaginatedDailyCounts(
    token,
    QUERY_REVIEWS,
    "pullRequestReviewContributions",
    username,
    from,
    to
  );

  const prMap = await fetchPaginatedDailyCounts(
    token,
    QUERY_PRS,
    "pullRequestContributions",
    username,
    from,
    to
  );

  const pinnedData = (await runGraphQL(token, QUERY_PINNED, { login: username })) as {
    user?: {
      pinnedItems?: {
        nodes?: Array<{
          name: string;
          description?: string;
          url: string;
          stargazerCount?: number;
          forkCount?: number;
          updatedAt: string;
          primaryLanguage?: { name?: string };
        } | null>;
      };
    };
  };

  const weeks = calendarData?.user?.contributionsCollection?.contributionCalendar?.weeks;
  if (!weeks) {
    throw new Error(`No GitHub contribution calendar returned for "${username}".`);
  }

  const rawWeeks = weeks.slice(-53);
  const days: TelemetryDay[] = [];
  let totalContributions = 0;
  let totalCommits = 0;
  let totalReviews = 0;
  let totalPRs = 0;
  let activeDays = 0;
  let longestStreak = 0;
  let runningStreak = 0;

  for (let w = 0; w < 53; w++) {
    const weekObj = rawWeeks[w];
    const byWeekday = new Map<number, (typeof rawWeeks)[number]["contributionDays"][number]>();
    for (const d of weekObj?.contributionDays ?? []) {
      byWeekday.set(d.weekday, d);
    }

    for (let weekday = 0; weekday < 7; weekday++) {
      const entry = byWeekday.get(weekday);
      const date = entry?.date ?? "";
      const reviews = date ? (reviewMap.get(date) ?? 0) : 0;
      const prs = date ? (prMap.get(date) ?? 0) : 0;
      const total = entry?.contributionCount ?? 0;
      const commits = Math.max(0, total - reviews - prs);
      const level = mapLevel(entry?.contributionLevel, total);

      if (total > 0) {
        activeDays++;
        runningStreak++;
        if (runningStreak > longestStreak) longestStreak = runningStreak;
      } else {
        runningStreak = 0;
      }

      totalContributions += total;
      totalCommits += commits;
      totalReviews += reviews;
      totalPRs += prs;

      days.push({ date, week: w, weekday, commits, reviews, prs, total, level });
    }
  }

  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (!days[i].date) continue;
    if (days[i].total > 0) currentStreak++;
    else break;
  }

  const pinnedRepos: PinnedRepo[] = (pinnedData?.user?.pinnedItems?.nodes ?? [])
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .map((repo) => ({
      name: repo.name,
      description: repo.description || "",
      url: repo.url,
      primaryLanguage: repo.primaryLanguage?.name || "TypeScript",
      stars: repo.stargazerCount ?? 0,
      forks: repo.forkCount ?? 0,
      updatedAt: repo.updatedAt,
    }));

  const matrixChars = new Array<string>(53 * 7).fill("0");
  for (const day of days) {
    matrixChars[day.weekday * 53 + day.week] = String(day.level);
  }
  const matrixPayload = matrixChars.join("");
  if (Buffer.byteLength(matrixPayload, "ascii") !== 371) {
    throw new Error(`Invalid matrix payload length: ${matrixPayload.length}`);
  }

  const telemetry: GitHubTelemetry = {
    schemaVersion: 1,
    source: "github-graphql",
    username,
    generatedAt: new Date().toISOString(),
    grid: { cols: 53, rows: 7, layout: "row-major-53x7" },
    summary: {
      totalContributions,
      totalCommits,
      totalReviews,
      totalPRs,
      activeDays,
      longestStreak,
      currentStreak,
      reviewRatio: Number((totalReviews / Math.max(1, totalContributions)).toFixed(3)),
    },
    pinnedRepos,
    days,
  };

  const outDir = path.join(process.cwd(), "public", "data");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "github-telemetry.json"),
    JSON.stringify(telemetry, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(path.join(outDir, "matrix-53x7.txt"), matrixPayload, "ascii");

  return telemetry;
}

/**
 * Fetches authenticated user's GitHub repositories for 1-click import in /admin/projects.
 */
export async function fetchGitHubRepositories(
  token: string,
  username: string
): Promise<GitHubRepoItem[]> {
  // Prefer /user/repos when using an OAuth token belonging to the owner so private repos also appear if granted
  const url = `${REST_ENDPOINT}/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator`;
  let res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "matrixfolio-admin-importer",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    res = await fetch(
      `${REST_ENDPOINT}/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "matrixfolio-admin-importer",
        },
        cache: "no-store",
      }
    );
  }

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`GitHub repos fetch failed (${res.status}): ${txt.slice(0, 200)}`);
  }

  const raw = (await res.json()) as Array<{
    id: number;
    name: string;
    full_name: string;
    description: string | null;
    html_url: string;
    homepage: string | null;
    stargazers_count: number;
    forks_count: number;
    language: string | null;
    topics?: string[];
    private: boolean;
    fork: boolean;
    pushed_at: string | null;
    updated_at: string;
  }>;

  return raw.map((r) => ({
    id: r.id,
    name: r.name,
    fullName: r.full_name,
    description: r.description || "",
    htmlUrl: r.html_url,
    homepage: r.homepage || "",
    stars: r.stargazers_count ?? 0,
    forks: r.forks_count ?? 0,
    language: r.language || "TypeScript",
    topics: Array.isArray(r.topics) ? r.topics : [],
    isPrivate: Boolean(r.private),
    isFork: Boolean(r.fork),
    pushedAt: r.pushed_at || r.updated_at,
    updatedAt: r.updated_at,
  }));
}

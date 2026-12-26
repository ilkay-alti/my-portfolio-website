#!/usr/bin/env node
/**
 * CI / server-only GitHub GraphQL telemetry synchronizer.
 * Executes split GraphQL queries (contributionCalendar, pullRequestReviewContributions,
 * pullRequestContributions, pinnedItems) to prevent RESOURCE_LIMITS_EXCEEDED errors.
 *
 * Required env:
 *   GH_TELEMETRY_PAT (or GITHUB_TOKEN) with `read:user` scope
 *   GITHUB_USERNAME (target GitHub login)
 */
import fs from "node:fs";
import path from "node:path";

const GRAPHQL_ENDPOINT = "https://api.github.com/graphql";
const PAT_TOKEN = (process.env.GH_TELEMETRY_PAT || "").trim();
const FALLBACK_TOKEN = (process.env.GITHUB_TOKEN || "").trim();
const TOKEN = PAT_TOKEN || FALLBACK_TOKEN;
const TOKEN_SOURCE = PAT_TOKEN
  ? "GH_TELEMETRY_PAT"
  : FALLBACK_TOKEN
    ? "GITHUB_TOKEN (public contributions; add GH_TELEMETRY_PAT secret for private contributions)"
    : "";
const USERNAME = (process.env.GITHUB_USERNAME || "").trim();

const OUT_DIR = path.join(process.cwd(), "public", "data");
const JSON_PATH = path.join(OUT_DIR, "github-telemetry.json");
const MATRIX_PATH = path.join(OUT_DIR, "matrix-53x7.txt");

const QUERY_CALENDAR = `
query CalendarQuery($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestReviewContributions
      totalPullRequestContributions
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
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          occurredAt
        }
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
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          occurredAt
        }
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
          primaryLanguage {
            name
          }
        }
      }
    }
  }
}
`;

async function runGraphQL(query, variables) {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "matrixfolio-telemetry-sync",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${text.slice(0, 300)}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

async function fetchPaginatedDailyCounts(query, collectionField, login, from, to) {
  const counts = new Map();
  let after = null;

  for (let page = 0; page < 10; page++) {
    const data = await runGraphQL(query, { login, from, to, after });
    const conn = data?.user?.contributionsCollection?.[collectionField];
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

function mapLevel(levelEnum, total) {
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

async function main() {
  if (!TOKEN || !USERNAME) {
    console.error(
      "Missing required environment variables: GH_TELEMETRY_PAT (or GITHUB_TOKEN) and GITHUB_USERNAME."
    );
    process.exit(1);
  }
  console.log(`Auth source: ${TOKEN_SOURCE}`);

  const toDate = new Date();
  const fromDate = new Date(toDate);
  fromDate.setUTCDate(fromDate.getUTCDate() - 370);
  const from = fromDate.toISOString();
  const to = toDate.toISOString();

  // Execute split queries sequentially to keep GitHub GraphQL node limits minimal
  const calendarData = await runGraphQL(QUERY_CALENDAR, { login: USERNAME, from, to });
  const reviewMap = await fetchPaginatedDailyCounts(
    QUERY_REVIEWS,
    "pullRequestReviewContributions",
    USERNAME,
    from,
    to
  );
  const prMap = await fetchPaginatedDailyCounts(
    QUERY_PRS,
    "pullRequestContributions",
    USERNAME,
    from,
    to
  );
  const pinnedData = await runGraphQL(QUERY_PINNED, { login: USERNAME });

  const collection = calendarData?.user?.contributionsCollection;
  if (!collection) {
    throw new Error(`No contribution data returned for user "${USERNAME}".`);
  }

  // Keep exactly the last 53 weeks (padded cleanly to 53x7 = 371 cells)
  const rawWeeks = collection.contributionCalendar.weeks.slice(-53);
  const days = [];
  let totalContributions = 0;
  let totalCommits = 0;
  let totalReviews = 0;
  let totalPRs = 0;
  let activeDays = 0;
  let longestStreak = 0;
  let runningStreak = 0;

  for (let w = 0; w < 53; w++) {
    const weekObj = rawWeeks[w];
    const dayByWeekday = new Map();
    for (const d of weekObj?.contributionDays ?? []) {
      dayByWeekday.set(d.weekday, d);
    }

    for (let weekday = 0; weekday < 7; weekday++) {
      const entry = dayByWeekday.get(weekday);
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

      days.push({
        date,
        week: w,
        weekday,
        commits,
        reviews,
        prs,
        total,
        level,
      });
    }
  }

  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (!days[i].date) continue;
    if (days[i].total > 0) currentStreak++;
    else break;
  }

  const pinnedRepos = (pinnedData?.user?.pinnedItems?.nodes ?? [])
    .filter(Boolean)
    .map((repo) => ({
      name: repo.name,
      description: repo.description || "",
      url: repo.url,
      primaryLanguage: repo.primaryLanguage?.name || "TypeScript",
      stars: repo.stargazerCount ?? 0,
      forks: repo.forkCount ?? 0,
      updatedAt: repo.updatedAt,
    }));

  // Encode exact 371-byte row-major 53x7 ASCII payload for future ESP32-S3 HUB75 firmware
  const matrixChars = new Array(53 * 7).fill("0");
  for (const day of days) {
    matrixChars[day.weekday * 53 + day.week] = String(day.level);
  }
  const matrixPayload = matrixChars.join("");
  if (Buffer.byteLength(matrixPayload, "ascii") !== 371) {
    throw new Error(`Invalid matrix payload length: ${matrixPayload.length}`);
  }

  const telemetry = {
    schemaVersion: 1,
    source: "github-graphql",
    username: USERNAME,
    generatedAt: new Date().toISOString(),
    grid: {
      cols: 53,
      rows: 7,
      layout: "row-major-53x7",
    },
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

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(JSON_PATH, JSON.stringify(telemetry, null, 2) + "\n", "utf8");
  fs.writeFileSync(MATRIX_PATH, matrixPayload, "ascii");

  console.log(
    `Synced ${USERNAME}: ${totalContributions} contributions, ${totalReviews} reviews, ${pinnedRepos.length} pinned repos, 371-byte matrix written.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import fs from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchGitHubRepositories, syncGitHubTelemetryNow } from "@/lib/github-sync";

describe("GitHub Sync Engine (mocked fetch + fs spies)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("executes split GraphQL queries and builds exact 371-byte matrix-53x7.txt without touching disk", async () => {
    vi.spyOn(fs, "mkdirSync").mockImplementation(() => undefined);
    const written = new Map<string, string>();
    vi.spyOn(fs, "writeFileSync").mockImplementation((filePath, content) => {
      written.set(String(filePath), String(content));
    });

    // Build 53 weeks * 7 days
    const weeks = Array.from({ length: 53 }, (_, w) => ({
      contributionDays: Array.from({ length: 7 }, (_, d) => ({
        date: `2026-01-${String((w % 28) + 1).padStart(2, "0")}`,
        weekday: d,
        contributionCount: w === 52 && d === 6 ? 10 : d === 2 ? 3 : 0,
        contributionLevel:
          w === 52 && d === 6
            ? "FOURTH_QUARTILE"
            : d === 2
              ? "SECOND_QUARTILE"
              : "NONE",
      })),
    }));

    const queriesSeen: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body || "{}")) as { query?: string };
        const q = body.query || "";
        if (q.includes("CalendarQuery")) {
          queriesSeen.push("CalendarQuery");
          return new Response(
            JSON.stringify({
              data: {
                user: {
                  contributionsCollection: {
                    contributionCalendar: { totalContributions: 169, weeks },
                  },
                },
              },
            }),
            { status: 200 }
          );
        }
        if (q.includes("ReviewContributionsQuery")) {
          queriesSeen.push("ReviewContributionsQuery");
          return new Response(
            JSON.stringify({
              data: {
                user: {
                  contributionsCollection: {
                    pullRequestReviewContributions: {
                      pageInfo: { hasNextPage: false, endCursor: null },
                      nodes: [{ occurredAt: "2026-01-01T10:00:00Z" }],
                    },
                  },
                },
              },
            }),
            { status: 200 }
          );
        }
        if (q.includes("PullRequestContributionsQuery")) {
          queriesSeen.push("PullRequestContributionsQuery");
          return new Response(
            JSON.stringify({
              data: {
                user: {
                  contributionsCollection: {
                    pullRequestContributions: {
                      pageInfo: { hasNextPage: false, endCursor: null },
                      nodes: [{ occurredAt: "2026-01-01T12:00:00Z" }],
                    },
                  },
                },
              },
            }),
            { status: 200 }
          );
        }
        queriesSeen.push("PinnedReposQuery");
        return new Response(
          JSON.stringify({
            data: {
              user: {
                pinnedItems: {
                  nodes: [
                    {
                      name: "matrixfolio",
                      description: "Industrial portfolio",
                      url: "https://github.com/ilkay-alti/matrixfolio",
                      stargazerCount: 42,
                      forkCount: 5,
                      updatedAt: "2026-12-19T00:00:00Z",
                      primaryLanguage: { name: "TypeScript" },
                    },
                  ],
                },
              },
            },
          }),
          { status: 200 }
        );
      })
    );

    const telemetry = await syncGitHubTelemetryNow("tok", "ilkay-alti");
    expect(queriesSeen).toEqual([
      "CalendarQuery",
      "ReviewContributionsQuery",
      "PullRequestContributionsQuery",
      "PinnedReposQuery",
    ]);
    expect(telemetry.source).toBe("github-graphql");
    expect(telemetry.days).toHaveLength(371);
    expect(telemetry.pinnedRepos[0].name).toBe("matrixfolio");

    const matrixEntry = Array.from(written.entries()).find(([k]) =>
      k.endsWith("matrix-53x7.txt")
    );
    expect(matrixEntry).toBeDefined();
    expect(Buffer.byteLength(matrixEntry![1], "ascii")).toBe(371);
    expect(matrixEntry![1]).toMatch(/^[0-4]{371}$/);
  });

  it("throws descriptive error on GraphQL HTTP failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Bad credentials", { status: 401 }))
    );

    await expect(syncGitHubTelemetryNow("bad", "ilkay-alti")).rejects.toThrow(
      /HTTP 401/
    );
  });

  it("fetches repositories with fallback to /users/:username/repos", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Forbidden", { status: 403 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: 101,
              name: "demo-repo",
              full_name: "ilkay-alti/demo-repo",
              description: "Demo",
              html_url: "https://github.com/ilkay-alti/demo-repo",
              homepage: null,
              stargazers_count: 7,
              forks_count: 1,
              language: "TypeScript",
              topics: ["nextjs", "prisma"],
              private: false,
              fork: false,
              pushed_at: "2026-12-01T00:00:00Z",
              updated_at: "2026-12-01T00:00:00Z",
            },
          ]),
          { status: 200 }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const repos = await fetchGitHubRepositories("tok", "ilkay-alti");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(repos).toHaveLength(1);
    expect(repos[0].fullName).toBe("ilkay-alti/demo-repo");
    expect(repos[0].topics).toEqual(["nextjs", "prisma"]);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  extractReadmeSummary,
  extractReleaseSummary,
  fetchGitHubRepoReleases,
  parseGitHubRepoFullName,
} from "@/lib/github-sync";
import { formatReleaseDate } from "@/lib/portfolio-types";
import {
  computeNextSyncAt,
  DEFAULT_AUTO_SYNC_CONFIG,
  EMPTY_AUTO_SYNC_STATE,
  guessTagGroup,
  humanizeRepoName,
  inferProjectCategory,
  isRepoIgnored,
  isSyncDue,
  normalizeIgnoredRepo,
  slugifyRepoName,
  type GitHubAutoSyncConfig,
  type GitHubAutoSyncState,
} from "@/lib/github-auto-sync";
import {
  shouldEnableScheduler,
  startGitHubAutoSyncScheduler,
} from "@/lib/github-scheduler";

describe("GitHub Auto-Sync Pure Helpers", () => {
  const ORIGINAL_ENV = { ...process.env };

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.restoreAllMocks();
  });

  it("parses GitHub owner/repo from full URLs and rejects profile-only URLs", () => {
    expect(parseGitHubRepoFullName("ilkay-alti/rss-llm-telegram-bot")).toBe(
      "ilkay-alti/rss-llm-telegram-bot"
    );
    expect(
      parseGitHubRepoFullName("https://github.com/ilkay-alti/layer-cost.git")
    ).toBe("ilkay-alti/layer-cost");
    expect(
      parseGitHubRepoFullName("https://www.github.com/ilkay-alti/my-repo/tree/main")
    ).toBe("ilkay-alti/my-repo");
    expect(parseGitHubRepoFullName("https://github.com/ilkay-alti")).toBeNull();
    expect(parseGitHubRepoFullName("https://gitlab.com/ilkay-alti/foo")).toBeNull();
    expect(parseGitHubRepoFullName("")).toBeNull();
  });

  it("extracts clean summary paragraph from README markdown", () => {
    const md = `
<!-- comment -->
# Layer Cost

[![CI](https://img.shields.io/badge/ci-pass-green)](https://example.com)
![Banner](./banner.png)

Client-side **.3mf parser**, [filament tracker](https://example.com) & 7-factor cost engine for Bambu Lab printers.

\`\`\`ts
console.log("ignored");
\`\`\`
`;
    expect(extractReadmeSummary(md)).toBe(
      "Client-side .3mf parser, filament tracker & 7-factor cost engine for Bambu Lab printers."
    );
    expect(extractReadmeSummary("# Title Only\n\nshort")).toBeNull();
  });

  it("infers project categories accurately for 3D, IoT, AI, and Web repos", () => {
    expect(
      inferProjectCategory("TypeScript", [], "layer-cost", "Client-side .3mf parser & filament")
    ).toBe("3D");
    expect(
      inferProjectCategory("Rust", ["evdev", "linux", "mouse"], "philips-SPK7858-to-mx4", "")
    ).toBe("ESP32/IoT");
    expect(
      inferProjectCategory("Python", [], "rss-llm-telegram-bot", "FreshRSS LLM Telegram bot")
    ).toBe("AI");
    expect(
      inferProjectCategory("Python", [], "futures-scalp-copilot", "")
    ).toBe("AI");
    expect(
      inferProjectCategory("TypeScript", ["nextjs"], "uptoday-habit-tracker", "")
    ).toBe("Web");
  });

  it("humanizes repo names while preserving tech acronyms and hardware model codes", () => {
    expect(humanizeRepoName("philips-SPK7858-to-mx4")).toBe("Philips SPK7858 To MX4");
    expect(humanizeRepoName("rss-llm-telegram-bot")).toBe("RSS LLM Telegram Bot");
    expect(humanizeRepoName("uptoday_habit_tracker")).toBe("Uptoday Habit Tracker");
  });

  it("slugifies Turkish characters and matches ignored repos by fullName or bare name", () => {
    expect(slugifyRepoName("Özel_3D-Modül!")).toBe("ozel-3d-modul");
    expect(normalizeIgnoredRepo("https://github.com/ilkay-alti/my-portfolio-website")).toBe(
      "ilkay-alti/my-portfolio-website"
    );
    expect(
      isRepoIgnored(
        { name: "my-portfolio-website", fullName: "ilkay-alti/my-portfolio-website" },
        ["ilkay-alti/my-portfolio-website"]
      )
    ).toBe(true);
    expect(
      isRepoIgnored(
        { name: "layer-cost", fullName: "ilkay-alti/layer-cost" },
        ["layer-cost"]
      )
    ).toBe(true);
    expect(
      isRepoIgnored(
        { name: "layer-cost", fullName: "ilkay-alti/layer-cost" },
        ["other-repo"]
      )
    ).toBe(false);
  });

  it("classifies auto-created language tags into Patch Bay groups", () => {
    expect(guessTagGroup("TypeScript")).toBe("frontend3d");
    expect(guessTagGroup("Rust")).toBe("embeddedIot");
    expect(guessTagGroup("Python")).toBe("backendAi");
    expect(guessTagGroup("Dockerfile")).toBe("infraOps");
  });

  it("evaluates daily TR schedule, running lock, error backoff, and nextSyncAt accurately", () => {
    const cfg: GitHubAutoSyncConfig = {
      ...DEFAULT_AUTO_SYNC_CONFIG,
      enabled: true,
      intervalHours: 24,
      dailyHourTr: 4, // 04:00 TRT == 01:00 UTC
    };

    // Disabled -> never due
    expect(isSyncDue({ ...cfg, enabled: false }, EMPTY_AUTO_SYNC_STATE)).toBe(false);
    expect(computeNextSyncAt({ ...cfg, enabled: false }, EMPTY_AUTO_SYNC_STATE)).toBeNull();

    // First run -> due immediately
    const now = new Date("2026-12-29T02:00:00.000Z"); // 05:00 TR
    expect(isSyncDue(cfg, EMPTY_AUTO_SYNC_STATE, now)).toBe(true);

    // Active running lock (<10 min) -> not due
    const runningState: GitHubAutoSyncState = {
      ...EMPTY_AUTO_SYNC_STATE,
      runningSince: "2026-12-29T01:55:00.000Z",
    };
    expect(isSyncDue(cfg, runningState, now)).toBe(false);

    // Error backoff (<60 min) -> not due
    const errState: GitHubAutoSyncState = {
      ...EMPTY_AUTO_SYNC_STATE,
      lastRunAt: "2026-12-29T01:30:00.000Z",
      lastStatus: "ERROR",
    };
    expect(isSyncDue(cfg, errState, now)).toBe(false);
    expect(computeNextSyncAt(cfg, errState, now)).toBe("2026-12-29T02:30:00.000Z");

    // Already ran today (01:05 UTC = 04:05 TR) -> not due at 05:00 TR, next is tomorrow 01:00 UTC
    const ranTodayState: GitHubAutoSyncState = {
      ...EMPTY_AUTO_SYNC_STATE,
      lastRunAt: "2026-12-29T01:05:00.000Z",
      lastSuccessAt: "2026-12-29T01:05:00.000Z",
      lastStatus: "OK",
    };
    expect(isSyncDue(cfg, ranTodayState, now)).toBe(false);
    expect(computeNextSyncAt(cfg, ranTodayState, now)).toBe("2026-12-30T01:00:00.000Z");

    // Ran yesterday -> before 04:00 TR not due, at 04:05 TR due!
    const ranYesterday: GitHubAutoSyncState = {
      ...EMPTY_AUTO_SYNC_STATE,
      lastRunAt: "2026-12-28T15:00:00.000Z",
      lastSuccessAt: "2026-12-28T15:00:00.000Z",
      lastStatus: "OK",
    };
    expect(isSyncDue(cfg, ranYesterday, new Date("2026-12-29T00:30:00.000Z"))).toBe(false);
    expect(isSyncDue(cfg, ranYesterday, new Date("2026-12-29T01:05:00.000Z"))).toBe(true);

    // Custom 6-hour interval
    const sixHourCfg: GitHubAutoSyncConfig = { ...cfg, intervalHours: 6 };
    expect(isSyncDue(sixHourCfg, ranTodayState, new Date("2026-12-29T06:00:00.000Z"))).toBe(false);
    expect(isSyncDue(sixHourCfg, ranTodayState, new Date("2026-12-29T07:10:00.000Z"))).toBe(true);
  });

  it("guards scheduler startup during tests and build phases", () => {
    expect(shouldEnableScheduler()).toBe(false);
    expect(startGitHubAutoSyncScheduler()).toBe(false);
  });

  it("extracts release summaries, formats UTC release dates, and filters draft releases", async () => {
    expect(extractReleaseSummary("## What's Changed\n- Added **auto-sync** & [changelog](https://example.com)")).toContain(
      "Added auto-sync & changelog"
    );
    expect(extractReleaseSummary("   ")).toBe("");

    expect(formatReleaseDate("2026-12-29T10:00:00Z", "tr")).toBe("29 Ara 2026");
    expect(formatReleaseDate("2026-12-29T10:00:00Z", "tr", true)).toBe("29 Ara");
    expect(formatReleaseDate("2026-12-29T10:00:00Z", "en")).toBe("Dec 29, 2026");
    expect(formatReleaseDate("2026-12-29T10:00:00Z", "en", true)).toBe("Dec 29");
    expect(formatReleaseDate("not-a-date", "tr")).toBe("");
    expect(formatReleaseDate(null, "en")).toBe("");

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify([
              {
                tag_name: "v1.3.0-rc.1",
                name: "v1.3.0-rc.1",
                published_at: "2026-12-28T12:00:00Z",
                html_url: "https://github.com/ilkay-alti/layer-cost/releases/tag/v1.3.0-rc.1",
                body: "Beta release with multi-extruder support and filament profiles.",
                draft: false,
                prerelease: true,
              },
              {
                tag_name: "v1.4.0-draft",
                name: "Draft",
                published_at: "2026-12-29T12:00:00Z",
                html_url: "https://github.com/ilkay-alti/layer-cost/releases/tag/v1.4.0-draft",
                body: "Should be excluded",
                draft: true,
                prerelease: false,
              },
            ]),
            { status: 200 }
          )
        )
        .mockResolvedValueOnce(new Response("Not Found", { status: 404 }))
    );

    const releases = await fetchGitHubRepoReleases(undefined, "ilkay-alti/layer-cost", 3);
    expect(releases).toHaveLength(1);
    expect(releases[0].tagName).toBe("v1.3.0-rc.1");
    expect(releases[0].isPrerelease).toBe(true);

    const missing = await fetchGitHubRepoReleases(undefined, "ilkay-alti/no-releases", 3);
    expect(missing).toEqual([]);
  });
});

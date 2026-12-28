import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_COOKIE_NAME, createSessionCookieValue } from "@/lib/auth";
import {
  getGitHubAutoSyncConfig,
  getGitHubAutoSyncState,
  getProjectReleasesMap,
  runGitHubAutoSync,
  saveGitHubAutoSyncConfig,
} from "@/lib/github-auto-sync";
import { getPublishedProjects } from "@/lib/portfolio-data";
import { tickGitHubAutoSyncScheduler } from "@/lib/github-scheduler";
import { prisma } from "@/lib/prisma";
import { resetTestDb, testCookieJar } from "../setup/integration-setup";

import * as AutoSyncRoute from "@/app/api/admin/github/auto-sync/route";
import * as CronSyncRoute from "@/app/api/cron/github-sync/route";
import * as ProjectIdRoute from "@/app/api/admin/projects/[id]/route";

function setAdminSession() {
  const cookie = createSessionCookieValue({
    login: "ilkay-alti",
    name: "İlkay",
    avatarUrl: "",
    accessToken: "gho_test_token",
  });
  testCookieJar.set(ADMIN_COOKIE_NAME, cookie);
}

const SAMPLE_GITHUB_REPOS = [
  {
    id: 1,
    name: "layer-cost",
    full_name: "ilkay-alti/layer-cost",
    owner: { login: "ilkay-alti" },
    description: "Client-side .3mf parser & filament cost calculator",
    html_url: "https://github.com/ilkay-alti/layer-cost",
    homepage: "https://layercost.ilkayaltinisik.com",
    stargazers_count: 14,
    forks_count: 2,
    language: "TypeScript",
    topics: ["3mf", "filament", "nextjs"],
    private: false,
    fork: false,
    archived: false,
    pushed_at: "2026-12-20T10:00:00Z",
    updated_at: "2026-12-20T10:00:00Z",
  },
  {
    id: 2,
    name: "philips-SPK7858-to-mx4",
    full_name: "ilkay-alti/philips-SPK7858-to-mx4",
    owner: { login: "ilkay-alti" },
    description: null,
    html_url: "https://github.com/ilkay-alti/philips-SPK7858-to-mx4",
    homepage: null,
    stargazers_count: 5,
    forks_count: 0,
    language: "Rust",
    topics: ["evdev", "linux", "rust"],
    private: false,
    fork: false,
    archived: false,
    pushed_at: "2026-12-22T10:00:00Z",
    updated_at: "2026-12-22T10:00:00Z",
  },
  {
    id: 3,
    name: "forked-demo",
    full_name: "ilkay-alti/forked-demo",
    owner: { login: "ilkay-alti" },
    description: "Should be skipped because it is a fork",
    html_url: "https://github.com/ilkay-alti/forked-demo",
    homepage: null,
    stargazers_count: 99,
    forks_count: 10,
    language: "Python",
    topics: [],
    private: false,
    fork: true,
    archived: false,
    pushed_at: "2026-12-20T10:00:00Z",
    updated_at: "2026-12-20T10:00:00Z",
  },
  {
    id: 4,
    name: "old-archived",
    full_name: "ilkay-alti/old-archived",
    owner: { login: "ilkay-alti" },
    description: "Archived repo",
    html_url: "https://github.com/ilkay-alti/old-archived",
    homepage: null,
    stargazers_count: 1,
    forks_count: 0,
    language: "Python",
    topics: [],
    private: false,
    fork: false,
    archived: true,
    pushed_at: "2024-05-01T10:00:00Z",
    updated_at: "2024-05-01T10:00:00Z",
  },
];

describe("GitHub Daily Auto-Sync Integration & Cron/Webhook API", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(async () => {
    await resetTestDb();
    testCookieJar.clear();
    process.env = {
      ...ORIGINAL_ENV,
      DATABASE_URL: "file:./test.db",
      ADMIN_SESSION_SECRET: "unit-test-session-secret-32-chars-min",
      ADMIN_GITHUB_LOGIN: "ilkay-alti",
      GH_TELEMETRY_PAT: "",
      CRON_SECRET: "",
      GITHUB_WEBHOOK_SECRET: "",
      SYNC_WEBHOOK_URL: "",
    };
    setAdminSession();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("auto-imports eligible repos with README fallback, auto-tags, webhook notify, and non-destructive 2nd run", async () => {
    // Seed existing TypeScript tag
    await prisma.techTag.create({
      data: {
        name: "TypeScript",
        code: "J-01",
        group: "frontend3d",
        spec: "Strict",
        showInPatchBay: true,
        sortOrder: 1,
      },
    });

    const webhookCalls: unknown[] = [];
    await saveGitHubAutoSyncConfig({
      webhookUrl: "https://hooks.example.test/sync",
      syncTelemetryToo: true,
    });

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith("https://hooks.example.test/sync")) {
        webhookCalls.push(JSON.parse(String(init?.body || "{}")));
        return new Response("ok", { status: 200 });
      }
      if (url.includes("/repos/ilkay-alti/philips-SPK7858-to-mx4/readme")) {
        return new Response(
          "# Philips SPK7858\n\nLow-latency Rust + Tauri v2 desktop app bringing MX Master gestures to Linux.",
          { status: 200 }
        );
      }
      if (url.includes("/repos/ilkay-alti/layer-cost/releases")) {
        return new Response(
          JSON.stringify([
            {
              tag_name: "v1.2.0",
              name: "v1.2.0 — AMS Cost Engine",
              published_at: "2026-12-27T18:00:00Z",
              html_url: "https://github.com/ilkay-alti/layer-cost/releases/tag/v1.2.0",
              body: "Added multi-filament AMS cost calculation and faster .3mf parsing.",
              draft: false,
              prerelease: false,
            },
            {
              tag_name: "v1.3.0-draft",
              name: "Draft",
              published_at: "2026-12-28T18:00:00Z",
              html_url: "https://github.com/ilkay-alti/layer-cost/releases/tag/v1.3.0-draft",
              body: "Hidden draft",
              draft: true,
              prerelease: false,
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes("/releases")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response(JSON.stringify(SAMPLE_GITHUB_REPOS), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    // 1st run: creates 2 new projects, skips fork & archived, creates Rust tag (showInPatchBay: false)
    const first = await runGitHubAutoSync({ trigger: "SCHEDULED" });
    expect(first.status).toBe("OK");
    expect(first.createdCount).toBe(2);
    expect(first.skippedCount).toBe(2);
    expect(first.tagsCreatedCount).toBe(1);
    expect(first.releasesSyncedCount).toBe(1);
    expect(webhookCalls).toHaveLength(1);

    // Verify release persistence & hydration onto getPublishedProjects()
    const releasesMap = await getProjectReleasesMap();
    expect(releasesMap["ilkay-alti/layer-cost"]?.latestRelease?.tagName).toBe("v1.2.0");
    expect(releasesMap["ilkay-alti/layer-cost"]?.recentReleases).toHaveLength(1);

    const publishedHydrated = await getPublishedProjects();
    const hydratedLayerCost = publishedHydrated.find((p) => p.slug === "layer-cost");
    expect(hydratedLayerCost?.releaseInfo?.latestRelease?.tagName).toBe("v1.2.0");
    expect(hydratedLayerCost?.releaseInfo?.latestRelease?.summary).toContain(
      "AMS cost calculation"
    );

    const projects = await prisma.project.findMany({
      include: { tags: { include: { tag: true } } },
      orderBy: { sortOrder: "asc" },
    });
    expect(projects).toHaveLength(2);

    const layerCost = projects.find((p) => p.slug === "layer-cost")!;
    expect(layerCost.category).toBe("3D");
    expect(layerCost.stars).toBe(14);
    expect(layerCost.published).toBe(true);
    expect(layerCost.tags.map((t) => t.tag.name)).toContain("TypeScript");

    const philips = projects.find((p) => p.slug === "philips-spk7858-to-mx4")!;
    expect(philips.category).toBe("ESP32/IoT");
    expect(philips.summaryTr).toContain("Low-latency Rust + Tauri v2");

    const rustTag = await prisma.techTag.findUnique({ where: { name: "Rust" } });
    expect(rustTag).not.toBeNull();
    expect(rustTag!.showInPatchBay).toBe(false);

    // Customize layer-cost manually, then run a 2nd sync with increased stars
    await prisma.project.update({
      where: { id: layerCost.id },
      data: {
        name: "Custom Layer Cost Title",
        summaryTr: "Özel elle yazılmış açıklama.",
        featured: true,
      },
    });

    SAMPLE_GITHUB_REPOS[0].stargazers_count = 25;
    const second = await runGitHubAutoSync({ trigger: "MANUAL" });
    expect(second.createdCount).toBe(0);
    expect(second.updatedCount).toBe(1);
    // Zero new projects -> webhook stays silent!
    expect(webhookCalls).toHaveLength(1);

    const refreshed = await prisma.project.findUnique({ where: { id: layerCost.id } });
    expect(refreshed!.name).toBe("Custom Layer Cost Title");
    expect(refreshed!.summaryTr).toBe("Özel elle yazılmış açıklama.");
    expect(refreshed!.featured).toBe(true);
    expect(refreshed!.stars).toBe(25);
    expect(refreshed!.headlineValue).toBe("25 ★");

    // Reset fixture star count
    SAMPLE_GITHUB_REPOS[0].stargazers_count = 14;
  });

  it("handles Admin auto-sync API (GET/PATCH/POST) and delete ?ignoreRepo=1", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify([SAMPLE_GITHUB_REPOS[0]]), { status: 200 }))
    );

    const getRes = await AutoSyncRoute.GET();
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.config.enabled).toBe(true);

    // Update settings via PATCH
    const patchRes = await AutoSyncRoute.PATCH(
      new Request("http://localhost:3100/api/admin/github/auto-sync", {
        method: "PATCH",
        body: JSON.stringify({
          autoPublishNew: false,
          dailyHourTr: 6,
          syncTelemetryToo: false,
        }),
      })
    );
    expect(patchRes.status).toBe(200);
    expect((await patchRes.json()).config.autoPublishNew).toBe(false);

    // Trigger manual sync via POST -> imports as draft (published: false)
    const postRes = await AutoSyncRoute.POST();
    expect(postRes.status).toBe(200);
    const created = await prisma.project.findFirst({ where: { slug: "layer-cost" } });
    expect(created).not.toBeNull();
    expect(created!.published).toBe(false);

    // Delete with ?ignoreRepo=1 -> adds to ignoredRepos automatically
    const delRes = await ProjectIdRoute.DELETE(
      new Request(`http://localhost:3100/api/admin/projects/${created!.id}?ignoreRepo=1`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: created!.id }) }
    );
    expect(delRes.status).toBe(200);
    const cfg = await getGitHubAutoSyncConfig();
    expect(cfg.ignoredRepos).toContain("ilkay-alti/layer-cost");

    // Remove ignored repo via PATCH quick action
    const unignoreRes = await AutoSyncRoute.PATCH(
      new Request("http://localhost:3100/api/admin/github/auto-sync", {
        method: "PATCH",
        body: JSON.stringify({ removeIgnoredRepo: "ilkay-alti/layer-cost" }),
      })
    );
    expect(unignoreRes.status).toBe(200);
    expect((await unignoreRes.json()).config.ignoredRepos).not.toContain(
      "ilkay-alti/layer-cost"
    );
  });

  it("secures /api/cron/github-sync with CRON_SECRET and GitHub HMAC webhook verification", async () => {
    // 503 when unconfigured
    const uncfg = await CronSyncRoute.POST(
      new Request("http://localhost:3100/api/cron/github-sync", { method: "POST" })
    );
    expect(uncfg.status).toBe(503);

    process.env.CRON_SECRET = "super-secret-cron-token-12345";
    process.env.GITHUB_WEBHOOK_SECRET = "super-secret-webhook-key-98765";

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify([SAMPLE_GITHUB_REPOS[0]]), { status: 200 }))
    );

    // 401 with wrong secret
    const bad = await CronSyncRoute.GET(
      new Request("http://localhost:3100/api/cron/github-sync", {
        headers: { Authorization: "Bearer wrong-token-00000" },
      })
    );
    expect(bad.status).toBe(401);

    // 200 with valid Bearer CRON_SECRET
    const okCron = await CronSyncRoute.POST(
      new Request("http://localhost:3100/api/cron/github-sync", {
        method: "POST",
        headers: { Authorization: "Bearer super-secret-cron-token-12345" },
      })
    );
    expect(okCron.status).toBe(200);
    expect((await okCron.json()).entry.trigger).toBe("CRON_API");

    // ?respectSchedule=1 skips right after a successful run
    const skipped = await CronSyncRoute.GET(
      new Request("http://localhost:3100/api/cron/github-sync?respectSchedule=1", {
        headers: { "x-cron-secret": "super-secret-cron-token-12345" },
      })
    );
    expect(skipped.status).toBe(200);
    expect((await skipped.json()).skipped).toBe(true);

    // GitHub Webhook ping with valid HMAC-SHA256
    const pingBody = JSON.stringify({ zen: "Keep it logically awesome." });
    const pingSig = `sha256=${crypto
      .createHmac("sha256", process.env.GITHUB_WEBHOOK_SECRET)
      .update(pingBody, "utf8")
      .digest("hex")}`;
    const pingRes = await CronSyncRoute.POST(
      new Request("http://localhost:3100/api/cron/github-sync", {
        method: "POST",
        headers: {
          "x-github-event": "ping",
          "x-hub-signature-256": pingSig,
        },
        body: pingBody,
      })
    );
    expect(pingRes.status).toBe(200);
    expect((await pingRes.json()).pong).toBe(true);

    // Tampered HMAC -> 401
    const badHmac = await CronSyncRoute.POST(
      new Request("http://localhost:3100/api/cron/github-sync", {
        method: "POST",
        headers: {
          "x-github-event": "repository",
          "x-hub-signature-256": "sha256=deadbeef",
        },
        body: "{}",
      })
    );
    expect(badHmac.status).toBe(401);
  });

  it("ticks scheduler only when due and records ERROR cleanly on GitHub outage", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify([SAMPLE_GITHUB_REPOS[0]]), { status: 200 }))
    );

    const t1 = await tickGitHubAutoSyncScheduler(new Date("2026-12-29T02:00:00Z"));
    expect(t1.ran).toBe(true);
    expect(t1.entry?.status).toBe("OK");

    // Immediately ticking again should NOT run
    const t2 = await tickGitHubAutoSyncScheduler(new Date("2026-12-29T02:15:00Z"));
    expect(t2.ran).toBe(false);

    // Simulate outage on manual run -> returns ERROR entry and persists history
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Service Unavailable", { status: 503 }))
    );
    const errEntry = await runGitHubAutoSync({ trigger: "MANUAL" });
    expect(errEntry.status).toBe("ERROR");
    const state = await getGitHubAutoSyncState();
    expect(state.lastStatus).toBe("ERROR");
    expect(state.history.length).toBeGreaterThanOrEqual(2);
  });
});

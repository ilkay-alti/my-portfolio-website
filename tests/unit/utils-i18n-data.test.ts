// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { computeNewYearCountdown } from "@/lib/countdown";
import { loadTelemetryServer } from "@/lib/telemetry";
import { registerPortfolioWebMcp } from "@/lib/webmcp";
import {
  playSfxClick,
  playSfxDefrost,
  playSfxLampTest,
  playSfxLaunch,
  playSfxMorseSos,
  playSfxOverdrive,
  playSfxPatch,
  playSfxSuccess,
  playSfxToggle,
  preloadCoreSfx,
} from "@/lib/sfx";
import { tr } from "@/i18n/tr";
import { en } from "@/i18n/en";
import { PORTFOLIO_PROJECTS } from "@/data/projects";
import { STACK_SOCKETS } from "@/data/stack";
import { SERVICE_PACKAGES } from "@/data/services";
import { SITE_CONFIG } from "@/config/site";
import {
  findBlockedStagedFiles,
  findSecretsInDiff,
} from "../../scripts/secret-guard.mjs";

function collectLeafKeys(obj: unknown, prefix = ""): string[] {
  if (obj === null || typeof obj !== "object") return [prefix];
  if (Array.isArray(obj)) {
    return obj.flatMap((item, idx) => collectLeafKeys(item, `${prefix}[${idx}]`));
  }
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    collectLeafKeys(v, prefix ? `${prefix}.${k}` : k)
  );
}

describe("Countdown & Telemetry Utilities", () => {
  it("computes days/hours/minutes/seconds before and after 2027 target", () => {
    const targetMs = new Date(SITE_CONFIG.newYearTargetIso).getTime();

    const twoDaysBefore = computeNewYearCountdown(targetMs - (2 * 86400 + 3 * 3600 + 15 * 60 + 4) * 1000);
    expect(twoDaysBefore.reached).toBe(false);
    expect(twoDaysBefore.days).toBe(2);
    expect(twoDaysBefore.hours).toBe(3);
    expect(twoDaysBefore.ledText64).toBe("02D 03:15");
    expect(twoDaysBefore.ledText53).toBe("02D03:15");
    expect(twoDaysBefore.hudText).toBe("02D 03:15:04");

    const fiveHoursBefore = computeNewYearCountdown(targetMs - (5 * 3600 + 12 * 60 + 9) * 1000);
    expect(fiveHoursBefore.days).toBe(0);
    expect(fiveHoursBefore.ledText64).toBe("05:12:09");
    expect(fiveHoursBefore.ledText53).toBe("05:12:09");

    const reached = computeNewYearCountdown(targetMs + 5000);
    expect(reached.reached).toBe(true);
    expect(reached.ledText64).toBe("2027 SHIP!");
    expect(reached.ledText53).toBe("2027 OK!");
    expect(reached.hudText).toBe("00D 00:00:00");
  });

  it("loads valid 371-day telemetry payload from disk", () => {
    const telemetry = loadTelemetryServer();
    expect(telemetry.grid.cols).toBe(53);
    expect(telemetry.grid.rows).toBe(7);
    expect(telemetry.days).toHaveLength(371);
    expect(telemetry.summary.totalContributions).toBeGreaterThan(0);
  });
});

describe("WebMCP Bridge", () => {
  afterEach(() => {
    delete document.modelContext;
    vi.restoreAllMocks();
  });

  it("gracefully no-ops when document.modelContext is unavailable", () => {
    const dispose = registerPortfolioWebMcp(loadTelemetryServer().summary);
    expect(typeof dispose).toBe("function");
    expect(() => dispose()).not.toThrow();
  });

  it("registers, executes, and cleans up all 4 WebMCP tools", () => {
    const tools = new Map<string, { execute: (args: Record<string, unknown>) => unknown }>();
    const unregisterTool = vi.fn((name: string) => tools.delete(name));
    document.modelContext = {
      registerTool: (tool) => {
        tools.set(tool.name, tool);
      },
      unregisterTool,
    };

    const quoteSpy = vi.fn();
    window.addEventListener("matrixfolio:open-quote", quoteSpy);

    const dispose = registerPortfolioWebMcp(loadTelemetryServer().summary);
    expect(Array.from(tools.keys())).toEqual([
      "listPortfolioProjects",
      "getProjectCaseStudy",
      "getDeveloperTelemetry",
      "openQuoteDrawer",
    ]);

    const listRes = tools.get("listPortfolioProjects")!.execute({
      featuredOnly: true,
    }) as { count: number };
    expect(listRes.count).toBeGreaterThan(0);

    const filteredRes = tools.get("listPortfolioProjects")!.execute({
      category: "AI",
      tech: "Next.js",
    }) as { projects: Array<{ category: string }> };
    expect(filteredRes.projects.every((p) => p.category === "AI")).toBe(true);

    const firstSlug = PORTFOLIO_PROJECTS[0].slug;
    const okStudy = tools.get("getProjectCaseStudy")!.execute({ slug: firstSlug }) as {
      slug: string;
    };
    expect(okStudy.slug).toBe(firstSlug);

    const missingStudy = tools.get("getProjectCaseStudy")!.execute({ slug: "nope" }) as {
      error: string;
    };
    expect(missingStudy.error).toContain("Unknown project slug");

    const tel = tools.get("getDeveloperTelemetry")!.execute({}) as {
      packages: unknown[];
    };
    expect(tel.packages.length).toBeGreaterThan(0);

    const open = tools.get("openQuoteDrawer")!.execute({
      packageId: "pkg-ai-system",
      message: "hi",
    }) as { opened: boolean };
    expect(open.opened).toBe(true);
    expect(quoteSpy).toHaveBeenCalledTimes(1);

    dispose();
    expect(unregisterTool).toHaveBeenCalledTimes(4);
    window.removeEventListener("matrixfolio:open-quote", quoteSpy);
  });
});

describe("SFX Audio Pool Helpers", () => {
  it("preloads and plays all sound effects safely via Audio pool", () => {
    const playSpy = vi.fn(() => Promise.resolve());
    class MockAudio {
      src: string;
      volume = 1;
      currentTime = 0;
      preload = "auto";
      play = playSpy;
      constructor(src: string) {
        this.src = src;
      }
    }
    vi.stubGlobal("Audio", MockAudio);

    preloadCoreSfx();
    playSfxClick();
    playSfxToggle(true);
    playSfxToggle(false);
    playSfxPatch(true);
    playSfxPatch(false);
    playSfxLaunch();
    playSfxOverdrive();
    playSfxMorseSos();
    playSfxDefrost();
    playSfxLampTest();
    playSfxSuccess();

    expect(playSpy).toHaveBeenCalledTimes(11);
    vi.unstubAllGlobals();
  });
});

describe("i18n Parity & Static Data Integrity", () => {
  it("keeps TR and EN dictionary key trees 100% identical", () => {
    expect(collectLeafKeys(tr).sort()).toEqual(collectLeafKeys(en).sort());
  });

  it("has unique slugs, serial codes, socket tags, and service IDs", () => {
    expect(new Set(PORTFOLIO_PROJECTS.map((p) => p.slug)).size).toBe(
      PORTFOLIO_PROJECTS.length
    );
    expect(new Set(PORTFOLIO_PROJECTS.map((p) => p.serialCode)).size).toBe(
      PORTFOLIO_PROJECTS.length
    );
    expect(new Set(STACK_SOCKETS.map((s) => s.code)).size).toBe(STACK_SOCKETS.length);
    expect(new Set(STACK_SOCKETS.map((s) => s.tag)).size).toBe(STACK_SOCKETS.length);
    expect(new Set(SERVICE_PACKAGES.map((p) => p.id)).size).toBe(
      SERVICE_PACKAGES.length
    );
    expect(new Set(SERVICE_PACKAGES.map((p) => p.code)).size).toBe(
      SERVICE_PACKAGES.length
    );
  });
});

describe("Secret Guard Rules", () => {
  it("blocks forbidden secret files while allowing .env.example and normal code", () => {
    const blocked = findBlockedStagedFiles([
      ".env",
      ".env.local",
      ".env.example",
      "prisma/dev.db",
      "prisma/test.db",
      "certs/server.key",
      "src/app/page.tsx",
    ]);
    expect(blocked).toEqual([
      ".env",
      ".env.local",
      "prisma/dev.db",
      "prisma/test.db",
      "certs/server.key",
    ]);
  });

  it("detects leaked GitHub tokens/secrets in staged diffs outside tests and .env.example", () => {
    const sampleDiff = [
      "+++ b/src/leaked.ts",
      '+const t = "ghp_1234567890abcdefghij1234567890";',
      '+const id = "Ov23liAbCdEfGhIj1234";',
      '+ADMIN_SESSION_SECRET="abcdef1234567890abcdef"',
      "+++ b/tests/unit/auth.test.ts",
      '+const t2 = "ghp_1234567890abcdefghij1234567890";',
      "+++ b/.env.example",
      '+ADMIN_SESSION_SECRET="replace-with-32-byte-secret"',
    ].join("\n");

    const hits = findSecretsInDiff(sampleDiff);
    expect(hits).toHaveLength(3);
    expect(hits.every((h) => h.file === "src/leaked.ts")).toBe(true);
  });
});

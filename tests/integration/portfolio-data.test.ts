import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_SITE_PROFILE,
  getPatchBayTags,
  getPublishedProjectBySlug,
  getPublishedProjects,
  getPublishedServices,
  getSiteProfile,
} from "@/lib/portfolio-data";
import sitemap from "@/app/sitemap";
import { resetTestDb } from "../setup/integration-setup";

describe("Prisma Portfolio Data Layer (isolated test.db)", () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  it("returns default profile and falls back cleanly when DB is empty", async () => {
    const profile = await getSiteProfile();
    expect(profile.githubUsername).toBe(DEFAULT_SITE_PROFILE.githubUsername);

    const projects = await getPublishedProjects();
    expect(projects.length).toBeGreaterThan(0);

    const tags = await getPatchBayTags();
    expect(tags.length).toBeGreaterThan(0);

    const services = await getPublishedServices();
    expect(services.length).toBeGreaterThan(0);
  });

  it("persists and returns site profile overrides from SiteSetting", async () => {
    await prisma.siteSetting.create({
      data: {
        key: "profile",
        valueJson: JSON.stringify({
          fullName: "Test Engineer",
          defaultEdition: "standard",
          resumeUrl: "/uploads/test-cv.pdf",
        }),
      },
    });

    const profile = await getSiteProfile();
    expect(profile.fullName).toBe("Test Engineer");
    expect(profile.defaultEdition).toBe("standard");
    expect(profile.resumeUrl).toBe("/uploads/test-cv.pdf");
  });

  it("filters published projects, sorts by sortOrder, and resolves tags + slug", async () => {
    const visibleTag = await prisma.techTag.create({
      data: { name: "Next.js", code: "J-01", group: "frontend3d", spec: "SSR", showInPatchBay: true, sortOrder: 1 },
    });
    await prisma.techTag.create({
      data: { name: "HiddenTag", code: "J-99", group: "infraOps", spec: "Hidden", showInPatchBay: false, sortOrder: 99 },
    });

    await prisma.project.create({
      data: {
        slug: "second-project",
        serialCode: "MOD-02",
        name: "Second Project",
        published: true,
        sortOrder: 20,
        category: "Web",
        year: 2026,
        summaryTr: "İkinci proje TR",
        summaryEn: "Second project EN",
        headlineLabelTr: "HIZ",
        headlineLabelEn: "SPEED",
        headlineValue: "99",
        caseStudyJson: JSON.stringify({ problem: { tr: "p", en: "p" } }),
        tags: { create: [{ tagId: visibleTag.id }] },
      },
    });

    await prisma.project.create({
      data: {
        slug: "first-project",
        serialCode: "MOD-01",
        name: "First Project",
        published: true,
        sortOrder: 10,
        category: "AI",
        year: 2026,
        summaryTr: "Birinci proje TR",
        summaryEn: "First project EN",
        headlineLabelTr: "HIZ",
        headlineLabelEn: "SPEED",
        headlineValue: "10ms",
        caseStudyJson: "invalid-json",
        tags: { create: [{ tagId: visibleTag.id }] },
      },
    });

    await prisma.project.create({
      data: {
        slug: "draft-project",
        serialCode: "MOD-03",
        name: "Draft Project",
        published: false,
        sortOrder: 1,
        category: "AI",
        year: 2026,
        summaryTr: "Taslak TR",
        summaryEn: "Draft EN",
        headlineLabelTr: "TEST",
        headlineLabelEn: "TEST",
        headlineValue: "0",
        caseStudyJson: "{}",
      },
    });

    const published = await getPublishedProjects();
    expect(published.map((p) => p.slug)).toEqual(["first-project", "second-project"]);
    expect(published[0].stack).toEqual(["Next.js"]);
    expect(published[0].caseStudy.constraints).toEqual([]);

    const found = await getPublishedProjectBySlug("second-project");
    expect(found?.name).toBe("Second Project");
    expect(await getPublishedProjectBySlug("draft-project")).toBeNull();

    const patchBay = await getPatchBayTags();
    expect(patchBay).toHaveLength(1);
    expect(patchBay[0].tag).toBe("Next.js");
    expect(patchBay[0].projectCount).toBe(2);
  });

  it("filters published services and parses deliverablesJson", async () => {
    await prisma.servicePackage.create({
      data: {
        slug: "pkg-visible",
        code: "PKG.01",
        nameTr: "Açık Paket",
        nameEn: "Visible Package",
        taglineTr: "Özet TR",
        taglineEn: "Summary EN",
        priceGuideTr: "$5K+",
        priceGuideEn: "$5K+",
        turnaroundTr: "2H",
        turnaroundEn: "2W",
        published: true,
        sortOrder: 1,
        deliverablesJson: JSON.stringify([{ tr: "Teslimat 1", en: "Deliverable 1" }]),
      },
    });
    await prisma.servicePackage.create({
      data: {
        slug: "pkg-hidden",
        code: "PKG.02",
        nameTr: "Gizli",
        nameEn: "Hidden",
        taglineTr: "Gizli TR",
        taglineEn: "Hidden EN",
        priceGuideTr: "$1K",
        priceGuideEn: "$1K",
        turnaroundTr: "1H",
        turnaroundEn: "1W",
        published: false,
        sortOrder: 2,
        deliverablesJson: "not-json",
      },
    });

    const list = await getPublishedServices();
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe("pkg-visible");
    expect(list[0].deliverables).toEqual([{ tr: "Teslimat 1", en: "Deliverable 1" }]);
  });

  it("generates dynamic sitemap containing only published projects", async () => {
    await prisma.project.create({
      data: {
        slug: "live-seo-mod",
        serialCode: "MOD-01",
        name: "Live SEO Module",
        published: true,
        category: "Web",
        year: 2026,
        summaryTr: "Yayında TR",
        summaryEn: "Published EN",
        headlineLabelTr: "TEST",
        headlineLabelEn: "TEST",
        headlineValue: "OK",
        caseStudyJson: "{}",
      },
    });
    await prisma.project.create({
      data: {
        slug: "secret-draft-mod",
        serialCode: "MOD-02",
        name: "Secret Draft",
        published: false,
        category: "Web",
        year: 2026,
        summaryTr: "Taslak TR",
        summaryEn: "Draft EN",
        headlineLabelTr: "TEST",
        headlineLabelEn: "TEST",
        headlineValue: "OK",
        caseStudyJson: "{}",
      },
    });

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/projects/live-seo-mod"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/projects/secret-draft-mod"))).toBe(false);
    expect(urls.some((u) => u.endsWith("/llms.txt"))).toBe(true);
  });
});

import { revalidatePath } from "next/cache";
import { parseGitHubRepoFullName } from "./github-sync";
import { prisma } from "./prisma";
import {
  PORTFOLIO_PROJECTS,
  type PortfolioProject,
  type ProjectCategory,
  type ProjectStatus,
} from "@/data/projects";
import { SERVICE_PACKAGES } from "@/data/services";
import { STACK_SOCKETS, type StackGroupKey } from "@/data/stack";
import {
  DEFAULT_SITE_PROFILE,
  type PortfolioProjectWithMeta,
  type ProjectReleaseInfo,
  type ServicePackageRecord,
  type SiteProfileData,
  type TechTagRecord,
} from "./portfolio-types";

export {
  DEFAULT_SITE_PROFILE,
  type PortfolioProjectWithMeta,
  type ServicePackageRecord,
  type SiteProfileData,
  type TechTagRecord,
};

const EMPTY_CASE_STUDY: PortfolioProject["caseStudy"] = {
  problem: { tr: "", en: "" },
  constraints: [],
  architecture: [],
  telemetry: [],
  outcomes: [],
};

function parseCaseStudy(json: string): PortfolioProject["caseStudy"] {
  try {
    const parsed = JSON.parse(json) as Partial<PortfolioProject["caseStudy"]>;
    return {
      problem: parsed.problem ?? { tr: "", en: "" },
      constraints: Array.isArray(parsed.constraints) ? parsed.constraints : [],
      architecture: Array.isArray(parsed.architecture) ? parsed.architecture : [],
      telemetry: Array.isArray(parsed.telemetry) ? parsed.telemetry : [],
      outcomes: Array.isArray(parsed.outcomes) ? parsed.outcomes : [],
    };
  } catch {
    return EMPTY_CASE_STUDY;
  }
}

export async function getSiteProfile(): Promise<SiteProfileData> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "profile" } });
    if (!row) return DEFAULT_SITE_PROFILE;
    const parsed = JSON.parse(row.valueJson) as Partial<SiteProfileData>;
    return {
      ...DEFAULT_SITE_PROFILE,
      ...parsed,
      defaultEdition:
        parsed.defaultEdition === "standard" || parsed.defaultEdition === "newyear-2027"
          ? parsed.defaultEdition
          : DEFAULT_SITE_PROFILE.defaultEdition,
    };
  } catch {
    return DEFAULT_SITE_PROFILE;
  }
}

export async function getPublishedProjects(): Promise<PortfolioProjectWithMeta[]> {
  try {
    const [rows, releasesSetting] = await Promise.all([
      prisma.project.findMany({
        where: { published: true },
        orderBy: [{ sortOrder: "asc" }, { year: "desc" }, { createdAt: "desc" }],
        include: {
          tags: {
            include: { tag: true },
            orderBy: { tag: { sortOrder: "asc" } },
          },
        },
      }),
      prisma.siteSetting.findUnique({
        where: { key: "github_project_releases" },
      }),
    ]);

    let releasesMap: Record<string, ProjectReleaseInfo> = {};
    if (releasesSetting?.valueJson) {
      try {
        const parsed = JSON.parse(releasesSetting.valueJson) as Record<
          string,
          ProjectReleaseInfo
        >;
        if (parsed && typeof parsed === "object") releasesMap = parsed;
      } catch {
        releasesMap = {};
      }
    }

    if (rows.length === 0) {
      return PORTFOLIO_PROJECTS.map((p, idx) => ({
        ...p,
        id: p.slug,
        published: true,
        sortOrder: idx + 1,
        tagIds: [],
      }));
    }

    return rows.map((row) => {
      const repoKey = (
        row.githubRepoFullName ||
        parseGitHubRepoFullName(row.repoUrl) ||
        ""
      ).toLowerCase();
      return {
        id: row.id,
        slug: row.slug,
        serialCode: row.serialCode,
        name: row.name,
        featured: row.featured,
        published: row.published,
        sortOrder: row.sortOrder,
        category: row.category as ProjectCategory,
        status: row.status as ProjectStatus,
        year: row.year,
        impactScore: row.impactScore,
        stars: row.stars ?? undefined,
        githubRepoFullName: row.githubRepoFullName ?? undefined,
        repoUrl: row.repoUrl ?? undefined,
        liveUrl: row.liveUrl ?? undefined,
        coverImageUrl: row.coverImageUrl ?? undefined,
        releaseInfo: repoKey ? releasesMap[repoKey] : undefined,
        summary: { tr: row.summaryTr, en: row.summaryEn },
        headlineMetric: {
          label: { tr: row.headlineLabelTr, en: row.headlineLabelEn },
          value: row.headlineValue,
        },
        stack: row.tags.map((pt) => pt.tag.name),
        tagIds: row.tags.map((pt) => pt.tagId),
        caseStudy: parseCaseStudy(row.caseStudyJson),
      };
    });
  } catch {
    return PORTFOLIO_PROJECTS.map((p, idx) => ({
      ...p,
      id: p.slug,
      published: true,
      sortOrder: idx + 1,
      tagIds: [],
    }));
  }
}

export async function getPublishedProjectBySlug(
  slug: string
): Promise<PortfolioProjectWithMeta | null> {
  const all = await getPublishedProjects();
  return all.find((p) => p.slug === slug) ?? null;
}

export async function getPatchBayTags(): Promise<TechTagRecord[]> {
  try {
    const rows = await prisma.techTag.findMany({
      where: { showInPatchBay: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        _count: { select: { projects: true } },
      },
    });

    if (rows.length === 0) {
      return STACK_SOCKETS.map((s, idx) => ({
        ...s,
        id: s.code,
        showInPatchBay: true,
        sortOrder: idx + 1,
        projectCount: 0,
      }));
    }

    return rows.map((r) => ({
      id: r.id,
      tag: r.name,
      code: r.code,
      group: r.group as StackGroupKey,
      spec: r.spec,
      showInPatchBay: r.showInPatchBay,
      sortOrder: r.sortOrder,
      projectCount: r._count.projects,
    }));
  } catch {
    return STACK_SOCKETS.map((s, idx) => ({
      ...s,
      id: s.code,
      showInPatchBay: true,
      sortOrder: idx + 1,
      projectCount: 0,
    }));
  }
}

export async function getPublishedServices(): Promise<ServicePackageRecord[]> {
  try {
    const rows = await prisma.servicePackage.findMany({
      where: { published: true },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    });

    if (rows.length === 0) {
      return SERVICE_PACKAGES.map((s, idx) => ({
        ...s,
        dbId: s.id,
        slug: s.id,
        published: true,
        sortOrder: idx + 1,
      }));
    }

    return rows.map((r) => {
      let deliverables: Array<{ tr: string; en: string }> = [];
      try {
        deliverables = JSON.parse(r.deliverablesJson);
      } catch {
        deliverables = [];
      }
      return {
        id: r.slug,
        dbId: r.id,
        slug: r.slug,
        code: r.code,
        name: { tr: r.nameTr, en: r.nameEn },
        tagline: { tr: r.taglineTr, en: r.taglineEn },
        priceGuide: { tr: r.priceGuideTr, en: r.priceGuideEn },
        turnaround: { tr: r.turnaroundTr, en: r.turnaroundEn },
        highlighted: r.highlighted,
        published: r.published,
        sortOrder: r.sortOrder,
        deliverables,
      };
    });
  } catch {
    return SERVICE_PACKAGES.map((s, idx) => ({
      ...s,
      dbId: s.id,
      slug: s.id,
      published: true,
      sortOrder: idx + 1,
    }));
  }
}

export function revalidatePortfolioPaths(slug?: string): void {
  try {
    revalidatePath("/");
    revalidatePath("/llms.txt");
    revalidatePath("/projects/[slug]", "page");
    if (slug) {
      revalidatePath(`/projects/${slug}`);
    }
  } catch {
    // safe no-op outside Next request lifecycle
  }
}

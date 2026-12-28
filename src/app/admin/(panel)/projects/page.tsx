import { prisma } from "@/lib/prisma";
import { AdminProjectsClient } from "@/components/admin/AdminProjectsClient";
import {
  computeNextSyncAt,
  getGitHubAutoSyncConfig,
  getGitHubAutoSyncState,
  getProjectReleasesMap,
} from "@/lib/github-auto-sync";
import { parseGitHubRepoFullName } from "@/lib/github-sync";

export const dynamic = "force-dynamic";

export default async function AdminProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [params, rows, autoSyncConfig, autoSyncState, releasesMap] = await Promise.all([
    searchParams,
    prisma.project.findMany({
      orderBy: [{ sortOrder: "asc" }, { year: "desc" }],
      include: {
        tags: {
          include: { tag: true },
          orderBy: { tag: { sortOrder: "asc" } },
        },
      },
    }),
    getGitHubAutoSyncConfig(),
    getGitHubAutoSyncState(),
    getProjectReleasesMap(),
  ]);

  const projects = rows.map((p) => {
    const repoKey = (
      p.githubRepoFullName ||
      parseGitHubRepoFullName(p.repoUrl) ||
      ""
    ).toLowerCase();
    const rel = repoKey ? releasesMap[repoKey] : undefined;
    return {
      id: p.id,
      slug: p.slug,
      serialCode: p.serialCode,
      name: p.name,
      featured: p.featured,
      published: p.published,
      sortOrder: p.sortOrder,
      category: p.category,
      status: p.status,
      year: p.year,
      stars: p.stars,
      impactScore: p.impactScore,
      githubRepoFullName: p.githubRepoFullName,
      latestReleaseTag: rel?.latestRelease?.tagName ?? null,
      tagNames: p.tags.map((pt) => pt.tag.name),
    };
  });

  const initialTab =
    params.tab === "github"
      ? "github"
      : params.tab === "autosync"
        ? "autosync"
        : "list";

  return (
    <AdminProjectsClient
      initialProjects={projects}
      initialTab={initialTab}
      initialAutoSync={{
        config: autoSyncConfig,
        state: autoSyncState,
        nextRunAt: computeNextSyncAt(autoSyncConfig, autoSyncState),
        capabilities: {
          hasPatToken: Boolean(process.env.GH_TELEMETRY_PAT?.trim()),
          hasCronSecret: Boolean(
            process.env.CRON_SECRET && process.env.CRON_SECRET.trim().length >= 16
          ),
          hasWebhookSecret: Boolean(
            process.env.GITHUB_WEBHOOK_SECRET &&
              process.env.GITHUB_WEBHOOK_SECRET.trim().length >= 16
          ),
        },
      }}
    />
  );
}

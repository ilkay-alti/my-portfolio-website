import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { fetchGitHubRepositories } from "@/lib/github-sync";
import { getGitHubAutoSyncConfig, isRepoIgnored } from "@/lib/github-auto-sync";
import { prisma } from "@/lib/prisma";
import { getSiteProfile } from "@/lib/portfolio-data";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const profile = await getSiteProfile();
  const token = (auth.session.accessToken || process.env.GH_TELEMETRY_PAT || "").trim();
  const username = profile.githubUsername || auth.session.login;

  try {
    const [repos, existingProjects, autoSyncConfig] = await Promise.all([
      fetchGitHubRepositories(token || undefined, username),
      prisma.project.findMany({
        select: { id: true, slug: true, githubRepoFullName: true, repoUrl: true },
      }),
      getGitHubAutoSyncConfig(),
    ]);

    const importedByFullName = new Map<string, { id: string; slug: string }>();
    const importedByUrl = new Map<string, { id: string; slug: string }>();
    for (const p of existingProjects) {
      if (p.githubRepoFullName) {
        importedByFullName.set(p.githubRepoFullName.toLowerCase(), { id: p.id, slug: p.slug });
      }
      if (p.repoUrl) {
        importedByUrl.set(p.repoUrl.toLowerCase(), { id: p.id, slug: p.slug });
      }
    }

    const enriched = repos.map((repo) => {
      const match =
        importedByFullName.get(repo.fullName.toLowerCase()) ||
        importedByUrl.get(repo.htmlUrl.toLowerCase()) ||
        null;
      return {
        ...repo,
        importedProjectId: match?.id ?? null,
        importedSlug: match?.slug ?? null,
        isIgnored: isRepoIgnored(repo, autoSyncConfig.ignoredRepos),
      };
    });

    return NextResponse.json({ repos: enriched });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "GitHub repoları alınamadı." },
      { status: 502 }
    );
  }
}

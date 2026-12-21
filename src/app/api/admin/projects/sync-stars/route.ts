import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { fetchGitHubRepositories } from "@/lib/github-sync";
import { prisma } from "@/lib/prisma";
import { getSiteProfile, revalidatePortfolioPaths } from "@/lib/portfolio-data";

export async function POST() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const profile = await getSiteProfile();
  const token = auth.session.accessToken || process.env.GH_TELEMETRY_PAT || "";
  const username = profile.githubUsername || auth.session.login;

  if (!token) {
    return NextResponse.json({ error: "GitHub token bulunamadı." }, { status: 400 });
  }

  try {
    const [repos, projects] = await Promise.all([
      fetchGitHubRepositories(token, username),
      prisma.project.findMany(),
    ]);

    const repoByFullName = new Map(repos.map((r) => [r.fullName.toLowerCase(), r]));
    const repoByUrl = new Map(repos.map((r) => [r.htmlUrl.toLowerCase(), r]));

    let updatedCount = 0;
    for (const p of projects) {
      const match =
        (p.githubRepoFullName && repoByFullName.get(p.githubRepoFullName.toLowerCase())) ||
        (p.repoUrl && repoByUrl.get(p.repoUrl.toLowerCase()));
      if (!match) continue;

      await prisma.project.update({
        where: { id: p.id },
        data: {
          stars: match.stars,
          impactScore: Math.max(p.impactScore, match.stars),
          githubRepoFullName: match.fullName,
        },
      });
      updatedCount++;
    }

    revalidatePortfolioPaths();
    return NextResponse.json({ ok: true, updatedCount });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Yıldız senkronizasyonu başarısız." },
      { status: 502 }
    );
  }
}

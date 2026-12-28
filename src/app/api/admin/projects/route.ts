import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminProjectSchema } from "@/lib/admin-schemas";
import { parseGitHubRepoFullName } from "@/lib/github-sync";
import { revalidatePortfolioPaths } from "@/lib/portfolio-data";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const projects = await prisma.project.findMany({
    orderBy: [{ sortOrder: "asc" }, { year: "desc" }, { createdAt: "desc" }],
    include: {
      tags: {
        include: { tag: true },
        orderBy: { tag: { sortOrder: "asc" } },
      },
    },
  });

  return NextResponse.json({
    projects: projects.map((p) => ({
      ...p,
      tagIds: p.tags.map((pt) => pt.tagId),
      tagNames: p.tags.map((pt) => pt.tag.name),
      caseStudy: JSON.parse(p.caseStudyJson),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON verisi." }, { status: 400 });
  }

  const parsed = adminProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 400 }
    );
  }

  const data = parsed.data;

  try {
    const created = await prisma.project.create({
      data: {
        slug: data.slug,
        serialCode: data.serialCode,
        name: data.name,
        featured: data.featured,
        published: data.published,
        sortOrder: data.sortOrder,
        category: data.category,
        status: data.status,
        year: data.year,
        impactScore: data.impactScore,
        stars: data.stars ?? null,
        githubRepoFullName:
          data.githubRepoFullName || parseGitHubRepoFullName(data.repoUrl) || null,
        repoUrl: data.repoUrl || null,
        liveUrl: data.liveUrl || null,
        coverImageUrl: data.coverImageUrl || null,
        summaryTr: data.summaryTr,
        summaryEn: data.summaryEn,
        headlineLabelTr: data.headlineLabelTr,
        headlineLabelEn: data.headlineLabelEn,
        headlineValue: data.headlineValue,
        caseStudyJson: JSON.stringify(data.caseStudy),
        tags: {
          create: Array.from(new Set(data.tagIds)).map((tagId) => ({ tagId })),
        },
      },
      include: { tags: { include: { tag: true } } },
    });

    revalidatePortfolioPaths(created.slug);
    return NextResponse.json({ ok: true, project: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Proje oluşturulamadı.";
    const conflict = msg.includes("Unique constraint") ? 409 : 500;
    return NextResponse.json(
      {
        error:
          conflict === 409
            ? "Bu slug veya GitHub repo zaten kayıtlı."
            : "Proje kaydedilirken sunucu hatası oluştu.",
      },
      { status: conflict }
    );
  }
}

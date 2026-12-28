import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminProjectSchema } from "@/lib/admin-schemas";
import { addIgnoredGitHubRepo } from "@/lib/github-auto-sync";
import { parseGitHubRepoFullName } from "@/lib/github-sync";
import { revalidatePortfolioPaths } from "@/lib/portfolio-data";

const quickPatchSchema = z.object({
  featured: z.boolean().optional(),
  published: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: { tags: { include: { tag: true } } },
  });

  if (!project) {
    return NextResponse.json({ error: "Proje bulunamadı." }, { status: 404 });
  }

  return NextResponse.json({
    project: {
      ...project,
      tagIds: project.tags.map((pt) => pt.tagId),
      caseStudy: JSON.parse(project.caseStudyJson),
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON verisi." }, { status: 400 });
  }

  // Support fast toggle updates (featured / published / sortOrder) without sending full payload
  if (body._quick === true) {
    const parsed = quickPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Geçersiz hızlı güncelleme." }, { status: 400 });
    }
    const updated = await prisma.project.update({
      where: { id },
      data: parsed.data,
    });
    revalidatePortfolioPaths(updated.slug);
    return NextResponse.json({ ok: true, project: updated });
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
    const updated = await prisma.$transaction(async (tx) => {
      await tx.projectTag.deleteMany({ where: { projectId: id } });
      return tx.project.update({
        where: { id },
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
      });
    });

    revalidatePortfolioPaths(updated.slug);
    return NextResponse.json({ ok: true, project: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    const status = msg.includes("Unique constraint") ? 409 : 500;
    return NextResponse.json(
      {
        error:
          status === 409
            ? "Bu slug başka bir projede kullanılıyor."
            : "Proje güncellenemedi.",
      },
      { status }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const ignoreRepo = new URL(req.url).searchParams.get("ignoreRepo") === "1";

  try {
    const deleted = await prisma.project.delete({ where: { id } });
    let ignoredRepo: string | null = null;
    if (ignoreRepo && deleted.githubRepoFullName) {
      await addIgnoredGitHubRepo(deleted.githubRepoFullName);
      ignoredRepo = deleted.githubRepoFullName;
    }
    revalidatePortfolioPaths(deleted.slug);
    return NextResponse.json({ ok: true, deletedId: id, ignoredRepo });
  } catch {
    return NextResponse.json({ error: "Proje silinemedi veya bulunamadı." }, { status: 404 });
  }
}

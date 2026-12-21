import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePortfolioPaths } from "@/lib/portfolio-data";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const [tags, projects, services, inquiries, settings] = await Promise.all([
    prisma.techTag.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.project.findMany({
      orderBy: { sortOrder: "asc" },
      include: { tags: { include: { tag: { select: { name: true } } } } },
    }),
    prisma.servicePackage.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.quoteInquiry.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.siteSetting.findMany(),
  ]);

  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    exportedBy: auth.session.login,
    tags,
    projects: projects.map((p) => ({
      ...p,
      tagNames: p.tags.map((pt) => pt.tag.name),
      tags: undefined,
    })),
    services,
    inquiries,
    settings,
  };

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(payload, null, 2) + "\n", {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="matrixfolio-backup-${stamp}.json"`,
    },
  });
}

const backupSchema = z.object({
  schemaVersion: z.number().int(),
  tags: z.array(
    z.object({
      name: z.string().min(1),
      code: z.string().min(1),
      group: z.string().min(1),
      spec: z.string().default(""),
      showInPatchBay: z.boolean().default(true),
      sortOrder: z.number().int().default(0),
    })
  ),
  projects: z.array(
    z.object({
      slug: z.string().min(1),
      serialCode: z.string().min(1),
      name: z.string().min(1),
      featured: z.boolean().default(false),
      published: z.boolean().default(true),
      sortOrder: z.number().int().default(0),
      category: z.string().min(1),
      status: z.string().default("PROD"),
      year: z.number().int(),
      impactScore: z.number().int().default(0),
      stars: z.number().int().nullable().optional(),
      githubRepoFullName: z.string().nullable().optional(),
      repoUrl: z.string().nullable().optional(),
      liveUrl: z.string().nullable().optional(),
      coverImageUrl: z.string().nullable().optional(),
      summaryTr: z.string(),
      summaryEn: z.string(),
      headlineLabelTr: z.string(),
      headlineLabelEn: z.string(),
      headlineValue: z.string(),
      caseStudyJson: z.string(),
      tagNames: z.array(z.string()).default([]),
    })
  ),
  services: z
    .array(
      z.object({
        slug: z.string().min(1),
        code: z.string().min(1),
        nameTr: z.string(),
        nameEn: z.string(),
        taglineTr: z.string(),
        taglineEn: z.string(),
        priceGuideTr: z.string(),
        priceGuideEn: z.string(),
        turnaroundTr: z.string(),
        turnaroundEn: z.string(),
        highlighted: z.boolean().default(false),
        published: z.boolean().default(true),
        sortOrder: z.number().int().default(0),
        deliverablesJson: z.string(),
      })
    )
    .default([]),
  settings: z
    .array(
      z.object({
        key: z.string().min(1),
        valueJson: z.string(),
      })
    )
    .default([]),
});

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON yedek dosyası." }, { status: 400 });
  }

  const parsed = backupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: `Yedek şeması doğrulanamadı: ${parsed.error.issues[0]?.message ?? ""}` },
      { status: 400 }
    );
  }

  const data = parsed.data;

  await prisma.$transaction(async (tx) => {
    await tx.projectTag.deleteMany();
    await tx.project.deleteMany();
    await tx.techTag.deleteMany();
    await tx.servicePackage.deleteMany();

    const tagIdByName = new Map<string, string>();
    for (const t of data.tags) {
      const created = await tx.techTag.create({ data: t });
      tagIdByName.set(created.name, created.id);
    }

    for (const p of data.projects) {
      const { tagNames, ...fields } = p;
      await tx.project.create({
        data: {
          ...fields,
          tags: {
            create: tagNames
              .map((name) => tagIdByName.get(name))
              .filter((id): id is string => Boolean(id))
              .map((tagId) => ({ tagId })),
          },
        },
      });
    }

    for (const s of data.services) {
      await tx.servicePackage.create({ data: s });
    }

    for (const st of data.settings) {
      await tx.siteSetting.upsert({
        where: { key: st.key },
        update: { valueJson: st.valueJson },
        create: st,
      });
    }
  });

  revalidatePortfolioPaths();
  return NextResponse.json({
    ok: true,
    restored: {
      tags: data.tags.length,
      projects: data.projects.length,
      services: data.services.length,
      settings: data.settings.length,
    },
  });
}

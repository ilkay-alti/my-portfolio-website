import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminTagSchema } from "@/lib/admin-schemas";
import { revalidatePortfolioPaths } from "@/lib/portfolio-data";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const tags = await prisma.techTag.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      projects: {
        include: {
          project: { select: { id: true, slug: true, serialCode: true, name: true } },
        },
      },
    },
  });

  return NextResponse.json({
    tags: tags.map((t) => ({
      id: t.id,
      name: t.name,
      code: t.code,
      group: t.group,
      spec: t.spec,
      showInPatchBay: t.showInPatchBay,
      sortOrder: t.sortOrder,
      linkedProjects: t.projects.map((pt) => pt.project),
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

  const parsed = adminTagSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 400 }
    );
  }

  try {
    const tag = await prisma.techTag.create({ data: parsed.data });
    revalidatePortfolioPaths();
    return NextResponse.json({ ok: true, tag }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    const status = msg.includes("Unique constraint") ? 409 : 500;
    return NextResponse.json(
      { error: status === 409 ? "Bu tag adı zaten mevcut." : "Tag eklenemedi." },
      { status }
    );
  }
}

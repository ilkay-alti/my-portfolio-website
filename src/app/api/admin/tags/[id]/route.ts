import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminTagSchema } from "@/lib/admin-schemas";
import { revalidatePortfolioPaths } from "@/lib/portfolio-data";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON verisi." }, { status: 400 });
  }

  const parsed = adminTagSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 400 }
    );
  }

  try {
    const tag = await prisma.techTag.update({
      where: { id },
      data: parsed.data,
    });
    revalidatePortfolioPaths();
    return NextResponse.json({ ok: true, tag });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    const status = msg.includes("Unique constraint") ? 409 : 404;
    return NextResponse.json(
      { error: status === 409 ? "Bu tag adı zaten mevcut." : "Tag güncellenemedi." },
      { status }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  try {
    await prisma.techTag.delete({ where: { id } });
    revalidatePortfolioPaths();
    return NextResponse.json({ ok: true, deletedId: id });
  } catch {
    return NextResponse.json({ error: "Tag silinemedi veya bulunamadı." }, { status: 404 });
  }
}

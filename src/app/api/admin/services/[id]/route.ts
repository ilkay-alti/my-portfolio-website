import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminServiceSchema } from "@/lib/admin-schemas";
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

  const parsed = adminServiceSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 400 }
    );
  }

  const { deliverables, ...rest } = parsed.data;
  try {
    const updated = await prisma.servicePackage.update({
      where: { id },
      data: {
        ...rest,
        ...(deliverables ? { deliverablesJson: JSON.stringify(deliverables) } : {}),
      },
    });
    revalidatePortfolioPaths();
    return NextResponse.json({ ok: true, service: updated });
  } catch {
    return NextResponse.json({ error: "Paket güncellenemedi." }, { status: 404 });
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
    await prisma.servicePackage.delete({ where: { id } });
    revalidatePortfolioPaths();
    return NextResponse.json({ ok: true, deletedId: id });
  } catch {
    return NextResponse.json({ error: "Paket silinemedi." }, { status: 404 });
  }
}

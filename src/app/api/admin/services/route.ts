import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminServiceSchema } from "@/lib/admin-schemas";
import { revalidatePortfolioPaths } from "@/lib/portfolio-data";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const rows = await prisma.servicePackage.findMany({
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
  });

  return NextResponse.json({
    services: rows.map((r) => ({
      ...r,
      deliverables: JSON.parse(r.deliverablesJson),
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

  const parsed = adminServiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 400 }
    );
  }

  const { deliverables, ...fields } = parsed.data;
  try {
    const created = await prisma.servicePackage.create({
      data: {
        ...fields,
        deliverablesJson: JSON.stringify(deliverables),
      },
    });
    revalidatePortfolioPaths();
    return NextResponse.json({ ok: true, service: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    return NextResponse.json(
      { error: msg.includes("Unique constraint") ? "Bu paket slug'ı zaten kayıtlı." : "Paket eklenemedi." },
      { status: msg.includes("Unique constraint") ? 409 : 500 }
    );
  }
}

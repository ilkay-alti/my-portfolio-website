import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminSiteProfileSchema } from "@/lib/admin-schemas";
import { getSiteProfile, revalidatePortfolioPaths } from "@/lib/portfolio-data";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const profile = await getSiteProfile();
  return NextResponse.json({ profile });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON verisi." }, { status: 400 });
  }

  const parsed = adminSiteProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 400 }
    );
  }

  await prisma.siteSetting.upsert({
    where: { key: "profile" },
    update: { valueJson: JSON.stringify(parsed.data) },
    create: { key: "profile", valueJson: JSON.stringify(parsed.data) },
  });

  revalidatePortfolioPaths();
  return NextResponse.json({ ok: true, profile: parsed.data });
}

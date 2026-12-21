import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const timestamp = new Date().toISOString();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      { ok: true, status: "SYS.OK", db: "connected", timestamp },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch {
    return NextResponse.json(
      { ok: false, status: "DB_ERROR", db: "disconnected", timestamp },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

function detectImageExtension(buf: Buffer): string | null {
  // PNG
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "png";
  }
  // JPEG
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpg";
  }
  // WebP (RIFF....WEBP)
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  // GIF
  if (buf.length >= 6 && buf.subarray(0, 4).toString("ascii") === "GIF8") {
    return "gif";
  }
  return null;
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const formData = await request.formData();
  const kind = String(formData.get("kind") || "project");
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Dosya bulunamadı." }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const buf = Buffer.from(arrayBuffer);

  if (kind === "resume") {
    if (buf.length === 0 || buf.length > MAX_PDF_BYTES) {
      return NextResponse.json(
        { error: "PDF dosyası 10 MB sınırını aşmamalıdır." },
        { status: 400 }
      );
    }
    if (buf.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return NextResponse.json(
        { error: "Geçersiz dosya formatı — yalnızca gerçek PDF yüklenebilir." },
        { status: 400 }
      );
    }

    const dir = path.join(process.cwd(), "public", "uploads");
    fs.mkdirSync(dir, { recursive: true });
    const filename = `resume-${Date.now()}.pdf`;
    fs.writeFileSync(path.join(dir, filename), buf);

    return NextResponse.json({
      ok: true,
      url: `/uploads/${filename}`,
      size: buf.length,
    });
  }

  // Project cover / architecture screenshot upload
  if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Görsel dosyası 5 MB sınırını aşmamalıdır." },
      { status: 400 }
    );
  }

  const ext = detectImageExtension(buf);
  if (!ext) {
    return NextResponse.json(
      { error: "Desteklenmeyen görsel formatı (PNG, JPG, WebP veya GIF yükleyin)." },
      { status: 400 }
    );
  }

  const dir = path.join(process.cwd(), "public", "uploads", "projects");
  fs.mkdirSync(dir, { recursive: true });
  const hash = crypto.randomBytes(6).toString("hex");
  const filename = `proj-${Date.now()}-${hash}.${ext}`;
  fs.writeFileSync(path.join(dir, filename), buf);

  return NextResponse.json({
    ok: true,
    url: `/uploads/projects/${filename}`,
    size: buf.length,
  });
}

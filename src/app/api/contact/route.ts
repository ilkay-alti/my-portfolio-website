import { NextResponse } from "next/server";
import { contactPayloadSchema } from "@/lib/contact-schema";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = contactPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message || "Validation failed",
        issues: parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Honeypot triggered: silently drop without storing
  if (data.website && data.website.length > 0) {
    return NextResponse.json({ ok: true, dispatchId: "MF-DROP" }, { status: 200 });
  }

  const dispatchId = `MF-${Date.now().toString(36).toUpperCase()}`;

  // Persist to SQLite QuoteInquiry CRM inbox
  try {
    await prisma.quoteInquiry.create({
      data: {
        dispatchId,
        name: data.name,
        email: data.email,
        packageId: data.packageId || "custom",
        budget: data.budget || "",
        message: data.message,
        locale: data.locale || "tr",
        status: "NEW",
      },
    });
  } catch (err) {
    console.error("[MatrixFolio inquiry DB save error]", err);
  }

  // Optional webhook dispatch (Slack / Discord / Resend relay)
  const webhookUrl = process.env.CONTACT_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dispatchId,
          ...data,
          receivedAt: new Date().toISOString(),
        }),
      });
    } catch (err) {
      console.error("[MatrixFolio contact webhook error]", err);
    }
  }

  return NextResponse.json(
    {
      ok: true,
      dispatchId,
    },
    { status: 200 }
  );
}

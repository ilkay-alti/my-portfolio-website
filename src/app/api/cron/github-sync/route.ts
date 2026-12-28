import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  computeNextSyncAt,
  getGitHubAutoSyncConfig,
  getGitHubAutoSyncState,
  isSyncDue,
  runGitHubAutoSync,
  type AutoSyncTrigger,
} from "@/lib/github-auto-sync";

export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getConfiguredCronSecret(): string | null {
  const secret = (process.env.CRON_SECRET || "").trim();
  return secret.length >= 16 ? secret : null;
}

function getConfiguredWebhookSecret(): string | null {
  const secret = (process.env.GITHUB_WEBHOOK_SECRET || "").trim();
  return secret.length >= 16 ? secret : null;
}

function verifyCronSecret(request: Request, cronSecret: string): boolean {
  const authHeader = request.headers.get("authorization") || "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const xCron = (request.headers.get("x-cron-secret") || "").trim();
  const provided = bearer || xCron;
  if (!provided) return false;
  return safeEqual(provided, cronSecret);
}

function verifyGitHubWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret: string
): boolean {
  const trimmed = signatureHeader.trim();
  if (!trimmed.startsWith("sha256=")) return false;
  const expected = `sha256=${crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody, "utf8")
    .digest("hex")}`;
  return safeEqual(trimmed, expected);
}

async function handleSyncExecution(
  request: Request,
  trigger: AutoSyncTrigger
): Promise<NextResponse> {
  const url = new URL(request.url);
  const respectSchedule = url.searchParams.get("respectSchedule") === "1";

  if (respectSchedule) {
    const [config, state] = await Promise.all([
      getGitHubAutoSyncConfig(),
      getGitHubAutoSyncState(),
    ]);
    if (!isSyncDue(config, state)) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "not_due",
        nextRunAt: computeNextSyncAt(config, state),
      });
    }
  }

  const entry = await runGitHubAutoSync({ trigger });
  if (entry.status === "ERROR") {
    return NextResponse.json(
      { ok: false, error: entry.errorMessage, entry },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, entry });
}

export async function GET(request: Request) {
  const cronSecret = getConfiguredCronSecret();
  if (!cronSecret) {
    return NextResponse.json(
      { error: "Cron/Webhook secret not configured." },
      { status: 503 }
    );
  }
  if (!verifyCronSecret(request, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return handleSyncExecution(request, "CRON_API");
}

export async function POST(request: Request) {
  const cronSecret = getConfiguredCronSecret();
  const webhookSecret = getConfiguredWebhookSecret();

  if (!cronSecret && !webhookSecret) {
    return NextResponse.json(
      { error: "Cron/Webhook secret not configured." },
      { status: 503 }
    );
  }

  // Method 1: Bearer / x-cron-secret
  if (cronSecret && verifyCronSecret(request, cronSecret)) {
    return handleSyncExecution(request, "CRON_API");
  }

  // Method 2: GitHub Webhook HMAC-SHA256
  const sigHeader = request.headers.get("x-hub-signature-256") || "";
  if (webhookSecret && sigHeader) {
    const rawBody = await request.text();
    if (!verifyGitHubWebhookSignature(rawBody, sigHeader, webhookSecret)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const ghEvent = (request.headers.get("x-github-event") || "").toLowerCase();
    if (ghEvent === "ping") {
      return NextResponse.json({ ok: true, pong: true });
    }
    return handleSyncExecution(request, "WEBHOOK");
  }

  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

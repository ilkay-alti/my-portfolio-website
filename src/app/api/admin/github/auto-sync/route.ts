import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { adminAutoSyncConfigSchema } from "@/lib/admin-schemas";
import {
  addIgnoredGitHubRepo,
  computeNextSyncAt,
  getGitHubAutoSyncConfig,
  getGitHubAutoSyncState,
  removeIgnoredGitHubRepo,
  runGitHubAutoSync,
  saveGitHubAutoSyncConfig,
} from "@/lib/github-auto-sync";

export const dynamic = "force-dynamic";

function getCapabilities() {
  return {
    hasPatToken: Boolean(process.env.GH_TELEMETRY_PAT?.trim()),
    hasCronSecret: Boolean(
      process.env.CRON_SECRET && process.env.CRON_SECRET.trim().length >= 16
    ),
    hasWebhookSecret: Boolean(
      process.env.GITHUB_WEBHOOK_SECRET &&
        process.env.GITHUB_WEBHOOK_SECRET.trim().length >= 16
    ),
    hasSyncWebhookUrl: Boolean(process.env.SYNC_WEBHOOK_URL?.trim()),
  };
}

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const [config, state] = await Promise.all([
    getGitHubAutoSyncConfig(),
    getGitHubAutoSyncState(),
  ]);

  return NextResponse.json({
    config,
    state,
    nextRunAt: computeNextSyncAt(config, state),
    capabilities: getCapabilities(),
  });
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

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;

  // Quick 1-click ignore / unignore operations from Admin repo list
  if (typeof record.addIgnoredRepo === "string" && record.addIgnoredRepo.trim()) {
    const config = await addIgnoredGitHubRepo(record.addIgnoredRepo);
    const state = await getGitHubAutoSyncState();
    return NextResponse.json({
      ok: true,
      config,
      nextRunAt: computeNextSyncAt(config, state),
    });
  }

  if (typeof record.removeIgnoredRepo === "string" && record.removeIgnoredRepo.trim()) {
    const config = await removeIgnoredGitHubRepo(record.removeIgnoredRepo);
    const state = await getGitHubAutoSyncState();
    return NextResponse.json({
      ok: true,
      config,
      nextRunAt: computeNextSyncAt(config, state),
    });
  }

  const current = await getGitHubAutoSyncConfig();
  const partialParsed = adminAutoSyncConfigSchema.partial().safeParse(record);
  if (!partialParsed.success) {
    return NextResponse.json(
      { error: partialParsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 400 }
    );
  }

  const mergedCandidate = { ...current, ...partialParsed.data };
  const fullParsed = adminAutoSyncConfigSchema.safeParse(mergedCandidate);
  if (!fullParsed.success) {
    return NextResponse.json(
      { error: fullParsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 400 }
    );
  }

  const [config, state] = await Promise.all([
    saveGitHubAutoSyncConfig(fullParsed.data),
    getGitHubAutoSyncState(),
  ]);

  return NextResponse.json({
    ok: true,
    config,
    nextRunAt: computeNextSyncAt(config, state),
  });
}

export async function POST() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const entry = await runGitHubAutoSync({
    trigger: "MANUAL",
    tokenOverride: auth.session.accessToken,
  });
  const [config, state] = await Promise.all([
    getGitHubAutoSyncConfig(),
    getGitHubAutoSyncState(),
  ]);

  if (entry.status === "ERROR") {
    return NextResponse.json(
      {
        ok: false,
        error: entry.errorMessage || "GitHub otomatik senkronizasyonu başarısız oldu.",
        entry,
        state,
        nextRunAt: computeNextSyncAt(config, state),
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    entry,
    state,
    nextRunAt: computeNextSyncAt(config, state),
  });
}

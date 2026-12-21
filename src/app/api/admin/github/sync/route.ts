import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { syncGitHubTelemetryNow } from "@/lib/github-sync";
import { getSiteProfile, revalidatePortfolioPaths } from "@/lib/portfolio-data";

export async function POST() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const profile = await getSiteProfile();
  const token = auth.session.accessToken || process.env.GH_TELEMETRY_PAT || "";
  const username = profile.githubUsername || auth.session.login;

  if (!token) {
    return NextResponse.json(
      { error: "GitHub erişim belirteci bulunamadı. Yeniden giriş yapın veya GH_TELEMETRY_PAT tanımlayın." },
      { status: 400 }
    );
  }

  try {
    const telemetry = await syncGitHubTelemetryNow(token, username);
    revalidatePortfolioPaths();
    return NextResponse.json({
      ok: true,
      username: telemetry.username,
      generatedAt: telemetry.generatedAt,
      summary: telemetry.summary,
      pinnedCount: telemetry.pinnedRepos.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "GitHub senkronizasyonu başarısız oldu." },
      { status: 502 }
    );
  }
}

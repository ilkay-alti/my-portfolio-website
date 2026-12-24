import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { getAdminSession, getOAuthConfigStatus } from "@/lib/auth";
import { GitHubIcon } from "@/components/icons/BrandIcons";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
  oauth_not_configured:
    "GitHub OAuth ortam değişkenleri (.env) henüz tamamlanmamış. Aşağıdaki kurulum adımlarını takip edin.",
  invalid_state: "Güvenlik durumu (CSRF state) doğrulanamadı. Lütfen tekrar giriş yapın.",
  token_exchange_failed: "GitHub erişim belirteci alınamadı. Client ID / Secret değerlerini kontrol edin.",
  no_access_token: "GitHub OAuth token döndürmedi.",
  profile_fetch_failed: "GitHub kullanıcı profili doğrulanamadı.",
  forbidden_user:
    "Yetkisiz GitHub hesabı! Yalnızca tanımlı yönetici GitHub kullanıcısı giriş yapabilir.",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; attempted?: string }>;
}) {
  const session = await getAdminSession();
  if (session) {
    redirect("/admin");
  }

  const params = await searchParams;
  const oauth = getOAuthConfigStatus();
  const errorText = params.error ? ERROR_MESSAGES[params.error] || "Giriş hatası oluştu." : null;

  return (
    <div className="mx-auto flex min-h-[72vh] max-w-xl flex-col justify-center py-8">
      <div className="bento-panel corner-mark p-6 sm:p-8">
        <div
          className="flex items-center justify-between border-b pb-4"
          style={{ borderColor: "var(--border)" }}
        >
          <span className="channel-tag flex items-center gap-2">
            <Lock className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
            {"ADMIN.00 // GITHUB OAUTH GATE"}
          </span>
          <Link href="/" className="mech-btn h-7 px-2.5 text-[10px]">
            <ArrowLeft className="h-3 w-3" />
            <span>PORTFÖYE DÖN</span>
          </Link>
        </div>

        <h1 className="mt-5 text-2xl font-bold tracking-tight">
          MatrixFolio Kontrol Paneli
        </h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Bu panel yalnızca yetkili GitHub hesabı (
          <code className="font-mono font-semibold" style={{ color: "var(--signal)" }}>
            @{oauth.adminLogin}
          </code>
          ) ile OAuth 2.0 üzerinden oturum açabilir.
        </p>

        {errorText && (
          <div
            className="mt-4 flex items-start gap-2.5 border p-3 font-mono text-xs"
            style={{
              borderColor: "var(--status-danger-border)",
              backgroundColor: "var(--status-danger-bg)",
              color: "var(--status-danger)",
            }}
            role="alert"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p>{errorText}</p>
              {params.attempted && (
                <p className="mt-1 opacity-80">Denenen hesap: @{params.attempted}</p>
              )}
            </div>
          </div>
        )}

        {oauth.configured ? (
          <div className="mt-6">
            <a
              href="/api/auth/github"
              className="mech-btn mech-btn-signal h-11 w-full text-xs"
            >
              <GitHubIcon className="h-4 w-4" />
              <span>GitHub ile Giriş Yap (@{oauth.adminLogin})</span>
            </a>
            <div
              className="mt-3 flex items-center justify-center gap-1.5 font-mono text-[10px]"
              style={{ color: "var(--text-muted)" }}
            >
              <ShieldCheck className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
              <span>HttpOnly HMAC-SHA256 Oturum · AES-256-GCM Şifreli Token</span>
            </div>
          </div>
        ) : (
          <div
            className="bento-inset mt-6 space-y-3 overflow-hidden p-4 font-mono text-xs break-words"
            style={{ color: "var(--text-muted)" }}
          >
            <div className="font-bold" style={{ color: "var(--signal)" }}>
              GİTHUB OAUTH KURULUMU GEREKLİ
            </div>
            <p className="leading-relaxed">
              Eksik ortam değişkenleri:{" "}
              <span className="break-all" style={{ color: "var(--text)" }}>
                {oauth.missing.join(", ")}
              </span>
            </p>
            <ol className="list-decimal space-y-1.5 pl-4 leading-relaxed">
              <li>
                GitHub → <strong>Settings → Developer settings → OAuth Apps → New OAuth App</strong>
              </li>
              <li>
                Homepage URL:{" "}
                <code className="break-all" style={{ color: "var(--text)" }}>
                  {oauth.siteUrl}
                </code>
              </li>
              <li>
                Authorization callback URL:{" "}
                <code className="break-all" style={{ color: "var(--signal)" }}>
                  {oauth.callbackUrl}
                </code>
              </li>
              <li>
                Aldığınız <code>Client ID</code> ve <code>Client Secret</code> değerlerini{" "}
                <code>.env</code> dosyasına yazıp sunucuyu yeniden başlatın.
              </li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertOctagon, ArrowLeft, RefreshCw } from "lucide-react";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[ILKAY.DEV runtime error]", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[68vh] max-w-2xl flex-col justify-center py-8">
      <div className="bento-panel corner-mark p-6 sm:p-8">
        <div
          className="flex items-center justify-between border-b pb-3"
          style={{ borderColor: "var(--border)" }}
        >
          <span className="channel-tag flex items-center gap-2">
            <AlertOctagon className="h-3.5 w-3.5" style={{ color: "var(--status-danger)" }} />
            <span>{"ERR.500 // SİSTEM HATASI"}</span>
          </span>
          {error.digest && (
            <span
              className="border px-2 py-0.5 font-mono text-[10px]"
              style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
            >
              ID {error.digest}
            </span>
          )}
        </div>

        <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">
          Beklenmeyen bir çalışma zamanı hatası oluştu.
        </h1>
        <p
          className="mt-2 text-sm leading-relaxed"
          style={{ color: "var(--text-muted)" }}
        >
          Geçici bir bağlantı veya veritabanı kesintisi yaşanmış olabilir.
          İşlemi yeniden deneyebilir ya da ana sayfaya dönebilirsiniz.
        </p>

        <div
          className="mt-6 flex flex-wrap items-center gap-2.5 border-t pt-5"
          style={{ borderColor: "var(--border)" }}
        >
          <button
            type="button"
            onClick={reset}
            className="mech-btn mech-btn-signal h-9 px-4"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>TEKRAR DENE</span>
          </button>
          <Link href="/" className="mech-btn h-9 px-4">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>ANA SAYFAYA DÖN</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { ArrowLeft, Compass, TriangleAlert } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[68vh] max-w-2xl flex-col justify-center py-8">
      <div className="bento-panel corner-mark p-6 sm:p-8">
        <div
          className="flex items-center justify-between border-b pb-3"
          style={{ borderColor: "var(--border)" }}
        >
          <span className="channel-tag flex items-center gap-2">
            <TriangleAlert className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
            <span>{"ERR.404 // SİNYAL KAYBI"}</span>
          </span>
          <span
            className="border px-2 py-0.5 font-mono text-[10px]"
            style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
          >
            NO ROUTE
          </span>
        </div>

        <h1 className="mt-5 font-mono text-4xl font-bold tracking-tight sm:text-5xl">
          404
        </h1>
        <p className="mt-2 text-lg font-semibold">
          Aradığınız modül veya sayfa bulunamadı.
        </p>
        <p
          className="mt-2 text-sm leading-relaxed"
          style={{ color: "var(--text-muted)" }}
        >
          Bağlantı taşınmış, silinmiş veya yayından kaldırılmış olabilir. Ana
          konsola dönerek proje dizinini ve vaka analizlerini inceleyebilirsiniz.
        </p>

        <div
          className="mt-6 flex flex-wrap items-center gap-2.5 border-t pt-5"
          style={{ borderColor: "var(--border)" }}
        >
          <Link href="/" className="mech-btn mech-btn-signal h-9 px-4">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>ANA SAYFAYA DÖN</span>
          </Link>
          <Link href="/#ch-04" className="mech-btn h-9 px-4">
            <Compass className="h-3.5 w-3.5" />
            <span>PROJELERE GİT</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

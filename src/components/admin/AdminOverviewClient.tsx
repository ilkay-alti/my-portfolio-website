"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  Download,
  FolderPlus,
  GitBranch,
  RefreshCw,
  Tags,
  Briefcase,
  Inbox,
} from "lucide-react";
import { toast } from "sonner";
import type { GitHubTelemetry } from "@/lib/telemetry";

interface AdminOverviewClientProps {
  stats: {
    totalProjects: number;
    publishedProjects: number;
    featuredProjects: number;
    totalTags: number;
    totalServices: number;
    newInquiries: number;
    totalInquiries: number;
  };
  githubUsername: string;
  initialTelemetry: GitHubTelemetry;
  autoSyncSummary?: {
    enabled: boolean;
    intervalHours: number;
    dailyHourTr: number;
    lastRunAt: string | null;
    lastStatus: string | null;
    nextRunAt: string | null;
    lastCreatedCount: number;
  };
  recentInquiries: Array<{
    id: string;
    dispatchId: string;
    name: string;
    email: string;
    packageId: string;
    status: string;
    createdAt: string;
  }>;
}

export function AdminOverviewClient({
  stats,
  githubUsername,
  initialTelemetry,
  autoSyncSummary,
  recentInquiries,
}: AdminOverviewClientProps) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [runningFullSync, setRunningFullSync] = useState(false);
  const [telemetry, setTelemetry] = useState({
    source: initialTelemetry.source,
    username: initialTelemetry.username,
    generatedAt: initialTelemetry.generatedAt,
    summary: initialTelemetry.summary,
  });

  async function handleGitHubSync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/github/sync", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "GitHub senkronizasyonu başarısız.");
      } else {
        setTelemetry({
          source: "github-graphql",
          username: json.username,
          generatedAt: json.generatedAt,
          summary: json.summary,
        });
        toast.success(
          `GITHUB SENKRON TAMAM // @${json.username} · ${json.summary.totalContributions} katkı, ${json.summary.totalReviews} review`
        );
      }
    } catch {
      toast.error("Bağlantı hatası oluştu.");
    } finally {
      setSyncing(false);
    }
  }

  async function handleFullAutoSync() {
    setRunningFullSync(true);
    try {
      const res = await fetch("/api/admin/github/auto-sync", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Tam senkron başarısız.");
      } else {
        toast.success(
          `TAM SENKRON // +${json.entry.createdCount} yeni proje, ~${json.entry.updatedCount} güncellendi`
        );
        router.refresh();
      }
    } catch {
      toast.error("Bağlantı hatası oluştu.");
    } finally {
      setRunningFullSync(false);
    }
  }

  const cards = [
    {
      label: "YAYINDAKİ PROJE",
      value: `${stats.publishedProjects} / ${stats.totalProjects}`,
      sub: `${stats.featuredProjects} VİTRİN (CH.03)`,
      href: "/admin/projects",
    },
    {
      label: "PATCH BAY TAG",
      value: String(stats.totalTags),
      sub: "İLİŞKİSEL ETİKET",
      href: "/admin/tags",
    },
    {
      label: "HİZMET PAKETİ",
      value: String(stats.totalServices),
      sub: "CH.06 PAKETLERİ",
      href: "/admin/services",
    },
    {
      label: "YENİ TEKLİF",
      value: String(stats.newInquiries),
      sub: `TOPLAM ${stats.totalInquiries} KAYIT`,
      href: "/admin/inquiries",
      accent: stats.newInquiries > 0,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Top KPI Grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="bento-panel spotlight-card flex flex-col justify-between p-4"
          >
            <span className="channel-tag">{c.label}</span>
            <span
              className="mt-2 font-mono text-2xl font-bold"
              style={{ color: c.accent ? "var(--signal)" : "var(--text)" }}
            >
              {c.value}
            </span>
            <span className="mt-1 font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
              {c.sub}
            </span>
          </Link>
        ))}
      </div>

      {/* Live GitHub Telemetry Sync Deck */}
      <div className="bento-panel corner-mark p-5">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-3.5"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <span className="channel-tag">{"GITHUB GRAPHQL // CANLI TELEMETRİ SENKRONU"}</span>
            <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
              Hedef hesap:{" "}
              <code className="font-mono font-semibold" style={{ color: "var(--signal)" }}>
                @{githubUsername}
              </code>{" "}
              · Kaynak:{" "}
              <span className="font-mono">
                {telemetry.source === "github-graphql" ? "CANLI GITHUB GRAPHQL" : "ÖRNEK VERİ (SEED)"}
              </span>{" "}
              · Son güncelleme:{" "}
              <span className="font-mono">
                {telemetry.generatedAt.slice(0, 16).replace("T", " ")}Z
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleGitHubSync}
            disabled={syncing}
            className="mech-btn mech-btn-signal h-9 px-4 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "SENKRONLANIYOR..." : "GİTHUB'I ŞİMDİ SENKRONLA"}</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="bento-inset p-3">
            <span className="channel-tag">53 HAFTA KATKI</span>
            <div className="mt-1 font-mono text-lg font-bold" style={{ color: "var(--signal)" }}>
              {telemetry.summary.totalContributions}
            </div>
          </div>
          <div className="bento-inset p-3">
            <span className="channel-tag">CODE REVIEW</span>
            <div className="mt-1 font-mono text-lg font-bold">
              {telemetry.summary.totalReviews}
            </div>
          </div>
          <div className="bento-inset p-3">
            <span className="channel-tag">PULL REQUEST</span>
            <div className="mt-1 font-mono text-lg font-bold">{telemetry.summary.totalPRs}</div>
          </div>
          <div className="bento-inset p-3">
            <span className="channel-tag">EN UZUN SERİ</span>
            <div className="mt-1 font-mono text-lg font-bold">
              {telemetry.summary.longestStreak}G
            </div>
          </div>
        </div>

        {/* Daily Auto-Sync Status Strip */}
        {autoSyncSummary && (
          <div
            className="bento-inset mt-3 flex flex-wrap items-center justify-between gap-3 p-3"
          >
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <Clock className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
              <span className="font-semibold">
                OTOMATİK PROJE SENKRONU:{" "}
                <span
                  style={{
                    color: autoSyncSummary.enabled
                      ? "var(--status-success)"
                      : "var(--text-muted)",
                  }}
                >
                  {autoSyncSummary.enabled
                    ? autoSyncSummary.intervalHours === 24
                      ? `HER GÜN ${String(autoSyncSummary.dailyHourTr).padStart(2, "0")}:00 TR`
                      : `HER ${autoSyncSummary.intervalHours} SAAT`
                    : "DURAKLATILDI"}
                </span>
              </span>
              {autoSyncSummary.nextRunAt && (
                <span style={{ color: "var(--text-muted)" }}>
                  · Sonraki: {autoSyncSummary.nextRunAt.slice(0, 16).replace("T", " ")}Z
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleFullAutoSync}
                disabled={runningFullSync}
                className="mech-btn h-7 px-2.5 text-[10px] disabled:opacity-60"
              >
                <RefreshCw className={`h-3 w-3 ${runningFullSync ? "animate-spin" : ""}`} />
                <span>{runningFullSync ? "ÇEKİLİYOR..." : "PROJELERİ + MATRİSİ ŞİMDİ ÇEK"}</span>
              </button>
              <Link
                href="/admin/projects?tab=autosync"
                className="mech-btn h-7 px-2.5 text-[10px]"
              >
                AYARLAR &amp; GEÇMİŞ →
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Quick Actions + Recent Inquiries */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="bento-panel p-5 lg:col-span-5">
          <span className="channel-tag">HIZLI İŞLEMLER</span>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Link href="/admin/projects/new" className="mech-btn mech-btn-signal h-9 px-3">
              <FolderPlus className="h-3.5 w-3.5" />
              <span>YENİ PROJE EKLE</span>
            </Link>
            <Link href="/admin/projects?tab=github" className="mech-btn h-9 px-3">
              <GitBranch className="h-3.5 w-3.5" />
              <span>GİTHUB REPO ÇEK</span>
            </Link>
            <Link href="/admin/tags" className="mech-btn h-9 px-3">
              <Tags className="h-3.5 w-3.5" />
              <span>TAG & PATCH BAY</span>
            </Link>
            <Link href="/admin/services" className="mech-btn h-9 px-3">
              <Briefcase className="h-3.5 w-3.5" />
              <span>PAKETLERİ DÜZENLE</span>
            </Link>
            <a href="/api/admin/backup" className="mech-btn h-9 px-3 sm:col-span-2">
              <Download className="h-3.5 w-3.5" />
              <span>TAM JSON YEDEĞİ İNDİR</span>
            </a>
          </div>
        </div>

        <div className="bento-panel p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="channel-tag flex items-center gap-1.5">
              <Inbox className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
              SON TEKLİF TALEPLERİ
            </span>
            <Link href="/admin/inquiries" className="font-mono text-[11px] hover:underline" style={{ color: "var(--signal)" }}>
              TÜMÜNÜ GÖR →
            </Link>
          </div>

          {recentInquiries.length === 0 ? (
            <p className="mt-4 font-mono text-xs" style={{ color: "var(--text-muted)" }}>
              Henüz kayıtlı teklif talebi yok.
            </p>
          ) : (
            <div className="mt-3 divide-y border" style={{ borderColor: "var(--border)" }}>
              {recentInquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div>
                    <span className="font-mono font-bold" style={{ color: "var(--signal)" }}>
                      {inq.dispatchId}
                    </span>{" "}
                    <span className="font-medium">{inq.name}</span>{" "}
                    <span style={{ color: "var(--text-muted)" }}>({inq.email})</span>
                  </div>
                  <span
                    className="border px-1.5 py-0.5 font-mono text-[10px]"
                    style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                  >
                    {inq.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

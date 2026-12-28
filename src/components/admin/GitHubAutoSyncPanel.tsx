"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Clock,
  Play,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Terminal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  GitHubAutoSyncConfig,
  GitHubAutoSyncState,
} from "@/lib/github-auto-sync-types";

export interface AutoSyncCapabilities {
  hasPatToken: boolean;
  hasCronSecret: boolean;
  hasWebhookSecret: boolean;
}

interface GitHubAutoSyncPanelProps {
  initialConfig: GitHubAutoSyncConfig;
  initialState: GitHubAutoSyncState;
  initialNextRunAt: string | null;
  capabilities?: AutoSyncCapabilities;
}

function formatUtcStamp(iso: string | null): string {
  if (!iso) return "—";
  return `${iso.slice(0, 16).replace("T", " ")} UTC`;
}

export function GitHubAutoSyncPanel({
  initialConfig,
  initialState,
  initialNextRunAt,
  capabilities = {
    hasPatToken: false,
    hasCronSecret: false,
    hasWebhookSecret: false,
  },
}: GitHubAutoSyncPanelProps) {
  const router = useRouter();
  const [config, setConfig] = useState<GitHubAutoSyncConfig>(initialConfig);
  const [state, setState] = useState<GitHubAutoSyncState>(initialState);
  const [nextRunAt, setNextRunAt] = useState<string | null>(initialNextRunAt);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [ignoreInput, setIgnoreInput] = useState("");

  function updateConfig<K extends keyof GitHubAutoSyncConfig>(
    key: K,
    value: GitHubAutoSyncConfig[K]
  ) {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/github/auto-sync", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Otomatik senkron ayarları kaydedilemedi.");
        return;
      }
      setConfig(json.config);
      setNextRunAt(json.nextRunAt ?? null);
      toast.success("Otomatik GitHub senkron ayarları kaydedildi.");
      router.refresh();
    } catch {
      toast.error("Sunucu bağlantı hatası.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRunNow() {
    setRunning(true);
    try {
      const res = await fetch("/api/admin/github/auto-sync", {
        method: "POST",
      });
      const json = await res.json();
      if (json.state) setState(json.state);
      if (json.nextRunAt !== undefined) setNextRunAt(json.nextRunAt);

      if (!res.ok) {
        toast.error(json.error || "Senkronizasyon başarısız.");
        return;
      }

      const entry = json.entry;
      toast.success(
        `SENKRON TAMAM // +${entry.createdCount} yeni, ~${entry.updatedCount} güncellendi, =${entry.skippedCount} atlandı`
      );
      router.refresh();
    } catch {
      toast.error("Senkronizasyon isteği sırasında hata oluştu.");
    } finally {
      setRunning(false);
    }
  }

  function handleAddIgnored() {
    const clean = ignoreInput.trim().toLowerCase();
    if (!clean) return;
    if (!config.ignoredRepos.includes(clean)) {
      updateConfig("ignoredRepos", [...config.ignoredRepos, clean]);
    }
    setIgnoreInput("");
  }

  function handleRemoveIgnored(item: string) {
    updateConfig(
      "ignoredRepos",
      config.ignoredRepos.filter((r) => r !== item)
    );
  }

  const statusColor =
    state.lastStatus === "ERROR"
      ? "var(--status-danger)"
      : state.lastStatus === "PARTIAL"
        ? "var(--status-amber)"
        : "var(--status-success)";

  return (
    <div className="mt-4 space-y-4">
      {/* Top Status & Manual Trigger Deck */}
      <div className="bento-inset p-4">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{
                  backgroundColor: config.enabled
                    ? "var(--status-success)"
                    : "var(--text-muted)",
                }}
              />
              <span className="channel-tag font-semibold">
                {config.enabled
                  ? "GÜNLÜK OTOMATİK SENKRON // AKTİF"
                  : "GÜNLÜK OTOMATİK SENKRON // DURAKLATILDI"}
              </span>
              {state.lastStatus && (
                <span
                  className="border px-1.5 py-0.5 font-mono text-[10px] font-bold"
                  style={{ borderColor: statusColor, color: statusColor }}
                >
                  SON: {state.lastStatus}
                </span>
              )}
            </div>
            <p className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
              Son çalışma: <span>{formatUtcStamp(state.lastRunAt)}</span> · Sonraki planlı:{" "}
              <span style={{ color: "var(--text)" }}>{formatUtcStamp(nextRunAt)}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleRunNow}
            disabled={running}
            className="mech-btn mech-btn-signal h-8 px-3.5 text-xs disabled:opacity-60"
          >
            {running ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>{running ? "SENKRONLANIYOR..." : "ŞİMDİ TAM SENKRON ÇALIŞTIR"}</span>
          </button>
        </div>

        {/* Capability Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[10px]">
          <span
            className="border px-2 py-1"
            style={{
              borderColor: "var(--status-success-border)",
              backgroundColor: "var(--status-success-bg)",
              color: "var(--status-success)",
            }}
          >
            DAHİLİ ZAMANLAYICI: HAZIR (NODE INSTRUMENTATION)
          </span>
          <span
            className="border px-2 py-1"
            style={{
              borderColor: capabilities.hasPatToken
                ? "var(--status-success-border)"
                : "var(--border)",
              color: capabilities.hasPatToken
                ? "var(--status-success)"
                : "var(--text-muted)",
            }}
          >
            GH_TELEMETRY_PAT: {capabilities.hasPatToken ? "TANIMLI (5000 REQ/H + MATRİS)" : "YOK (PUBLIC FALLBACK)"}
          </span>
          <span
            className="border px-2 py-1"
            style={{
              borderColor: capabilities.hasCronSecret
                ? "var(--status-info-border)"
                : "var(--border)",
              color: capabilities.hasCronSecret
                ? "var(--status-info)"
                : "var(--text-muted)",
            }}
          >
            CRON API: {capabilities.hasCronSecret ? "AKTİF" : "OPSİYONEL"}
          </span>
          <span
            className="border px-2 py-1"
            style={{
              borderColor: capabilities.hasWebhookSecret
                ? "var(--status-info-border)"
                : "var(--border)",
              color: capabilities.hasWebhookSecret
                ? "var(--status-info)"
                : "var(--text-muted)",
            }}
          >
            PUSH WEBHOOK: {capabilities.hasWebhookSecret ? "AKTİF" : "OPSİYONEL"}
          </span>
        </div>
      </div>

      {/* Configuration Form */}
      <form onSubmit={handleSave} className="bento-inset space-y-4 p-4">
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
          style={{ borderColor: "var(--border)" }}
        >
          <span className="channel-tag flex items-center gap-1.5 font-semibold">
            <Clock className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
            {"ZAMANLAMA & FİLTRE POLİTİKASI"}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="mech-btn mech-btn-signal h-8 px-3.5 text-xs disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "KAYDEDİLİYOR..." : "AYARLARI KAYDET"}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <label className="flex items-center gap-2 border px-3 py-2 font-mono text-xs md:col-span-2" style={{ borderColor: "var(--border)" }}>
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => updateConfig("enabled", e.target.checked)}
            />
            <span>Otomatik günlük GitHub çekimi aktif</span>
          </label>

          <label className="block">
            <span className="channel-tag mb-1 block">ÇALIŞMA SIKLIĞI</span>
            <select
              value={config.intervalHours}
              onChange={(e) => updateConfig("intervalHours", Number(e.target.value))}
              className="bento-panel h-9 w-full px-2.5 font-mono text-xs"
            >
              <option value={6}>Her 6 saatte bir</option>
              <option value={12}>Her 12 saatte bir</option>
              <option value={24}>Her gün (24 saat)</option>
              <option value={48}>Her 2 günde bir</option>
              <option value={168}>Haftada bir</option>
            </select>
          </label>

          <label className="block">
            <span className="channel-tag mb-1 block">GÜNLÜK SAAT (TR)</span>
            <select
              value={config.dailyHourTr}
              disabled={config.intervalHours !== 24}
              onChange={(e) => updateConfig("dailyHourTr", Number(e.target.value))}
              className="bento-panel h-9 w-full px-2.5 font-mono text-xs disabled:opacity-50"
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00 TR
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Publish Policy */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 border p-3"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <p className="font-mono text-xs font-semibold">
              YENİ BULUNAN REPOLARIN YAYIN DURUMU
            </p>
            <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              Mevcut projelerin el ile düzenlenmiş metinleri asla ezilmez; yalnızca yıldız, yıl ve
              eksik linkler güncellenir.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => updateConfig("autoPublishNew", true)}
              className={`mech-btn h-8 px-3 text-[11px] ${
                config.autoPublishNew ? "mech-btn-active" : ""
              }`}
            >
              OTOMATİK YAYINLA
            </button>
            <button
              type="button"
              onClick={() => updateConfig("autoPublishNew", false)}
              className={`mech-btn h-8 px-3 text-[11px] ${
                !config.autoPublishNew ? "mech-btn-active" : ""
              }`}
            >
              TASLAK OLARAK KAYDET
            </button>
          </div>
        </div>

        {/* Behavior Toggles */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 font-mono text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={config.excludeForks}
              onChange={(e) => updateConfig("excludeForks", e.target.checked)}
            />
            <span>Fork repoları hariç tut</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={config.excludeArchived}
              onChange={(e) => updateConfig("excludeArchived", e.target.checked)}
            />
            <span>Arşivlenmiş repoları hariç tut</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={config.fetchReadmeFallback}
              onChange={(e) => updateConfig("fetchReadmeFallback", e.target.checked)}
            />
            <span>Boş açıklamada README.md özeti çek</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={config.autoCreateMissingTags}
              onChange={(e) => updateConfig("autoCreateMissingTags", e.target.checked)}
            />
            <span>Yeni dilleri otomatik Tag yap</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={config.syncTelemetryToo}
              onChange={(e) => updateConfig("syncTelemetryToo", e.target.checked)}
            />
            <span>53x7 Katkı Matrisini de yenile</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={config.syncReleasesToo}
              onChange={(e) => updateConfig("syncReleasesToo", e.target.checked)}
            />
            <span>GitHub Release &amp; Changelog akışını çek (v1.x)</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={config.includePrivate}
              onChange={(e) => updateConfig("includePrivate", e.target.checked)}
            />
            <span>Private repoları dahil et (PAT)</span>
          </label>
        </div>

        {/* Extra Filter Inputs */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="block">
            <span className="channel-tag mb-1 block">MİNİMUM YILDIZ FİLTRESİ</span>
            <input
              type="number"
              min={0}
              value={config.minStars}
              onChange={(e) => updateConfig("minStars", Math.max(0, Number(e.target.value) || 0))}
              className="bento-panel h-9 w-full px-3 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">ZORUNLU TOPIC (OPSİYONEL)</span>
            <input
              type="text"
              value={config.requiredTopic}
              onChange={(e) => updateConfig("requiredTopic", e.target.value)}
              placeholder="örn. portfolio (boş = tümü)"
              className="bento-panel h-9 w-full px-3 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 flex items-center gap-1">
              <Bell className="h-3 w-3" />
              BİLDİRİM WEBHOOK URL (OPSİYONEL)
            </span>
            <input
              type="url"
              value={config.webhookUrl}
              onChange={(e) => updateConfig("webhookUrl", e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
              className="bento-panel h-9 w-full px-3 font-mono text-xs"
            />
          </label>
        </div>

        {/* Ignored Repos Blocklist */}
        <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--border)" }}>
          <span className="channel-tag block">
            {"YOKSAYILAN REPOLAR (OTOMATİK ÇEKİLMEYECEK LİSTE)"}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {config.ignoredRepos.length === 0 ? (
              <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                Henüz yoksayılan repo yok.
              </span>
            ) : (
              config.ignoredRepos.map((repo) => (
                <span
                  key={repo}
                  className="inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[11px]"
                  style={{ borderColor: "var(--border)" }}
                >
                  <span>{repo}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveIgnored(repo)}
                    aria-label={`${repo} yoksaymayı kaldır`}
                    className="hover:opacity-70"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={ignoreInput}
              onChange={(e) => setIgnoreInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddIgnored();
                }
              }}
              placeholder="ilkay-alti/my-portfolio-website veya repo-adi"
              className="bento-panel h-8 w-full max-w-sm px-2.5 font-mono text-xs"
            />
            <button
              type="button"
              onClick={handleAddIgnored}
              className="mech-btn h-8 px-3 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>YOKSAYILANLARA EKLE</span>
            </button>
          </div>
        </div>
      </form>

      {/* Audit Log History */}
      <div className="bento-inset p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="channel-tag flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
            {"SON 10 SENKRONİZASYON GEÇMİŞİ"}
          </span>
          <span className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
            {state.history.length} KAYIT
          </span>
        </div>

        {state.history.length === 0 ? (
          <p className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
            Henüz otomatik senkron kaydı yok. Yukarıdaki butonla ilk testi hemen başlatabilirsiniz.
          </p>
        ) : (
          <div className="overflow-x-auto border" style={{ borderColor: "var(--border)" }}>
            <table className="w-full min-w-[680px] border-collapse text-left font-mono text-[11px]">
              <thead>
                <tr
                  className="border-b text-[10px]"
                  style={{
                    borderColor: "var(--border)",
                    backgroundColor: "var(--surface-2)",
                    color: "var(--text-muted)",
                  }}
                >
                  <th className="px-2.5 py-2">ZAMAN (UTC)</th>
                  <th className="px-2.5 py-2">TETİK</th>
                  <th className="px-2.5 py-2">DURUM</th>
                  <th className="px-2.5 py-2">SONUÇ</th>
                  <th className="px-2.5 py-2">TELEMETRİ / NOT</th>
                  <th className="px-2.5 py-2 text-right">SÜRE</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border)" }}>
                {state.history.map((item) => {
                  const rowColor =
                    item.status === "ERROR"
                      ? "var(--status-danger)"
                      : item.status === "PARTIAL"
                        ? "var(--status-amber)"
                        : "var(--status-success)";
                  return (
                    <tr key={item.id} style={{ borderColor: "var(--border)" }}>
                      <td className="px-2.5 py-2 whitespace-nowrap">
                        {formatUtcStamp(item.finishedAt)}
                      </td>
                      <td className="px-2.5 py-2">{item.trigger}</td>
                      <td className="px-2.5 py-2 font-bold" style={{ color: rowColor }}>
                        {item.status}
                      </td>
                      <td className="px-2.5 py-2">
                        +{item.createdCount} yeni · ~{item.updatedCount} güncel · =
                        {item.skippedCount} atlandı
                        {(item.releasesSyncedCount ?? 0) > 0 && (
                          <span> · {item.releasesSyncedCount} release</span>
                        )}
                        {item.createdProjects.length > 0 && (
                          <div
                            className="mt-0.5 text-[10px]"
                            style={{ color: "var(--signal)" }}
                          >
                            {item.createdProjects.join(", ")}
                          </div>
                        )}
                      </td>
                      <td className="px-2.5 py-2" style={{ color: "var(--text-muted)" }}>
                        {item.errorMessage ? (
                          <span style={{ color: "var(--status-danger)" }}>
                            {item.errorMessage}
                          </span>
                        ) : (
                          item.telemetryNote
                        )}
                      </td>
                      <td className="px-2.5 py-2 text-right whitespace-nowrap">
                        {item.durationMs}ms
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* External Cron & GitHub Webhook Hint */}
      <div className="bento-inset flex flex-wrap items-start justify-between gap-3 p-4">
        <div className="space-y-1 text-xs">
          <p className="channel-tag flex items-center gap-1.5 font-semibold">
            <Terminal className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
            {"HARİCİ CRON & GERÇEK ZAMANLI GİTHUB WEBHOOK (OPSİYONEL)"}
          </p>
          <p style={{ color: "var(--text-muted)" }}>
            Dahili zamanlayıcı sıfır ayarla her gün çalışır. İsterseniz yeni repo açtığınız anda
            anlık çekim için{" "}
            <code className="font-mono font-semibold" style={{ color: "var(--text)" }}>
              POST /api/cron/github-sync
            </code>{" "}
            adresine{" "}
            <code className="font-mono">Authorization: Bearer &lt;CRON_SECRET&gt;</code> veya
            GitHub Webhook (<code className="font-mono">GITHUB_WEBHOOK_SECRET</code>) bağlayabilirsiniz.
          </p>
        </div>
      </div>
    </div>
  );
}

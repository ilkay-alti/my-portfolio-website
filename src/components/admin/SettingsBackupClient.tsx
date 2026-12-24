"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileText,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import type { SiteProfileData } from "@/lib/portfolio-data";

interface BackupPreview {
  raw: unknown;
  fileName: string;
  schemaVersion: number;
  exportedAt?: string;
  counts: {
    tags: number;
    projects: number;
    services: number;
    settings: number;
  };
}

interface DbSummaryCounts {
  projects: number;
  tags: number;
  services: number;
  inquiries: number;
}

export function SettingsBackupClient({
  initialProfile,
  dbCounts,
}: {
  initialProfile: SiteProfileData;
  dbCounts: DbSummaryCounts;
}) {
  const router = useRouter();
  const [form, setForm] = useState<SiteProfileData>(initialProfile);
  const [saving, setSaving] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [backupPreview, setBackupPreview] = useState<BackupPreview | null>(null);

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  function setField<K extends keyof SiteProfileData>(
    key: K,
    value: SiteProfileData[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function persistProfile(nextProfile: SiteProfileData, msg?: string) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextProfile),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Ayarlar Kaydedilemedi", { description: data.error });
        return false;
      }
      toast.success(msg ?? "Site Profili Güncellendi", {
        description: `Tema: ${nextProfile.defaultEdition} · @${nextProfile.githubUsername}`,
      });
      router.refresh();
      return true;
    } catch {
      toast.error("Sunucu bağlantı hatası.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSubmit(e: React.FormEvent) {
    e.preventDefault();
    await persistProfile(form);
  }

  async function handleResumeUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Yalnızca PDF dosyası yüklenebilir.");
      return;
    }

    setUploadingPdf(true);
    try {
      const fd = new FormData();
      fd.append("kind", "resume");
      fd.append("file", file);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("PDF Yüklenemedi", { description: data.error });
        return;
      }

      const nextProfile: SiteProfileData = { ...form, resumeUrl: data.url };
      setForm(nextProfile);
      await persistProfile(
        nextProfile,
        "CV (PDF) Yüklendi ve CH.01 Üzerinde Aktifleştirildi"
      );
    } catch {
      toast.error("Yükleme sırasında bağlantı hatası oluştu.");
    } finally {
      setUploadingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = "";
    }
  }

  async function clearResume() {
    const nextProfile: SiteProfileData = { ...form, resumeUrl: "" };
    setForm(nextProfile);
    await persistProfile(nextProfile, "CV Bağlantısı Kaldırıldı");
  }

  async function handleBackupFileSelect(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        schemaVersion?: number;
        exportedAt?: string;
        tags?: unknown[];
        projects?: unknown[];
        services?: unknown[];
        settings?: unknown[];
      };

      if (
        typeof parsed.schemaVersion !== "number" ||
        !Array.isArray(parsed.tags) ||
        !Array.isArray(parsed.projects)
      ) {
        toast.error("Geçersiz MatrixFolio JSON yedek formatı.");
        setBackupPreview(null);
        return;
      }

      setBackupPreview({
        raw: parsed,
        fileName: file.name,
        schemaVersion: parsed.schemaVersion,
        exportedAt: parsed.exportedAt,
        counts: {
          tags: parsed.tags.length,
          projects: parsed.projects.length,
          services: Array.isArray(parsed.services) ? parsed.services.length : 0,
          settings: Array.isArray(parsed.settings) ? parsed.settings.length : 0,
        },
      });
    } catch {
      toast.error("JSON dosyası okunamadı.");
      setBackupPreview(null);
    } finally {
      if (jsonInputRef.current) jsonInputRef.current.value = "";
    }
  }

  async function confirmRestoreBackup() {
    if (!backupPreview) return;
    const ok = window.confirm(
      "Mevcut tüm projeler, etiketler ve hizmet paketleri bu yedek dosyasındaki verilerle değiştirilecek. Devam edilsin mi?"
    );
    if (!ok) return;

    setRestoring(true);
    try {
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(backupPreview.raw),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Geri Yükleme Başarısız", { description: data.error });
        return;
      }
      toast.success("Yedek Geri Yüklendi", {
        description: `${data.restored.projects} proje, ${data.restored.tags} etiket, ${data.restored.services} paket aktarıldı.`,
      });
      setBackupPreview(null);
      router.refresh();
    } catch {
      toast.error("Geri yükleme sırasında hata oluştu.");
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bento-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="channel-tag" style={{ color: "var(--signal)" }}>
            {"ADM.06 // SİSTEM AYARLARI · CV · YEDEKLEME"}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight">
            Site Kimliği, Tema Sürümü, CV (PDF) &amp; JSON Yedek
          </h1>
          <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
            Yapılan değişiklikler portföy ana sayfasına, CH.01 kimlik modülüne ve
            /llms.txt çıktısına anında yansır.
          </p>
        </div>
      </div>

      <form onSubmit={handleSaveSubmit} className="space-y-4">
        {/* Identity & Links */}
        <div className="bento-panel p-5 space-y-4">
          <div
            className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
            style={{ borderColor: "var(--border)" }}
          >
            <h2 className="channel-tag font-semibold">
              {"01 // KİMLİK, MÜSAİTLİK VE SEZON TEMASI"}
            </h2>
            <button
              type="submit"
              disabled={saving}
              className="mech-btn mech-btn-signal h-8 px-3.5 text-xs"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? "KAYDEDİLİYOR..." : "PROFİLİ KAYDET"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="block">
              <span className="channel-tag block mb-1">AD SOYAD</span>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setField("fullName", e.target.value)}
                className="bento-inset w-full px-3 py-2 text-xs focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="channel-tag block mb-1">MONOGRAM (1-4 HARF)</span>
              <input
                type="text"
                required
                maxLength={4}
                value={form.monogram}
                onChange={(e) => setField("monogram", e.target.value)}
                className="bento-inset w-full px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="channel-tag block mb-1">GITHUB KULLANICI ADI</span>
              <input
                type="text"
                required
                value={form.githubUsername}
                onChange={(e) => setField("githubUsername", e.target.value)}
                className="bento-inset w-full px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="block">
              <span className="channel-tag block mb-1">UNVAN (TR)</span>
              <input
                type="text"
                required
                value={form.roleTr}
                onChange={(e) => setField("roleTr", e.target.value)}
                className="bento-inset w-full px-3 py-2 text-xs focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="channel-tag block mb-1">TITLE (EN)</span>
              <input
                type="text"
                required
                value={form.roleEn}
                onChange={(e) => setField("roleEn", e.target.value)}
                className="bento-inset w-full px-3 py-2 text-xs focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="block">
              <span className="channel-tag block mb-1">DEĞER ÖNERİSİ / TAGLINE (TR)</span>
              <textarea
                rows={2}
                required
                value={form.taglineTr}
                onChange={(e) => setField("taglineTr", e.target.value)}
                className="bento-inset w-full p-3 text-xs focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="channel-tag block mb-1">TAGLINE (EN)</span>
              <textarea
                rows={2}
                required
                value={form.taglineEn}
                onChange={(e) => setField("taglineEn", e.target.value)}
                className="bento-inset w-full p-3 text-xs focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="block">
              <span className="channel-tag block mb-1">MÜSAİTLİK ETİKETİ (TR)</span>
              <input
                type="text"
                required
                value={form.availabilityTr}
                onChange={(e) => setField("availabilityTr", e.target.value)}
                className="bento-inset w-full px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="channel-tag block mb-1">AVAILABILITY BADGE (EN)</span>
              <input
                type="text"
                required
                value={form.availabilityEn}
                onChange={(e) => setField("availabilityEn", e.target.value)}
                className="bento-inset w-full px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="block">
              <span className="channel-tag block mb-1">KONUM (TR)</span>
              <input
                type="text"
                required
                value={form.locationTr}
                onChange={(e) => setField("locationTr", e.target.value)}
                className="bento-inset w-full px-3 py-2 text-xs focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="channel-tag block mb-1">LOCATION (EN)</span>
              <input
                type="text"
                required
                value={form.locationEn}
                onChange={(e) => setField("locationEn", e.target.value)}
                className="bento-inset w-full px-3 py-2 text-xs focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block">
              <span className="channel-tag block mb-1">E-POSTA</span>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                className="bento-inset w-full px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="channel-tag block mb-1">GITHUB URL</span>
              <input
                type="url"
                value={form.githubUrl}
                onChange={(e) => setField("githubUrl", e.target.value)}
                className="bento-inset w-full px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="channel-tag block mb-1">LINKEDIN URL</span>
              <input
                type="url"
                value={form.linkedinUrl}
                onChange={(e) => setField("linkedinUrl", e.target.value)}
                className="bento-inset w-full px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="channel-tag block mb-1">X / TWITTER URL</span>
              <input
                type="url"
                value={form.xUrl}
                onChange={(e) => setField("xUrl", e.target.value)}
                className="bento-inset w-full px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </label>
          </div>

          {/* Seasonal Edition Selector */}
          <div className="bento-inset p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono text-xs font-semibold flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--signal)" }} />
                VARSAYILAN SEZON SÜRÜMÜ (2 AY SONRA TEK TIK GERİ DÖNÜŞ)
              </p>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Yeni ziyaretçilerin göreceği varsayılan temayı kod değiştirmeden
                seçin: Yılbaşı 2027 veya Standart Endüstriyel Konsol.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setField("defaultEdition", "newyear-2027")}
                className={`mech-btn h-8 px-3 text-xs ${
                  form.defaultEdition === "newyear-2027" ? "mech-btn-active" : ""
                }`}
              >
                NYE 2027 ÖZEL
              </button>
              <button
                type="button"
                onClick={() => setField("defaultEdition", "standard")}
                className={`mech-btn h-8 px-3 text-xs ${
                  form.defaultEdition === "standard" ? "mech-btn-active" : ""
                }`}
              >
                STANDART ENDÜSTRİYEL
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Extra #4 — CV (PDF) Upload */}
      <div className="bento-panel p-5 space-y-4">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <p className="channel-tag" style={{ color: "var(--signal)" }}>
              {"EXTRA #4 // ÖZGEÇMİŞ (PDF) YÖNETİMİ"}
            </p>
            <h2 className="mt-0.5 text-sm font-bold">
              CV PDF Yükleme &amp; CH.01 İndirme Butonu
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleResumeUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingPdf}
              onClick={() => pdfInputRef.current?.click()}
              className="mech-btn mech-btn-signal h-8 px-3.5 text-xs"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploadingPdf ? "YÜKLENİYOR..." : "PDF YÜKLE (MAKS 10 MB)"}
            </button>
          </div>
        </div>

        <div className="bento-inset p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="w-5 h-5 shrink-0" style={{ color: "var(--signal)" }} />
            <div className="min-w-0">
              <p className="font-mono text-xs font-semibold truncate">
                {form.resumeUrl
                  ? form.resumeUrl
                  : "Henüz CV PDF yüklenmedi (CH.01 buton gizli)"}
              </p>
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                PDF yüklendiğinde ana sayfadaki CH.01 Kimlik panelinde otomatik
                olarak &quot;CV İNDİR&quot; butonu görünür.
              </p>
            </div>
          </div>

          {form.resumeUrl && (
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={form.resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mech-btn h-8 px-3 text-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                PDF ÖNİZLE
              </a>
              <button
                type="button"
                disabled={saving}
                onClick={clearResume}
                className="mech-btn h-8 px-3 text-xs"
                style={{ color: "var(--status-danger)" }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                KALDIR
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Extra #3 — 1-Click JSON Backup & Restore */}
      <div className="bento-panel p-5 space-y-4">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <p className="channel-tag" style={{ color: "var(--signal)" }}>
              {"EXTRA #3 // VERİTABANI YEDEKLEME & TAŞIMA"}
            </p>
            <h2 className="mt-0.5 text-sm font-bold">
              Tek Tık JSON Dışa Aktar / İçe Aktar
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a href="/api/admin/backup" className="mech-btn h-8 px-3 text-xs">
              <Download className="w-3.5 h-3.5" />
              JSON YEDEK İNDİR
            </a>
            <input
              ref={jsonInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleBackupFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="mech-btn h-8 px-3 text-xs"
            >
              <Upload className="w-3.5 h-3.5" />
              YEDEK DOSYASI SEÇ
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bento-inset p-3">
            <p className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
              PROJELER
            </p>
            <p className="mt-1 font-mono text-lg font-bold">{dbCounts.projects}</p>
          </div>
          <div className="bento-inset p-3">
            <p className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
              ETİKETLER
            </p>
            <p className="mt-1 font-mono text-lg font-bold">{dbCounts.tags}</p>
          </div>
          <div className="bento-inset p-3">
            <p className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
              HİZMET PAKETİ
            </p>
            <p className="mt-1 font-mono text-lg font-bold">{dbCounts.services}</p>
          </div>
          <div className="bento-inset p-3">
            <p className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
              TEKLİF KAYDI
            </p>
            <p className="mt-1 font-mono text-lg font-bold">{dbCounts.inquiries}</p>
          </div>
        </div>

        {backupPreview && (
          <div
            className="border p-4 space-y-3"
            style={{
              borderColor: "var(--status-amber-border)",
              backgroundColor: "var(--status-amber-bg)",
            }}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--status-amber)" }} />
              <div className="space-y-1 text-xs">
                <p className="font-mono font-semibold" style={{ color: "var(--status-amber)" }}>
                  GERİ YÜKLEME ÖNİZLEMESİ: {backupPreview.fileName} (v
                  {backupPreview.schemaVersion})
                </p>
                <p style={{ color: "var(--text-muted)" }}>
                  İçerik: {backupPreview.counts.projects} proje,{" "}
                  {backupPreview.counts.tags} etiket,{" "}
                  {backupPreview.counts.services} hizmet paketi,{" "}
                  {backupPreview.counts.settings} ayar kaydı.
                  {backupPreview.exportedAt
                    ? ` Tarih: ${backupPreview.exportedAt}`
                    : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={restoring}
                onClick={confirmRestoreBackup}
                className="mech-btn mech-btn-signal h-8 px-3.5 text-xs"
              >
                {restoring ? "GERİ YÜKLENİYOR..." : "GERİ YÜKLEMEYİ ONAYLA"}
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={() => setBackupPreview(null)}
                className="mech-btn h-8 px-3 text-xs"
              >
                İPTAL
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

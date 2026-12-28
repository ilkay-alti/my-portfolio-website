"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { PortfolioProject } from "@/data/projects";

export interface EditorTagOption {
  id: string;
  name: string;
  code: string;
  group: string;
}

export interface ProjectEditorInitial {
  id?: string;
  slug: string;
  serialCode: string;
  name: string;
  featured: boolean;
  published: boolean;
  sortOrder: number;
  category: "AI" | "3D" | "ESP32/IoT" | "Web";
  status: "PROD" | "LTS" | "BETA" | "R&D";
  year: number;
  impactScore: number;
  stars: number | null;
  githubRepoFullName: string;
  repoUrl: string;
  liveUrl: string;
  coverImageUrl: string;
  summaryTr: string;
  summaryEn: string;
  headlineLabelTr: string;
  headlineLabelEn: string;
  headlineValue: string;
  tagIds: string[];
  caseStudy: PortfolioProject["caseStudy"];
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function ProjectEditorClient({
  initial,
  availableTags,
}: {
  initial: ProjectEditorInitial;
  availableTags: EditorTagOption[];
}) {
  const router = useRouter();
  const isEdit = Boolean(initial.id);

  const [tags, setTags] = useState<EditorTagOption[]>(availableTags);
  const [form, setForm] = useState<ProjectEditorInitial>(initial);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Inline quick tag creation
  const [newTagName, setNewTagName] = useState("");
  const [newTagGroup, setNewTagGroup] = useState<
    "frontend3d" | "backendAi" | "embeddedIot" | "infraOps"
  >("frontend3d");
  const [creatingTag, setCreatingTag] = useState(false);

  function updateField<K extends keyof ProjectEditorInitial>(
    key: K,
    value: ProjectEditorInitial[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleTag(tagId: string) {
    setForm((prev) => ({
      ...prev,
      tagIds: prev.tagIds.includes(tagId)
        ? prev.tagIds.filter((id) => id !== tagId)
        : [...prev.tagIds, tagId],
    }));
  }

  async function handleQuickCreateTag() {
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    setCreatingTag(true);
    try {
      const nextNum = tags.length + 1;
      const code = `J-${String(nextNum).padStart(2, "0")}`;
      const res = await fetch("/api/admin/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          code,
          group: newTagGroup,
          spec: "Custom Stack",
          showInPatchBay: true,
          sortOrder: nextNum,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Tag eklenemedi.");
      } else {
        const created: EditorTagOption = {
          id: json.tag.id,
          name: json.tag.name,
          code: json.tag.code,
          group: json.tag.group,
        };
        setTags((prev) => [...prev, created]);
        setForm((prev) => ({ ...prev, tagIds: [...prev.tagIds, created.id] }));
        setNewTagName("");
        toast.success(`TAG EKLENDİ // ${created.name}`);
      }
    } finally {
      setCreatingTag(false);
    }
  }

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("kind", "project");
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Görsel yüklenemedi.");
      } else {
        updateField("coverImageUrl", json.url);
        toast.success("Kapak görseli yüklendi.");
      }
    } catch {
      toast.error("Yükleme sırasında bağlantı hatası.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const endpoint = isEdit
        ? `/api/admin/projects/${initial.id}`
        : "/api/admin/projects";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          stars: form.stars === null ? null : Number(form.stars),
          githubRepoFullName: form.githubRepoFullName || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Kaydedilemedi.");
      } else {
        toast.success(isEdit ? "Proje güncellendi." : "Yeni proje eklendi.");
        router.push("/admin/projects");
        router.refresh();
      }
    } catch {
      toast.error("Bağlantı hatası.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {/* Header Bar */}
      <div className="bento-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/projects" className="mech-btn h-8 px-3">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>PROJELER</span>
          </Link>
          <span className="channel-tag">
            {isEdit ? `DÜZENLE // ${form.serialCode}` : "YENİ PROJE MODÜLÜ"}
          </span>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mech-btn mech-btn-signal h-9 px-4 disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" />
          <span>{saving ? "KAYDEDİLİYOR..." : "KAYDET & YAYINLA"}</span>
        </button>
      </div>

      {/* Section 1: Core Metadata */}
      <div className="bento-panel p-5">
        <span className="channel-tag">{"01 // TEMEL MODÜL BİLGİLERİ"}</span>
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="channel-tag mb-1 block">SERİ KODU</span>
            <input
              required
              value={form.serialCode}
              onChange={(e) => updateField("serialCode", e.target.value)}
              placeholder="MOD-09"
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>

          <label className="block lg:col-span-2">
            <span className="channel-tag mb-1 block">PROJE ADI</span>
            <input
              required
              value={form.name}
              onChange={(e) => {
                const name = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  name,
                  slug: isEdit ? prev.slug : slugify(name),
                }));
              }}
              placeholder="Örn. Neural Edge Gateway"
              className="bento-inset w-full px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="channel-tag mb-1 block">URL SLUG</span>
            <input
              required
              value={form.slug}
              onChange={(e) => updateField("slug", slugify(e.target.value))}
              placeholder="neural-edge-gateway"
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>

          <label className="block">
            <span className="channel-tag mb-1 block">KATEGORİ</span>
            <select
              value={form.category}
              onChange={(e) =>
                updateField("category", e.target.value as ProjectEditorInitial["category"])
              }
              className="bento-inset w-full px-2.5 py-2 font-mono text-xs"
            >
              <option value="AI">AI</option>
              <option value="3D">3D</option>
              <option value="ESP32/IoT">ESP32/IoT</option>
              <option value="Web">Web</option>
            </select>
          </label>

          <label className="block">
            <span className="channel-tag mb-1 block">DURUM</span>
            <select
              value={form.status}
              onChange={(e) =>
                updateField("status", e.target.value as ProjectEditorInitial["status"])
              }
              className="bento-inset w-full px-2.5 py-2 font-mono text-xs"
            >
              <option value="PROD">PROD</option>
              <option value="LTS">LTS</option>
              <option value="BETA">BETA</option>
              <option value="R&D">R&D</option>
            </select>
          </label>

          <label className="block">
            <span className="channel-tag mb-1 block">YIL</span>
            <input
              type="number"
              required
              value={form.year}
              onChange={(e) => updateField("year", Number(e.target.value))}
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>

          <label className="block">
            <span className="channel-tag mb-1 block">YILDIZ / ETKİ PUANI</span>
            <input
              type="number"
              value={form.impactScore}
              onChange={(e) => {
                const n = Number(e.target.value) || 0;
                setForm((prev) => ({ ...prev, impactScore: n, stars: n }));
              }}
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>

          <label className="block lg:col-span-2">
            <span className="channel-tag mb-1 block">GITHUB REPO URL</span>
            <input
              value={form.repoUrl}
              onChange={(e) => {
                const nextUrl = e.target.value;
                setForm((prev) => {
                  let nextFullName = prev.githubRepoFullName;
                  if (!nextFullName) {
                    const m = nextUrl
                      .trim()
                      .match(/^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git|\/|$)/i);
                    if (m) nextFullName = m[1];
                  }
                  return { ...prev, repoUrl: nextUrl, githubRepoFullName: nextFullName };
                });
              }}
              placeholder="https://github.com/ilkay-alti/..."
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>

          <label className="block">
            <span className="channel-tag mb-1 block">GITHUB REPO (OWNER/REPO)</span>
            <input
              value={form.githubRepoFullName}
              onChange={(e) => updateField("githubRepoFullName", e.target.value)}
              placeholder="ilkay-alti/repo-adi"
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>

          <label className="block">
            <span className="channel-tag mb-1 block">CANLI DEMO URL (OPSİYONEL)</span>
            <input
              value={form.liveUrl}
              onChange={(e) => updateField("liveUrl", e.target.value)}
              placeholder="https://..."
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-5 border-t pt-4 font-mono text-xs" style={{ borderColor: "var(--border)" }}>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => updateField("featured", e.target.checked)}
            />
            <span>CH.03 Vitrin Modüllerinde Öne Çıkar</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => updateField("published", e.target.checked)}
            />
            <span>Canlı Sitede Yayınla</span>
          </label>
          <label className="inline-flex items-center gap-2">
            <span style={{ color: "var(--text-muted)" }}>Sıra No:</span>
            <input
              type="number"
              value={form.sortOrder}
              onChange={(e) => updateField("sortOrder", Number(e.target.value) || 0)}
              className="bento-inset w-16 px-2 py-1 font-mono text-xs"
            />
          </label>
        </div>
      </div>

      {/* Section 2: Cover / Architecture Image Upload (Extra #2) */}
      <div className="bento-panel p-5">
        <span className="channel-tag">{"02 // KAPAK / MİMARİ GÖRSELİ (OPSİYONEL)"}</span>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            value={form.coverImageUrl}
            onChange={(e) => updateField("coverImageUrl", e.target.value)}
            placeholder="/uploads/projects/... veya https://..."
            className="bento-inset flex-1 px-3 py-2 font-mono text-xs"
          />
          <label className="mech-btn h-9 cursor-pointer px-3">
            <ImagePlus className="h-3.5 w-3.5" />
            <span>{uploading ? "YÜKLENİYOR..." : "GÖRSEL YÜKLE (PNG/JPG/WEBP)"}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleCoverUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
          {form.coverImageUrl && (
            <button
              type="button"
              onClick={() => updateField("coverImageUrl", "")}
              className="mech-btn h-9 px-2.5"
              title="Görseli kaldır"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {form.coverImageUrl && (
          <div className="bento-inset mt-3 overflow-hidden p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={form.coverImageUrl}
              alt={form.name || "Project cover"}
              className="max-h-56 w-auto rounded-[2px] object-contain"
            />
          </div>
        )}
      </div>

      {/* Section 3: Bilingual Summary & Headline Metric */}
      <div className="bento-panel p-5">
        <span className="channel-tag">{"03 // ÇİFT DİLLİ ÖZET & VİTRİN METRİĞİ"}</span>
        <div className="mt-4 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          <label className="block">
            <span className="channel-tag mb-1 block">ÖZET (TR)</span>
            <textarea
              required
              rows={3}
              value={form.summaryTr}
              onChange={(e) => updateField("summaryTr", e.target.value)}
              className="bento-inset w-full px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">SUMMARY (EN)</span>
            <textarea
              required
              rows={3}
              value={form.summaryEn}
              onChange={(e) => updateField("summaryEn", e.target.value)}
              className="bento-inset w-full px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <label className="block">
            <span className="channel-tag mb-1 block">METRİK ETİKETİ (TR)</span>
            <input
              required
              value={form.headlineLabelTr}
              onChange={(e) => updateField("headlineLabelTr", e.target.value)}
              placeholder="P95 GECİKME"
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">METRIC LABEL (EN)</span>
            <input
              required
              value={form.headlineLabelEn}
              onChange={(e) => updateField("headlineLabelEn", e.target.value)}
              placeholder="P95 LATENCY"
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">METRİK DEĞERİ</span>
            <input
              required
              value={form.headlineValue}
              onChange={(e) => updateField("headlineValue", e.target.value)}
              placeholder="34 ms"
              className="bento-inset w-full px-3 py-2 font-mono text-xs font-bold"
            />
          </label>
        </div>
      </div>

      {/* Section 4: Relational Tech Tags + Inline Quick Creator */}
      <div className="bento-panel p-5">
        <span className="channel-tag">
          {`04 // TEKNİK YIĞIN TAGLARI (${form.tagIds.length} SEÇİLİ)`}
        </span>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {tags.map((t) => {
            const selected = form.tagIds.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => toggleTag(t.id)}
                className={`mech-btn h-8 px-2.5 text-[11px] ${
                  selected ? "mech-btn-active" : ""
                }`}
              >
                <span className="opacity-60">{t.code}</span>
                <span>{t.name}</span>
              </button>
            );
          })}
        </div>

        {/* Inline add new tag without leaving editor */}
        <div
          className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3.5"
          style={{ borderColor: "var(--border)" }}
        >
          <input
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            placeholder="Yeni tag adı (örn. Rust, Prisma, PyTorch)"
            className="bento-inset h-8 flex-1 min-w-[200px] px-3 font-mono text-xs"
          />
          <select
            value={newTagGroup}
            onChange={(e) =>
              setNewTagGroup(
                e.target.value as "frontend3d" | "backendAi" | "embeddedIot" | "infraOps"
              )
            }
            className="bento-inset h-8 px-2 font-mono text-xs"
          >
            <option value="frontend3d">Frontend & 3D</option>
            <option value="backendAi">Backend & AI</option>
            <option value="embeddedIot">ESP32 & IoT</option>
            <option value="infraOps">Altyapı & Ops</option>
          </select>
          <button
            type="button"
            onClick={handleQuickCreateTag}
            disabled={creatingTag || !newTagName.trim()}
            className="mech-btn h-8 px-3 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>HIZLI TAG EKLE</span>
          </button>
        </div>
      </div>

      {/* Section 5: Structured Case Study Editor */}
      <div className="bento-panel p-5">
        <span className="channel-tag">{"05 // VAKA ANALİZİ (/projects/[slug])"}</span>

        <div className="mt-4 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          <label className="block">
            <span className="channel-tag mb-1 block">PROBLEM (TR)</span>
            <textarea
              rows={3}
              value={form.caseStudy.problem.tr}
              onChange={(e) =>
                updateField("caseStudy", {
                  ...form.caseStudy,
                  problem: { ...form.caseStudy.problem, tr: e.target.value },
                })
              }
              className="bento-inset w-full px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">PROBLEM (EN)</span>
            <textarea
              rows={3}
              value={form.caseStudy.problem.en}
              onChange={(e) =>
                updateField("caseStudy", {
                  ...form.caseStudy,
                  problem: { ...form.caseStudy.problem, en: e.target.value },
                })
              }
              className="bento-inset w-full px-3 py-2 text-sm"
            />
          </label>
        </div>

        {/* Architecture Blocks */}
        <div className="mt-5 border-t pt-4" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center justify-between">
            <span className="channel-tag">MİMARİ KATMANLARI</span>
            <button
              type="button"
              onClick={() =>
                updateField("caseStudy", {
                  ...form.caseStudy,
                  architecture: [
                    ...form.caseStudy.architecture,
                    { layer: "CORE // SERVICE", spec: { tr: "", en: "" } },
                  ],
                })
              }
              className="mech-btn h-7 px-2.5 text-[10px]"
            >
              <Plus className="h-3 w-3" />
              <span>KATMAN EKLE</span>
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            {form.caseStudy.architecture.map((block, idx) => (
              <div key={idx} className="bento-inset grid grid-cols-1 gap-2 p-3 lg:grid-cols-12">
                <input
                  value={block.layer}
                  onChange={(e) => {
                    const next = [...form.caseStudy.architecture];
                    next[idx] = { ...block, layer: e.target.value };
                    updateField("caseStudy", { ...form.caseStudy, architecture: next });
                  }}
                  placeholder="KATMAN ADI"
                  className="bento-panel px-2.5 py-1.5 font-mono text-xs lg:col-span-3"
                />
                <input
                  value={block.spec.tr}
                  onChange={(e) => {
                    const next = [...form.caseStudy.architecture];
                    next[idx] = { ...block, spec: { ...block.spec, tr: e.target.value } };
                    updateField("caseStudy", { ...form.caseStudy, architecture: next });
                  }}
                  placeholder="Açıklama (TR)"
                  className="bento-panel px-2.5 py-1.5 text-xs lg:col-span-4"
                />
                <input
                  value={block.spec.en}
                  onChange={(e) => {
                    const next = [...form.caseStudy.architecture];
                    next[idx] = { ...block, spec: { ...block.spec, en: e.target.value } };
                    updateField("caseStudy", { ...form.caseStudy, architecture: next });
                  }}
                  placeholder="Specification (EN)"
                  className="bento-panel px-2.5 py-1.5 text-xs lg:col-span-4"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = form.caseStudy.architecture.filter((_, i) => i !== idx);
                    updateField("caseStudy", { ...form.caseStudy, architecture: next });
                  }}
                  className="mech-btn h-8 px-2 lg:col-span-1"
                  style={{ color: "var(--status-danger)" }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Measured Telemetry Metrics */}
        <div className="mt-5 border-t pt-4" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center justify-between">
            <span className="channel-tag">ÖLÇÜLEN TELEMETRİ KARTLARI</span>
            <button
              type="button"
              onClick={() =>
                updateField("caseStudy", {
                  ...form.caseStudy,
                  telemetry: [
                    ...form.caseStudy.telemetry,
                    { label: { tr: "METRİK", en: "METRIC" }, value: "99.9%" },
                  ],
                })
              }
              className="mech-btn h-7 px-2.5 text-[10px]"
            >
              <Plus className="h-3 w-3" />
              <span>METRİK EKLE</span>
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {form.caseStudy.telemetry.map((m, idx) => (
              <div key={idx} className="bento-inset grid grid-cols-1 gap-2 p-2.5 sm:grid-cols-12">
                <input
                  value={m.label.tr}
                  onChange={(e) => {
                    const next = [...form.caseStudy.telemetry];
                    next[idx] = { ...m, label: { ...m.label, tr: e.target.value } };
                    updateField("caseStudy", { ...form.caseStudy, telemetry: next });
                  }}
                  placeholder="Etiket (TR)"
                  className="bento-panel px-2.5 py-1.5 font-mono text-xs sm:col-span-4"
                />
                <input
                  value={m.label.en}
                  onChange={(e) => {
                    const next = [...form.caseStudy.telemetry];
                    next[idx] = { ...m, label: { ...m.label, en: e.target.value } };
                    updateField("caseStudy", { ...form.caseStudy, telemetry: next });
                  }}
                  placeholder="Label (EN)"
                  className="bento-panel px-2.5 py-1.5 font-mono text-xs sm:col-span-4"
                />
                <input
                  value={m.value}
                  onChange={(e) => {
                    const next = [...form.caseStudy.telemetry];
                    next[idx] = { ...m, value: e.target.value };
                    updateField("caseStudy", { ...form.caseStudy, telemetry: next });
                  }}
                  placeholder="Değer"
                  className="bento-panel px-2.5 py-1.5 font-mono text-xs font-bold sm:col-span-3"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = form.caseStudy.telemetry.filter((_, i) => i !== idx);
                    updateField("caseStudy", { ...form.caseStudy, telemetry: next });
                  }}
                  className="mech-btn h-8 px-2 sm:col-span-1"
                  style={{ color: "var(--status-danger)" }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Outcomes */}
        <div className="mt-5 border-t pt-4" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center justify-between">
            <span className="channel-tag">TESLİM SONUÇLARI</span>
            <button
              type="button"
              onClick={() =>
                updateField("caseStudy", {
                  ...form.caseStudy,
                  outcomes: [...form.caseStudy.outcomes, { tr: "", en: "" }],
                })
              }
              className="mech-btn h-7 px-2.5 text-[10px]"
            >
              <Plus className="h-3 w-3" />
              <span>SONUÇ EKLE</span>
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {form.caseStudy.outcomes.map((o, idx) => (
              <div key={idx} className="bento-inset grid grid-cols-1 gap-2 p-2.5 sm:grid-cols-12">
                <input
                  value={o.tr}
                  onChange={(e) => {
                    const next = [...form.caseStudy.outcomes];
                    next[idx] = { ...o, tr: e.target.value };
                    updateField("caseStudy", { ...form.caseStudy, outcomes: next });
                  }}
                  placeholder="Sonuç (TR)"
                  className="bento-panel px-2.5 py-1.5 text-xs sm:col-span-5"
                />
                <input
                  value={o.en}
                  onChange={(e) => {
                    const next = [...form.caseStudy.outcomes];
                    next[idx] = { ...o, en: e.target.value };
                    updateField("caseStudy", { ...form.caseStudy, outcomes: next });
                  }}
                  placeholder="Outcome (EN)"
                  className="bento-panel px-2.5 py-1.5 text-xs sm:col-span-6"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = form.caseStudy.outcomes.filter((_, i) => i !== idx);
                    updateField("caseStudy", { ...form.caseStudy, outcomes: next });
                  }}
                  className="mech-btn h-8 px-2 sm:col-span-1"
                  style={{ color: "var(--status-danger)" }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}

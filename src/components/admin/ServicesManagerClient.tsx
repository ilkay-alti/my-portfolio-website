"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Save, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";

export interface AdminServiceRow {
  id: string;
  slug: string;
  code: string;
  nameTr: string;
  nameEn: string;
  taglineTr: string;
  taglineEn: string;
  priceGuideTr: string;
  priceGuideEn: string;
  turnaroundTr: string;
  turnaroundEn: string;
  highlighted: boolean;
  published: boolean;
  sortOrder: number;
  deliverables: Array<{ tr: string; en: string }>;
}

const EMPTY_SERVICE: Omit<AdminServiceRow, "id"> = {
  slug: "pkg-custom-sprint",
  code: "PKG.04",
  nameTr: "Yeni Hizmet Paketi",
  nameEn: "New Service Package",
  taglineTr: "Kısa kapsam açıklaması.",
  taglineEn: "Concise scope summary.",
  priceGuideTr: "Sabit Kapsam · $4K+",
  priceGuideEn: "Fixed Scope · $4K+",
  turnaroundTr: "2 – 4 HAFTA",
  turnaroundEn: "2 – 4 WEEKS",
  highlighted: false,
  published: true,
  sortOrder: 4,
  deliverables: [{ tr: "Ana teslimat maddesi", en: "Core deliverable item" }],
};

export function ServicesManagerClient({
  initialServices,
}: {
  initialServices: AdminServiceRow[];
}) {
  const router = useRouter();
  const [services, setServices] = useState<AdminServiceRow[]>(initialServices);
  const [selectedId, setSelectedId] = useState<string | "new">(
    initialServices[0]?.id ?? "new"
  );
  const [form, setForm] = useState<Omit<AdminServiceRow, "id">>(
    initialServices[0]
      ? { ...initialServices[0] }
      : { ...EMPTY_SERVICE }
  );
  const [saving, setSaving] = useState(false);

  function selectExisting(s: AdminServiceRow) {
    setSelectedId(s.id);
    const { id: _ignore, ...rest } = s;
    void _ignore;
    setForm(rest);
  }

  function startNew() {
    setSelectedId("new");
    const nextNum = services.length + 1;
    setForm({
      ...EMPTY_SERVICE,
      slug: `pkg-unit-${nextNum}`,
      code: `PKG.0${nextNum}`,
      sortOrder: nextNum,
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isNew = selectedId === "new";
      const res = await fetch(
        isNew ? "/api/admin/services" : `/api/admin/services/${selectedId}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Paket kaydedilemedi.");
      } else {
        const saved: AdminServiceRow = {
          id: json.service.id,
          ...form,
        };
        if (isNew) {
          setServices((prev) => [...prev, saved].sort((a, b) => a.sortOrder - b.sortOrder));
          setSelectedId(saved.id);
        } else {
          setServices((prev) =>
            prev
              .map((s) => (s.id === saved.id ? saved : s))
              .sort((a, b) => a.sortOrder - b.sortOrder)
          );
        }
        toast.success(`HİZMET PAKETİ KAYDEDİLDİ // ${form.code}`);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Bu hizmet paketi kalıcı olarak silinsin mi?")) return;
    const res = await fetch(`/api/admin/services/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Silinemedi.");
      return;
    }
    const remaining = services.filter((s) => s.id !== id);
    setServices(remaining);
    if (remaining[0]) selectExisting(remaining[0]);
    else startNew();
    toast.success("Paket silindi.");
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Package Selector List */}
      <div className="bento-panel flex flex-col gap-2.5 p-4 lg:col-span-4">
        <div className="flex items-center justify-between">
          <span className="channel-tag">{`CH.06 PAKETLERİ (${services.length})`}</span>
          <button type="button" onClick={startNew} className="mech-btn mech-btn-signal h-7 px-2.5 text-[10px]">
            <Plus className="h-3 w-3" />
            <span>YENİ PAKET</span>
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {services.map((s) => {
            const active = selectedId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => selectExisting(s)}
                className={`flex flex-col items-start rounded-[2px] border p-3 text-left transition-colors ${
                  active
                    ? "border-[var(--signal)] bg-[var(--signal-dim)]"
                    : "border-[var(--border)] bg-[var(--surface-inset)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="flex w-full items-center justify-between font-mono text-xs">
                  <span className="font-bold" style={{ color: "var(--signal)" }}>
                    {s.code}
                  </span>
                  <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                    {s.published ? "YAYINDA" : "GİZLİ"}
                  </span>
                </div>
                <span className="mt-1 text-sm font-semibold">{s.nameTr}</span>
                <span className="mt-0.5 font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                  {s.priceGuideTr} · {s.turnaroundTr}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Package Editor */}
      <form onSubmit={handleSave} className="bento-panel flex flex-col gap-4 p-5 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--border)" }}>
          <span className="channel-tag">
            {selectedId === "new" ? "YENİ HİZMET PAKETİ" : `DÜZENLE // ${form.code}`}
          </span>
          <div className="flex items-center gap-2">
            {selectedId !== "new" && (
              <button
                type="button"
                onClick={() => handleDelete(selectedId)}
                className="mech-btn h-8 px-2.5"
                style={{ color: "var(--status-danger)" }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>SİL</span>
              </button>
            )}
            <button type="submit" disabled={saving} className="mech-btn mech-btn-signal h-8 px-4">
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? "KAYDEDİLİYOR..." : "KAYDET"}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="channel-tag mb-1 block">KOD</span>
            <input
              required
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">SLUG</span>
            <input
              required
              value={form.slug}
              onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">SIRA</span>
            <input
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm((p) => ({ ...p, sortOrder: Number(e.target.value) || 0 }))}
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="channel-tag mb-1 block">PAKET ADI (TR)</span>
            <input
              required
              value={form.nameTr}
              onChange={(e) => setForm((p) => ({ ...p, nameTr: e.target.value }))}
              className="bento-inset w-full px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">PACKAGE NAME (EN)</span>
            <input
              required
              value={form.nameEn}
              onChange={(e) => setForm((p) => ({ ...p, nameEn: e.target.value }))}
              className="bento-inset w-full px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">AÇIKLAMA (TR)</span>
            <textarea
              required
              rows={2}
              value={form.taglineTr}
              onChange={(e) => setForm((p) => ({ ...p, taglineTr: e.target.value }))}
              className="bento-inset w-full px-3 py-2 text-xs"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">TAGLINE (EN)</span>
            <textarea
              required
              rows={2}
              value={form.taglineEn}
              onChange={(e) => setForm((p) => ({ ...p, taglineEn: e.target.value }))}
              className="bento-inset w-full px-3 py-2 text-xs"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">FİYAT REHBERİ (TR)</span>
            <input
              required
              value={form.priceGuideTr}
              onChange={(e) => setForm((p) => ({ ...p, priceGuideTr: e.target.value }))}
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">PRICE GUIDE (EN)</span>
            <input
              required
              value={form.priceGuideEn}
              onChange={(e) => setForm((p) => ({ ...p, priceGuideEn: e.target.value }))}
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">TESLİM SÜRESİ (TR)</span>
            <input
              required
              value={form.turnaroundTr}
              onChange={(e) => setForm((p) => ({ ...p, turnaroundTr: e.target.value }))}
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="channel-tag mb-1 block">TURNAROUND (EN)</span>
            <input
              required
              value={form.turnaroundEn}
              onChange={(e) => setForm((p) => ({ ...p, turnaroundEn: e.target.value }))}
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-5 font-mono text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm((p) => ({ ...p, published: e.target.checked }))}
            />
            <span>Canlı Sitede Yayınla</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.highlighted}
              onChange={(e) => setForm((p) => ({ ...p, highlighted: e.target.checked }))}
            />
            <Star className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
            <span>Önerilen Paket Olarak Vurgula</span>
          </label>
        </div>

        {/* Deliverables */}
        <div className="border-t pt-4" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center justify-between">
            <span className="channel-tag">TESLİMAT MADDELERİ</span>
            <button
              type="button"
              onClick={() =>
                setForm((p) => ({
                  ...p,
                  deliverables: [...p.deliverables, { tr: "", en: "" }],
                }))
              }
              className="mech-btn h-7 px-2.5 text-[10px]"
            >
              <Plus className="h-3 w-3" />
              <span>MADDE EKLE</span>
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {form.deliverables.map((d, idx) => (
              <div key={idx} className="bento-inset grid grid-cols-1 gap-2 p-2.5 sm:grid-cols-12">
                <input
                  required
                  value={d.tr}
                  onChange={(e) => {
                    const next = [...form.deliverables];
                    next[idx] = { ...d, tr: e.target.value };
                    setForm((p) => ({ ...p, deliverables: next }));
                  }}
                  placeholder="Teslimat (TR)"
                  className="bento-panel px-2.5 py-1.5 text-xs sm:col-span-5"
                />
                <input
                  required
                  value={d.en}
                  onChange={(e) => {
                    const next = [...form.deliverables];
                    next[idx] = { ...d, en: e.target.value };
                    setForm((p) => ({ ...p, deliverables: next }));
                  }}
                  placeholder="Deliverable (EN)"
                  className="bento-panel px-2.5 py-1.5 text-xs sm:col-span-6"
                />
                <button
                  type="button"
                  disabled={form.deliverables.length <= 1}
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      deliverables: p.deliverables.filter((_, i) => i !== idx),
                    }))
                  }
                  className="mech-btn h-8 px-2 disabled:opacity-40 sm:col-span-1"
                  style={{ color: "var(--status-danger)" }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}

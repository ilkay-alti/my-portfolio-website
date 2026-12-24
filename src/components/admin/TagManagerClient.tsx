"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

export interface AdminTagRow {
  id: string;
  name: string;
  code: string;
  group: "frontend3d" | "backendAi" | "embeddedIot" | "infraOps";
  spec: string;
  showInPatchBay: boolean;
  sortOrder: number;
  linkedProjects: Array<{ id: string; serialCode: string; name: string }>;
}

const GROUP_LABELS: Record<AdminTagRow["group"], string> = {
  frontend3d: "01 // Frontend & 3D",
  backendAi: "02 // Backend & AI",
  embeddedIot: "03 // ESP32 & IoT",
  infraOps: "04 // Altyapı & Ops",
};

export function TagManagerClient({ initialTags }: { initialTags: AdminTagRow[] }) {
  const router = useRouter();
  const [tags, setTags] = useState<AdminTagRow[]>(initialTags);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [code, setCode] = useState(`J-${String(initialTags.length + 1).padStart(2, "0")}`);
  const [group, setGroup] = useState<AdminTagRow["group"]>("frontend3d");
  const [spec, setSpec] = useState("");
  const [showInPatchBay, setShowInPatchBay] = useState(true);
  const [sortOrder, setSortOrder] = useState(initialTags.length + 1);
  const [saving, setSaving] = useState(false);

  function resetForm(nextCount = tags.length + 1) {
    setEditingId(null);
    setName("");
    setCode(`J-${String(nextCount).padStart(2, "0")}`);
    setGroup("frontend3d");
    setSpec("");
    setShowInPatchBay(true);
    setSortOrder(nextCount);
  }

  function startEdit(tag: AdminTagRow) {
    setEditingId(tag.id);
    setName(tag.name);
    setCode(tag.code);
    setGroup(tag.group);
    setSpec(tag.spec);
    setShowInPatchBay(tag.showInPatchBay);
    setSortOrder(tag.sortOrder);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const endpoint = editingId ? `/api/admin/tags/${editingId}` : "/api/admin/tags";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, code, group, spec, showInPatchBay, sortOrder }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Tag kaydedilemedi.");
      } else {
        if (editingId) {
          setTags((prev) =>
            prev
              .map((t) =>
                t.id === editingId
                  ? { ...t, name, code, group, spec, showInPatchBay, sortOrder }
                  : t
              )
              .sort((a, b) => a.sortOrder - b.sortOrder)
          );
          toast.success(`TAG GÜNCELLENDİ // ${name} (bağlı tüm projelere yansıdı)`);
        } else {
          const added: AdminTagRow = {
            id: json.tag.id,
            name: json.tag.name,
            code: json.tag.code,
            group: json.tag.group,
            spec: json.tag.spec,
            showInPatchBay: json.tag.showInPatchBay,
            sortOrder: json.tag.sortOrder,
            linkedProjects: [],
          };
          setTags((prev) => [...prev, added].sort((a, b) => a.sortOrder - b.sortOrder));
          toast.success(`YENİ TAG EKLENDİ // ${added.name}`);
        }
        resetForm(tags.length + 2);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePatchBay(tag: AdminTagRow) {
    const next = !tag.showInPatchBay;
    const res = await fetch(`/api/admin/tags/${tag.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ showInPatchBay: next }),
    });
    if (!res.ok) {
      toast.error("Güncellenemedi.");
      return;
    }
    setTags((prev) =>
      prev.map((t) => (t.id === tag.id ? { ...t, showInPatchBay: next } : t))
    );
    toast.success(`${tag.name} Patch Bay'de ${next ? "görünür" : "gizli"}.`);
    router.refresh();
  }

  async function handleDelete(tag: AdminTagRow) {
    if (
      !window.confirm(
        `"${tag.name}" tag'ını silmek istediğinize emin misiniz? (${tag.linkedProjects.length} projeden bağlantısı kalkacak)`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/tags/${tag.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Tag silinemedi.");
      return;
    }
    setTags((prev) => prev.filter((t) => t.id !== tag.id));
    if (editingId === tag.id) resetForm();
    toast.success(`TAG SİLİNDİ // ${tag.name}`);
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Create / Edit Tag Form */}
      <div className="bento-panel h-fit p-5 lg:col-span-4">
        <div className="flex items-center justify-between">
          <span className="channel-tag">
            {editingId ? "TAG DÜZENLE" : "YENİ TAG / SOKET EKLE"}
          </span>
          {editingId && (
            <button
              type="button"
              onClick={() => resetForm()}
              className="mech-btn h-7 px-2 text-[10px]"
            >
              <X className="h-3 w-3" />
              <span>İPTAL</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSave} className="mt-4 flex flex-col gap-3">
          <label className="block">
            <span className="channel-tag mb-1 block">TAG ADI</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn. Rust, Next.js, Docker"
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="channel-tag mb-1 block">SOKET KODU</span>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="J-16"
                className="bento-inset w-full px-3 py-2 font-mono text-xs"
              />
            </label>
            <label className="block">
              <span className="channel-tag mb-1 block">SIRA</span>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                className="bento-inset w-full px-3 py-2 font-mono text-xs"
              />
            </label>
          </div>

          <label className="block">
            <span className="channel-tag mb-1 block">PATCH BAY GRUBU</span>
            <select
              value={group}
              onChange={(e) => setGroup(e.target.value as AdminTagRow["group"])}
              className="bento-inset w-full px-2.5 py-2 font-mono text-xs"
            >
              {Object.entries(GROUP_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="channel-tag mb-1 block">KISA TEKNİK SPEC</span>
            <input
              value={spec}
              onChange={(e) => setSpec(e.target.value)}
              placeholder="Örn. Async · Zero-Cost"
              className="bento-inset w-full px-3 py-2 font-mono text-xs"
            />
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-xs">
            <input
              type="checkbox"
              checked={showInPatchBay}
              onChange={(e) => setShowInPatchBay(e.target.checked)}
            />
            <span>CH.05 Patch Bay ızgarasında göster</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="mech-btn mech-btn-signal mt-2 h-9 w-full disabled:opacity-60"
          >
            {editingId ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{saving ? "KAYDEDİLİYOR..." : editingId ? "GÜNCELLE" : "TAG OLUŞTUR"}</span>
          </button>
        </form>
      </div>

      {/* Right: Relational Tags Table */}
      <div className="bento-panel p-5 lg:col-span-8">
        <div className="flex items-center justify-between">
          <span className="channel-tag">{`TÜM TAGLAR & PATCH BAY SOKETLERİ (${tags.length})`}</span>
        </div>

        <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--border)" }}>
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr
                className="border-b font-mono text-[10px]"
                style={{
                  borderColor: "var(--border)",
                  backgroundColor: "var(--surface-2)",
                  color: "var(--text-muted)",
                }}
              >
                <th className="px-3 py-2">KOD</th>
                <th className="px-3 py-2">TAG / SPEC</th>
                <th className="px-3 py-2">GRUP</th>
                <th className="px-3 py-2">BAĞLI MODÜLLER</th>
                <th className="px-3 py-2">PATCH BAY</th>
                <th className="px-3 py-2 text-right">İŞLEM</th>
              </tr>
            </thead>
            <tbody className="divide-y text-xs" style={{ borderColor: "var(--border)" }}>
              {tags.map((tag) => (
                <tr key={tag.id} style={{ borderColor: "var(--border)" }}>
                  <td className="px-3 py-2.5 font-mono font-bold" style={{ color: "var(--signal)" }}>
                    {tag.code}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-mono font-semibold">{tag.name}</div>
                    <div className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                      {tag.spec || "—"}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                    {GROUP_LABELS[tag.group]}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {tag.linkedProjects.length === 0 ? (
                        <span className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                          0
                        </span>
                      ) : (
                        tag.linkedProjects.map((p) => (
                          <span
                            key={p.id}
                            className="border px-1.5 py-0.5 font-mono text-[10px]"
                            style={{ borderColor: "var(--border)" }}
                            title={p.name}
                          >
                            {p.serialCode}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleTogglePatchBay(tag)}
                      className={`mech-btn h-7 px-2 text-[10px] ${
                        tag.showInPatchBay ? "mech-btn-active" : ""
                      }`}
                    >
                      {tag.showInPatchBay ? (
                        <Eye className="h-3 w-3" />
                      ) : (
                        <EyeOff className="h-3 w-3" />
                      )}
                      <span>{tag.showInPatchBay ? "AÇIK" : "GİZLİ"}</span>
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(tag)}
                        className="mech-btn h-7 px-2"
                        title="Düzenle"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tag)}
                        className="mech-btn h-7 px-2"
                        style={{ color: "var(--status-danger)" }}
                        title="Sil"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

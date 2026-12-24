"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Inbox, Mail, Save, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

export type InquiryStatus = "NEW" | "SCOPING" | "PROPOSAL_SENT" | "WON" | "ARCHIVED";

export interface AdminInquiryRow {
  id: string;
  dispatchId: string;
  name: string;
  email: string;
  packageId: string;
  budget: string;
  message: string;
  locale: string;
  status: InquiryStatus;
  adminNote: string;
  createdAt: string;
}

const STATUS_META: Record<
  InquiryStatus,
  { label: string; color: string; bg: string; border: string }
> = {
  NEW: {
    label: "YENİ",
    color: "var(--signal)",
    bg: "var(--signal-dim)",
    border: "var(--signal-border)",
  },
  SCOPING: {
    label: "ANALİZ",
    color: "var(--status-amber)",
    bg: "var(--status-amber-bg)",
    border: "var(--status-amber-border)",
  },
  PROPOSAL_SENT: {
    label: "TEKLİF GÖNDERİLDİ",
    color: "var(--status-info)",
    bg: "var(--status-info-bg)",
    border: "var(--status-info-border)",
  },
  WON: {
    label: "ONAYLANDI",
    color: "var(--status-success)",
    bg: "var(--status-success-bg)",
    border: "var(--status-success-border)",
  },
  ARCHIVED: {
    label: "ARŞİV",
    color: "var(--text-muted)",
    bg: "var(--surface-2)",
    border: "var(--border)",
  },
};

const STATUS_KEYS: InquiryStatus[] = [
  "NEW",
  "SCOPING",
  "PROPOSAL_SENT",
  "WON",
  "ARCHIVED",
];

function formatDateTr(iso: string): string {
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function InquiriesClient({
  initialInquiries,
}: {
  initialInquiries: AdminInquiryRow[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<AdminInquiryRow[]>(initialInquiries);
  const [filter, setFilter] = useState<InquiryStatus | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    initialInquiries[0]?.id ?? null
  );
  const [noteDraft, setNoteDraft] = useState<string>(
    initialInquiries[0]?.adminNote ?? ""
  );
  const [statusDraft, setStatusDraft] = useState<InquiryStatus>(
    initialInquiries[0]?.status ?? "NEW"
  );
  const [saving, setSaving] = useState(false);

  const counts = useMemo(() => {
    const map: Record<string, number> = { ALL: items.length };
    for (const s of STATUS_KEYS) map[s] = 0;
    for (const item of items) {
      map[item.status] = (map[item.status] ?? 0) + 1;
    }
    return map;
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "ALL" && item.status !== filter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.dispatchId.toLowerCase().includes(q) ||
        item.packageId.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [items, filter, query]);

  const selected = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId]
  );

  function selectInquiry(row: AdminInquiryRow) {
    setSelectedId(row.id);
    setStatusDraft(row.status);
    setNoteDraft(row.adminNote);
  }

  async function saveSelected() {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/inquiries/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: statusDraft,
          adminNote: noteDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Güncelleme Hatası", { description: data.error });
        return;
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id === selected.id
            ? { ...item, status: statusDraft, adminNote: noteDraft }
            : item
        )
      );
      toast.success("Talep Güncellendi", {
        description: `${selected.dispatchId} · ${STATUS_META[statusDraft].label}`,
      });
      router.refresh();
    } catch {
      toast.error("Sunucu bağlantı hatası.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteSelected() {
    if (!selected) return;
    const ok = window.confirm(
      `${selected.dispatchId} (${selected.name}) talebi kalıcı olarak silinsin mi?`
    );
    if (!ok) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/inquiries/${selected.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error("Silinemedi", { description: data.error });
        return;
      }
      const next = items.filter((i) => i.id !== selected.id);
      setItems(next);
      const fallback = next[0] ?? null;
      setSelectedId(fallback?.id ?? null);
      setStatusDraft(fallback?.status ?? "NEW");
      setNoteDraft(fallback?.adminNote ?? "");
      toast.success("Talep Silindi", { description: selected.dispatchId });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bento-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="channel-tag" style={{ color: "var(--signal)" }}>
            {"ADM.05 // CRM GELEN KUTUSU"}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight">
            Teklif &amp; İletişim Talepleri
          </h1>
          <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
            CH.06 iletişim formu ve TEKLİF AL çekmecesinden gelen tüm kayıtlar.
          </p>
        </div>

        <div className="relative min-w-[230px]">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="İsim, e-posta, ID ara..."
            className="bento-inset w-full pl-8 pr-3 py-2 font-mono text-xs focus:outline-none"
          />
        </div>
      </div>

      {/* Status Filter Strip */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setFilter("ALL")}
          className={`mech-btn h-8 px-3 text-[11px] ${
            filter === "ALL" ? "mech-btn-active" : ""
          }`}
        >
          TÜMÜ ({counts.ALL ?? 0})
        </button>
        {STATUS_KEYS.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`mech-btn h-8 px-3 text-[11px] ${
              filter === st ? "mech-btn-active" : ""
            }`}
          >
            {STATUS_META[st].label} ({counts[st] ?? 0})
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="bento-panel p-10 text-center space-y-2">
          <Inbox className="w-8 h-8 mx-auto" style={{ color: "var(--text-muted)" }} />
          <p
            className="font-mono text-xs uppercase tracking-widest"
            style={{ color: "var(--text-muted)" }}
          >
            HENÜZ TEKLİF TALEBİ YOK
          </p>
          <p
            className="text-xs max-w-md mx-auto"
            style={{ color: "var(--text-muted)" }}
          >
            Ana sayfadaki CH.06 iletişim formu veya üst bardaki TEKLİF AL çekmecesi
            doldurulduğunda kayıtlar otomatik olarak burada görünür.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left List */}
          <div className="lg:col-span-5 bento-panel max-h-[680px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div
                className="p-6 text-center font-mono text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                Filtreyle eşleşen talep bulunamadı.
              </div>
            ) : (
              filtered.map((row) => {
                const active = row.id === selectedId;
                const badge = STATUS_META[row.status] ?? STATUS_META.NEW;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => selectInquiry(row)}
                    className="w-full text-left p-4 transition-colors block border-b"
                    style={{
                      borderColor: "var(--border)",
                      backgroundColor: active ? "var(--signal-dim)" : "transparent",
                      borderLeftWidth: active ? "2px" : "0px",
                      borderLeftColor: active ? "var(--signal)" : "transparent",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono text-[10px] tracking-wider"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {row.dispatchId}
                      </span>
                      <span
                        className="font-mono text-[10px] px-1.5 py-0.5 border"
                        style={{
                          color: badge.color,
                          backgroundColor: badge.bg,
                          borderColor: badge.border,
                        }}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold truncate">{row.name}</p>
                    <p
                      className="font-mono text-[11px] truncate"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {row.email}
                    </p>
                    <p
                      className="mt-1.5 text-xs line-clamp-2"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {row.message}
                    </p>
                    <div
                      className="mt-2 flex items-center justify-between font-mono text-[10px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <span>{row.packageId.toUpperCase()}</span>
                      <span>{formatDateTr(row.createdAt)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Detail Panel */}
          <div className="lg:col-span-7 bento-panel p-5">
            {!selected ? (
              <p className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                Detayları incelemek için soldan bir talep seçin.
              </p>
            ) : (
              <div className="space-y-5">
                <div
                  className="flex flex-wrap items-start justify-between gap-3 border-b pb-4"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div>
                    <p className="font-mono text-[11px]" style={{ color: "var(--signal)" }}>
                      {selected.dispatchId} · {selected.locale.toUpperCase()}
                    </p>
                    <h2 className="mt-1 text-lg font-bold">{selected.name}</h2>
                    <p className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                      {selected.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(
                        `Re: MatrixFolio Teklif Talebi (${selected.dispatchId})`
                      )}`}
                      className="mech-btn h-8 px-3 text-xs"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      E-POSTA YANITLA
                    </a>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={deleteSelected}
                      className="mech-btn h-8 px-3 text-xs"
                      style={{ color: "var(--status-danger)" }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      SİL
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bento-inset p-3">
                    <p className="font-mono text-[10px] uppercase" style={{ color: "var(--text-muted)" }}>
                      PAKET
                    </p>
                    <p className="mt-1 font-mono text-xs font-semibold">
                      {selected.packageId}
                    </p>
                  </div>
                  <div className="bento-inset p-3">
                    <p className="font-mono text-[10px] uppercase" style={{ color: "var(--text-muted)" }}>
                      BÜTÇE ARALIĞI
                    </p>
                    <p className="mt-1 font-mono text-xs font-semibold">
                      {selected.budget || "Belirtilmedi"}
                    </p>
                  </div>
                  <div className="bento-inset p-3">
                    <p className="font-mono text-[10px] uppercase" style={{ color: "var(--text-muted)" }}>
                      TARİH
                    </p>
                    <p className="mt-1 font-mono text-xs font-semibold">
                      {formatDateTr(selected.createdAt)}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="channel-tag mb-1.5">MÜŞTERİ MESAJI / PROJE ÖZETİ</p>
                  <div className="bento-inset p-4 text-sm leading-relaxed whitespace-pre-wrap">
                    {selected.message}
                  </div>
                </div>

                <div
                  className="border-t pt-4 space-y-4"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="channel-tag block mb-1.5">CRM DURUMU</span>
                      <select
                        value={statusDraft}
                        onChange={(e) =>
                          setStatusDraft(e.target.value as InquiryStatus)
                        }
                        className="bento-inset w-full px-3 py-2 font-mono text-xs focus:outline-none"
                      >
                        {STATUS_KEYS.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_META[st].label} ({st})
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block">
                    <span className="channel-tag block mb-1.5">
                      ÖZEL ADMİN NOTU (SADECE SİZE GÖRÜNÜR)
                    </span>
                    <textarea
                      rows={4}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Görüşme notları, tahmini süre, fiyat notu..."
                      className="bento-inset w-full p-3 text-xs focus:outline-none"
                    />
                  </label>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={saveSelected}
                      className="mech-btn mech-btn-signal h-9 px-4 text-xs"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {saving ? "KAYDEDİLİYOR..." : "DURUMU & NOTU KAYDET"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

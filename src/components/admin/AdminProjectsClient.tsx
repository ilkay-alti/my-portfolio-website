"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FolderPlus,
  GitBranch,
  Pencil,
  RefreshCw,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { GitHubRepoItem } from "@/lib/github-sync";
import {
  DEFAULT_AUTO_SYNC_CONFIG,
  EMPTY_AUTO_SYNC_STATE,
  type GitHubAutoSyncConfig,
  type GitHubAutoSyncState,
} from "@/lib/github-auto-sync-types";
import {
  GitHubAutoSyncPanel,
  type AutoSyncCapabilities,
} from "./GitHubAutoSyncPanel";

export interface AdminProjectRow {
  id: string;
  slug: string;
  serialCode: string;
  name: string;
  featured: boolean;
  published: boolean;
  sortOrder: number;
  category: string;
  status: string;
  year: number;
  stars: number | null;
  impactScore: number;
  githubRepoFullName: string | null;
  latestReleaseTag?: string | null;
  tagNames: string[];
}

interface EnrichedRepo extends GitHubRepoItem {
  importedProjectId: string | null;
  importedSlug: string | null;
  isIgnored?: boolean;
}

export interface InitialAutoSyncProp {
  config: GitHubAutoSyncConfig;
  state: GitHubAutoSyncState;
  nextRunAt: string | null;
  capabilities: AutoSyncCapabilities;
}

export function AdminProjectsClient({
  initialProjects,
  initialTab = "list",
  initialAutoSync,
}: {
  initialProjects: AdminProjectRow[];
  initialTab?: "list" | "github" | "autosync";
  initialAutoSync?: InitialAutoSyncProp;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"list" | "github" | "autosync">(initialTab);
  const [projects, setProjects] = useState<AdminProjectRow[]>(initialProjects);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [syncingStars, setSyncingStars] = useState(false);

  // GitHub Importer state
  const [repos, setRepos] = useState<EnrichedRepo[] | null>(null);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [repoSearch, setRepoSearch] = useState("");
  const [hideForks, setHideForks] = useState(true);

  async function loadGitHubRepos() {
    setLoadingRepos(true);
    try {
      const res = await fetch("/api/admin/github/repos");
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "GitHub repoları çekilemedi.");
      } else {
        setRepos(json.repos);
        toast.success(`${json.repos.length} GitHub reposu yüklendi.`);
      }
    } catch {
      toast.error("GitHub bağlantısı sırasında hata oluştu.");
    } finally {
      setLoadingRepos(false);
    }
  }

  function handleOpenGithubTab() {
    setTab("github");
    if (repos === null && !loadingRepos) {
      loadGitHubRepos();
    }
  }

  async function quickToggle(
    id: string,
    patch: { featured?: boolean; published?: boolean; sortOrder?: number }
  ) {
    const res = await fetch(`/api/admin/projects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ _quick: true, ...patch }),
    });
    if (!res.ok) {
      toast.error("Güncelleme başarısız.");
      return;
    }
    setProjects((prev) =>
      prev
        .map((p) => (p.id === id ? { ...p, ...patch } : p))
        .sort((a, b) => a.sortOrder - b.sortOrder || b.year - a.year)
    );
    toast.success("Proje güncellendi.");
    router.refresh();
  }

  async function handleDelete(project: AdminProjectRow) {
    const confirmMsg = project.githubRepoFullName
      ? `"${project.name}" (${project.serialCode}) kalıcı olarak silinsin mi? (${project.githubRepoFullName} otomatik senkron yoksayılanlara eklenecek.)`
      : `"${project.name}" (${project.serialCode}) kalıcı olarak silinsin mi?`;
    if (!window.confirm(confirmMsg)) {
      return;
    }
    const query = project.githubRepoFullName ? "?ignoreRepo=1" : "";
    const res = await fetch(`/api/admin/projects/${project.id}${query}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Proje silinemedi.");
      return;
    }
    setProjects((prev) => prev.filter((p) => p.id !== project.id));
    toast.success(
      project.githubRepoFullName
        ? `${project.serialCode} silindi ve ${project.githubRepoFullName} yoksayılanlara eklendi.`
        : `${project.serialCode} silindi.`
    );
    router.refresh();
  }

  async function handleToggleIgnoreRepo(repo: EnrichedRepo) {
    const nextIgnored = !repo.isIgnored;
    const res = await fetch("/api/admin/github/auto-sync", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        nextIgnored
          ? { addIgnoredRepo: repo.fullName }
          : { removeIgnoredRepo: repo.fullName }
      ),
    });
    if (!res.ok) {
      toast.error("Yoksayma durumu güncellenemedi.");
      return;
    }
    setRepos((prev) =>
      prev
        ? prev.map((r) => (r.id === repo.id ? { ...r, isIgnored: nextIgnored } : r))
        : prev
    );
    toast.success(
      nextIgnored
        ? `${repo.fullName} otomatik senkron için yoksayıldı.`
        : `${repo.fullName} yoksayılanlardan çıkarıldı.`
    );
    router.refresh();
  }

  async function handleSyncStars() {
    setSyncingStars(true);
    try {
      const res = await fetch("/api/admin/projects/sync-stars", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Yıldızlar güncellenemedi.");
      } else {
        toast.success(`${json.updatedCount} GitHub projesinin yıldızları güncellendi.`);
        router.refresh();
      }
    } catch {
      toast.error("Bağlantı hatası.");
    } finally {
      setSyncingStars(false);
    }
  }

  function importRepo(repo: EnrichedRepo) {
    const params = new URLSearchParams({
      ghName: repo.name,
      ghFullName: repo.fullName,
      ghDesc: repo.description,
      ghUrl: repo.htmlUrl,
      ghHome: repo.homepage,
      ghStars: String(repo.stars),
      ghLang: repo.language,
      ghTopics: repo.topics.join(","),
      ghYear: String(new Date(repo.pushedAt || repo.updatedAt).getFullYear()),
    });
    router.push(`/admin/projects/new?${params.toString()}`);
  }

  const filteredProjects = projects.filter((p) => {
    if (categoryFilter !== "all" && p.category !== categoryFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.serialCode.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      p.tagNames.some((t) => t.toLowerCase().includes(q))
    );
  });

  const filteredRepos = (repos ?? []).filter((r) => {
    if (hideForks && r.isFork) return false;
    if (!repoSearch.trim()) return true;
    const q = repoSearch.toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      r.language.toLowerCase().includes(q) ||
      r.topics.some((t) => t.toLowerCase().includes(q))
    );
  });

  return (
    <div className="bento-panel p-5">
      {/* Top Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab("list")}
            className={`mech-btn h-8 px-3 ${tab === "list" ? "mech-btn-active" : ""}`}
          >
            <span>PROJELERİM ({projects.length})</span>
          </button>
          <button
            type="button"
            onClick={handleOpenGithubTab}
            className={`mech-btn h-8 px-3 ${tab === "github" ? "mech-btn-active" : ""}`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            <span>GİTHUB&apos;DAN REPO İÇE AKTAR</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("autosync")}
            className={`mech-btn h-8 px-3 ${tab === "autosync" ? "mech-btn-active" : ""}`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>OTOMATİK SENKRON</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncStars}
            disabled={syncingStars}
            className="mech-btn h-8 px-3 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingStars ? "animate-spin" : ""}`} />
            <span>YILDIZLARI GÜNCELLE</span>
          </button>
          <Link href="/admin/projects/new" className="mech-btn mech-btn-signal h-8 px-3">
            <FolderPlus className="h-3.5 w-3.5" />
            <span>YENİ PROJE</span>
          </Link>
        </div>
      </div>

      {tab === "autosync" ? (
        <GitHubAutoSyncPanel
          initialConfig={initialAutoSync?.config ?? DEFAULT_AUTO_SYNC_CONFIG}
          initialState={initialAutoSync?.state ?? EMPTY_AUTO_SYNC_STATE}
          initialNextRunAt={initialAutoSync?.nextRunAt ?? null}
          capabilities={initialAutoSync?.capabilities}
        />
      ) : tab === "list" ? (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              {["all", "AI", "3D", "ESP32/IoT", "Web"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategoryFilter(c)}
                  className={`mech-btn h-7 px-2.5 text-[10px] ${
                    categoryFilter === c ? "mech-btn-active" : ""
                  }`}
                >
                  {c === "all" ? "TÜMÜ" : c}
                </button>
              ))}
            </div>
            <label className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Proje, kod veya tag ara..."
                className="bento-inset h-8 w-full pr-3 pl-8 font-mono text-xs"
              />
            </label>
          </div>

          <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--border)" }}>
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr
                  className="border-b font-mono text-[10px] tracking-[0.1em]"
                  style={{
                    borderColor: "var(--border)",
                    backgroundColor: "var(--surface-2)",
                    color: "var(--text-muted)",
                  }}
                >
                  <th className="px-3 py-2.5">SIRA</th>
                  <th className="px-3 py-2.5">MODÜL</th>
                  <th className="px-3 py-2.5">KATEGORİ</th>
                  <th className="px-3 py-2.5">TAGLAR</th>
                  <th className="px-3 py-2.5">VİTRİN (CH.03)</th>
                  <th className="px-3 py-2.5">DURUM</th>
                  <th className="px-3 py-2.5 text-right">İŞLEM</th>
                </tr>
              </thead>
              <tbody className="divide-y text-xs" style={{ borderColor: "var(--border)" }}>
                {filteredProjects.map((p) => (
                  <tr key={p.id} style={{ borderColor: "var(--border)" }}>
                    <td className="px-3 py-2.5 font-mono">
                      <div className="flex items-center gap-1">
                        <span className="w-5 text-center">{p.sortOrder}</span>
                        <button
                          type="button"
                          onClick={() =>
                            quickToggle(p.id, { sortOrder: Math.max(0, p.sortOrder - 1) })
                          }
                          className="mech-btn h-6 w-6 p-0"
                          title="Yukarı al"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => quickToggle(p.id, { sortOrder: p.sortOrder + 1 })}
                          className="mech-btn h-6 w-6 p-0"
                          title="Aşağı al"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold" style={{ color: "var(--signal)" }}>
                          {p.serialCode}
                        </span>
                        <span className="font-semibold">{p.name}</span>
                        {p.latestReleaseTag && (
                          <span
                            className="border px-1.5 py-0.5 font-mono text-[10px] font-bold"
                            style={{
                              borderColor: "var(--signal-border)",
                              backgroundColor: "var(--signal-dim)",
                              color: "var(--signal)",
                            }}
                          >
                            {p.latestReleaseTag}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                        /{p.slug} · {p.year} · ★ {p.stars ?? p.impactScore}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px]">{p.category}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex max-w-[230px] flex-wrap gap-1">
                        {p.tagNames.slice(0, 4).map((t) => (
                          <span
                            key={t}
                            className="border px-1.5 py-0.5 font-mono text-[10px]"
                            style={{ borderColor: "var(--border)" }}
                          >
                            {t}
                          </span>
                        ))}
                        {p.tagNames.length > 4 && (
                          <span className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                            +{p.tagNames.length - 4}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => quickToggle(p.id, { featured: !p.featured })}
                        className={`mech-btn h-7 px-2 text-[10px] ${
                          p.featured ? "mech-btn-active" : ""
                        }`}
                      >
                        <Star className="h-3 w-3" />
                        <span>{p.featured ? "VİTRİNDE" : "NORMAL"}</span>
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => quickToggle(p.id, { published: !p.published })}
                        className={`mech-btn h-7 px-2 text-[10px] ${
                          p.published ? "mech-btn-active" : ""
                        }`}
                      >
                        {p.published ? (
                          <Eye className="h-3 w-3" />
                        ) : (
                          <EyeOff className="h-3 w-3" />
                        )}
                        <span>{p.published ? "YAYINDA" : "TASLAK"}</span>
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/projects/${p.slug}`}
                          target="_blank"
                          className="mech-btn h-7 px-2"
                          title="Canlı Vaka Sayfası"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                        <Link
                          href={`/admin/projects/${p.id}`}
                          className="mech-btn h-7 px-2.5"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>DÜZENLE</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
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
        </>
      ) : (
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative w-64">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                />
                <input
                  type="search"
                  value={repoSearch}
                  onChange={(e) => setRepoSearch(e.target.value)}
                  placeholder="GitHub repo, dil veya topic ara..."
                  className="bento-inset h-8 w-full pr-3 pl-8 font-mono text-xs"
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs">
                <input
                  type="checkbox"
                  checked={hideForks}
                  onChange={(e) => setHideForks(e.target.checked)}
                />
                <span>Fork repoları gizle</span>
              </label>
            </div>

            <button
              type="button"
              onClick={loadGitHubRepos}
              disabled={loadingRepos}
              className="mech-btn h-8 px-3"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingRepos ? "animate-spin" : ""}`} />
              <span>{loadingRepos ? "ÇEKİLİYOR..." : "REPOLARI YENİLE"}</span>
            </button>
          </div>

          {loadingRepos && !repos ? (
            <div className="mt-8 text-center font-mono text-xs" style={{ color: "var(--text-muted)" }}>
              GitHub repoları çekiliyor...
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredRepos.map((repo) => (
                <div
                  key={repo.id}
                  className="bento-inset flex flex-col justify-between p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold">{repo.name}</span>
                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        <span
                          className="border px-1.5 py-0.5"
                          style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                        >
                          {repo.language}
                        </span>
                        <span style={{ color: "var(--signal)" }}>★ {repo.stars}</span>
                        {repo.isPrivate && (
                          <span className="border px-1.5 py-0.5" style={{ borderColor: "var(--signal-border)", color: "var(--signal)" }}>
                            PRIVATE
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                      {repo.description || "Açıklama girilmemiş."}
                    </p>
                    {repo.topics.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {repo.topics.slice(0, 6).map((t) => (
                          <span
                            key={t}
                            className="border px-1.5 py-0.5 font-mono text-[10px]"
                            style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div
                    className="mt-4 flex items-center justify-between border-t pt-3"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <a
                      href={repo.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[11px] hover:underline"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {repo.fullName}
                    </a>

                    {repo.importedProjectId ? (
                      <Link
                        href={`/admin/projects/${repo.importedProjectId}`}
                        className="mech-btn mech-btn-active h-7 px-2.5 text-[10px]"
                      >
                        İÇE AKTARILDI · DÜZENLE
                      </Link>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleIgnoreRepo(repo)}
                          className={`mech-btn h-7 px-2 text-[10px] ${
                            repo.isIgnored ? "mech-btn-active" : ""
                          }`}
                          title="Günlük otomatik senkrondan hariç tut"
                        >
                          <Ban className="h-3 w-3" />
                          <span>{repo.isIgnored ? "YOKSAYILDI" : "YOKSAY"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => importRepo(repo)}
                          className="mech-btn mech-btn-signal h-7 px-3 text-[10px]"
                        >
                          İÇE AKTAR & DÜZENLE
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

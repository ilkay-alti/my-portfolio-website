import type { ProjectCategory } from "@/data/projects";
import type { StackGroupKey } from "@/data/stack";
import {
  fetchGitHubRepoReadmeSummary,
  fetchGitHubRepoReleases,
  fetchGitHubRepositories,
  parseGitHubRepoFullName,
  syncGitHubTelemetryNow,
  type GitHubRepoItem,
} from "./github-sync";
import { getSiteProfile, revalidatePortfolioPaths } from "./portfolio-data";
import type { ProjectReleaseInfo } from "./portfolio-types";
import { prisma } from "./prisma";
import {
  DEFAULT_AUTO_SYNC_CONFIG,
  EMPTY_AUTO_SYNC_STATE,
  type AutoSyncLogEntry,
  type AutoSyncRunStatus,
  type AutoSyncTrigger,
  type GitHubAutoSyncConfig,
  type GitHubAutoSyncState,
} from "./github-auto-sync-types";

export {
  DEFAULT_AUTO_SYNC_CONFIG,
  EMPTY_AUTO_SYNC_STATE,
  type AutoSyncLogEntry,
  type AutoSyncRunStatus,
  type AutoSyncTrigger,
  type GitHubAutoSyncConfig,
  type GitHubAutoSyncState,
};

export const AUTO_SYNC_CONFIG_KEY = "github_auto_sync_config";
export const AUTO_SYNC_STATE_KEY = "github_auto_sync_state";
export const PROJECT_RELEASES_KEY = "github_project_releases";

const TR_OFFSET_MS = 3 * 60 * 60 * 1000;
const RUNNING_LOCK_MS = 10 * 60 * 1000;
const ERROR_BACKOFF_MS = 60 * 60 * 1000;
const MAX_HISTORY_ENTRIES = 10;
const MAX_README_LOOKUPS_PER_RUN = 8;

const KNOWN_ACRONYMS = new Set([
  "AI",
  "API",
  "LLM",
  "RSS",
  "IOT",
  "3D",
  "CLI",
  "SDK",
  "UI",
  "UX",
  "SQL",
  "MCP",
  "HTTP",
  "HTTPS",
  "VPN",
  "SSH",
  "DNS",
  "TCP",
  "UDP",
  "USB",
  "GPU",
  "CPU",
  "RAG",
]);

const TAG_ALIASES: Record<string, string[]> = {
  "next.js": ["nextjs", "next", "next-js"],
  "tailwind css": ["tailwindcss", "tailwind"],
  typescript: ["ts", "typescript"],
  python: ["py", "python", "python3"],
  "node.js": ["nodejs", "node"],
  postgresql: ["postgres", "postgresql", "pg", "pgvector"],
  "gemini api": ["gemini", "google-gemini", "gemini-api"],
  "telegram bot": ["telegram", "telegram-bot"],
  "linux (arch / ubuntu)": ["linux", "arch", "archlinux", "ubuntu", "evdev"],
  "bambu studio / orcaslicer": ["bambu", "orcaslicer", "3mf", "filament", "slicer"],
  "raspberry pi": ["raspberry", "raspberry-pi", "rpi"],
  docker: ["docker", "dockerfile", "docker-compose"],
  prisma: ["prisma", "prisma-orm"],
  sqlite: ["sqlite", "sqlite3"],
  react: ["react", "reactjs"],
  wireguard: ["wireguard"],
  tailscale: ["tailscale"],
  dokploy: ["dokploy"],
};

export function inferProjectCategory(
  lang: string,
  topics: string[],
  name = "",
  description = ""
): ProjectCategory {
  const hay = `${lang} ${topics.join(" ")} ${name} ${description}`.toLowerCase();
  if (/3mf|filament|bambu|orca|slicer|stl|three|webgl|glsl|shader|r3f|blender|cad|\b3d\b/.test(hay)) {
    return "3D";
  }
  if (
    /esp32|iot|mqtt|arduino|stm32|embedded|raspberry|homelab|home-lab|wireguard|pihole|pi-hole|evdev|firmware|hardware|lora|zigbee/.test(
      hay
    )
  ) {
    return "ESP32/IoT";
  }
  if (
    /\bai\b|llm|rag|agent|openai|gemini|claude|anthropic|telegram|rss|scalp|trading|crypto|ccxt|nlp|pytorch|tensorflow|langchain/.test(
      hay
    )
  ) {
    return "AI";
  }
  return "Web";
}

export function humanizeRepoName(repoName: string): string {
  const parts = repoName
    .trim()
    .split(/[-_\s]+/)
    .filter(Boolean);
  if (parts.length === 0) return repoName.trim() || "GitHub Project";

  return parts
    .map((part) => {
      const upper = part.toUpperCase();
      if (KNOWN_ACRONYMS.has(upper)) {
        return upper === "IOT" ? "IoT" : upper;
      }
      // Preserve mixed alphanumeric hardware/model codes like SPK7858, MX4, ESP32, P1S
      if (/[A-Za-z]/.test(part) && /\d/.test(part)) {
        return upper;
      }
      // Preserve intentional camelCase/PascalCase segments
      if (/[a-z]/.test(part) && /[A-Z]/.test(part)) {
        return part;
      }
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join(" ");
}

export function slugifyRepoName(repoName: string): string {
  const slug = repoName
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
  return slug || "repo";
}

export function normalizeIgnoredRepo(entry: string): string {
  const parsed = parseGitHubRepoFullName(entry);
  if (parsed) return parsed.toLowerCase();
  return entry.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
}

export function isRepoIgnored(
  repo: Pick<GitHubRepoItem, "name" | "fullName">,
  ignoredRepos: string[]
): boolean {
  if (!ignoredRepos.length) return false;
  const fullLower = repo.fullName.toLowerCase();
  const nameLower = repo.name.toLowerCase();
  return ignoredRepos.some((raw) => {
    const norm = normalizeIgnoredRepo(raw);
    return norm === fullLower || norm === nameLower;
  });
}

export function guessTagGroup(name: string): StackGroupKey {
  const lower = name.toLowerCase();
  if (
    /typescript|javascript|react|next|vue|svelte|css|html|tailwind|three|webgl|glsl|3d|tauri|swift|kotlin|dart/.test(
      lower
    )
  ) {
    return "frontend3d";
  }
  if (/rust|c\+\+|\bc\b|arduino|esp32|iot|mqtt|embedded|assembly|zig/.test(lower)) {
    return "embeddedIot";
  }
  if (/python|ai|llm|gemini|openai|postgres|sql|redis|node|prisma|go|java|php|ruby/.test(lower)) {
    return "backendAi";
  }
  return "infraOps";
}

function getTrParts(date: Date): { dateKey: string; hour: number } {
  const shifted = new Date(date.getTime() + TR_OFFSET_MS);
  return {
    dateKey: shifted.toISOString().slice(0, 10),
    hour: shifted.getUTCHours(),
  };
}

export function isSyncDue(
  config: GitHubAutoSyncConfig,
  state: GitHubAutoSyncState,
  now = new Date()
): boolean {
  if (!config.enabled) return false;

  const nowMs = now.getTime();
  if (state.runningSince) {
    const runningMs = Date.parse(state.runningSince);
    if (!Number.isNaN(runningMs) && nowMs - runningMs < RUNNING_LOCK_MS) {
      return false;
    }
  }

  if (state.lastStatus === "ERROR" && state.lastRunAt) {
    const errMs = Date.parse(state.lastRunAt);
    if (!Number.isNaN(errMs) && nowMs - errMs < ERROR_BACKOFF_MS) {
      return false;
    }
  }

  if (!state.lastSuccessAt) return true;

  const lastMs = Date.parse(state.lastSuccessAt);
  if (Number.isNaN(lastMs)) return true;

  const elapsedMs = nowMs - lastMs;
  if (config.intervalHours === 24) {
    if (elapsedMs >= 24 * 60 * 60 * 1000) return true;
    const nowTr = getTrParts(now);
    const lastTr = getTrParts(new Date(lastMs));
    return nowTr.dateKey !== lastTr.dateKey && nowTr.hour >= config.dailyHourTr;
  }

  return elapsedMs >= config.intervalHours * 60 * 60 * 1000;
}

export function computeNextSyncAt(
  config: GitHubAutoSyncConfig,
  state: GitHubAutoSyncState,
  now = new Date()
): string | null {
  if (!config.enabled) return null;

  if (state.lastStatus === "ERROR" && state.lastRunAt) {
    const errMs = Date.parse(state.lastRunAt);
    if (!Number.isNaN(errMs)) {
      const retryAt = errMs + ERROR_BACKOFF_MS;
      if (retryAt > now.getTime()) {
        return new Date(retryAt).toISOString();
      }
    }
  }

  if (!state.lastSuccessAt) {
    return now.toISOString();
  }

  const lastMs = Date.parse(state.lastSuccessAt);
  if (Number.isNaN(lastMs)) return now.toISOString();

  if (config.intervalHours === 24) {
    const nowTr = getTrParts(now);
    const lastTr = getTrParts(new Date(lastMs));
    const [y, m, d] = nowTr.dateKey.split("-").map(Number);
    const todaySlotUtcMs = Date.UTC(y, m - 1, d, config.dailyHourTr, 0, 0) - TR_OFFSET_MS;

    if (nowTr.dateKey === lastTr.dateKey || now.getTime() >= todaySlotUtcMs) {
      if (nowTr.dateKey !== lastTr.dateKey && now.getTime() >= todaySlotUtcMs) {
        return now.toISOString();
      }
      return new Date(todaySlotUtcMs + 24 * 60 * 60 * 1000).toISOString();
    }
    return new Date(todaySlotUtcMs).toISOString();
  }

  const nextMs = lastMs + config.intervalHours * 60 * 60 * 1000;
  return new Date(Math.max(nextMs, now.getTime())).toISOString();
}

function dedupeIgnored(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const norm = normalizeIgnoredRepo(raw);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

export async function getGitHubAutoSyncConfig(): Promise<GitHubAutoSyncConfig> {
  try {
    const row = await prisma.siteSetting.findUnique({
      where: { key: AUTO_SYNC_CONFIG_KEY },
    });
    if (!row) return { ...DEFAULT_AUTO_SYNC_CONFIG };
    const parsed = JSON.parse(row.valueJson) as Partial<GitHubAutoSyncConfig>;
    return {
      ...DEFAULT_AUTO_SYNC_CONFIG,
      ...parsed,
      ignoredRepos: dedupeIgnored(
        Array.isArray(parsed.ignoredRepos) ? parsed.ignoredRepos : []
      ),
    };
  } catch {
    return { ...DEFAULT_AUTO_SYNC_CONFIG };
  }
}

export async function saveGitHubAutoSyncConfig(
  patch: Partial<GitHubAutoSyncConfig>
): Promise<GitHubAutoSyncConfig> {
  const current = await getGitHubAutoSyncConfig();
  const next: GitHubAutoSyncConfig = {
    ...current,
    ...patch,
    ignoredRepos: dedupeIgnored(
      Array.isArray(patch.ignoredRepos) ? patch.ignoredRepos : current.ignoredRepos
    ),
  };

  await prisma.siteSetting.upsert({
    where: { key: AUTO_SYNC_CONFIG_KEY },
    update: { valueJson: JSON.stringify(next) },
    create: { key: AUTO_SYNC_CONFIG_KEY, valueJson: JSON.stringify(next) },
  });

  return next;
}

export async function addIgnoredGitHubRepo(
  repoFullNameOrName: string
): Promise<GitHubAutoSyncConfig> {
  const norm = normalizeIgnoredRepo(repoFullNameOrName);
  const current = await getGitHubAutoSyncConfig();
  if (!norm) return current;
  return saveGitHubAutoSyncConfig({
    ignoredRepos: dedupeIgnored([...current.ignoredRepos, norm]),
  });
}

export async function removeIgnoredGitHubRepo(
  repoFullNameOrName: string
): Promise<GitHubAutoSyncConfig> {
  const norm = normalizeIgnoredRepo(repoFullNameOrName);
  const current = await getGitHubAutoSyncConfig();
  return saveGitHubAutoSyncConfig({
    ignoredRepos: current.ignoredRepos.filter((item) => item !== norm),
  });
}

export async function getGitHubAutoSyncState(): Promise<GitHubAutoSyncState> {
  try {
    const row = await prisma.siteSetting.findUnique({
      where: { key: AUTO_SYNC_STATE_KEY },
    });
    if (!row) return { ...EMPTY_AUTO_SYNC_STATE, history: [] };
    const parsed = JSON.parse(row.valueJson) as Partial<GitHubAutoSyncState>;
    return {
      ...EMPTY_AUTO_SYNC_STATE,
      ...parsed,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, MAX_HISTORY_ENTRIES) : [],
    };
  } catch {
    return { ...EMPTY_AUTO_SYNC_STATE, history: [] };
  }
}

export async function saveGitHubAutoSyncState(state: GitHubAutoSyncState): Promise<void> {
  const bounded: GitHubAutoSyncState = {
    ...state,
    history: state.history.slice(0, MAX_HISTORY_ENTRIES),
  };
  await prisma.siteSetting.upsert({
    where: { key: AUTO_SYNC_STATE_KEY },
    update: { valueJson: JSON.stringify(bounded) },
    create: { key: AUTO_SYNC_STATE_KEY, valueJson: JSON.stringify(bounded) },
  });
}

export async function getProjectReleasesMap(): Promise<Record<string, ProjectReleaseInfo>> {
  try {
    const row = await prisma.siteSetting.findUnique({
      where: { key: PROJECT_RELEASES_KEY },
    });
    if (!row) return {};
    const parsed = JSON.parse(row.valueJson) as Record<string, ProjectReleaseInfo>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveProjectReleasesMap(
  map: Record<string, ProjectReleaseInfo>
): Promise<void> {
  await prisma.siteSetting.upsert({
    where: { key: PROJECT_RELEASES_KEY },
    update: { valueJson: JSON.stringify(map) },
    create: { key: PROJECT_RELEASES_KEY, valueJson: JSON.stringify(map) },
  });
}

function matchExistingTagIds(
  repo: GitHubRepoItem,
  tags: Array<{ id: string; name: string }>
): { matchedIds: string[]; primaryLanguageMatched: boolean } {
  const tokens = new Set(
    [repo.language, ...repo.topics]
      .map((s) => (s || "").trim().toLowerCase())
      .filter(Boolean)
  );
  const langLower = (repo.language || "").trim().toLowerCase();
  const matchedIds: string[] = [];
  let primaryLanguageMatched = false;

  for (const tag of tags) {
    const tagLower = tag.name.toLowerCase();
    const compactTag = tagLower.replace(/[^a-z0-9]/g, "");
    const aliases = TAG_ALIASES[tagLower] ?? [];

    const isMatch =
      tokens.has(tagLower) ||
      aliases.some((alias) => tokens.has(alias)) ||
      Array.from(tokens).some((tok) => {
        const compactTok = tok.replace(/[^a-z0-9]/g, "");
        return compactTok.length >= 2 && compactTok === compactTag;
      });

    if (isMatch) {
      matchedIds.push(tag.id);
      if (
        langLower &&
        (tagLower === langLower ||
          aliases.includes(langLower) ||
          compactTag === langLower.replace(/[^a-z0-9]/g, ""))
      ) {
        primaryLanguageMatched = true;
      }
    }
  }

  return { matchedIds, primaryLanguageMatched };
}

function extractTrailingNumber(code: string): number {
  const m = code.match(/(\d+)$/);
  return m ? Number(m[1]) : 0;
}

function clipSummary(text: string, max = 550): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
}

async function dispatchSyncWebhook(
  webhookUrl: string,
  entry: AutoSyncLogEntry
): Promise<void> {
  const url = webhookUrl.trim();
  if (!url) return;

  const isError = entry.status === "ERROR";
  const text = isError
    ? `[ILKAY.DEV] GitHub Otomatik Senkron Hatası (@${entry.username}): ${entry.errorMessage || "Bilinmeyen hata"}`
    : `[ILKAY.DEV] GitHub Otomatik Senkron (${entry.trigger}): +${entry.createdCount} yeni proje (${entry.createdProjects.join(", ")}), ~${entry.updatedCount} güncellendi.`;

  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: text,
        text,
        event: "github_auto_sync",
        summary: entry,
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.error("[ILKAY.DEV auto-sync webhook error]", err);
  }
}

const globalForAutoSync = globalThis as unknown as {
  __ilkayGitHubAutoSyncInFlight?: Promise<AutoSyncLogEntry> | null;
};

async function executeGitHubAutoSync(options?: {
  trigger?: AutoSyncTrigger;
  tokenOverride?: string;
}): Promise<AutoSyncLogEntry> {
  const trigger: AutoSyncTrigger = options?.trigger ?? "SCHEDULED";
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  const runId = `sync-${startedMs.toString(36)}`;

  const [config, prevState, profile] = await Promise.all([
    getGitHubAutoSyncConfig(),
    getGitHubAutoSyncState(),
    getSiteProfile(),
  ]);

  const username =
    (profile.githubUsername || process.env.GITHUB_USERNAME || "ilkay-alti").trim();
  const token = (options?.tokenOverride || process.env.GH_TELEMETRY_PAT || "").trim();

  await saveGitHubAutoSyncState({
    ...prevState,
    runningSince: startedAt,
  });

  let scannedRepos = 0;
  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let tagsCreatedCount = 0;
  let releasesSyncedCount = 0;
  let telemetrySynced = false;
  let telemetryNote = "Devre dışı";
  let status: AutoSyncRunStatus = "OK";
  const createdProjects: string[] = [];
  const syncedReposForReleases: Array<{ fullName: string; pushedAt: string }> = [];

  try {
    const repos = await fetchGitHubRepositories(token || undefined, username, {
      includePrivate: config.includePrivate,
    });
    scannedRepos = repos.length;

    const [existingProjects, existingTags] = await Promise.all([
      prisma.project.findMany({
        include: { tags: true },
      }),
      prisma.techTag.findMany({
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);

    const tagsCache: Array<{ id: string; name: string; code: string }> = existingTags.map(
      (t) => ({ id: t.id, name: t.name, code: t.code })
    );

    const byFullName = new Map<string, (typeof existingProjects)[number]>();
    const bySlug = new Map<string, (typeof existingProjects)[number]>();
    const usedSlugs = new Set<string>();

    let maxSerial = existingProjects.length;
    let maxSortOrder = existingProjects.length;
    for (const p of existingProjects) {
      usedSlugs.add(p.slug.toLowerCase());
      bySlug.set(p.slug.toLowerCase(), p);
      if (p.githubRepoFullName) {
        byFullName.set(p.githubRepoFullName.toLowerCase(), p);
      }
      const parsedFromUrl = parseGitHubRepoFullName(p.repoUrl);
      if (parsedFromUrl && !byFullName.has(parsedFromUrl.toLowerCase())) {
        byFullName.set(parsedFromUrl.toLowerCase(), p);
      }
      maxSerial = Math.max(maxSerial, extractTrailingNumber(p.serialCode));
      maxSortOrder = Math.max(maxSortOrder, p.sortOrder);
    }

    let maxTagNum = existingTags.length;
    for (const t of existingTags) {
      maxTagNum = Math.max(maxTagNum, extractTrailingNumber(t.code));
    }

    let readmeLookups = 0;
    const requiredTopicLower = config.requiredTopic.trim().toLowerCase();

    for (const repo of repos) {
      const ownerLower = (repo.ownerLogin || repo.fullName.split("/")[0] || "").toLowerCase();
      if (config.onlyOwned && ownerLower && ownerLower !== username.toLowerCase()) {
        skippedCount++;
        continue;
      }
      if (!config.includePrivate && repo.isPrivate) {
        skippedCount++;
        continue;
      }
      if (isRepoIgnored(repo, config.ignoredRepos)) {
        skippedCount++;
        continue;
      }

      const baseSlug = slugifyRepoName(repo.name);
      const existing =
        byFullName.get(repo.fullName.toLowerCase()) ||
        bySlug.get(baseSlug.toLowerCase()) ||
        null;

      if (existing) {
        syncedReposForReleases.push({
          fullName: repo.fullName,
          pushedAt: repo.pushedAt || repo.updatedAt,
        });
        const pushedYearRaw = new Date(repo.pushedAt || repo.updatedAt).getUTCFullYear();
        const pushedYear =
          pushedYearRaw >= 2015 && pushedYearRaw <= 2035 ? pushedYearRaw : existing.year;

        const nextStars = repo.stars;
        const nextImpact = Math.max(existing.impactScore, repo.stars);
        const nextFullName = existing.githubRepoFullName || repo.fullName;
        const nextRepoUrl = existing.repoUrl || repo.htmlUrl;
        const nextLiveUrl = existing.liveUrl || repo.homepage || null;
        const nextYear = Math.max(existing.year, pushedYear);
        const nextHeadlineValue =
          existing.headlineLabelTr === "GITHUB YILDIZ" && repo.stars > 0
            ? `${repo.stars} ★`
            : existing.headlineValue;

        const { matchedIds } = matchExistingTagIds(repo, tagsCache);
        const currentTagIds = new Set(existing.tags.map((pt) => pt.tagId));
        const newTagIds = matchedIds.filter((id) => !currentTagIds.has(id));

        const fieldsChanged =
          existing.stars !== nextStars ||
          existing.impactScore !== nextImpact ||
          existing.githubRepoFullName !== nextFullName ||
          existing.repoUrl !== nextRepoUrl ||
          existing.liveUrl !== nextLiveUrl ||
          existing.year !== nextYear ||
          existing.headlineValue !== nextHeadlineValue;

        if (fieldsChanged || newTagIds.length > 0) {
          await prisma.project.update({
            where: { id: existing.id },
            data: {
              stars: nextStars,
              impactScore: nextImpact,
              githubRepoFullName: nextFullName,
              repoUrl: nextRepoUrl,
              liveUrl: nextLiveUrl,
              year: nextYear,
              headlineValue: nextHeadlineValue,
              ...(newTagIds.length > 0
                ? {
                    tags: {
                      create: newTagIds.map((tagId) => ({ tagId })),
                    },
                  }
                : {}),
            },
          });
          updatedCount++;
        } else {
          skippedCount++;
        }
        continue;
      }

      // Brand-new repository filters
      if (config.excludeForks && repo.isFork) {
        skippedCount++;
        continue;
      }
      if (config.excludeArchived && repo.isArchived) {
        skippedCount++;
        continue;
      }
      if (repo.stars < config.minStars) {
        skippedCount++;
        continue;
      }
      if (
        requiredTopicLower &&
        !repo.topics.some((t) => t.toLowerCase() === requiredTopicLower)
      ) {
        skippedCount++;
        continue;
      }

      // Enrich summary (GitHub description -> optional README fallback -> clean bilingual default)
      let resolvedDesc = repo.description.trim();
      if (!resolvedDesc && config.fetchReadmeFallback && readmeLookups < MAX_README_LOOKUPS_PER_RUN) {
        readmeLookups++;
        const readmeSummary = await fetchGitHubRepoReadmeSummary(
          token || undefined,
          repo.fullName
        );
        if (readmeSummary) {
          resolvedDesc = readmeSummary;
        }
      }

      const displayName = humanizeRepoName(repo.name);
      const primaryLang = (repo.language || "").trim();
      const summaryTr = clipSummary(
        resolvedDesc ||
          `${displayName} — ${primaryLang || "Açık kaynak"} ile geliştirilen GitHub projesi.`
      );
      const summaryEn = clipSummary(
        resolvedDesc ||
          `${displayName} — Open-source GitHub repository built with ${primaryLang || "modern tooling"}.`
      );

      // Match existing tags + optionally create missing primary language tag (non-PatchBay)
      const { matchedIds, primaryLanguageMatched } = matchExistingTagIds(repo, tagsCache);
      const tagIds = [...matchedIds];

      if (
        config.autoCreateMissingTags &&
        primaryLang &&
        primaryLang.toLowerCase() !== "unknown" &&
        !primaryLanguageMatched
      ) {
        const existingExact = tagsCache.find(
          (t) => t.name.toLowerCase() === primaryLang.toLowerCase()
        );
        if (existingExact) {
          if (!tagIds.includes(existingExact.id)) tagIds.push(existingExact.id);
        } else {
          maxTagNum++;
          const createdTag = await prisma.techTag.create({
            data: {
              name: primaryLang.slice(0, 48),
              code: `J-${String(maxTagNum).padStart(2, "0")}`,
              group: guessTagGroup(primaryLang),
              spec: "GitHub Auto-Tag",
              showInPatchBay: false,
              sortOrder: maxTagNum,
            },
          });
          tagsCache.push({
            id: createdTag.id,
            name: createdTag.name,
            code: createdTag.code,
          });
          tagIds.push(createdTag.id);
          tagsCreatedCount++;
        }
      }

      // Generate collision-free slug & serialCode
      let slug = baseSlug;
      let suffix = 2;
      while (usedSlugs.has(slug.toLowerCase())) {
        slug = `${baseSlug.slice(0, 74)}-${suffix}`;
        suffix++;
      }
      usedSlugs.add(slug.toLowerCase());

      maxSerial++;
      maxSortOrder++;
      const serialCode = `MOD-${String(maxSerial).padStart(2, "0")}`;
      const pushedYearRaw = new Date(repo.pushedAt || repo.updatedAt).getUTCFullYear();
      const year =
        pushedYearRaw >= 2015 && pushedYearRaw <= 2035
          ? pushedYearRaw
          : new Date().getUTCFullYear();

      const category = inferProjectCategory(
        primaryLang,
        repo.topics,
        repo.name,
        resolvedDesc
      );

      const caseStudy = {
        problem: { tr: summaryTr, en: summaryEn },
        constraints: [],
        architecture: [
          {
            layer: "REPO // GITHUB",
            spec: {
              tr: `${repo.fullName}${primaryLang ? ` · ${primaryLang}` : ""}`,
              en: `${repo.fullName}${primaryLang ? ` · ${primaryLang}` : ""}`,
            },
          },
        ],
        telemetry: [
          {
            label: { tr: "ANA DİL", en: "PRIMARY LANGUAGE" },
            value: primaryLang || "N/A",
          },
          {
            label: { tr: "GITHUB YILDIZ", en: "GITHUB STARS" },
            value: String(repo.stars),
          },
          {
            label: { tr: "FORK", en: "FORKS" },
            value: String(repo.forks),
          },
        ],
        outcomes: repo.topics.slice(0, 4).map((topic) => ({
          tr: `#${topic}`,
          en: `#${topic}`,
        })),
      };

      const created = await prisma.project.create({
        data: {
          slug,
          serialCode,
          name: displayName.slice(0, 120),
          featured: false,
          published: config.autoPublishNew,
          sortOrder: maxSortOrder,
          category,
          status: repo.isArchived ? "LTS" : "PROD",
          year,
          impactScore: repo.stars,
          stars: repo.stars,
          githubRepoFullName: repo.fullName,
          repoUrl: repo.htmlUrl,
          liveUrl: repo.homepage || null,
          coverImageUrl: null,
          summaryTr,
          summaryEn,
          headlineLabelTr: repo.stars > 0 ? "GITHUB YILDIZ" : "DİL / YIĞIN",
          headlineLabelEn: repo.stars > 0 ? "GITHUB STARS" : "PRIMARY STACK",
          headlineValue:
            repo.stars > 0
              ? `${repo.stars} ★`
              : (primaryLang || "OSS").toUpperCase().slice(0, 24),
          caseStudyJson: JSON.stringify(caseStudy),
          tags: {
            create: Array.from(new Set(tagIds)).map((tagId) => ({ tagId })),
          },
        },
        include: { tags: true },
      });

      byFullName.set(repo.fullName.toLowerCase(), created);
      bySlug.set(slug.toLowerCase(), created);
      syncedReposForReleases.push({
        fullName: repo.fullName,
        pushedAt: repo.pushedAt || repo.updatedAt,
      });
      createdCount++;
      createdProjects.push(displayName);
    }

    // GitHub Release & Changelog stream sync (stored in SiteSetting, zero schema migrations)
    if (config.syncReleasesToo && syncedReposForReleases.length > 0) {
      const releasesMap = await getProjectReleasesMap();
      const maxReleaseFetches = token ? 40 : 12;
      const syncedAt = new Date().toISOString();

      for (const item of syncedReposForReleases.slice(0, maxReleaseFetches)) {
        const releases = await fetchGitHubRepoReleases(
          token || undefined,
          item.fullName,
          3
        );
        releasesMap[item.fullName.toLowerCase()] = {
          repoFullName: item.fullName,
          latestRelease: releases[0] ?? null,
          recentReleases: releases,
          lastPushedAt: item.pushedAt,
          syncedAt,
        };
        if (releases.length > 0) {
          releasesSyncedCount++;
        }
      }

      await saveProjectReleasesMap(releasesMap);
    }

    // Unified daily telemetry sync (53x7 contribution matrix + pinned repos)
    if (config.syncTelemetryToo) {
      if (token) {
        try {
          const tel = await syncGitHubTelemetryNow(token, username);
          telemetrySynced = true;
          telemetryNote = `${tel.summary.totalContributions} katkı senkronlandı`;
        } catch (telErr) {
          status = "PARTIAL";
          telemetrySynced = false;
          telemetryNote =
            telErr instanceof Error
              ? `Telemetri uyarısı: ${telErr.message.slice(0, 120)}`
              : "Telemetri senkronlanamadı";
        }
      } else {
        telemetrySynced = false;
        telemetryNote = "Token yok — yalnızca public repolar senkronlandı";
      }
    }

    revalidatePortfolioPaths();

    const finishedMs = Date.now();
    const finishedAt = new Date(finishedMs).toISOString();
    const entry: AutoSyncLogEntry = {
      id: runId,
      startedAt,
      finishedAt,
      durationMs: Math.max(0, finishedMs - startedMs),
      trigger,
      status,
      username,
      scannedRepos,
      createdCount,
      updatedCount,
      skippedCount,
      tagsCreatedCount,
      releasesSyncedCount,
      telemetrySynced,
      telemetryNote,
      createdProjects,
    };

    await saveGitHubAutoSyncState({
      lastRunAt: finishedAt,
      lastSuccessAt: finishedAt,
      lastStatus: status,
      lastTrigger: trigger,
      lastError: status === "PARTIAL" ? telemetryNote : null,
      runningSince: null,
      history: [entry, ...prevState.history].slice(0, MAX_HISTORY_ENTRIES),
    });

    const webhook = config.webhookUrl.trim() || (process.env.SYNC_WEBHOOK_URL || "").trim();
    if (webhook && entry.createdCount > 0) {
      await dispatchSyncWebhook(webhook, entry);
    }

    return entry;
  } catch (err) {
    const finishedMs = Date.now();
    const finishedAt = new Date(finishedMs).toISOString();
    const errorMessage =
      err instanceof Error ? err.message : "GitHub otomatik senkronizasyonu başarısız oldu.";

    const entry: AutoSyncLogEntry = {
      id: runId,
      startedAt,
      finishedAt,
      durationMs: Math.max(0, finishedMs - startedMs),
      trigger,
      status: "ERROR",
      username,
      scannedRepos,
      createdCount,
      updatedCount,
      skippedCount,
      tagsCreatedCount,
      releasesSyncedCount,
      telemetrySynced,
      telemetryNote,
      createdProjects,
      errorMessage,
    };

    await saveGitHubAutoSyncState({
      ...prevState,
      lastRunAt: finishedAt,
      lastStatus: "ERROR",
      lastTrigger: trigger,
      lastError: errorMessage,
      runningSince: null,
      history: [entry, ...prevState.history].slice(0, MAX_HISTORY_ENTRIES),
    });

    const webhook = config.webhookUrl.trim() || (process.env.SYNC_WEBHOOK_URL || "").trim();
    if (webhook) {
      await dispatchSyncWebhook(webhook, entry);
    }

    return entry;
  }
}

export async function runGitHubAutoSync(options?: {
  trigger?: AutoSyncTrigger;
  tokenOverride?: string;
}): Promise<AutoSyncLogEntry> {
  if (globalForAutoSync.__ilkayGitHubAutoSyncInFlight) {
    return globalForAutoSync.__ilkayGitHubAutoSyncInFlight;
  }

  const run = executeGitHubAutoSync(options).finally(() => {
    globalForAutoSync.__ilkayGitHubAutoSyncInFlight = null;
  });
  globalForAutoSync.__ilkayGitHubAutoSyncInFlight = run;
  return run;
}

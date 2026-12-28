import { SITE_CONFIG, type Locale, type SiteEdition } from "@/config/site";
import type { PortfolioProject } from "@/data/projects";
import type { ServicePackage } from "@/data/services";
import type { StackSocket } from "@/data/stack";

export interface ProjectReleaseEntry {
  tagName: string;
  name: string;
  publishedAt: string;
  htmlUrl: string;
  summary: string;
  isPrerelease: boolean;
}

export interface ProjectReleaseInfo {
  repoFullName: string;
  latestRelease: ProjectReleaseEntry | null;
  recentReleases: ProjectReleaseEntry[];
  lastPushedAt: string;
  syncedAt: string;
}

const SHORT_MONTHS_TR = [
  "Oca",
  "Şub",
  "Mar",
  "Nis",
  "May",
  "Haz",
  "Tem",
  "Ağu",
  "Eyl",
  "Eki",
  "Kas",
  "Ara",
] as const;

const SHORT_MONTHS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * Deterministic UTC date formatter (prevents SSR/client hydration mismatches).
 */
export function formatReleaseDate(
  iso: string | null | undefined,
  locale: Locale,
  shortYear = false
): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  const date = new Date(ms);
  const day = date.getUTCDate();
  const monthIdx = date.getUTCMonth();
  const year = date.getUTCFullYear();

  if (locale === "tr") {
    const mon = SHORT_MONTHS_TR[monthIdx];
    return shortYear ? `${day} ${mon}` : `${day} ${mon} ${year}`;
  }
  const mon = SHORT_MONTHS_EN[monthIdx];
  return shortYear ? `${mon} ${day}` : `${mon} ${day}, ${year}`;
}

export interface SiteProfileData {
  fullName: string;
  monogram: string;
  githubUsername: string;
  roleTr: string;
  roleEn: string;
  taglineTr: string;
  taglineEn: string;
  locationTr: string;
  locationEn: string;
  availabilityTr: string;
  availabilityEn: string;
  email: string;
  githubUrl: string;
  linkedinUrl: string;
  xUrl: string;
  defaultEdition: SiteEdition;
  resumeUrl: string;
}

export interface PortfolioProjectWithMeta extends PortfolioProject {
  id: string;
  published: boolean;
  sortOrder: number;
  githubRepoFullName?: string;
  coverImageUrl?: string;
  tagIds: string[];
}

export interface TechTagRecord extends StackSocket {
  id: string;
  showInPatchBay: boolean;
  sortOrder: number;
  projectCount: number;
}

export interface ServicePackageRecord extends ServicePackage {
  dbId: string;
  slug: string;
  published: boolean;
  sortOrder: number;
}

export const DEFAULT_SITE_PROFILE: SiteProfileData = {
  fullName: SITE_CONFIG.fullName,
  monogram: SITE_CONFIG.monogram,
  githubUsername: SITE_CONFIG.githubUsername,
  roleTr: SITE_CONFIG.role.tr,
  roleEn: SITE_CONFIG.role.en,
  taglineTr: SITE_CONFIG.tagline.tr,
  taglineEn: SITE_CONFIG.tagline.en,
  locationTr: SITE_CONFIG.location.tr,
  locationEn: SITE_CONFIG.location.en,
  availabilityTr: SITE_CONFIG.availability.tr,
  availabilityEn: SITE_CONFIG.availability.en,
  email: SITE_CONFIG.email,
  githubUrl: SITE_CONFIG.links.github,
  linkedinUrl: SITE_CONFIG.links.linkedin,
  xUrl: SITE_CONFIG.links.x,
  defaultEdition: SITE_CONFIG.defaultEdition,
  resumeUrl: "",
};

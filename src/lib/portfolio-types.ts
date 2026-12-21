import { SITE_CONFIG, type SiteEdition } from "@/config/site";
import type { PortfolioProject } from "@/data/projects";
import type { ServicePackage } from "@/data/services";
import type { StackSocket } from "@/data/stack";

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

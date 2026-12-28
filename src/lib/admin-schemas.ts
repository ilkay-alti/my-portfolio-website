import { z } from "zod";

const localizedPairSchema = z.object({
  tr: z.string().trim(),
  en: z.string().trim(),
});

export const caseStudySchema = z.object({
  problem: localizedPairSchema,
  constraints: z.array(localizedPairSchema).default([]),
  architecture: z
    .array(
      z.object({
        layer: z.string().trim().min(1),
        spec: localizedPairSchema,
      })
    )
    .default([]),
  telemetry: z
    .array(
      z.object({
        label: localizedPairSchema,
        value: z.string().trim().min(1),
      })
    )
    .default([]),
  outcomes: z.array(localizedPairSchema).default([]),
});

export const adminProjectSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug yalnızca küçük harf, rakam ve tire içerebilir."),
  serialCode: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  featured: z.boolean().default(false),
  published: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(10),
  category: z.enum(["AI", "3D", "ESP32/IoT", "Web"]),
  status: z.enum(["PROD", "LTS", "BETA", "R&D"]).default("PROD"),
  year: z.coerce.number().int().min(2015).max(2035),
  impactScore: z.coerce.number().int().min(0).max(999999).default(0),
  stars: z.coerce.number().int().min(0).max(999999).nullable().optional(),
  githubRepoFullName: z.string().trim().max(160).nullable().optional(),
  repoUrl: z.string().trim().max(300).optional().default(""),
  liveUrl: z.string().trim().max(300).optional().default(""),
  coverImageUrl: z.string().trim().max(400).optional().default(""),
  summaryTr: z.string().trim().min(4).max(600),
  summaryEn: z.string().trim().min(4).max(600),
  headlineLabelTr: z.string().trim().min(1).max(60),
  headlineLabelEn: z.string().trim().min(1).max(60),
  headlineValue: z.string().trim().min(1).max(40),
  tagIds: z.array(z.string()).default([]),
  caseStudy: caseStudySchema.default({
    problem: { tr: "", en: "" },
    constraints: [],
    architecture: [],
    telemetry: [],
    outcomes: [],
  }),
});

export const adminTagSchema = z.object({
  name: z.string().trim().min(1).max(48),
  code: z.string().trim().min(1).max(16),
  group: z.enum(["frontend3d", "backendAi", "embeddedIot", "infraOps"]),
  spec: z.string().trim().max(80).default(""),
  showInPatchBay: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(50),
});

export const adminServiceSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/),
  code: z.string().trim().min(2).max(16),
  nameTr: z.string().trim().min(2).max(100),
  nameEn: z.string().trim().min(2).max(100),
  taglineTr: z.string().trim().min(4).max(300),
  taglineEn: z.string().trim().min(4).max(300),
  priceGuideTr: z.string().trim().min(1).max(60),
  priceGuideEn: z.string().trim().min(1).max(60),
  turnaroundTr: z.string().trim().min(1).max(40),
  turnaroundEn: z.string().trim().min(1).max(40),
  highlighted: z.boolean().default(false),
  published: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(10),
  deliverables: z.array(localizedPairSchema).min(1),
});

export const adminInquiryUpdateSchema = z.object({
  status: z.enum(["NEW", "SCOPING", "PROPOSAL_SENT", "WON", "ARCHIVED"]).optional(),
  adminNote: z.string().max(2000).optional(),
});

export const adminSiteProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  monogram: z.string().trim().min(1).max(4),
  githubUsername: z.string().trim().min(1).max(64),
  roleTr: z.string().trim().min(2).max(140),
  roleEn: z.string().trim().min(2).max(140),
  taglineTr: z.string().trim().min(4).max(400),
  taglineEn: z.string().trim().min(4).max(400),
  locationTr: z.string().trim().min(2).max(120),
  locationEn: z.string().trim().min(2).max(120),
  availabilityTr: z.string().trim().min(2).max(80),
  availabilityEn: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  githubUrl: z.string().trim().max(240).default(""),
  linkedinUrl: z.string().trim().max(240).default(""),
  xUrl: z.string().trim().max(240).default(""),
  defaultEdition: z.enum(["newyear-2027", "standard"]).default("newyear-2027"),
  resumeUrl: z.string().trim().max(300).default(""),
});

export const adminAutoSyncConfigSchema = z.object({
  enabled: z.boolean(),
  intervalHours: z.coerce.number().int().min(1).max(168),
  dailyHourTr: z.coerce.number().int().min(0).max(23),
  autoPublishNew: z.boolean(),
  excludeForks: z.boolean(),
  excludeArchived: z.boolean(),
  includePrivate: z.boolean(),
  onlyOwned: z.boolean(),
  minStars: z.coerce.number().int().min(0).max(100000),
  requiredTopic: z.string().trim().max(64),
  autoCreateMissingTags: z.boolean(),
  fetchReadmeFallback: z.boolean(),
  syncTelemetryToo: z.boolean(),
  syncReleasesToo: z.boolean().default(true),
  ignoredRepos: z.array(z.string().trim().min(1).max(160)).max(200),
  webhookUrl: z
    .string()
    .trim()
    .max(400)
    .refine(
      (v) => v === "" || /^https?:\/\//i.test(v),
      "Geçerli bir http(s) webhook URL girin."
    ),
});

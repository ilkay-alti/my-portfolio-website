import { SITE_CONFIG } from "@/config/site";
import type {
  PortfolioProjectWithMeta,
  SiteProfileData,
  TechTagRecord,
} from "./portfolio-types";

export function getCanonicalBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || SITE_CONFIG.siteUrl).replace(
    /\/+$/,
    ""
  );
}

export function toAsciiName(name: string): string {
  return name
    .replace(/İ/g, "I")
    .replace(/ı/g, "i")
    .replace(/Ş/g, "S")
    .replace(/ş/g, "s")
    .replace(/Ğ/g, "G")
    .replace(/ğ/g, "g")
    .replace(/Ü/g, "U")
    .replace(/ü/g, "u")
    .replace(/Ö/g, "O")
    .replace(/ö/g, "o")
    .replace(/Ç/g, "C")
    .replace(/ç/g, "c");
}

function uniqueNonEmpty(items: Array<string | undefined | null>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const val = (raw ?? "").trim();
    if (!val || seen.has(val)) continue;
    seen.add(val);
    out.push(val);
  }
  return out;
}

export function buildHomeJsonLd(
  profile: SiteProfileData,
  projects: PortfolioProjectWithMeta[],
  tags: TechTagRecord[]
) {
  const base = getCanonicalBaseUrl();
  const personId = `${base}/#person`;
  const websiteId = `${base}/#website`;
  const profilePageId = `${base}/#profilepage`;

  const alternateNames = uniqueNonEmpty([
    toAsciiName(profile.fullName) !== profile.fullName
      ? toAsciiName(profile.fullName)
      : undefined,
    profile.githubUsername,
    SITE_CONFIG.brand,
  ]);

  const sameAs = uniqueNonEmpty([
    profile.githubUrl,
    profile.linkedinUrl,
    profile.xUrl,
  ]);

  const knowsAbout = uniqueNonEmpty([
    ...tags.map((t) => t.tag),
    "Full-Stack Development",
    "AI Automation",
    "Self-Hosted Infrastructure",
    "3D Prototyping",
  ]);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: base,
        name: SITE_CONFIG.brand,
        alternateName: profile.fullName,
        inLanguage: ["tr-TR", "en-US"],
        publisher: { "@id": personId },
      },
      {
        "@type": "ProfilePage",
        "@id": profilePageId,
        url: base,
        name: `${profile.fullName} — ${profile.roleTr}`,
        inLanguage: "tr-TR",
        isPartOf: { "@id": websiteId },
        mainEntity: { "@id": personId },
        hasPart: projects.map((project) => ({
          "@type": "CreativeWork",
          name: project.name,
          url: `${base}/projects/${project.slug}`,
        })),
      },
      {
        "@type": "Person",
        "@id": personId,
        name: profile.fullName,
        alternateName: alternateNames,
        url: base,
        email: `mailto:${profile.email}`,
        jobTitle: profile.roleTr,
        description: profile.taglineTr,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Ankara",
          addressCountry: "TR",
        },
        sameAs,
        knowsAbout,
      },
    ],
  };
}

export function buildProjectJsonLd(
  profile: SiteProfileData,
  project: PortfolioProjectWithMeta
) {
  const base = getCanonicalBaseUrl();
  const personId = `${base}/#person`;
  const projectUrl = `${base}/projects/${project.slug}`;
  const isSourceProject = Boolean(project.repoUrl);

  const workNode: Record<string, unknown> = {
    "@type": isSourceProject ? "SoftwareSourceCode" : "CreativeWork",
    "@id": `${projectUrl}#work`,
    name: project.name,
    description: project.summary.tr,
    url: projectUrl,
    author: { "@id": personId },
    creator: {
      "@type": "Person",
      "@id": personId,
      name: profile.fullName,
      url: base,
    },
    keywords: project.stack.join(", "),
    datePublished: `${project.year}-01-01`,
    inLanguage: ["tr-TR", "en-US"],
  };

  if (project.repoUrl) {
    workNode.codeRepository = project.repoUrl;
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      workNode,
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Ana Sayfa",
            item: base,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Projeler",
            item: `${base}/#ch-04`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: project.name,
            item: projectUrl,
          },
        ],
      },
    ],
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

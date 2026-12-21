import { NextResponse } from "next/server";
import { SITE_CONFIG } from "@/config/site";
import {
  getPublishedProjects,
  getPublishedServices,
  getSiteProfile,
} from "@/lib/portfolio-data";
import { getCanonicalBaseUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const base = getCanonicalBaseUrl();
  const [profile, projects, services] = await Promise.all([
    getSiteProfile(),
    getPublishedProjects(),
    getPublishedServices(),
  ]);

  const featured = projects.filter((p) => p.featured);
  const others = projects.filter((p) => !p.featured);

  const lines = [
    `# ${SITE_CONFIG.brand} — ${profile.fullName} | Technical Portfolio & Engineering Console`,
    ``,
    `> ${profile.taglineEn}`,
    ``,
    `## Identity`,
    `- Name: ${profile.fullName}`,
    `- Role: ${profile.roleEn}`,
    `- Website: ${base}`,
    `- Availability: ${profile.availabilityEn} (${profile.availabilityTr})`,
    `- Location: ${profile.locationEn}`,
    `- Contact: ${profile.email}`,
    `- GitHub: ${profile.githubUrl || `https://github.com/${profile.githubUsername}`}`,
    ...(profile.linkedinUrl ? [`- LinkedIn: ${profile.linkedinUrl}`] : []),
    ...(profile.xUrl ? [`- X: ${profile.xUrl}`] : []),
    ...(profile.resumeUrl ? [`- Resume PDF: ${profile.resumeUrl}`] : []),
    ``,
    `## Featured Engineering Case Studies`,
    ...featured.map(
      (p) =>
        `- [${p.serialCode} ${p.name}](${base}/projects/${p.slug}): ${p.summary.en} (${p.headlineMetric.label.en}: ${p.headlineMetric.value}; Stack: ${p.stack.join(", ")})`
    ),
    ``,
    `## Additional Modules`,
    ...others.map(
      (p) =>
        `- [${p.serialCode} ${p.name}](${base}/projects/${p.slug}): ${p.summary.en} (Stack: ${p.stack.join(", ")})`
    ),
    ``,
    `## Freelance Service Packages`,
    ...services.map(
      (s) =>
        `- ${s.code} ${s.name.en} (${s.turnaround.en}, ${s.priceGuide.en}): ${s.tagline.en}`
    ),
    ``,
    `## Machine-Readable Endpoints & WebMCP`,
    `- XML Sitemap: ${base}/sitemap.xml`,
    `- Health Check: ${base}/api/health`,
    `- Static GitHub Telemetry JSON: ${base}/data/github-telemetry.json`,
    `- HUB75 371-byte ASCII Matrix Payload: ${base}/data/matrix-53x7.txt`,
    `- Contact API Endpoint: POST ${base}/api/contact`,
    `- Browser WebMCP Tools (when document.modelContext is supported): listPortfolioProjects, getProjectCaseStudy, getDeveloperTelemetry, openQuoteDrawer`,
    ``,
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=60",
    },
  });
}

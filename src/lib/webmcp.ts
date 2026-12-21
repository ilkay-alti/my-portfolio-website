"use client";

import { SITE_CONFIG } from "@/config/site";
import { PORTFOLIO_PROJECTS, type PortfolioProject } from "@/data/projects";
import { SERVICE_PACKAGES, type ServicePackage } from "@/data/services";
import type { SiteProfileData } from "@/lib/portfolio-data";
import type { GitHubTelemetry } from "@/lib/telemetry";

interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => unknown | Promise<unknown>;
}

interface ModelContextLike {
  registerTool?: (tool: WebMcpToolDefinition) => void | (() => void);
  unregisterTool?: (name: string) => void;
}

declare global {
  interface Document {
    modelContext?: ModelContextLike;
  }
}

/**
 * Safely registers MatrixFolio WebMCP tools when the host browser exposes `document.modelContext`.
 * Gracefully no-ops in standard browsers without throwing.
 */
export function registerPortfolioWebMcp(
  telemetrySummary: GitHubTelemetry["summary"],
  options?: {
    projects?: PortfolioProject[];
    services?: ServicePackage[];
    profile?: SiteProfileData;
  }
): () => void {
  if (typeof document === "undefined") return () => {};
  if (!("modelContext" in document)) return () => {};

  const mc = document.modelContext;
  if (!mc || typeof mc.registerTool !== "function") return () => {};

  const projects = options?.projects ?? PORTFOLIO_PROJECTS;
  const services = options?.services ?? SERVICE_PACKAGES;
  const profile = options?.profile;

  const registeredNames: string[] = [];
  const disposers: Array<() => void> = [];

  const tools: WebMcpToolDefinition[] = [
    {
      name: "listPortfolioProjects",
      description:
        "List engineering projects from MatrixFolio with optional category (AI, 3D, ESP32/IoT, Web) or tech stack filter.",
      inputSchema: {
        type: "object",
        properties: {
          category: {
            type: "string",
            enum: ["AI", "3D", "ESP32/IoT", "Web"],
            description: "Optional project category filter.",
          },
          tech: {
            type: "string",
            description: "Optional technology stack tag (e.g. Next.js, Three.js, ESP32-S3).",
          },
          featuredOnly: {
            type: "boolean",
            description: "Return only the 4 featured showcase modules.",
          },
        },
      },
      execute: (args) => {
        const category = typeof args?.category === "string" ? args.category : null;
        const tech = typeof args?.tech === "string" ? args.tech.toLowerCase() : null;
        const featuredOnly = Boolean(args?.featuredOnly);

        const filtered = projects.filter((p) => {
          if (featuredOnly && !p.featured) return false;
          if (category && p.category !== category) return false;
          if (tech && !p.stack.some((s) => s.toLowerCase().includes(tech))) return false;
          return true;
        });

        return {
          count: filtered.length,
          projects: filtered.map((p) => ({
            slug: p.slug,
            serialCode: p.serialCode,
            name: p.name,
            category: p.category,
            year: p.year,
            status: p.status,
            metric: `${p.headlineMetric.label.en}: ${p.headlineMetric.value}`,
            stack: p.stack,
            summary: p.summary.en,
            caseStudyUrl: `/projects/${p.slug}`,
          })),
        };
      },
    },
    {
      name: "getProjectCaseStudy",
      description: "Retrieve detailed architecture, constraints, telemetry, and outcomes for a MatrixFolio project slug.",
      inputSchema: {
        type: "object",
        required: ["slug"],
        properties: {
          slug: {
            type: "string",
            description: "Project slug (e.g. freshrss-tweet-bot, harp-home-lab).",
          },
        },
      },
      execute: (args) => {
        const slug = typeof args?.slug === "string" ? args.slug : "";
        const project = projects.find((p) => p.slug === slug);
        if (!project) {
          return { error: `Unknown project slug: ${slug}` };
        }
        return {
          slug: project.slug,
          serialCode: project.serialCode,
          name: project.name,
          category: project.category,
          stack: project.stack,
          summary: project.summary.en,
          problem: project.caseStudy.problem.en,
          architecture: project.caseStudy.architecture.map((b) => ({
            layer: b.layer,
            spec: b.spec.en,
          })),
          telemetry: project.caseStudy.telemetry.map((m) => ({
            label: m.label.en,
            value: m.value,
          })),
          outcomes: project.caseStudy.outcomes.map((o) => o.en),
        };
      },
    },
    {
      name: "getDeveloperTelemetry",
      description: "Return developer identity, availability, freelance packages, and 53-week GitHub contribution/review stats.",
      inputSchema: { type: "object", properties: {} },
      execute: () => ({
        name: profile?.fullName ?? SITE_CONFIG.fullName,
        role: profile?.roleEn ?? SITE_CONFIG.role.en,
        availability: profile?.availabilityEn ?? SITE_CONFIG.availability.en,
        email: profile?.email ?? SITE_CONFIG.email,
        github: profile?.githubUrl ?? SITE_CONFIG.links.github,
        resumeUrl: profile?.resumeUrl || undefined,
        telemetry: telemetrySummary,
        packages: services.map((pkg) => ({
          id: pkg.id,
          code: pkg.code,
          name: pkg.name.en,
          priceGuide: pkg.priceGuide.en,
          turnaround: pkg.turnaround.en,
        })),
      }),
    },
    {
      name: "openQuoteDrawer",
      description: "Open the MatrixFolio quick quote drawer with optional prefilled service package and brief note.",
      inputSchema: {
        type: "object",
        properties: {
          packageId: {
            type: "string",
            enum: ["pkg-web-mvp", "pkg-ai-automation", "pkg-selfhost-3d", "custom"],
          },
          message: { type: "string" },
        },
      },
      execute: (args) => {
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("matrixfolio:open-quote", {
              detail: {
                packageId: typeof args?.packageId === "string" ? args.packageId : undefined,
                message: typeof args?.message === "string" ? args.message : undefined,
              },
            })
          );
        }
        return { opened: true };
      },
    },
  ];

  for (const tool of tools) {
    try {
      const cleanup = mc.registerTool(tool);
      registeredNames.push(tool.name);
      if (typeof cleanup === "function") {
        disposers.push(cleanup);
      }
    } catch {
      // Ignore partial browser implementation errors
    }
  }

  return () => {
    for (const dispose of disposers) {
      try {
        dispose();
      } catch {
        // ignore
      }
    }
    if (typeof mc.unregisterTool === "function") {
      for (const name of registeredNames) {
        try {
          mc.unregisterTool(name);
        } catch {
          // ignore
        }
      }
    }
  };
}

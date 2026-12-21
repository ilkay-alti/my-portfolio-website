"use client";

import { useEffect } from "react";
import type { PortfolioProject } from "@/data/projects";
import type { ServicePackage } from "@/data/services";
import type { SiteProfileData } from "@/lib/portfolio-data";
import type { GitHubTelemetry } from "@/lib/telemetry";
import { registerPortfolioWebMcp } from "@/lib/webmcp";

export function WebMcpBridge({
  telemetrySummary,
  projects,
  services,
  profile,
}: {
  telemetrySummary: GitHubTelemetry["summary"];
  projects?: PortfolioProject[];
  services?: ServicePackage[];
  profile?: SiteProfileData;
}) {
  useEffect(() => {
    return registerPortfolioWebMcp(telemetrySummary, {
      projects,
      services,
      profile,
    });
  }, [telemetrySummary, projects, services, profile]);

  return null;
}

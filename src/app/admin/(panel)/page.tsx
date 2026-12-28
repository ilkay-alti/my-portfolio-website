import { prisma } from "@/lib/prisma";
import { loadTelemetryServer } from "@/lib/telemetry";
import { getSiteProfile } from "@/lib/portfolio-data";
import {
  computeNextSyncAt,
  getGitHubAutoSyncConfig,
  getGitHubAutoSyncState,
} from "@/lib/github-auto-sync";
import { AdminOverviewClient } from "@/components/admin/AdminOverviewClient";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [
    totalProjects,
    publishedProjects,
    featuredProjects,
    totalTags,
    totalServices,
    newInquiries,
    totalInquiries,
    recentInquiries,
    profile,
    autoSyncConfig,
    autoSyncState,
  ] = await Promise.all([
    prisma.project.count(),
    prisma.project.count({ where: { published: true } }),
    prisma.project.count({ where: { featured: true } }),
    prisma.techTag.count(),
    prisma.servicePackage.count(),
    prisma.quoteInquiry.count({ where: { status: "NEW" } }),
    prisma.quoteInquiry.count(),
    prisma.quoteInquiry.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    getSiteProfile(),
    getGitHubAutoSyncConfig(),
    getGitHubAutoSyncState(),
  ]);

  const telemetry = loadTelemetryServer();

  return (
    <AdminOverviewClient
      stats={{
        totalProjects,
        publishedProjects,
        featuredProjects,
        totalTags,
        totalServices,
        newInquiries,
        totalInquiries,
      }}
      githubUsername={profile.githubUsername}
      initialTelemetry={telemetry}
      autoSyncSummary={{
        enabled: autoSyncConfig.enabled,
        intervalHours: autoSyncConfig.intervalHours,
        dailyHourTr: autoSyncConfig.dailyHourTr,
        lastRunAt: autoSyncState.lastRunAt,
        lastStatus: autoSyncState.lastStatus,
        nextRunAt: computeNextSyncAt(autoSyncConfig, autoSyncState),
        lastCreatedCount: autoSyncState.history[0]?.createdCount ?? 0,
      }}
      recentInquiries={recentInquiries.map((i) => ({
        ...i,
        createdAt: i.createdAt.toISOString(),
      }))}
    />
  );
}

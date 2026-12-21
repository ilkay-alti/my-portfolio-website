import { prisma } from "@/lib/prisma";
import { loadTelemetryServer } from "@/lib/telemetry";
import { getSiteProfile } from "@/lib/portfolio-data";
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
      recentInquiries={recentInquiries.map((i) => ({
        ...i,
        createdAt: i.createdAt.toISOString(),
      }))}
    />
  );
}

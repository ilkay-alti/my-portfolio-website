import { prisma } from "@/lib/prisma";
import { AdminProjectsClient } from "@/components/admin/AdminProjectsClient";

export const dynamic = "force-dynamic";

export default async function AdminProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const rows = await prisma.project.findMany({
    orderBy: [{ sortOrder: "asc" }, { year: "desc" }],
    include: {
      tags: {
        include: { tag: true },
        orderBy: { tag: { sortOrder: "asc" } },
      },
    },
  });

  const projects = rows.map((p) => ({
    id: p.id,
    slug: p.slug,
    serialCode: p.serialCode,
    name: p.name,
    featured: p.featured,
    published: p.published,
    sortOrder: p.sortOrder,
    category: p.category,
    status: p.status,
    year: p.year,
    stars: p.stars,
    impactScore: p.impactScore,
    githubRepoFullName: p.githubRepoFullName,
    tagNames: p.tags.map((pt) => pt.tag.name),
  }));

  return (
    <AdminProjectsClient
      initialProjects={projects}
      initialTab={params.tab === "github" ? "github" : "list"}
    />
  );
}

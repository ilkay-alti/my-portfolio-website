import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  ProjectEditorClient,
  type ProjectEditorInitial,
} from "@/components/admin/ProjectEditorClient";

export const dynamic = "force-dynamic";

export default async function EditAdminProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [project, tags] = await Promise.all([
    prisma.project.findUnique({
      where: { id },
      include: { tags: true },
    }),
    prisma.techTag.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);

  if (!project) notFound();

  const initial: ProjectEditorInitial = {
    id: project.id,
    slug: project.slug,
    serialCode: project.serialCode,
    name: project.name,
    featured: project.featured,
    published: project.published,
    sortOrder: project.sortOrder,
    category: project.category as ProjectEditorInitial["category"],
    status: project.status as ProjectEditorInitial["status"],
    year: project.year,
    impactScore: project.impactScore,
    stars: project.stars,
    githubRepoFullName: project.githubRepoFullName || "",
    repoUrl: project.repoUrl || "",
    liveUrl: project.liveUrl || "",
    coverImageUrl: project.coverImageUrl || "",
    summaryTr: project.summaryTr,
    summaryEn: project.summaryEn,
    headlineLabelTr: project.headlineLabelTr,
    headlineLabelEn: project.headlineLabelEn,
    headlineValue: project.headlineValue,
    tagIds: project.tags.map((pt) => pt.tagId),
    caseStudy: JSON.parse(project.caseStudyJson),
  };

  return (
    <ProjectEditorClient
      initial={initial}
      availableTags={tags.map((t) => ({
        id: t.id,
        name: t.name,
        code: t.code,
        group: t.group,
      }))}
    />
  );
}

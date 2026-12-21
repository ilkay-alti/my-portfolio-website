import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getPublishedProjectBySlug,
  getPublishedProjects,
  getSiteProfile,
} from "@/lib/portfolio-data";
import { buildProjectJsonLd, serializeJsonLd } from "@/lib/seo";
import { CaseStudyView } from "@/components/sections/CaseStudyView";

export const dynamic = "force-dynamic";

interface ProjectPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProjectPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await getPublishedProjectBySlug(slug);
  if (!project) {
    return { title: "Modül Bulunamadı" };
  }
  const title = `${project.name} (${project.serialCode})`;
  return {
    title,
    description: project.summary.tr,
    keywords: [project.name, ...project.stack, "İlkay Altınışık"],
    alternates: {
      canonical: `/projects/${project.slug}`,
    },
    openGraph: {
      type: "article",
      title,
      description: project.summary.tr,
      url: `/projects/${project.slug}`,
      images: project.coverImageUrl ? [{ url: project.coverImageUrl }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: project.summary.tr,
      images: project.coverImageUrl ? [project.coverImageUrl] : undefined,
    },
  };
}

export default async function ProjectCaseStudyPage({ params }: ProjectPageProps) {
  const { slug } = await params;
  const [profile, allProjects] = await Promise.all([
    getSiteProfile(),
    getPublishedProjects(),
  ]);
  const idx = allProjects.findIndex((p) => p.slug === slug);
  if (idx === -1) notFound();

  const project = allProjects[idx];
  const prevProject = idx > 0 ? allProjects[idx - 1] : null;
  const nextProject =
    idx < allProjects.length - 1 ? allProjects[idx + 1] : null;
  const jsonLd = buildProjectJsonLd(profile, project);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <CaseStudyView
        project={project}
        prevProject={prevProject}
        nextProject={nextProject}
      />
    </>
  );
}

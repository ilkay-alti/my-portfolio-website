"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ExternalLink,
  Tag,
} from "lucide-react";
import { GitHubIcon } from "@/components/icons/BrandIcons";
import type { PortfolioProject } from "@/data/projects";
import {
  formatReleaseDate,
  type PortfolioProjectWithMeta,
} from "@/lib/portfolio-types";
import { useConsole } from "@/components/providers/ConsoleProvider";

type CaseStudyProject = PortfolioProject | PortfolioProjectWithMeta;

interface CaseStudyViewProps {
  project: CaseStudyProject;
  prevProject: CaseStudyProject | null;
  nextProject: CaseStudyProject | null;
}

export function CaseStudyView({
  project,
  prevProject,
  nextProject,
}: CaseStudyViewProps) {
  const { locale, dict, openQuoteDrawer } = useConsole();
  const coverImageUrl =
    "coverImageUrl" in project &&
    typeof project.coverImageUrl === "string" &&
    project.coverImageUrl.length > 0
      ? project.coverImageUrl
      : undefined;

  return (
    <article className="flex flex-col gap-4">
      {/* Top Breadcrumb & Hardware Serial Strip */}
      <div className="bento-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/#ch-03" className="mech-btn h-8 px-3">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{dict.caseStudy.backToConsole}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span style={{ color: "var(--signal)" }}>{project.serialCode}</span>
          <span style={{ color: "var(--border-strong)" }}>{"//"}</span>
          <span style={{ color: "var(--text-muted)" }}>{project.category}</span>
          {project.releaseInfo?.latestRelease && (
            <a
              href={project.releaseInfo.latestRelease.htmlUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 whitespace-nowrap border px-1.5 py-0.5 text-[10px] font-bold hover:opacity-85"
              style={{
                borderColor: "var(--signal-border)",
                backgroundColor: "var(--signal-dim)",
                color: "var(--signal)",
              }}
            >
              <Tag className="h-2.5 w-2.5" />
              <span>{project.releaseInfo.latestRelease.tagName}</span>
            </a>
          )}
          <span
            className="border px-1.5 py-0.5 text-[10px]"
            style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
          >
            {project.status} · {project.year}
          </span>
        </div>
      </div>

      {/* Hero Header */}
      <div className="bento-panel corner-mark boot-enter p-5 sm:p-7">
        <span className="channel-tag">{dict.caseStudy.overview}</span>
        <div className="mt-3 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <h1
              className="text-2xl font-bold tracking-tight sm:text-4xl"
              style={{ viewTransitionName: `project-title-${project.slug}` }}
            >
              {project.name}
            </h1>
            <p
              className="mt-3 text-sm leading-relaxed sm:text-base"
              style={{ color: "var(--text-muted)" }}
            >
              {project.summary[locale]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                openQuoteDrawer({
                  packageId:
                    project.category === "AI"
                      ? "pkg-ai-automation"
                      : project.category === "3D" || project.category === "ESP32/IoT"
                        ? "pkg-selfhost-3d"
                        : "pkg-web-mvp",
                  message:
                    locale === "tr"
                      ? `${project.name} (${project.serialCode}) benzeri bir sistem için teknik teklif talep ediyorum.`
                      : `Requesting a technical proposal for a system similar to ${project.name} (${project.serialCode}).`,
                })
              }
              className="mech-btn mech-btn-signal h-9 px-3.5"
            >
              <span>{dict.caseStudy.requestSimilar}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>

            {project.repoUrl && (
              <a
                href={project.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="mech-btn h-9 px-3"
              >
                <GitHubIcon className="h-3.5 w-3.5" />
                <span>{dict.ch03.sourceCode}</span>
              </a>
            )}
            {project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noreferrer"
                className="mech-btn h-9 px-3"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{dict.ch03.liveDemo}</span>
              </a>
            )}
          </div>
        </div>

        {/* Optional Project Cover / Architecture Visual (Extra #2) */}
        {coverImageUrl && (
          <div className="bento-inset relative mt-6 aspect-[16/7] w-full overflow-hidden">
            <Image
              src={coverImageUrl}
              alt={project.name}
              fill
              unoptimized
              sizes="(max-width: 1200px) 100vw, 1200px"
              className="object-cover"
            />
          </div>
        )}

        {/* Measured Telemetry Strip */}
        {project.caseStudy.telemetry.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {project.caseStudy.telemetry.map((metric, idx) => (
              <div
                key={idx}
                className="bento-inset boot-enter p-3.5 transition-transform duration-150 hover:-translate-y-0.5"
                style={{ animationDelay: `${100 + idx * 60}ms` }}
              >
                <span
                  className="block font-mono text-[10px] tracking-[0.08em]"
                  style={{ color: "var(--text-muted)" }}
                >
                  {metric.label[locale]}
                </span>
                <span
                  className="mt-1.5 block font-mono text-xl font-bold"
                  style={{ color: idx === 0 ? "var(--signal)" : "var(--text)" }}
                >
                  {metric.value}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main Two-Column Technical Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-8">
          {/* Problem & Constraints */}
          <section className="bento-panel boot-enter p-5 sm:p-6" style={{ animationDelay: "140ms" }}>
            <h2 className="channel-tag">{dict.caseStudy.problem}</h2>
            <p className="mt-3 text-sm leading-relaxed sm:text-[15px]">
              {project.caseStudy.problem[locale]}
            </p>
            {project.caseStudy.constraints.length > 0 && (
              <ul className="mt-4 space-y-2 border-t pt-4" style={{ borderColor: "var(--border)" }}>
                {project.caseStudy.constraints.map((c, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <span className="font-mono text-xs" style={{ color: "var(--signal)" }}>
                      [0{idx + 1}]
                    </span>
                    <span>{c[locale]}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* System Architecture */}
          <section className="bento-panel boot-enter p-5 sm:p-6" style={{ animationDelay: "210ms" }}>
            <h2 className="channel-tag">{dict.caseStudy.architecture}</h2>
            <div className="mt-4 space-y-3">
              {project.caseStudy.architecture.map((block, idx) => (
                <div key={idx} className="bento-inset p-4">
                  <div
                    className="font-mono text-xs font-bold tracking-[0.08em]"
                    style={{ color: "var(--signal)" }}
                  >
                    {block.layer}
                  </div>
                  <p
                    className="mt-1.5 text-sm leading-relaxed"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {block.spec[locale]}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Sidebar: Stack & Outcomes */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          <section className="bento-panel boot-enter p-5" style={{ animationDelay: "180ms" }}>
            <h2 className="channel-tag">{dict.caseStudy.patchStack}</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {project.stack.map((tech) => (
                <span
                  key={tech}
                  className="border px-2.5 py-1 font-mono text-xs"
                  style={{
                    borderColor: "var(--border)",
                    backgroundColor: "var(--surface-2)",
                  }}
                >
                  {tech}
                </span>
              ))}
            </div>
          </section>

          <section className="bento-panel p-5">
            <h2 className="channel-tag">{dict.caseStudy.outcomes}</h2>
            <ul className="mt-3 space-y-2.5">
              {project.caseStudy.outcomes.map((out, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm leading-relaxed">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: "var(--signal)" }}
                  />
                  <span style={{ color: "var(--text-muted)" }}>{out[locale]}</span>
                </li>
              ))}
            </ul>
          </section>

          {project.releaseInfo &&
            (project.releaseInfo.recentReleases.length > 0 ||
              project.releaseInfo.lastPushedAt) && (
              <section className="bento-panel p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="channel-tag">{dict.caseStudy.releases}</h2>
                  {(project.releaseInfo.latestRelease?.publishedAt ||
                    project.releaseInfo.lastPushedAt) && (
                    <span
                      className="font-mono text-[10px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {formatReleaseDate(
                        project.releaseInfo.latestRelease?.publishedAt ||
                          project.releaseInfo.lastPushedAt,
                        locale
                      )}
                    </span>
                  )}
                </div>

                {project.releaseInfo.recentReleases.length > 0 ? (
                  <div className="mt-3 space-y-2.5">
                    {project.releaseInfo.recentReleases.map((rel) => (
                      <div key={rel.tagName} className="bento-inset p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="inline-flex items-center gap-1 font-bold"
                              style={{ color: "var(--signal)" }}
                            >
                              <Tag className="h-3 w-3" />
                              {rel.tagName}
                            </span>
                            {rel.isPrerelease && (
                              <span
                                className="border px-1 py-0.2 text-[9px]"
                                style={{
                                  borderColor: "var(--status-amber-border)",
                                  color: "var(--status-amber)",
                                }}
                              >
                                {dict.caseStudy.prerelease}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                            {formatReleaseDate(rel.publishedAt, locale)}
                          </span>
                        </div>
                        {rel.summary && (
                          <p
                            className="mt-1.5 text-xs leading-relaxed"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {rel.summary}
                          </p>
                        )}
                        <a
                          href={rel.htmlUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] hover:underline"
                          style={{ color: "var(--signal)" }}
                        >
                          <span>{dict.caseStudy.viewRelease}</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p
                    className="mt-2.5 font-mono text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {dict.caseStudy.lastUpdated}:{" "}
                    {formatReleaseDate(project.releaseInfo.lastPushedAt, locale)}
                  </p>
                )}
              </section>
            )}
        </div>
      </div>

      {/* Prev / Next Module Navigation */}
      <nav
        aria-label="Case study pagination"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {prevProject ? (
          <Link
            href={`/projects/${prevProject.slug}`}
            className="bento-panel flex items-center justify-between p-4 hover:border-[var(--signal-border)]"
          >
            <div>
              <span className="channel-tag">{dict.caseStudy.prevModule}</span>
              <div className="mt-1 font-mono text-sm font-semibold">
                <span style={{ color: "var(--signal)" }}>{prevProject.serialCode}</span> ·{" "}
                {prevProject.name}
              </div>
            </div>
            <ArrowLeft className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
          </Link>
        ) : (
          <div />
        )}

        {nextProject ? (
          <Link
            href={`/projects/${nextProject.slug}`}
            className="bento-panel flex items-center justify-between p-4 hover:border-[var(--signal-border)]"
          >
            <div>
              <span className="channel-tag">{dict.caseStudy.nextModule}</span>
              <div className="mt-1 font-mono text-sm font-semibold">
                <span style={{ color: "var(--signal)" }}>{nextProject.serialCode}</span> ·{" "}
                {nextProject.name}
              </div>
            </div>
            <ArrowRight className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
          </Link>
        ) : (
          <div />
        )}
      </nav>
    </article>
  );
}

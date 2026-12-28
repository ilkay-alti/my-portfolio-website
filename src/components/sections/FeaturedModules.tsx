"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ExternalLink, Tag, X } from "lucide-react";
import { GitHubIcon } from "@/components/icons/BrandIcons";
import { getFeaturedProjects } from "@/data/projects";
import { formatReleaseDate, type PortfolioProjectWithMeta } from "@/lib/portfolio-types";
import { useConsole } from "@/components/providers/ConsoleProvider";
import { handleSpotlightMove } from "@/components/motion/RevealSection";

const DEFAULT_FEATURED = getFeaturedProjects();

export function FeaturedModules({
  projects,
}: {
  projects?: PortfolioProjectWithMeta[];
} = {}) {
  const { locale, dict, activePatchTag, togglePatchTag, setActivePatchTag } = useConsole();
  const featuredProjects = projects
    ? projects.filter((p) => p.featured)
    : DEFAULT_FEATURED;

  return (
    <section id="ch-03" aria-label={dict.ch03.channelLabel} className="scroll-mt-20">
      <div className="bento-panel p-5 sm:p-6">
        {/* Header */}
        <div
          className="flex flex-wrap items-end justify-between gap-3 border-b pb-4"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <span className="channel-tag">{dict.ch03.channelLabel}</span>
            <p className="mt-1.5 max-w-2xl text-sm" style={{ color: "var(--text-muted)" }}>
              {dict.ch03.subtitle}
            </p>
          </div>

          {activePatchTag && (
            <div
              className="panel-expand hidden items-center gap-2 border px-2.5 py-1.5 font-mono text-[11px] sm:flex"
              style={{
                borderColor: "var(--signal)",
                backgroundColor: "var(--signal-dim)",
                color: "var(--signal)",
              }}
            >
              <span>
                {dict.ch03.filteredNotice}: {activePatchTag}
              </span>
              <button
                type="button"
                onClick={() => setActivePatchTag(null)}
                className="inline-flex items-center hover:opacity-80"
                aria-label={dict.ch03.clearFilter}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Showcase Hardware Module Grid */}
        <div
          className={`mt-5 grid grid-cols-1 gap-3.5 ${
            featuredProjects.length === 3 ? "md:grid-cols-2 xl:grid-cols-3" : "md:grid-cols-2"
          }`}
        >
          {featuredProjects.map((project) => {
            const isMatched =
              !activePatchTag || project.stack.includes(activePatchTag);
            const isHighlighted = Boolean(activePatchTag && isMatched);
            const coverImageUrl =
              "coverImageUrl" in project &&
              typeof project.coverImageUrl === "string" &&
              project.coverImageUrl.length > 0
                ? project.coverImageUrl
                : undefined;

            return (
              <article
                key={project.slug}
                onPointerMove={handleSpotlightMove}
                className={`bento-panel spotlight-card stagger-item flex flex-col justify-between p-4 sm:p-5 ${
                  isHighlighted ? "bento-panel-highlight" : ""
                } ${activePatchTag && !isMatched ? "opacity-40" : "opacity-100"}`}
              >
                <div>
                  {/* Unit Header */}
                  <div
                    className="flex items-center justify-between gap-2 border-b pb-2.5 font-mono text-[11px]"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2 w-2 rounded-[1px]"
                        style={{
                          backgroundColor: isHighlighted
                            ? "var(--signal)"
                            : "var(--border-strong)",
                        }}
                      />
                      <span className="font-bold" style={{ color: "var(--signal)" }}>
                        {project.serialCode}
                      </span>
                      <span style={{ color: "var(--border-strong)" }}>{"//"}</span>
                      <span style={{ color: "var(--text-muted)" }}>{project.category}</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {project.releaseInfo?.latestRelease && (
                        <a
                          href={project.releaseInfo.latestRelease.htmlUrl}
                          target="_blank"
                          rel="noreferrer"
                          title={`${project.releaseInfo.latestRelease.name} · ${formatReleaseDate(
                            project.releaseInfo.latestRelease.publishedAt,
                            locale
                          )}`}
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
                        className="whitespace-nowrap border px-1.5 py-0.5 text-[10px]"
                        style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                      >
                        {project.status} · {project.year}
                      </span>
                    </div>
                  </div>

                  {/* Optional Cover Visual (Extra #2) */}
                  {coverImageUrl && (
                    <Link
                      href={`/projects/${project.slug}`}
                      className="bento-inset relative mt-3.5 block h-40 w-full overflow-hidden"
                    >
                      <Image
                        src={coverImageUrl}
                        alt={project.name}
                        fill
                        unoptimized
                        sizes="(max-width: 768px) 100vw, 50vw"
                        className="object-cover transition-transform duration-300 hover:scale-[1.03]"
                      />
                    </Link>
                  )}

                  {/* Body + Headline Telemetry */}
                  <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-semibold tracking-tight">
                        <Link
                          href={`/projects/${project.slug}`}
                          className="hover:underline"
                          style={{ viewTransitionName: `project-title-${project.slug}` }}
                        >
                          {project.name}
                        </Link>
                      </h3>
                      <p
                        className="mt-2 text-sm leading-relaxed"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {project.summary[locale]}
                      </p>
                    </div>

                    <div className="bento-inset shrink-0 px-3 py-2 text-left sm:min-w-[122px] sm:text-right">
                      <span
                        className="block font-mono text-[9px] tracking-[0.1em]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {project.headlineMetric.label[locale]}
                      </span>
                      <span
                        className="mt-0.5 block font-mono text-sm font-bold"
                        style={{ color: "var(--signal)" }}
                      >
                        {project.headlineMetric.value}
                      </span>
                    </div>
                  </div>

                  {/* Patchable Tech Stack Tags */}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {project.stack.map((tech) => {
                      const active = activePatchTag === tech;
                      return (
                        <button
                          key={tech}
                          type="button"
                          onClick={() => togglePatchTag(tech)}
                          className={`mech-btn px-2 py-0.5 text-[10px] ${
                            active ? "mech-btn-active" : ""
                          }`}
                        >
                          {tech}
                        </button>
                      );
                    })}
                  </div>

                  {/* Release / Last Activity Stamp */}
                  {project.releaseInfo && (
                    <div
                      className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[10px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {project.releaseInfo.latestRelease ? (
                        <span>
                          {dict.ch03.latestRelease}:{" "}
                          <strong style={{ color: "var(--signal)" }}>
                            {project.releaseInfo.latestRelease.tagName}
                          </strong>{" "}
                          ·{" "}
                          {formatReleaseDate(
                            project.releaseInfo.latestRelease.publishedAt,
                            locale
                          )}
                        </span>
                      ) : (
                        project.releaseInfo.lastPushedAt && (
                          <span>
                            {dict.ch03.updatedAt}:{" "}
                            {formatReleaseDate(project.releaseInfo.lastPushedAt, locale)}
                          </span>
                        )
                      )}
                    </div>
                  )}
                </div>

                {/* Action Strip */}
                <div
                  className="mt-5 flex items-center justify-between gap-2 border-t pt-3.5"
                  style={{ borderColor: "var(--border)" }}
                >
                  <Link
                    href={`/projects/${project.slug}`}
                    className="mech-btn mech-btn-signal group h-8 px-3"
                  >
                    <span>{dict.ch03.caseStudyCta}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </Link>

                  <div className="flex items-center gap-1.5">
                    {project.repoUrl && (
                      <a
                        href={project.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mech-btn h-8 px-2.5"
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
                        className="mech-btn h-8 px-2.5"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{dict.ch03.liveDemo}</span>
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

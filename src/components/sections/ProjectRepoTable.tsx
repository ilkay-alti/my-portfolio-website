"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, Search, Star, Tag } from "lucide-react";
import { PORTFOLIO_PROJECTS, type PortfolioProject, type ProjectCategory } from "@/data/projects";
import { formatReleaseDate } from "@/lib/portfolio-types";
import type { PinnedRepo } from "@/lib/telemetry";
import { useConsole } from "@/components/providers/ConsoleProvider";

type CategoryFilter = "all" | ProjectCategory;
type SortKey = "year" | "impact" | "name";

const CATEGORIES: CategoryFilter[] = ["all", "AI", "3D", "ESP32/IoT", "Web"];

interface ProjectRepoTableProps {
  pinnedRepos: PinnedRepo[];
  projects?: PortfolioProject[];
}

export function ProjectRepoTable({
  pinnedRepos,
  projects = PORTFOLIO_PROJECTS,
}: ProjectRepoTableProps) {
  const { locale, dict } = useConsole();
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("year");

  const pinnedMap = useMemo(() => {
    const map = new Map<string, PinnedRepo>();
    for (const repo of pinnedRepos) {
      map.set(repo.name.toLowerCase(), repo);
    }
    return map;
  }, [pinnedRepos]);

  const rows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return projects.filter((project) => {
      if (category !== "all" && project.category !== category) return false;
      if (!normalizedQuery) return true;
      return (
        project.name.toLowerCase().includes(normalizedQuery) ||
        project.serialCode.toLowerCase().includes(normalizedQuery) ||
        project.summary[locale].toLowerCase().includes(normalizedQuery) ||
        project.stack.some((s) => s.toLowerCase().includes(normalizedQuery))
      );
    }).sort((a, b) => {
      if (sortBy === "year") {
        return b.year - a.year || b.impactScore - a.impactScore;
      }
      if (sortBy === "impact") {
        return b.impactScore - a.impactScore;
      }
      return a.name.localeCompare(b.name);
    });
  }, [projects, category, query, sortBy, locale]);

  return (
    <section id="ch-04" aria-label={dict.ch04.channelLabel} className="scroll-mt-20">
      <div className="bento-panel p-5 sm:p-6">
        {/* Top Row */}
        <div
          className="flex flex-wrap items-end justify-between gap-3 border-b pb-4"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <span className="channel-tag">{dict.ch04.channelLabel}</span>
            <p className="mt-1.5 text-sm" style={{ color: "var(--text-muted)" }}>
              {dict.ch04.subtitle}
            </p>
          </div>
          <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
            {rows.length} / {projects.length} UNITS
          </span>
        </div>

        {/* Filter & Sort Controls */}
        <div className="mt-4 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Category filter">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className="mech-btn relative h-8 px-2.5"
                  style={{ color: active ? "var(--signal)" : undefined }}
                >
                  {active && (
                    <motion.span
                      layoutId="repo-cat-pill"
                      transition={{ type: "spring", stiffness: 460, damping: 34 }}
                      className="pointer-events-none absolute inset-0 rounded-[2px] border"
                      style={{
                        backgroundColor: "var(--signal-dim)",
                        borderColor: "var(--signal)",
                      }}
                    />
                  )}
                  <span className="relative z-10">{dict.ch04.categories[cat]}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-[220px] flex-1 sm:w-72 sm:flex-initial">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={dict.ch04.searchPlaceholder}
                className="bento-inset h-8 w-full pr-2.5 pl-8 font-mono text-xs"
              />
            </label>

            <label className="flex items-center gap-1.5">
              <span className="channel-tag">{dict.ch04.sortLabel}</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="bento-inset h-8 px-2 font-mono text-xs"
              >
                <option value="year">{dict.ch04.sortOptions.year}</option>
                <option value="impact">{dict.ch04.sortOptions.impact}</option>
                <option value="name">{dict.ch04.sortOptions.name}</option>
              </select>
            </label>
          </div>
        </div>

        {/* Mobile scroll hint */}
        <div
          className="mt-3 flex items-center justify-end font-mono text-[10px] tracking-[0.08em] uppercase lg:hidden"
          style={{ color: "var(--text-muted)" }}
          aria-hidden="true"
        >
          {locale === "tr" ? "← TABLOYU YATAY KAYDIR →" : "← SCROLL TABLE HORIZONTALLY →"}
        </div>

        {/* Technical Specification Table */}
        <div className="mt-1.5 overflow-x-auto border lg:mt-4" style={{ borderColor: "var(--border)" }}>
          <table className="w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr
                className="border-b font-mono text-[10px] tracking-[0.1em]"
                style={{
                  borderColor: "var(--border)",
                  backgroundColor: "var(--surface-2)",
                  color: "var(--text-muted)",
                }}
              >
                <th className="px-3.5 py-2.5 font-semibold">{dict.ch04.columns.module}</th>
                <th className="px-3 py-2.5 font-semibold">{dict.ch04.columns.category}</th>
                <th className="px-3 py-2.5 font-semibold">{dict.ch04.columns.stack}</th>
                <th className="px-3 py-2.5 font-semibold">{dict.ch04.columns.metric}</th>
                <th className="px-3 py-2.5 font-semibold">{dict.ch04.columns.year}</th>
                <th className="px-3 py-2.5 font-semibold">{dict.ch04.columns.status}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{dict.ch04.columns.action}</th>
              </tr>
            </thead>
            <tbody className="divide-y text-sm" style={{ borderColor: "var(--border)" }}>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center font-mono text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {dict.ch04.emptyState}
                  </td>
                </tr>
              ) : (
                rows.map((project, rowIdx) => {
                  const syncedRepo = pinnedMap.get(project.slug.toLowerCase());
                  const starCount = syncedRepo?.stars ?? project.stars ?? project.impactScore;

                  return (
                    <tr
                      key={`${project.slug}-${category}`}
                      className="row-enter transition-colors hover:bg-[var(--surface-2)]"
                      style={{
                        borderColor: "var(--border)",
                        animationDelay: `${rowIdx * 35}ms`,
                      }}
                    >
                      <td className="px-3.5 py-3 align-top">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span
                            className="shrink-0 whitespace-nowrap font-mono text-[11px] font-bold"
                            style={{ color: "var(--signal)" }}
                          >
                            {project.serialCode}
                          </span>
                          <Link
                            href={`/projects/${project.slug}`}
                            className="font-semibold hover:underline"
                          >
                            {project.name}
                          </Link>
                          {project.releaseInfo?.latestRelease && (
                            <a
                              href={project.releaseInfo.latestRelease.htmlUrl}
                              target="_blank"
                              rel="noreferrer"
                              title={project.releaseInfo.latestRelease.name}
                              className="inline-flex items-center gap-1 whitespace-nowrap border px-1.5 py-0.5 font-mono text-[10px] font-bold hover:opacity-85"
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
                        </div>
                        <p
                          className="mt-1 max-w-sm text-xs leading-relaxed"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {project.summary[locale]}
                        </p>
                      </td>

                      <td className="px-3 py-3 align-top">
                        <span
                          className="inline-block whitespace-nowrap border px-2 py-0.5 font-mono text-[10px]"
                          style={{ borderColor: "var(--border)", color: "var(--text)" }}
                        >
                          {project.category}
                        </span>
                      </td>

                      <td className="px-3 py-3 align-top">
                        <div className="flex max-w-[240px] flex-wrap gap-1">
                          {project.stack.slice(0, 4).map((tech) => {
                            const active = query.trim().toLowerCase() === tech.toLowerCase();
                            return (
                              <button
                                key={tech}
                                type="button"
                                onClick={() => setQuery(active ? "" : tech)}
                                className={`mech-btn px-1.5 py-0.5 text-[10px] ${
                                  active ? "mech-btn-active" : ""
                                }`}
                              >
                                {tech}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      <td className="px-3 py-3 align-top font-mono text-xs">
                        <div className="font-semibold" style={{ color: "var(--signal)" }}>
                          {project.headlineMetric.value}
                        </div>
                        <div
                          className="mt-0.5 inline-flex items-center gap-1 text-[10px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <Star className="h-3 w-3" />
                          <span>{starCount}</span>
                        </div>
                      </td>

                      <td
                        className="px-3 py-3 align-top font-mono text-xs"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <div>{project.year}</div>
                        {(project.releaseInfo?.latestRelease?.publishedAt ||
                          project.releaseInfo?.lastPushedAt) && (
                          <div className="mt-0.5 whitespace-nowrap text-[10px]">
                            {formatReleaseDate(
                              project.releaseInfo.latestRelease?.publishedAt ||
                                project.releaseInfo.lastPushedAt,
                              locale,
                              true
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3 align-top">
                        <span
                          className="inline-flex items-center gap-1.5 whitespace-nowrap font-mono text-[10px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <span
                            className="inline-block h-1.5 w-1.5 rounded-[1px]"
                            style={{
                              backgroundColor:
                                project.status === "PROD"
                                  ? "var(--signal)"
                                  : "var(--text-muted)",
                            }}
                          />
                          {project.status}
                        </span>
                      </td>

                      <td className="px-3 py-3 text-right align-top">
                        <Link
                          href={`/projects/${project.slug}`}
                          className="mech-btn h-7 whitespace-nowrap px-2.5"
                        >
                          <span>{dict.ch04.inspect}</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import { ArrowUpRight, Cable, X } from "lucide-react";
import { PORTFOLIO_PROJECTS, type PortfolioProject } from "@/data/projects";
import { STACK_SOCKETS, type StackGroupKey, type StackSocket } from "@/data/stack";
import { useConsole } from "@/components/providers/ConsoleProvider";

const GROUP_ORDER: StackGroupKey[] = [
  "frontend3d",
  "backendAi",
  "embeddedIot",
  "infraOps",
];

export function PatchBay({
  sockets = STACK_SOCKETS,
  projects = PORTFOLIO_PROJECTS,
}: {
  sockets?: StackSocket[];
  projects?: PortfolioProject[];
} = {}) {
  const { dict, activePatchTag, togglePatchTag, setActivePatchTag } = useConsole();

  const matchedProjects = activePatchTag
    ? projects.filter((p) => p.stack.includes(activePatchTag))
    : [];

  return (
    <section id="ch-05" aria-label={dict.ch05.channelLabel} className="scroll-mt-20">
      <div className="bento-panel p-5 sm:p-6">
        {/* Header */}
        <div
          className="flex flex-wrap items-end justify-between gap-3 border-b pb-4"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <span className="channel-tag">{dict.ch05.channelLabel}</span>
            <p className="mt-1.5 text-sm" style={{ color: "var(--text-muted)" }}>
              {dict.ch05.subtitle}
            </p>
          </div>

          <span
            className="inline-flex items-center gap-1.5 font-mono text-[11px]"
            style={{ color: activePatchTag ? "var(--signal)" : "var(--text-muted)" }}
          >
            <Cable className="h-3.5 w-3.5" />
            <span>
              {activePatchTag
                ? `${dict.ch05.activeNode}: ${activePatchTag} (${matchedProjects.length})`
                : dict.ch05.instruction}
            </span>
          </span>
        </div>

        {/* Active Patch Cord Readout */}
        {activePatchTag && (
          <div
            className="panel-expand mt-4 flex flex-wrap items-center justify-between gap-3 border px-3.5 py-2.5"
            style={{
              borderColor: "var(--signal-border)",
              backgroundColor: "var(--signal-dim)",
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-mono text-[11px] font-bold"
                style={{ color: "var(--signal)" }}
              >
                {dict.ch05.matchedProjects} ({matchedProjects.length}):
              </span>
              {matchedProjects.map((proj) => (
                <Link
                  key={proj.slug}
                  href={`/projects/${proj.slug}`}
                  className="mech-btn h-7 px-2 text-[10px]"
                >
                  <span style={{ color: "var(--signal)" }}>{proj.serialCode}</span>
                  <span>{proj.name}</span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setActivePatchTag(null)}
              className="mech-btn h-7 px-2.5 text-[10px]"
            >
              <X className="h-3 w-3" />
              <span>{dict.ch05.clearPatch}</span>
            </button>
          </div>
        )}

        {/* 4-Rack Patch Bay Grid */}
        <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          {GROUP_ORDER.map((groupKey) => {
            const groupSockets = sockets.filter((s) => s.group === groupKey);
            return (
              <div key={groupKey} className="bento-inset stagger-item flex flex-col p-3.5">
                <div
                  className="border-b pb-2 font-mono text-[10px] font-semibold tracking-[0.1em]"
                  style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                >
                  {dict.ch05.groups[groupKey]}
                </div>

                <div className="mt-3 flex flex-col gap-2">
                  {groupSockets.map((socket) => {
                    const count = projects.filter((p) =>
                      p.stack.includes(socket.tag)
                    ).length;
                    const isActive = activePatchTag === socket.tag;

                    return (
                      <button
                        key={socket.tag}
                        type="button"
                        onClick={() => togglePatchTag(socket.tag)}
                        aria-pressed={isActive}
                        className={`flex items-center justify-between gap-2 rounded-[2px] border px-3 py-2 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] ${
                          isActive
                            ? "border-[var(--signal)] bg-[var(--signal-dim)]"
                            : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          {/* Hardware jack indicator */}
                          <span
                            className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border"
                            style={{
                              borderColor: isActive
                                ? "var(--signal)"
                                : "var(--border-strong)",
                            }}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{
                                backgroundColor: isActive
                                  ? "var(--signal)"
                                  : "var(--led-off)",
                              }}
                            />
                          </span>

                          <div className="min-w-0">
                            <div className="flex items-baseline gap-1.5">
                              <span
                                className="shrink-0 whitespace-nowrap font-mono text-[10px]"
                                style={{ color: "var(--text-muted)" }}
                              >
                                {socket.code}
                              </span>
                              <span
                                title={socket.tag}
                                className="break-words font-mono text-xs leading-tight font-semibold"
                                style={{
                                  color: isActive ? "var(--signal)" : "var(--text)",
                                }}
                              >
                                {socket.tag}
                              </span>
                            </div>
                            <span
                              className="block truncate font-mono text-[10px]"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {socket.spec}
                            </span>
                          </div>
                        </div>

                        <span
                          className="shrink-0 font-mono text-[10px] font-semibold"
                          style={{
                            color: isActive ? "var(--signal)" : "var(--text-muted)",
                          }}
                        >
                          {count}M
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

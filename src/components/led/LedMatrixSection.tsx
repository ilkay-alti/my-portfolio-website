"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Flame, Pause, Play, Snowflake, Sparkles } from "lucide-react";
import { SITE_CONFIG, type SiteEdition } from "@/config/site";
import type { GitHubTelemetry } from "@/lib/telemetry";
import { computeNewYearCountdown } from "@/lib/countdown";
import { playSfxLaunch } from "@/lib/sfx";
import {
  LED_LAYER_FILTERS,
  NEWYEAR_LED_MODES,
  type LedCellTelemetry,
  type LedGridSize,
  type LedLayerFilter,
  type LedMode,
} from "@/engine/led/types";
import { useConsole } from "@/components/providers/ConsoleProvider";
import { LedMatrix2D } from "./LedMatrix2D";

interface LedMatrixSectionProps {
  telemetry: GitHubTelemetry;
}

const NEWYEAR_VISIBLE_MODES: readonly LedMode[] = [
  ...NEWYEAR_LED_MODES,
  "HEATMAP_3D",
];

function LedMatrixConsoleInner({
  telemetry,
  edition,
}: {
  telemetry: GitHubTelemetry;
  edition: SiteEdition;
}) {
  const isNewYear = edition === "newyear-2027";
  const { locale, dict, theme, signalPalette, sfxEnabled } = useConsole();
  const sectionRef = useRef<HTMLElement | null>(null);

  const [gridSize, setGridSize] = useState<LedGridSize>(isNewYear ? "64x16" : "53x7");
  const [layer, setLayer] = useState<LedLayerFilter>("ALL");
  const [mode, setMode] = useState<LedMode>(isNewYear ? "NYE_COUNTDOWN" : "HEATMAP_3D");
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [hoveredCell, setHoveredCell] = useState<LedCellTelemetry | null>(null);
  const [burstSignal, setBurstSignal] = useState<{ seq: number; col?: number; row?: number }>({
    seq: 0,
  });
  const [launchCount, setLaunchCount] = useState<number>(0);
  const [hudCountdown, setHudCountdown] = useState<string>("--D --:--:--");
  const [countdownReached, setCountdownReached] = useState<boolean>(false);

  // Respect prefers-reduced-motion: pause animations automatically
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = (matches: boolean) => {
      setReducedMotion(matches);
      if (matches) {
        setPaused(true);
      }
    };
    apply(mq.matches);
    const onChange = (e: MediaQueryListEvent) => apply(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Pause 2D animation loop automatically when CH.02 scrolls outside viewport
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Live 1-second chronometer HUD in New Year 2027 mode
  useEffect(() => {
    if (!isNewYear) return;
    const tick = () => {
      const cd = computeNewYearCountdown(Date.now());
      setHudCountdown(cd.hudText);
      setCountdownReached(cd.reached);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [isNewYear]);

  const recordLaunch = useCallback(
    (silentMilestone = false) => {
      if (paused) setPaused(false);
      if (sfxEnabled && !silentMilestone) playSfxLaunch();
      setLaunchCount((n) => {
        const next = n + 1;
        if (!silentMilestone && (next === 5 || next === 10 || next === 25)) {
          toast(`${dict.toasts.fireworkMilestone} // ${next}x`);
        }
        return next;
      });
    },
    [paused, sfxEnabled, dict]
  );

  const handleIgniteClick = useCallback(
    (silentMilestone = false) => {
      setBurstSignal((prev) => ({ seq: prev.seq + 1 }));
      window.dispatchEvent(new CustomEvent("matrixfolio:winter-gust"));
      recordLaunch(silentMilestone);
    },
    [recordLaunch]
  );

  const handleMatrixCellClick = useCallback(() => {
    recordLaunch(false);
  }, [recordLaunch]);

  // Allow Cmd+K & 2027 Overdrive to fire bursts directly
  useEffect(() => {
    if (!isNewYear) return;
    const onIgnite = (e: Event) => {
      const detail = (e as CustomEvent<{ silentMilestone?: boolean }>).detail;
      handleIgniteClick(Boolean(detail?.silentMilestone));
    };
    window.addEventListener("matrixfolio:ignite-2027", onIgnite);
    return () => window.removeEventListener("matrixfolio:ignite-2027", onIgnite);
  }, [isNewYear, handleIgniteClick]);

  const marqueeText = isNewYear
    ? SITE_CONFIG.newYearMarqueeText[locale]
    : SITE_CONFIG.marqueeText[locale];
  const staticSnapshot = reducedMotion && paused;

  return (
    <section
      ref={sectionRef}
      id="ch-02"
      aria-label={isNewYear ? dict.ch02.channelLabelNewYear : dict.ch02.channelLabel}
      className="scroll-mt-20"
    >
      <div className="bento-panel corner-mark winter-frost-cap p-4 sm:p-6">
        {/* Top Channel Bar */}
        <div
          className="flex flex-wrap items-start justify-between gap-3 border-b pb-4"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="channel-tag">
                {isNewYear ? dict.ch02.channelLabelNewYear : dict.ch02.channelLabel}
              </span>
              {isNewYear && (
                <span className="nye-badge inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[10px] font-semibold">
                  <Snowflake className="h-3 w-3" />
                  <span>
                    {countdownReached
                      ? dict.ch02.countdownReached
                      : `${dict.ch02.countdownLabel}: ${hudCountdown}`}
                  </span>
                </span>
              )}
            </div>
            <p className="mt-1.5 max-w-2xl text-sm" style={{ color: "var(--text-muted)" }}>
              {isNewYear ? dict.ch02.subtitleNewYear : dict.ch02.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            <span
              className="border px-2 py-1"
              style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
            >
              {telemetry.source === "github-graphql"
                ? dict.ch02.hud.sourceLive
                : dict.ch02.hud.sourceSeed}
            </span>
            <span
              className="border px-2 py-1"
              style={{ borderColor: "var(--signal-border)", color: "var(--signal)" }}
            >
              2D LED SPRITE
            </span>
            {reducedMotion && (
              <span
                className="border px-2 py-1"
                style={{ borderColor: "var(--border-strong)", color: "var(--text)" }}
              >
                {dict.ch02.reducedMotionBadge}
              </span>
            )}
            {!isVisible && (
              <span
                className="border px-2 py-1"
                style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
              >
                {dict.ch02.offscreenPaused}
              </span>
            )}
          </div>
        </div>

        {/* Primary Hardware Controls Deck */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Resolution (53x7 / 64x16) + Play/Pause + Ignite 2027 */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex gap-1" role="group" aria-label="Matrix resolution">
              {(["53x7", "64x16"] as const).map((sz) => {
                const active = gridSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setGridSize(sz)}
                    className="mech-btn relative h-8 px-2.5"
                    style={{ color: active ? "var(--signal)" : undefined }}
                  >
                    {active && (
                      <motion.span
                        layoutId="led-grid-pill"
                        transition={{ type: "spring", stiffness: 460, damping: 34 }}
                        className="pointer-events-none absolute inset-0 rounded-[2px] border"
                        style={{
                          backgroundColor: "var(--signal-dim)",
                          borderColor: "var(--signal)",
                        }}
                      />
                    )}
                    <span className="relative z-10">
                      {sz === "53x7" ? dict.ch02.grid53x7 : dict.ch02.grid64x16}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="mech-btn h-8 px-2.5"
              aria-label={paused ? dict.ch02.play : dict.ch02.pause}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span>{paused ? dict.ch02.play : dict.ch02.pause}</span>
            </button>

            {isNewYear && (
              <button
                type="button"
                onClick={() => handleIgniteClick(false)}
                className="mech-btn mech-btn-signal h-8 px-3"
                title={dict.ch02.igniteHint}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{dict.ch02.igniteCta}</span>
                {launchCount > 0 && (
                  <span className="border-l border-black/25 pl-1.5 text-[10px]">
                    {launchCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Right: Layer Filter (All / Commit / Code Review / PR) */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label={dict.ch02.layerLabel}
          >
            <span className="channel-tag mr-1">{dict.ch02.layerLabel}:</span>
            {LED_LAYER_FILTERS.map((l) => {
              const active = layer === l;
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLayer(l)}
                  className="mech-btn relative h-8 px-2.5"
                  style={{ color: active ? "var(--signal)" : undefined }}
                >
                  {active && (
                    <motion.span
                      layoutId="led-layer-pill"
                      transition={{ type: "spring", stiffness: 460, damping: 34 }}
                      className="pointer-events-none absolute inset-0 rounded-[2px] border"
                      style={{
                        backgroundColor: "var(--signal-dim)",
                        borderColor: "var(--signal)",
                      }}
                    />
                  )}
                  <span className="relative z-10">{dict.ch02.layers[l]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode Selector Strip: New Year 2027 modes + HEATMAP_3D only */}
        {isNewYear && (
          <div
            className="mt-3 flex flex-wrap items-center gap-1.5 border-y py-2.5"
            style={{ borderColor: "var(--border)" }}
            role="group"
            aria-label={dict.ch02.seasonalModesLabel}
          >
            <span
              className="channel-tag mr-1 inline-flex items-center gap-1"
              style={{ color: "var(--festive-gold)" }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {dict.ch02.seasonalModesLabel}:
            </span>
            {NEWYEAR_VISIBLE_MODES.map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  title={dict.ch02.modes[m].desc}
                  className="mech-btn relative h-7 px-2 text-[10px]"
                  style={{ color: active ? "var(--signal)" : undefined }}
                >
                  {active && (
                    <motion.span
                      layoutId="led-mode-pill"
                      transition={{ type: "spring", stiffness: 460, damping: 34 }}
                      className="pointer-events-none absolute inset-0 rounded-[2px] border"
                      style={{
                        backgroundColor: "var(--signal-dim)",
                        borderColor: "var(--signal)",
                      }}
                    />
                  )}
                  <span className="relative z-10">{dict.ch02.modes[m].label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Recessed 2D LED Display Bezel */}
        <div className="bento-inset relative mt-3.5 overflow-hidden">
          <div
            className="pointer-events-none absolute top-2 left-3 z-10 flex items-center gap-2 font-mono text-[10px]"
            style={{ color: "var(--text-muted)" }}
          >
            <span style={{ color: "var(--signal)" }}>●</span>
            <span>{`${gridSize.toUpperCase()} // ${dict.ch02.modes[mode].label}`}</span>
          </div>

          {isNewYear && (
            <div
              className="pointer-events-none absolute top-2 right-3 z-10 hidden items-center gap-1.5 font-mono text-[10px] sm:flex"
              style={{ color: "var(--text-muted)" }}
            >
              <span>{dict.ch02.igniteHint}</span>
            </div>
          )}

          <LedMatrix2D
            telemetry={telemetry}
            gridSize={gridSize}
            mode={mode}
            layer={layer}
            marqueeText={marqueeText}
            signalPalette={signalPalette}
            theme={theme}
            winterMode={isNewYear}
            burstSignal={burstSignal}
            isVisible={isVisible}
            paused={paused}
            staticSnapshot={staticSnapshot}
            onHoverCell={setHoveredCell}
            onCellClick={handleMatrixCellClick}
          />
        </div>

        {/* Docked Hover Detail Telemetry HUD Card */}
        <div
          className="mt-3 flex flex-col justify-between gap-3 border px-3.5 py-2.5 sm:flex-row sm:items-center"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-2)" }}
        >
          {hoveredCell && hoveredCell.day ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-xs">
              <div>
                <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                  {dict.ch02.hud.date}:{" "}
                </span>
                <span className="font-bold">{hoveredCell.day.date}</span>
              </div>
              <div>
                <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                  {dict.ch02.hud.commits}:{" "}
                </span>
                <span className="font-semibold" style={{ color: "var(--signal)" }}>
                  {hoveredCell.day.commits}
                </span>
              </div>
              <div>
                <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                  {dict.ch02.hud.reviews}:{" "}
                </span>
                <span className="font-semibold" style={{ color: "var(--signal-review)" }}>
                  {hoveredCell.day.reviews}
                </span>
              </div>
              <div>
                <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                  {dict.ch02.hud.prs}:{" "}
                </span>
                <span className="font-semibold" style={{ color: "var(--signal-pr)" }}>
                  {hoveredCell.day.prs}
                </span>
              </div>
              <div>
                <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                  {dict.ch02.hud.coord}:{" "}
                </span>
                <span>
                  ({hoveredCell.col},{hoveredCell.row})
                </span>
              </div>
              {hoveredCell.day.reviews > 0 && (
                <span
                  className="inline-flex items-center gap-1 border px-1.5 py-0.5 text-[10px]"
                  style={{
                    borderColor: "var(--signal-review)",
                    color: "var(--signal-review)",
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  {dict.ch02.hud.reviewHighlight}
                </span>
              )}
            </div>
          ) : hoveredCell ? (
            <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
              <span style={{ color: "var(--signal)" }}>
                {hoveredCell.zone.toUpperCase()} PIXEL ({hoveredCell.col},{hoveredCell.row})
              </span>
              <span style={{ color: "var(--text-muted)" }}>
                LUM {Math.round(hoveredCell.intensity * 100)}%
              </span>
            </div>
          ) : (
            <div
              className="flex flex-wrap items-center gap-2 font-mono text-xs"
              style={{ color: "var(--text-muted)" }}
            >
              <span style={{ color: "var(--signal)" }}>▸</span>
              <span>{dict.ch02.modes[mode].desc}</span>
              <span className="hidden md:inline">· {dict.ch02.hud.hoverPrompt}</span>
            </div>
          )}

          {/* Legend */}
          <div
            className="flex shrink-0 items-center gap-3 font-mono text-[10px]"
            style={{ color: "var(--text-muted)" }}
          >
            <span className="inline-flex items-center gap-1">
              <span
                className="inline-block h-2 w-2 rounded-[1px]"
                style={{ backgroundColor: "var(--signal)" }}
              />
              COMMIT
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="inline-block h-2 w-2 rounded-[1px]"
                style={{ backgroundColor: "var(--signal-review)" }}
              />
              REVIEW
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="inline-block h-2 w-2 rounded-[1px]"
                style={{ backgroundColor: "var(--signal-pr)" }}
              />
              {isNewYear ? "2027 / PR" : "PR"}
            </span>
          </div>
        </div>

        {/* SSR-accessible telemetry summary for crawlers & screen readers */}
        <dl className="sr-only">
          <dt>Total 53-week GitHub contributions</dt>
          <dd>{telemetry.summary.totalContributions}</dd>
          <dt>Code reviews</dt>
          <dd>{telemetry.summary.totalReviews}</dd>
          <dt>Pull requests</dt>
          <dd>{telemetry.summary.totalPRs}</dd>
          <dt>Longest streak</dt>
          <dd>{telemetry.summary.longestStreak} days</dd>
        </dl>
      </div>
    </section>
  );
}

export function LedMatrixSection({ telemetry }: LedMatrixSectionProps) {
  const { edition } = useConsole();
  return <LedMatrixConsoleInner key={edition} telemetry={telemetry} edition={edition} />;
}

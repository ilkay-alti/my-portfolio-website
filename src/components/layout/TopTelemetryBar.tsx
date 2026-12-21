"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Command,
  Moon,
  Radio,
  Snowflake,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import { useConsole } from "@/components/providers/ConsoleProvider";
import { WinterGarlandRail } from "@/components/seasonal/WinterGarlandRail";

export function TopTelemetryBar() {
  const {
    locale,
    toggleLocale,
    dict,
    theme,
    toggleTheme,
    signal,
    toggleSignal,
    isNewYear,
    toggleEdition,
    snowEnabled,
    toggleSnow,
    sfxEnabled,
    toggleSfx,
    openCommandConsole,
    activeChannel,
    openQuoteDrawer,
  } = useConsole();

  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const lampClicksRef = useRef<number[]>([]);

  function handleSysLedClick() {
    const now = Date.now();
    const recent = [...lampClicksRef.current.filter((t) => now - t < 2500), now];
    lampClicksRef.current = recent;
    if (recent.length >= 5) {
      lampClicksRef.current = [];
      window.dispatchEvent(new CustomEvent("matrixfolio:lamp-test"));
    }
  }

  useEffect(() => {
    const updateProgress = () => {
      const el = progressBarRef.current;
      if (!el) return;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      el.style.transform = `scaleX(${ratio})`;
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  const headerBg = isNewYear
    ? theme === "dark"
      ? "rgba(13, 18, 26, 0.9)"
      : "rgba(238, 242, 247, 0.92)"
    : theme === "dark"
      ? "rgba(20, 21, 24, 0.9)"
      : "rgba(242, 239, 233, 0.92)";

  return (
    <header
      className="header-enter sticky top-0 z-40 border-b backdrop-blur-md"
      style={{
        borderColor: "var(--border)",
        backgroundColor: headerBg,
      }}
    >
      <div className="mx-auto flex h-13 max-w-[1380px] items-center justify-between gap-1.5 px-2.5 sm:gap-2 sm:px-5 lg:px-6">
        {/* Left: Brand LED (5x click = Lamp Test) + Brand Link + Revision */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleSysLedClick}
            className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-[2px] bg-transparent p-0"
            aria-label="SYS.OK Hardware LED"
            title="SYS.OK"
          >
            <span className="sys-led inline-block shrink-0" aria-hidden="true" />
          </button>
          <Link
            href="/"
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-[11px] font-bold tracking-[0.06em] uppercase sm:gap-2 sm:text-xs sm:tracking-[0.14em]"
          >
            <span>{SITE_CONFIG.brand}</span>
            <span
              className="hidden border px-1.5 py-0.5 text-[10px] font-medium sm:inline-block"
              style={{
                borderColor: isNewYear ? "var(--signal-border)" : "var(--border)",
                color: isNewYear ? "var(--signal)" : "var(--text-muted)",
              }}
            >
              {isNewYear ? SITE_CONFIG.seasonalRevision : SITE_CONFIG.revision}
            </span>
          </Link>
        </div>

        {/* Center: Channel Navigation with Motion layoutId sliding active highlight */}
        <nav aria-label="Console channels" className="hidden items-center gap-0.5 xl:flex">
          {dict.nav.channels.map((ch) => {
            const isActive = activeChannel === ch.id;
            return (
              <Link
                key={ch.id}
                href={`/#${ch.id}`}
                aria-current={isActive ? "location" : undefined}
                className="group relative flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[2px] px-1.5 py-1 font-mono text-[10px] transition-colors 2xl:px-2 2xl:text-[10.5px]"
                style={{ color: isActive ? "var(--text)" : "var(--text-muted)" }}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="pointer-events-none absolute inset-0 rounded-[2px] border"
                    style={{
                      backgroundColor: "var(--signal-dim)",
                      borderColor: "var(--signal-border)",
                    }}
                  />
                )}
                <span className="relative z-10" style={{ color: "var(--signal)" }}>
                  {ch.code}
                </span>
                <span className="relative z-10 group-hover:text-[var(--text)]">
                  {ch.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Right: Cmd+K + Hardware Switches + Quote Trigger */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {/* Cmd+K Command Console Trigger */}
          <button
            type="button"
            onClick={openCommandConsole}
            className="mech-btn hidden h-8 shrink-0 gap-1 whitespace-nowrap px-2 md:inline-flex"
            title="Open Command Console (Cmd+K / Ctrl+K)"
            aria-label="Open command console"
          >
            <Command className="h-3 w-3 shrink-0" style={{ color: "var(--signal)" }} />
            <span className="text-[10px]">K</span>
          </button>

          {/* Edition Switch (NYE'27 / STD) */}
          <button
            type="button"
            onClick={toggleEdition}
            className={`mech-btn h-7 shrink-0 whitespace-nowrap px-1.5 sm:h-8 sm:px-2 ${
              isNewYear ? "mech-btn-active" : ""
            }`}
            title="Switch New Year 2027 / Standard Edition"
            aria-label="Toggle seasonal edition"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">
              {isNewYear ? dict.nav.editionNewYear : dict.nav.editionStandard}
            </span>
          </button>

          {/* Snow Toggle (visible in New Year 2027 edition) */}
          {isNewYear && (
            <button
              type="button"
              onClick={toggleSnow}
              className={`mech-btn h-7 shrink-0 whitespace-nowrap px-1.5 sm:h-8 sm:px-2 ${
                snowEnabled ? "mech-btn-active" : ""
              }`}
              title="Toggle Snowfall"
              aria-label="Toggle snowfall animation"
              aria-pressed={snowEnabled}
            >
              <Snowflake className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden 2xl:inline">
                {snowEnabled ? dict.nav.snowOn : dict.nav.snowOff}
              </span>
            </button>
          )}

          {/* Mechanical Audio SFX Switch */}
          <button
            type="button"
            onClick={toggleSfx}
            className={`mech-btn hidden h-8 shrink-0 whitespace-nowrap px-2 md:inline-flex ${
              sfxEnabled ? "mech-btn-active" : ""
            }`}
            title="Toggle Mechanical Switch SFX"
            aria-label="Toggle mechanical sound effects"
            aria-pressed={sfxEnabled}
          >
            {sfxEnabled ? (
              <Volume2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 shrink-0" />
            )}
          </button>

          {/* Signal Switch (#FF5500 / #22C55E) */}
          <button
            type="button"
            onClick={toggleSignal}
            className="mech-btn hidden h-8 shrink-0 whitespace-nowrap px-2 sm:inline-flex"
            title="Switch Signal LED Color"
            aria-label="Switch signal LED color"
          >
            <Radio className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--signal)" }} />
            <span className="hidden 2xl:inline">
              {signal === "orange" ? "ORG" : "GRN"}
            </span>
          </button>

          {/* Theme Switch (Dark / Bone) */}
          <button
            type="button"
            onClick={toggleTheme}
            className="mech-btn h-7 shrink-0 whitespace-nowrap px-1.5 sm:h-8 sm:px-2"
            title="Switch Dark / Light Theme"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? (
              <Moon className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Sun className="h-3.5 w-3.5 shrink-0" />
            )}
          </button>

          {/* Language Switch (TR / EN) */}
          <button
            type="button"
            onClick={toggleLocale}
            className="mech-btn h-7 shrink-0 gap-0.5 whitespace-nowrap px-1.5 text-[10px] sm:h-8 sm:gap-1 sm:px-2 sm:text-[11px]"
            aria-label="Toggle language TR/EN"
          >
            <span style={{ color: locale === "tr" ? "var(--signal)" : "var(--text-muted)" }}>
              TR
            </span>
            <span style={{ color: "var(--border-strong)" }}>/</span>
            <span style={{ color: locale === "en" ? "var(--signal)" : "var(--text-muted)" }}>
              EN
            </span>
          </button>

          {/* One-Click TEKLİF AL / GET QUOTE */}
          <button
            type="button"
            onClick={() => openQuoteDrawer()}
            className="mech-btn mech-btn-signal h-7 shrink-0 gap-1 whitespace-nowrap px-2 text-[10px] sm:h-8 sm:gap-1.5 sm:px-3 sm:text-[11px]"
          >
            <span>{dict.nav.quoteCta}</span>
            <ArrowUpRight className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
          </button>
        </div>
      </div>

      {/* 2px GPU-composited scroll progress rail */}
      <div
        className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] overflow-hidden"
        aria-hidden="true"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left"
          style={{
            backgroundColor: "var(--signal)",
            transform: "scaleX(0)",
          }}
        />
      </div>

      {/* Minimal SMD winter micro-LED garland rail (newyear-2027 only) */}
      <WinterGarlandRail />
    </header>
  );
}

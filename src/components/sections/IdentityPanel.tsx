"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  FileDown,
  Mail,
  MapPin,
  Snowflake,
  Thermometer,
} from "lucide-react";
import { GitHubIcon, LinkedInIcon } from "@/components/icons/BrandIcons";
import { SITE_CONFIG, SNOW_LEVEL_PRESETS } from "@/config/site";
import { DEFAULT_SITE_PROFILE, type SiteProfileData } from "@/lib/portfolio-types";
import type { GitHubTelemetry } from "@/lib/telemetry";
import { useConsole } from "@/components/providers/ConsoleProvider";
import { playSfxSuccess } from "@/lib/sfx";

interface IdentityPanelProps {
  telemetry: GitHubTelemetry;
  profile?: SiteProfileData;
  projectCount?: number;
}

export function IdentityPanel({
  telemetry,
  profile = DEFAULT_SITE_PROFILE,
  projectCount = 8,
}: IdentityPanelProps) {
  const {
    locale,
    dict,
    isNewYear,
    snowEnabled,
    snowLevel,
    cycleSnowLevel,
    sfxEnabled,
    openQuoteDrawer,
  } = useConsole();
  const [copied, setCopied] = useState(false);
  const [pulseActive, setPulseActive] = useState(false);
  const [localClock, setLocalClock] = useState<string>("");

  useEffect(() => {
    const updateClock = () => {
      try {
        const formatted = new Intl.DateTimeFormat("tr-TR", {
          timeZone: "Europe/Istanbul",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).format(new Date());
        setLocalClock(formatted);
      } catch {
        setLocalClock("");
      }
    };
    updateClock();
    const timer = window.setInterval(updateClock, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const snowPreset = SNOW_LEVEL_PRESETS[snowLevel];

  function handleCycleSnowTemp() {
    cycleSnowLevel();
    setPulseActive(true);
    setTimeout(() => setPulseActive(false), 750);
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      if (sfxEnabled) playSfxSuccess();
      toast(`${dict.toasts.emailCopied} // ${profile.email}`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${profile.email}`;
    }
  }

  const reviewPct = Math.round(telemetry.summary.reviewRatio * 100);
  const formattedCount = projectCount < 10 ? `0${projectCount}` : String(projectCount);
  const availabilityText = locale === "tr" ? profile.availabilityTr : profile.availabilityEn;
  const roleText = locale === "tr" ? profile.roleTr : profile.roleEn;
  const taglineText = locale === "tr" ? profile.taglineTr : profile.taglineEn;
  const locationText = locale === "tr" ? profile.locationTr : profile.locationEn;

  const badges = [
    {
      label: dict.ch01.badges.contributions,
      value: telemetry.summary.totalContributions.toLocaleString("en-US"),
      sub: `${telemetry.summary.activeDays} / 371 D`,
      accent: true,
    },
    {
      label: dict.ch01.badges.reviews,
      value: String(telemetry.summary.totalReviews),
      sub: `${reviewPct}% SHARE`,
      accent: false,
    },
    {
      label: dict.ch01.badges.prs,
      value: String(telemetry.summary.totalPRs),
      sub: `${telemetry.summary.totalCommits} COMMITS`,
      accent: false,
    },
    {
      label: dict.ch01.badges.streak,
      value: `${telemetry.summary.longestStreak}D`,
      sub: `NOW ${telemetry.summary.currentStreak}D`,
      accent: false,
    },
    {
      label: dict.ch01.badges.sla,
      value: SITE_CONFIG.responseSla[locale],
      sub: SITE_CONFIG.timezone,
      accent: false,
    },
    {
      label: dict.ch01.badges.modules,
      value: formattedCount,
      sub: "WEB · AI · 3D · LAB",
      accent: true,
    },
  ];

  return (
    <section id="ch-01" aria-label={dict.ch01.channelLabel} className="scroll-mt-16">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Primary Identity Chassis */}
        <div
          className={`bento-panel corner-mark winter-frost-cap flex flex-col justify-between p-5 sm:p-6 lg:col-span-8 ${
            pulseActive ? "defrost-active" : ""
          }`}
        >
          <div>
            {/* Top hardware meta strip */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
              style={{ borderColor: "var(--border)" }}
            >
              <span className="channel-tag">{dict.ch01.channelLabel}</span>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-2 border px-2 py-0.5 font-mono text-[11px] font-semibold"
                  style={{
                    borderColor: "var(--signal-border)",
                    backgroundColor: "var(--signal-dim)",
                    color: "var(--signal)",
                  }}
                >
                  <span className="sys-led inline-block" aria-hidden="true" />
                  <span>{availabilityText}</span>
                </span>
                {isNewYear && (
                  <button
                    type="button"
                    onClick={handleCycleSnowTemp}
                    data-snow-dial={snowLevel}
                    className={`nye-badge inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-0.5 font-mono text-[10px] font-semibold transition-transform active:scale-95 ${
                      snowLevel === "blizzard" ? "nye-badge-blizzard" : ""
                    }`}
                    title={
                      locale === "tr"
                        ? "Kar şiddetini değiştir: 0°C (Az) · -5°C (Orta) · -20°C (Yoğun Tipi)"
                        : "Cycle snow intensity: 0°C (Light) · -5°C (Medium) · -20°C (Blizzard)"
                    }
                    aria-label={
                      locale === "tr"
                        ? `Kar şiddeti ${snowPreset.tempLabel} ${snowPreset.label.tr}`
                        : `Snow intensity ${snowPreset.tempLabel} ${snowPreset.label.en}`
                    }
                  >
                    {snowLevel === "blizzard" ? (
                      <Snowflake className="h-3 w-3 animate-spin" style={{ animationDuration: "5s" }} />
                    ) : (
                      <Thermometer className="h-3 w-3" />
                    )}
                    <span>
                      {snowEnabled
                        ? `${snowPreset.tempLabel} · ${snowPreset.label[locale]}`
                        : `${snowPreset.tempLabel} · ${locale === "tr" ? "KAR KAPALI" : "SNOW OFF"}`}
                    </span>
                    {/* 3-bar visual intensity meter (1=0°C, 2=-5°C, 3=-20°C) */}
                    <span className="ml-0.5 inline-flex items-end gap-[2px]" aria-hidden="true">
                      <span
                        className="inline-block w-[3px] rounded-[1px]"
                        style={{
                          height: "5px",
                          backgroundColor: snowEnabled ? "currentColor" : "var(--border-strong)",
                          opacity: snowEnabled ? 1 : 0.4,
                        }}
                      />
                      <span
                        className="inline-block w-[3px] rounded-[1px]"
                        style={{
                          height: "8px",
                          backgroundColor:
                            snowEnabled && snowPreset.bars >= 2
                              ? "currentColor"
                              : "var(--border-strong)",
                          opacity: snowEnabled && snowPreset.bars >= 2 ? 1 : 0.35,
                        }}
                      />
                      <span
                        className="inline-block w-[3px] rounded-[1px]"
                        style={{
                          height: "11px",
                          backgroundColor:
                            snowEnabled && snowPreset.bars >= 3
                              ? "currentColor"
                              : "var(--border-strong)",
                          opacity: snowEnabled && snowPreset.bars >= 3 ? 1 : 0.35,
                        }}
                      />
                    </span>
                  </button>
                )}
                <span
                  className="hidden border px-2 py-0.5 font-mono text-[10px] sm:inline-block"
                  style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                >
                  S/N {SITE_CONFIG.serialNumber}
                </span>
              </div>
            </div>

            {/* Profile Core */}
            <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start">
              <div
                className="bento-inset flex h-16 w-16 shrink-0 flex-col items-center justify-center font-mono sm:h-20 sm:w-20"
                aria-hidden="true"
              >
                <span className="text-xl font-bold tracking-[0.14em]" style={{ color: "var(--signal)" }}>
                  {profile.monogram}
                </span>
                <span className="mt-0.5 text-[9px] tracking-[0.16em]" style={{ color: "var(--text-muted)" }}>
                  NODE.01
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    {profile.fullName}
                  </h1>
                  <span
                    className="font-mono text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    @{profile.githubUsername}
                  </span>
                </div>

                <p
                  className="mt-1 font-mono text-xs font-semibold tracking-[0.06em] uppercase sm:text-sm"
                  style={{ color: "var(--signal)" }}
                >
                  {roleText}
                </p>

                <p
                  className="mt-3 max-w-2xl text-sm leading-relaxed sm:text-[15px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  {taglineText}
                </p>

                <div
                  className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
                    <span>{locationText}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" style={{ color: "var(--signal)" }} />
                    <span>
                      {localClock ? `${localClock} ${SITE_CONFIG.timezone}` : SITE_CONFIG.timezone}
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Action & Link Rail */}
          <div
            className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4"
            style={{ borderColor: "var(--border)" }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openQuoteDrawer()}
                className="mech-btn mech-btn-signal h-9 px-4"
              >
                <span>{dict.ch01.primaryCta}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>

              <Link href="#ch-03" className="mech-btn h-9 px-3.5">
                <span>{dict.ch01.secondaryCta}</span>
                <ArrowDownRight className="h-3.5 w-3.5" />
              </Link>

              <button
                type="button"
                onClick={copyEmail}
                className="mech-btn h-9 px-3"
                title={profile.email}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? dict.ch01.copied : dict.ch01.copyEmail}</span>
              </button>

              {profile.resumeUrl && (
                <a
                  href={profile.resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="mech-btn h-9 px-3"
                >
                  <FileDown className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
                  <span>{locale === "tr" ? "CV İNDİR" : "RESUME PDF"}</span>
                </a>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {profile.githubUrl && (
                <a
                  href={profile.githubUrl}
                  target="_blank"
                  rel="me noreferrer"
                  className="mech-btn h-9 px-2.5"
                  aria-label="GitHub"
                >
                  <GitHubIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">GH</span>
                </a>
              )}
              {profile.linkedinUrl && (
                <a
                  href={profile.linkedinUrl}
                  target="_blank"
                  rel="me noreferrer"
                  className="mech-btn h-9 px-2.5"
                  aria-label="LinkedIn"
                >
                  <LinkedInIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">IN</span>
                </a>
              )}
              {profile.xUrl && (
                <a
                  href={profile.xUrl}
                  target="_blank"
                  rel="me noreferrer"
                  className="mech-btn h-9 px-2.5"
                  aria-label="X"
                >
                  <span className="font-mono text-xs font-bold">X</span>
                </a>
              )}
              <a
                href={`mailto:${profile.email}`}
                className="mech-btn h-9 px-2.5"
                aria-label="Email"
              >
                <Mail className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Right: Dynamic Industrial Telemetry Badges */}
        <div className="bento-panel flex flex-col justify-between p-4 sm:p-5 lg:col-span-4">
          <div
            className="flex items-center justify-between border-b pb-2.5"
            style={{ borderColor: "var(--border)" }}
          >
            <span className="channel-tag">{dict.ch01.telemetryTitle}</span>
            <span className="font-mono text-[10px]" style={{ color: "var(--signal)" }}>
              {dict.ch01.statusOnline}
            </span>
          </div>

          <div className="mt-3 grid flex-1 grid-cols-2 gap-2.5">
            {badges.map((badge, idx) => (
              <div
                key={badge.label}
                className="bento-inset boot-enter flex flex-col justify-between p-3 transition-transform duration-150 hover:-translate-y-0.5"
                style={{ animationDelay: `${120 + idx * 55}ms` }}
              >
                <span className="font-mono text-[10px] tracking-[0.08em]" style={{ color: "var(--text-muted)" }}>
                  {badge.label}
                </span>
                <div className="mt-2 flex items-baseline justify-between gap-1">
                  <span
                    className="font-mono text-xl font-bold tracking-tight"
                    style={{ color: badge.accent ? "var(--signal)" : "var(--text)" }}
                  >
                    {badge.value}
                  </span>
                </div>
                <span
                  className="mt-1 font-mono text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  {badge.sub}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

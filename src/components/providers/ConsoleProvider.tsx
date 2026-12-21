"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { MotionConfig } from "motion/react";
import { toast } from "sonner";
import {
  NEWYEAR_SIGNAL_PALETTES,
  SITE_CONFIG,
  SIGNAL_PALETTES,
  SNOW_LEVEL_ORDER,
  SNOW_LEVEL_PRESETS,
  type Locale,
  type SignalColorKey,
  type SignalPalette,
  type SiteEdition,
  type SnowIntensity,
  type ThemeMode,
} from "@/config/site";
import { PORTFOLIO_PROJECTS } from "@/data/projects";
import type { PortfolioProjectWithMeta } from "@/lib/portfolio-data";
import { tr } from "@/i18n/tr";
import { en } from "@/i18n/en";
import type { Dictionary } from "@/i18n/types";
import { playSfxDefrost, playSfxPatch, playSfxToggle, preloadCoreSfx } from "@/lib/sfx";

interface QuotePrefill {
  packageId?: string;
  message?: string;
}

interface ConsoleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  dict: Dictionary;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  signal: SignalColorKey;
  signalPalette: SignalPalette;
  setSignal: (signal: SignalColorKey) => void;
  toggleSignal: () => void;
  edition: SiteEdition;
  isNewYear: boolean;
  setEdition: (edition: SiteEdition) => void;
  toggleEdition: () => void;
  snowEnabled: boolean;
  setSnowEnabled: (enabled: boolean) => void;
  toggleSnow: () => void;
  snowLevel: SnowIntensity;
  setSnowLevel: (level: SnowIntensity) => void;
  cycleSnowLevel: () => void;
  sfxEnabled: boolean;
  setSfxEnabled: (enabled: boolean) => void;
  toggleSfx: () => void;
  commandOpen: boolean;
  openCommandConsole: () => void;
  closeCommandConsole: () => void;
  toggleCommandConsole: () => void;
  activeChannel: string;
  setActiveChannel: (id: string) => void;
  activePatchTag: string | null;
  setActivePatchTag: (tag: string | null) => void;
  togglePatchTag: (tag: string) => void;
  selectedPackageId: string;
  setSelectedPackageId: (id: string) => void;
  quoteDrawerOpen: boolean;
  quoteSessionId: number;
  quotePrefill: QuotePrefill;
  openQuoteDrawer: (prefill?: QuotePrefill) => void;
  closeQuoteDrawer: () => void;
}

const ConsoleContext = createContext<ConsoleContextValue | null>(null);
const DICTIONARIES: Record<Locale, Dictionary> = { tr, en };
const PREF_EVENT = "matrixfolio:pref-change";

function subscribePref(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(PREF_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(PREF_EVENT, onStoreChange);
  };
}

function readLocale(): Locale {
  try {
    const v = localStorage.getItem("mf_locale");
    if (v === "tr" || v === "en") return v;
  } catch {
    // ignore
  }
  return SITE_CONFIG.defaultLocale;
}

function readTheme(): ThemeMode {
  try {
    const v = localStorage.getItem("mf_theme");
    if (v === "dark" || v === "light") return v;
  } catch {
    // ignore
  }
  return SITE_CONFIG.defaultTheme;
}

function readSignal(): SignalColorKey {
  try {
    const v = localStorage.getItem("mf_signal");
    if (v === "orange" || v === "green") return v;
  } catch {
    // ignore
  }
  return SITE_CONFIG.defaultSignal;
}

function readEditionWithFallback(fallback: SiteEdition): SiteEdition {
  try {
    const v = localStorage.getItem("mf_edition");
    if (v === "standard" || v === "newyear-2027") return v;
  } catch {
    // ignore
  }
  return fallback;
}

function readSnow(): boolean {
  try {
    const v = localStorage.getItem("mf_snow");
    if (v === "0") return false;
    if (v === "1") return true;
  } catch {
    // ignore
  }
  return true;
}

function readSnowLevel(): SnowIntensity {
  try {
    const v = localStorage.getItem("mf_snow_level");
    if (v === "light" || v === "medium" || v === "blizzard") return v;
  } catch {
    // ignore
  }
  return "medium";
}

function readSfx(): boolean {
  try {
    const v = localStorage.getItem("mf_sfx");
    if (v === "0") return false;
    if (v === "1") return true;
  } catch {
    // ignore
  }
  return true; // Audible by default; user can mute anytime via SFX toggle
}

export function ConsoleProvider({
  children,
  initialEdition = SITE_CONFIG.defaultEdition,
  projects,
  defaultPackageId = "pkg-ai-automation",
}: {
  children: React.ReactNode;
  initialEdition?: SiteEdition;
  projects?: PortfolioProjectWithMeta[];
  defaultPackageId?: string;
}) {
  const activeProjects = projects ?? PORTFOLIO_PROJECTS;
  const getEditionClient = useCallback(
    () => readEditionWithFallback(initialEdition),
    [initialEdition]
  );
  const getEditionServer = useCallback(() => initialEdition, [initialEdition]);

  const locale = useSyncExternalStore<Locale>(
    subscribePref,
    readLocale,
    () => SITE_CONFIG.defaultLocale
  );
  const theme = useSyncExternalStore<ThemeMode>(
    subscribePref,
    readTheme,
    () => SITE_CONFIG.defaultTheme
  );
  const signal = useSyncExternalStore<SignalColorKey>(
    subscribePref,
    readSignal,
    () => SITE_CONFIG.defaultSignal
  );
  const edition = useSyncExternalStore<SiteEdition>(
    subscribePref,
    getEditionClient,
    getEditionServer
  );
  const snowEnabled = useSyncExternalStore<boolean>(
    subscribePref,
    readSnow,
    () => true
  );
  const snowLevel = useSyncExternalStore<SnowIntensity>(
    subscribePref,
    readSnowLevel,
    () => "medium"
  );
  const sfxEnabled = useSyncExternalStore<boolean>(
    subscribePref,
    readSfx,
    () => true
  );

  // Pre-warm WAV audio pools on client mount when SFX is active
  useEffect(() => {
    if (sfxEnabled) preloadCoreSfx();
  }, [sfxEnabled]);

  const [commandOpen, setCommandOpen] = useState(false);
  const [activeChannel, setActiveChannel] = useState<string>("ch-01");
  const [activePatchTag, setActivePatchTag] = useState<string | null>(null);
  const [selectedPackageId, setSelectedPackageId] = useState<string>(defaultPackageId);
  const [quoteDrawerOpen, setQuoteDrawerOpen] = useState(false);
  const [quoteSessionId, setQuoteSessionId] = useState(0);
  const [quotePrefill, setQuotePrefill] = useState<QuotePrefill>({});

  const dict = DICTIONARIES[locale];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.signal = signal;
    document.documentElement.dataset.edition = edition;
    document.documentElement.dataset.snowLevel = snowLevel;
    document.documentElement.lang = locale;
  }, [theme, signal, edition, snowLevel, locale]);

  const setLocale = useCallback((next: Locale) => {
    try {
      localStorage.setItem("mf_locale", next);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(PREF_EVENT));
  }, []);

  const toggleLocale = useCallback(() => {
    const next: Locale = locale === "tr" ? "en" : "tr";
    setLocale(next);
    if (sfxEnabled) playSfxToggle(next === "en");
    toast(DICTIONARIES[next].toasts.langSwitched);
  }, [locale, setLocale, sfxEnabled]);

  const setTheme = useCallback((next: ThemeMode) => {
    try {
      localStorage.setItem("mf_theme", next);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(PREF_EVENT));
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    setTheme(next);
    if (sfxEnabled) playSfxToggle(next === "light");
    toast(next === "dark" ? dict.toasts.themeSwitchedDark : dict.toasts.themeSwitchedLight);
  }, [theme, setTheme, sfxEnabled, dict]);

  const setSignal = useCallback((next: SignalColorKey) => {
    try {
      localStorage.setItem("mf_signal", next);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(PREF_EVENT));
  }, []);

  const toggleSignal = useCallback(() => {
    const next: SignalColorKey = signal === "orange" ? "green" : "orange";
    setSignal(next);
    if (sfxEnabled) playSfxToggle(next === "green");
    const pal = edition === "newyear-2027" ? NEWYEAR_SIGNAL_PALETTES[next] : SIGNAL_PALETTES[next];
    toast(`${dict.toasts.signalSwitched} // ${pal.label[locale]}`);
  }, [signal, setSignal, sfxEnabled, edition, dict, locale]);

  const setEdition = useCallback((next: SiteEdition) => {
    try {
      localStorage.setItem("mf_edition", next);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(PREF_EVENT));
  }, []);

  const toggleEdition = useCallback(() => {
    const next: SiteEdition = edition === "newyear-2027" ? "standard" : "newyear-2027";
    setEdition(next);
    if (sfxEnabled) playSfxToggle(next === "newyear-2027");
    toast(next === "newyear-2027" ? dict.toasts.editionNewYear : dict.toasts.editionStandard);
  }, [edition, setEdition, sfxEnabled, dict]);

  const setSnowEnabled = useCallback((enabled: boolean) => {
    try {
      localStorage.setItem("mf_snow", enabled ? "1" : "0");
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(PREF_EVENT));
  }, []);

  const toggleSnow = useCallback(() => {
    const next = !snowEnabled;
    setSnowEnabled(next);
    if (sfxEnabled) playSfxToggle(next);
    toast(next ? dict.toasts.snowOn : dict.toasts.snowOff);
  }, [snowEnabled, setSnowEnabled, sfxEnabled, dict]);

  const setSnowLevel = useCallback((level: SnowIntensity) => {
    try {
      localStorage.setItem("mf_snow_level", level);
      localStorage.setItem("mf_snow", "1");
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(PREF_EVENT));
  }, []);

  const cycleSnowLevel = useCallback(() => {
    const currentIdx = SNOW_LEVEL_ORDER.indexOf(snowLevel);
    // Cycle: medium (-5°C) -> blizzard (-20°C) -> light (0°C) -> medium (-5°C)
    const nextLevel: SnowIntensity = snowEnabled
      ? SNOW_LEVEL_ORDER[(currentIdx + 1) % SNOW_LEVEL_ORDER.length]
      : snowLevel;
    setSnowLevel(nextLevel);
    const preset = SNOW_LEVEL_PRESETS[nextLevel];
    if (nextLevel === "blizzard") {
      window.dispatchEvent(new CustomEvent("matrixfolio:winter-gust"));
    }
    if (sfxEnabled) {
      if (nextLevel === "blizzard") playSfxDefrost();
      else playSfxToggle(nextLevel !== "light");
    }
    const prefix = locale === "tr" ? "KAR ŞİDDETİ" : "SNOW INTENSITY";
    toast(`${prefix} // ${preset.tempLabel} · ${preset.label[locale]}`);
  }, [snowLevel, snowEnabled, setSnowLevel, sfxEnabled, locale]);

  const setSfxEnabled = useCallback((enabled: boolean) => {
    try {
      localStorage.setItem("mf_sfx", enabled ? "1" : "0");
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(PREF_EVENT));
  }, []);

  const toggleSfx = useCallback(() => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    if (next) playSfxToggle(true);
    toast(next ? dict.toasts.sfxOn : dict.toasts.sfxOff);
  }, [sfxEnabled, setSfxEnabled, dict]);

  const openCommandConsole = useCallback(() => setCommandOpen(true), []);
  const closeCommandConsole = useCallback(() => setCommandOpen(false), []);
  const toggleCommandConsole = useCallback(() => setCommandOpen((o) => !o), []);

  const togglePatchTag = useCallback(
    (tag: string) => {
      const next = activePatchTag === tag ? null : tag;
      setActivePatchTag(next);
      if (sfxEnabled) playSfxPatch(Boolean(next));
      if (next) {
        const count = activeProjects.filter((p) => p.stack.includes(next)).length;
        toast(`${dict.toasts.patchConnected} // ${next} (${count})`);
      } else {
        toast(dict.toasts.patchCleared);
      }
    },
    [activePatchTag, activeProjects, sfxEnabled, dict]
  );

  const openQuoteDrawer = useCallback((prefill?: QuotePrefill) => {
    if (prefill?.packageId) {
      setSelectedPackageId(prefill.packageId);
    }
    setQuotePrefill(prefill ?? {});
    setQuoteSessionId((n) => n + 1);
    setQuoteDrawerOpen(true);
  }, []);

  const closeQuoteDrawer = useCallback(() => {
    setQuoteDrawerOpen(false);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<QuotePrefill>).detail;
      openQuoteDrawer(detail);
    };
    window.addEventListener("matrixfolio:open-quote", handler);
    return () => window.removeEventListener("matrixfolio:open-quote", handler);
  }, [openQuoteDrawer]);

  const isNewYear = edition === "newyear-2027";
  const signalPalette = isNewYear
    ? NEWYEAR_SIGNAL_PALETTES[signal]
    : SIGNAL_PALETTES[signal];

  const value = useMemo<ConsoleContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      dict,
      theme,
      setTheme,
      toggleTheme,
      signal,
      signalPalette,
      setSignal,
      toggleSignal,
      edition,
      isNewYear,
      setEdition,
      toggleEdition,
      snowEnabled,
      setSnowEnabled,
      toggleSnow,
      snowLevel,
      setSnowLevel,
      cycleSnowLevel,
      sfxEnabled,
      setSfxEnabled,
      toggleSfx,
      commandOpen,
      openCommandConsole,
      closeCommandConsole,
      toggleCommandConsole,
      activeChannel,
      setActiveChannel,
      activePatchTag,
      setActivePatchTag,
      togglePatchTag,
      selectedPackageId,
      setSelectedPackageId,
      quoteDrawerOpen,
      quoteSessionId,
      quotePrefill,
      openQuoteDrawer,
      closeQuoteDrawer,
    }),
    [
      locale,
      setLocale,
      toggleLocale,
      dict,
      theme,
      setTheme,
      toggleTheme,
      signal,
      signalPalette,
      setSignal,
      toggleSignal,
      edition,
      isNewYear,
      setEdition,
      toggleEdition,
      snowEnabled,
      setSnowEnabled,
      toggleSnow,
      snowLevel,
      setSnowLevel,
      cycleSnowLevel,
      sfxEnabled,
      setSfxEnabled,
      toggleSfx,
      commandOpen,
      openCommandConsole,
      closeCommandConsole,
      toggleCommandConsole,
      activeChannel,
      activePatchTag,
      togglePatchTag,
      selectedPackageId,
      quoteDrawerOpen,
      quoteSessionId,
      quotePrefill,
      openQuoteDrawer,
      closeQuoteDrawer,
    ]
  );

  return (
    <MotionConfig reducedMotion="user">
      <ConsoleContext.Provider value={value}>{children}</ConsoleContext.Provider>
    </MotionConfig>
  );
}

export function useConsole(): ConsoleContextValue {
  const ctx = useContext(ConsoleContext);
  if (!ctx) {
    throw new Error("useConsole must be used inside ConsoleProvider");
  }
  return ctx;
}

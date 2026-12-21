export type Locale = "tr" | "en";
export type ThemeMode = "dark" | "light";
export type SignalColorKey = "orange" | "green";
export type SiteEdition = "standard" | "newyear-2027";
export type SnowIntensity = "light" | "medium" | "blizzard";

export interface SnowLevelPreset {
  key: SnowIntensity;
  tempLabel: string;
  label: Record<Locale, string>;
  desktopCount: number;
  mobileCount: number;
  speedMult: number;
  windVx: number;
  opacityMult: number;
  streak: number;
  bars: 1 | 2 | 3;
}

export const SNOW_LEVEL_ORDER: readonly SnowIntensity[] = [
  "light",
  "medium",
  "blizzard",
] as const;

export const SNOW_LEVEL_PRESETS: Record<SnowIntensity, SnowLevelPreset> = {
  light: {
    key: "light",
    tempLabel: "0°C",
    label: { tr: "AZ KAR", en: "LIGHT SNOW" },
    desktopCount: 28,
    mobileCount: 12,
    speedMult: 0.62,
    windVx: 4,
    opacityMult: 0.78,
    streak: 0,
    bars: 1,
  },
  medium: {
    key: "medium",
    tempLabel: "-5°C",
    label: { tr: "ORTA KAR", en: "MEDIUM SNOW" },
    desktopCount: 72,
    mobileCount: 26,
    speedMult: 1.05,
    windVx: 16,
    opacityMult: 1.0,
    streak: 0,
    bars: 2,
  },
  blizzard: {
    key: "blizzard",
    tempLabel: "-20°C",
    label: { tr: "YOĞUN TİPİ", en: "BLIZZARD" },
    desktopCount: 165,
    mobileCount: 56,
    speedMult: 2.15,
    windVx: 118,
    opacityMult: 1.18,
    streak: 7,
    bars: 3,
  },
};

export interface SignalPalette {
  key: SignalColorKey;
  hex: string;
  dimHex: string;
  rgb: [number, number, number];
  reviewHex: string;
  reviewRgb: [number, number, number];
  prHex: string;
  prRgb: [number, number, number];
  label: Record<Locale, string>;
}

export const SIGNAL_PALETTES: Record<SignalColorKey, SignalPalette> = {
  orange: {
    key: "orange",
    hex: "#FF5500",
    dimHex: "#7A2900",
    rgb: [255, 85, 0],
    reviewHex: "#00D4FF",
    reviewRgb: [0, 212, 255],
    prHex: "#FFB800",
    prRgb: [255, 184, 0],
    label: { tr: "TURUNCU #FF5500", en: "ORANGE #FF5500" },
  },
  green: {
    key: "green",
    hex: "#22C55E",
    dimHex: "#0E5227",
    rgb: [34, 197, 94],
    reviewHex: "#38BDF8",
    reviewRgb: [56, 189, 248],
    prHex: "#FACC15",
    prRgb: [250, 204, 21],
    label: { tr: "FOSFOR #22C55E", en: "PHOSPHOR #22C55E" },
  },
};

export const NEWYEAR_SIGNAL_PALETTES: Record<SignalColorKey, SignalPalette> = {
  orange: {
    key: "orange",
    hex: "#FF6B1A",
    dimHex: "#7A2E07",
    rgb: [255, 107, 26],
    reviewHex: "#67E8F9",
    reviewRgb: [103, 232, 249],
    prHex: "#F5B731",
    prRgb: [245, 183, 49],
    label: { tr: "KÖZ ALTIN #FF6B1A", en: "EMBER GOLD #FF6B1A" },
  },
  green: {
    key: "green",
    hex: "#22C55E",
    dimHex: "#0E5227",
    rgb: [34, 197, 94],
    reviewHex: "#7DD3FC",
    reviewRgb: [125, 211, 252],
    prHex: "#FDE047",
    prRgb: [253, 224, 71],
    label: { tr: "AURORA ÇAM #22C55E", en: "AURORA PINE #22C55E" },
  },
};

/**
 * Centralized identity & deployment configuration.
 *
 * ROLLBACK GUIDE (2 months later):
 * Change `defaultEdition` below from `"newyear-2027"` to `"standard"` to cleanly
 * restore the original Graphite/Bone industrial console with zero side effects.
 */
export const SITE_CONFIG = {
  brand: "ILKAY.DEV",
  revision: "REV.26.1",
  seasonalRevision: "NYE.2027",
  serialNumber: "IA-53X7-001",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://ilkayaltinisik.com",

  // Master Edition Switch ("newyear-2027" | "standard")
  defaultEdition: "newyear-2027" as SiteEdition,
  newYearTargetIso: "2027-01-01T00:00:00+03:00",
  newYearLabel: "2027",

  // Personal Profile (Edit these fields or manage live in /admin/settings)
  fullName: "İlkay Altınışık",
  monogram: "İA",
  githubUsername: "ilkay-alti",
  role: {
    tr: "Full-Stack · AI · Sistem & 3D Geliştirici",
    en: "Full-Stack · AI · Systems & 3D Engineer",
  },
  tagline: {
    tr: "Modern web uygulamaları, yapay zeka destekli otomasyon botları ve self-hosted sunucu mimarileri geliştiriyorum. Yazılımı donanım ve 3D üretim süreçleriyle birleştirerek uçtan uca çalışan, ölçeklenebilir sistemler kuruyorum.",
    en: "Building modern web applications, AI-powered automation bots, and self-hosted server architectures. Combining software with hardware and 3D manufacturing to ship end-to-end scalable systems.",
  },
  location: {
    tr: "Ankara, TR · Remote",
    en: "Ankara, TR · Remote",
  },
  timezone: "UTC+3",
  responseSla: {
    tr: "< 24 SAAT",
    en: "< 24 HOURS",
  },
  availability: {
    status: "AVAILABLE" as const,
    tr: "MÜSAİT / PROJELERE AÇIK",
    en: "AVAILABLE / OPEN FOR PROJECTS",
  },
  marqueeText: {
    tr: "İLKAY ALTINIŞIK // FULL-STACK · AI OTOMASYON · SELF-HOSTED SİSTEMLER · 3D PROTOTİPLEME // ANKARA, TR · REMOTE // ",
    en: "ILKAY ALTINISIK // FULL-STACK · AI AUTOMATION · SELF-HOSTED SYSTEMS · 3D PROTOTYPING // ANKARA, TR · REMOTE // ",
  },
  newYearMarqueeText: {
    tr: "MUTLU YILLAR 2027 // İLKAY ALTINIŞIK · FULL-STACK · AI · SELF-HOSTED · 3D PROTOTİPLEME // ",
    en: "HAPPY NEW YEAR 2027 // ILKAY ALTINISIK · FULL-STACK · AI · SELF-HOSTED · 3D PROTOTYPING // ",
  },

  // Contact & Social Links
  email: "ilkayalti@hotmail.com",
  links: {
    github: "https://github.com/ilkay-alti",
    linkedin: "https://www.linkedin.com/in/ilkay-alti/",
    x: "https://x.com/ilkay_alti",
  },

  // Defaults
  defaultLocale: "tr" as Locale,
  defaultTheme: "dark" as ThemeMode,
  defaultSignal: "orange" as SignalColorKey,
} as const;

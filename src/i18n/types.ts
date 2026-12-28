import type { LedLayerFilter, LedMode } from "@/engine/led/types";

export interface Dictionary {
  nav: {
    channels: {
      id: string;
      code: string;
      label: string;
    }[];
    quoteCta: string;
    sysOk: string;
    themeDark: string;
    themeLight: string;
    snowOn: string;
    snowOff: string;
    editionNewYear: string;
    editionStandard: string;
    backToTop: string;
    sfxOn: string;
    sfxOff: string;
    cmdHint: string;
  };
  ch01: {
    channelLabel: string;
    statusOnline: string;
    primaryCta: string;
    secondaryCta: string;
    telemetryTitle: string;
    badges: {
      contributions: string;
      reviews: string;
      prs: string;
      streak: string;
      sla: string;
      modules: string;
    };
    copyEmail: string;
    copied: string;
  };
  ch02: {
    channelLabel: string;
    channelLabelNewYear: string;
    subtitle: string;
    subtitleNewYear: string;
    igniteCta: string;
    igniteHint: string;
    countdownLabel: string;
    countdownReached: string;
    burstsLabel: string;
    standardModesLabel: string;
    seasonalModesLabel: string;
    view3D: string;
    view2D: string;
    grid53x7: string;
    grid64x16: string;
    layerLabel: string;
    modeLabel: string;
    pause: string;
    play: string;
    reducedMotionBadge: string;
    offscreenPaused: string;
    layers: Record<LedLayerFilter, string>;
    modes: Record<LedMode, { label: string; desc: string }>;
    hud: {
      hoverPrompt: string;
      date: string;
      commits: string;
      reviews: string;
      prs: string;
      total: string;
      coord: string;
      level: string;
      sourceSeed: string;
      sourceLive: string;
      drawCalls: string;
      reviewHighlight: string;
    };
  };
  ch03: {
    channelLabel: string;
    subtitle: string;
    caseStudyCta: string;
    liveDemo: string;
    sourceCode: string;
    filteredNotice: string;
    clearFilter: string;
    latestRelease: string;
    updatedAt: string;
  };
  ch04: {
    channelLabel: string;
    subtitle: string;
    categories: {
      all: string;
      AI: string;
      "3D": string;
      "ESP32/IoT": string;
      Web: string;
    };
    searchPlaceholder: string;
    sortLabel: string;
    sortOptions: {
      year: string;
      impact: string;
      name: string;
    };
    columns: {
      module: string;
      category: string;
      stack: string;
      metric: string;
      year: string;
      status: string;
      action: string;
    };
    emptyState: string;
    inspect: string;
  };
  ch05: {
    channelLabel: string;
    subtitle: string;
    instruction: string;
    activeNode: string;
    matchedProjects: string;
    clearPatch: string;
    groups: {
      frontend3d: string;
      backendAi: string;
      embeddedIot: string;
      infraOps: string;
    };
  };
  ch06: {
    channelLabel: string;
    subtitle: string;
    selectPackage: string;
    selectedPackage: string;
    turnaround: string;
    deliverables: string;
    formTitle: string;
    formSubtitle: string;
    fields: {
      name: string;
      namePlaceholder: string;
      email: string;
      emailPlaceholder: string;
      package: string;
      packageGeneral: string;
      budget: string;
      message: string;
      messagePlaceholder: string;
      submit: string;
      submitting: string;
    };
    successTitle: string;
    successBody: string;
    errorGeneric: string;
  };
  drawer: {
    title: string;
    subtitle: string;
    close: string;
    directEmail: string;
  };
  caseStudy: {
    backToConsole: string;
    overview: string;
    problem: string;
    architecture: string;
    telemetry: string;
    patchStack: string;
    outcomes: string;
    requestSimilar: string;
    nextModule: string;
    prevModule: string;
    releases: string;
    lastUpdated: string;
    prerelease: string;
    viewRelease: string;
  };
  footer: {
    telemetrySync: string;
    agentManifest: string;
    builtWith: string;
  };
  cmdk: {
    placeholder: string;
    empty: string;
    groups: {
      channels: string;
      actions: string;
      hardware: string;
      modules: string;
    };
    items: {
      openQuote: string;
      copyEmail: string;
      ignite2027: string;
      toggleEdition: string;
      toggleTheme: string;
      toggleSignal: string;
      toggleSnow: string;
      toggleSfx: string;
      toggleLang: string;
      clearPatch: string;
      openLlms: string;
    };
    footerHint: string;
  };
  toasts: {
    emailCopied: string;
    themeSwitchedDark: string;
    themeSwitchedLight: string;
    signalSwitched: string;
    editionNewYear: string;
    editionStandard: string;
    snowOn: string;
    snowOff: string;
    sfxOn: string;
    sfxOff: string;
    langSwitched: string;
    patchConnected: string;
    patchCleared: string;
    packageSelected: string;
    briefSent: string;
    fireworkMilestone: string;
  };
}

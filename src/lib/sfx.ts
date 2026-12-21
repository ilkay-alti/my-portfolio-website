"use client";

/**
 * Low-latency HTML5 Audio engine backed by pre-generated PCM WAV files in `public/sfx/`.
 * Executes synchronously inside click/keydown gestures so the very first interaction
 * plays crisply without AudioContext async resume drops.
 */

const SFX_URLS = {
  click: "/sfx/click.wav",
  toggleOn: "/sfx/toggle-on.wav",
  toggleOff: "/sfx/toggle-off.wav",
  patch: "/sfx/patch.wav",
  launch: "/sfx/firework-pop.wav",
  overdrive: "/sfx/firework-salvo.wav",
  morseSos: "/sfx/morse-sos.wav",
  windGust: "/sfx/wind-gust.wav",
  lampTest: "/sfx/lamp-test.wav",
  success: "/sfx/success.wav",
} as const;

type SfxKey = keyof typeof SFX_URLS;

const audioPools = new Map<SfxKey, HTMLAudioElement[]>();
const poolCursor = new Map<SfxKey, number>();

function getAudioChannel(key: SfxKey, poolSize = 4): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;

  let pool = audioPools.get(key);
  if (!pool) {
    pool = [];
    const url = SFX_URLS[key];
    for (let i = 0; i < poolSize; i++) {
      const el = new Audio(url);
      el.preload = "auto";
      pool.push(el);
    }
    audioPools.set(key, pool);
    poolCursor.set(key, 0);
  }

  const idx = poolCursor.get(key) ?? 0;
  poolCursor.set(key, (idx + 1) % pool.length);
  return pool[idx] ?? null;
}

function playSfx(key: SfxKey, volume = 0.65): void {
  const audio = getAudioChannel(key);
  if (!audio) return;

  try {
    audio.volume = Math.max(0, Math.min(1, volume));
    audio.currentTime = 0;
    const promise = audio.play();
    if (promise && typeof promise.catch === "function") {
      promise.catch(() => {
        // Ignore browser autoplay policy rejection if invoked outside user gesture
      });
    }
  } catch {
    // Ignore playback errors in headless environments
  }
}

/** Pre-warm commonly used WAV channels after mount */
export function preloadCoreSfx(): void {
  if (typeof window === "undefined") return;
  const keys: SfxKey[] = [
    "click",
    "toggleOn",
    "toggleOff",
    "launch",
    "overdrive",
    "morseSos",
    "windGust",
  ];
  for (const key of keys) {
    getAudioChannel(key, key === "click" || key === "launch" ? 4 : 2);
  }
}

/** Crisp mechanical micro-switch click */
export function playSfxClick(): void {
  playSfx("click", 0.36);
}

/** Dual-pitch hardware toggle switch */
export function playSfxToggle(active: boolean): void {
  playSfx(active ? "toggleOn" : "toggleOff", 0.55);
}

/** Metallic Patch Bay jack lock-in */
export function playSfxPatch(connected: boolean): void {
  playSfx(connected ? "patch" : "toggleOff", 0.58);
}

/** Single firework rocket ascent + crackle pop */
export function playSfxLaunch(): void {
  playSfx("launch", 0.68);
}

/** Full 5-rocket main-screen firework salvo + ascending synth arpeggio */
export function playSfxOverdrive(): void {
  playSfx("overdrive", 0.85);
}

/** Authentic 780Hz Morse Code SOS (... --- ...) */
export function playSfxMorseSos(): void {
  playSfx("morseSos", 0.62);
}

/** Alpine winter wind gust + frosted crystalline chime */
export function playSfxDefrost(): void {
  playSfx("windGust", 0.65);
}

/** Hardware LED Lamp Test diagnostic sweep */
export function playSfxLampTest(): void {
  playSfx("lampTest", 0.58);
}

/** 3-note telemetry confirmation chime */
export function playSfxSuccess(): void {
  playSfx("success", 0.62);
}

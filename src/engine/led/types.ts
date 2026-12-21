import type { TelemetryDay } from "@/lib/telemetry";

export type LedGridSize = "53x7" | "64x16";

export type LedLayerFilter = "ALL" | "COMMIT" | "REVIEW" | "PR";

export type StandardLedMode =
  | "HEATMAP_3D"
  | "REVIEW_LAYER"
  | "MARQUEE_TICKER"
  | "SNAKE_AUTO"
  | "GAME_OF_LIFE"
  | "WAVE_PULSE"
  | "CLOCK_TELEMETRY"
  | "BREAKOUT_RAIN";

export type NewYearLedMode =
  | "NYE_COUNTDOWN"
  | "FIREWORKS_2027"
  | "SNOW_ACCUMULATION"
  | "AURORA_BOREALIS"
  | "WINTER_MARQUEE";

export type LedMode = StandardLedMode | NewYearLedMode;

export const STANDARD_LED_MODES: readonly StandardLedMode[] = [
  "HEATMAP_3D",
  "REVIEW_LAYER",
  "MARQUEE_TICKER",
  "SNAKE_AUTO",
  "GAME_OF_LIFE",
  "WAVE_PULSE",
  "CLOCK_TELEMETRY",
  "BREAKOUT_RAIN",
] as const;

export const NEWYEAR_LED_MODES: readonly NewYearLedMode[] = [
  "NYE_COUNTDOWN",
  "FIREWORKS_2027",
  "SNOW_ACCUMULATION",
  "AURORA_BOREALIS",
  "WINTER_MARQUEE",
] as const;

export const LED_MODES: readonly LedMode[] = [
  ...STANDARD_LED_MODES,
  ...NEWYEAR_LED_MODES,
] as const;

export const LED_LAYER_FILTERS: readonly LedLayerFilter[] = [
  "ALL",
  "COMMIT",
  "REVIEW",
  "PR",
] as const;

/**
 * Semantic channel tag packed into framebuffer Blue byte (0..4).
 */
export const LED_TAG = {
  IDLE: 0,
  COMMIT: 1,
  REVIEW: 2,
  PR: 3,
  ACCENT: 4,
} as const;

export interface LedDimensions {
  width: number;
  height: number;
  subGridOffsetX: number;
  subGridOffsetY: number;
}

export function getGridDimensions(gridSize: LedGridSize): LedDimensions {
  if (gridSize === "64x16") {
    return {
      width: 64,
      height: 16,
      subGridOffsetX: 5, // (64 - 53) / 2 = 5..57
      subGridOffsetY: 9, // rows 0..8 = 5x9 marquee/countdown ribbon, rows 9..15 = 53x7 matrix
    };
  }
  return {
    width: 53,
    height: 7,
    subGridOffsetX: 0,
    subGridOffsetY: 0,
  };
}

/**
 * Shared RGBA framebuffer consumed identically by 3D DataTexture and 2D sprite renderer.
 * - R (0..255): LED intensity
 * - G (0..255): 3D pillar extrusion height
 * - B (0..4):   semantic tag (LED_TAG)
 * - A (0..255): HDR emissive boost (>128 pushes shader luminance above 1.0 bloom threshold)
 */
export interface LedFrameBuffer {
  width: number;
  height: number;
  data: Uint8Array;
}

export interface LedEngineOptions {
  mode: LedMode;
  layer: LedLayerFilter;
  marqueeText: string;
  staticSnapshot: boolean;
  nowMs?: number;
}

export interface LedCellTelemetry {
  col: number;
  row: number;
  zone: "heatmap" | "ribbon" | "canvas";
  day: TelemetryDay | null;
  intensity: number; // 0..1
  tag: number;
}

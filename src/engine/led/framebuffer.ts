import type { TelemetryDay } from "@/lib/telemetry";
import {
  getGridDimensions,
  LED_TAG,
  type LedFrameBuffer,
  type LedGridSize,
  type LedLayerFilter,
} from "./types";

export function createFrameBuffer(gridSize: LedGridSize): LedFrameBuffer {
  const { width, height } = getGridDimensions(gridSize);
  return {
    width,
    height,
    data: new Uint8Array(width * height * 4),
  };
}

export function clearFrameBuffer(fb: LedFrameBuffer): void {
  fb.data.fill(0);
}

export function setPixel(
  fb: LedFrameBuffer,
  x: number,
  y: number,
  intensity: number,
  height: number,
  tag: number,
  hdrBoost = 0
): void {
  if (x < 0 || x >= fb.width || y < 0 || y >= fb.height) return;
  const idx = (y * fb.width + x) * 4;
  fb.data[idx] = clampByte(intensity);
  fb.data[idx + 1] = clampByte(height);
  fb.data[idx + 2] = clampByte(tag);
  fb.data[idx + 3] = clampByte(hdrBoost);
}

export function clampByte(value: number): number {
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return value | 0;
}

export interface DaySample {
  intensity: number; // 0..1
  height: number; // 0..1
  tag: number;
  hdrBoost: number; // 0..255
}

export function sampleDayForLayer(
  day: TelemetryDay | undefined,
  layer: LedLayerFilter
): DaySample {
  if (!day) {
    return { intensity: 0, height: 0, tag: LED_TAG.IDLE, hdrBoost: 0 };
  }

  let value = 0;
  let maxScale = 12;
  let tag: number = LED_TAG.COMMIT;

  if (layer === "COMMIT") {
    value = day.commits;
    maxScale = 10;
    tag = LED_TAG.COMMIT;
  } else if (layer === "REVIEW") {
    value = day.reviews;
    maxScale = 4;
    tag = LED_TAG.REVIEW;
  } else if (layer === "PR") {
    value = day.prs;
    maxScale = 3;
    tag = LED_TAG.PR;
  } else {
    value = day.total;
    maxScale = 12;
    if (day.reviews >= 2 && day.reviews >= day.commits * 0.35) {
      tag = LED_TAG.REVIEW;
    } else if (day.prs >= 2 && day.commits <= 3) {
      tag = LED_TAG.PR;
    } else {
      tag = LED_TAG.COMMIT;
    }
  }

  if (value <= 0) {
    return { intensity: 0, height: 0, tag: LED_TAG.IDLE, hdrBoost: 0 };
  }

  // Quantize nicely so low/high levels stay cleanly legible like hardware LEDs
  const norm = Math.min(1, value / maxScale);
  const intensity = 0.28 + norm * 0.72;
  const height = 0.22 + Math.pow(norm, 0.85) * 0.78;
  const hdrBoost = norm >= 0.55 ? Math.round(140 + norm * 110) : 0;

  return { intensity, height, tag, hdrBoost };
}

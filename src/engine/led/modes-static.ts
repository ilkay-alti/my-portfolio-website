import type { TelemetryDay } from "@/lib/telemetry";
import { getGlyph5x7, getGlyph5x9, toAsciiUpper, toTurkishUpper } from "./fonts";
import { sampleDayForLayer, setPixel } from "./framebuffer";
import {
  LED_TAG,
  type LedDimensions,
  type LedFrameBuffer,
  type LedLayerFilter,
} from "./types";

export function drawHeatmapLayer(
  fb: LedFrameBuffer,
  dims: LedDimensions,
  dayGrid: (TelemetryDay | undefined)[],
  layer: LedLayerFilter,
  elapsed: number,
  staticSnapshot: boolean,
  dimFactor = 1.0
): void {
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 53; col++) {
      const day = dayGrid[row * 53 + col];
      const sample = sampleDayForLayer(day, layer);
      const x = dims.subGridOffsetX + col;
      const y = dims.subGridOffsetY + row;

      if (sample.intensity <= 0) {
        setPixel(fb, x, y, 0, 0, LED_TAG.IDLE, 0);
        continue;
      }

      const shimmer = staticSnapshot
        ? 1
        : 0.94 + 0.06 * Math.sin(elapsed * 1.45 + col * 0.25 + row * 0.55);

      const intensity = Math.min(1, sample.intensity * shimmer * dimFactor);
      const height = Math.min(1, sample.height * (0.95 + 0.05 * shimmer) * dimFactor);
      const hdr = dimFactor >= 0.85 ? sample.hdrBoost : 0;

      setPixel(
        fb,
        x,
        y,
        Math.round(intensity * 255),
        Math.round(height * 255),
        sample.tag,
        hdr
      );
    }
  }
}

export function drawReviewFocusLayer(
  fb: LedFrameBuffer,
  dims: LedDimensions,
  dayGrid: (TelemetryDay | undefined)[],
  elapsed: number,
  staticSnapshot: boolean
): void {
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 53; col++) {
      const day = dayGrid[row * 53 + col];
      const x = dims.subGridOffsetX + col;
      const y = dims.subGridOffsetY + row;

      if (!day || day.total === 0) {
        setPixel(fb, x, y, 0, 0, LED_TAG.IDLE, 0);
        continue;
      }

      if (day.reviews > 0) {
        const pulse = staticSnapshot
          ? 1
          : 0.88 + 0.12 * Math.sin(elapsed * 2.6 + col * 0.35 + row * 0.7);
        const norm = Math.min(1, day.reviews / 3.5);
        const intensity = Math.min(1, (0.58 + norm * 0.42) * pulse);
        const height = Math.min(1, 0.52 + norm * 0.48);
        setPixel(
          fb,
          x,
          y,
          Math.round(intensity * 255),
          Math.round(height * 255),
          LED_TAG.REVIEW,
          235
        );
      } else {
        // Dim structural baseline for commit-only days
        const base = Math.min(1, day.total / 12);
        setPixel(
          fb,
          x,
          y,
          Math.round(28 + base * 38),
          Math.round(18 + base * 28),
          LED_TAG.COMMIT,
          0
        );
      }
    }
  }
}

export function drawText5x9(
  fb: LedFrameBuffer,
  text: string,
  scrollOffsetPx: number,
  yOffset: number,
  tag: number,
  intensity = 240,
  height = 185,
  hdrBoost = 195
): void {
  const upper = toTurkishUpper(text);
  const charStep = 6; // 5px glyph + 1px kerning
  const totalPx = Math.max(1, upper.length * charStep);

  for (let sx = 0; sx < fb.width; sx++) {
    const virtualX = ((sx + scrollOffsetPx) % totalPx + totalPx) % totalPx;
    const charIndex = Math.floor(virtualX / charStep);
    const colInGlyph = virtualX % charStep;
    if (colInGlyph >= 5) continue;

    const glyph = getGlyph5x9(upper[charIndex] ?? " ");
    for (let gy = 0; gy < 9; gy++) {
      if (glyph[gy]?.[colInGlyph] === "#") {
        setPixel(fb, sx, yOffset + gy, intensity, height, tag, hdrBoost);
      }
    }
  }
}

export function drawText5x7(
  fb: LedFrameBuffer,
  text: string,
  scrollOffsetPx: number,
  yOffset: number,
  tag: number,
  intensity = 245,
  height = 200,
  hdrBoost = 200
): void {
  const ascii = toAsciiUpper(text);
  const charStep = 6;
  const totalPx = Math.max(1, ascii.length * charStep);

  for (let sx = 0; sx < fb.width; sx++) {
    const virtualX = ((sx + scrollOffsetPx) % totalPx + totalPx) % totalPx;
    const charIndex = Math.floor(virtualX / charStep);
    const colInGlyph = virtualX % charStep;
    if (colInGlyph >= 5) continue;

    const glyph = getGlyph5x7(ascii[charIndex] ?? " ");
    for (let gy = 0; gy < 7; gy++) {
      if (glyph[gy]?.[colInGlyph] === "#") {
        setPixel(fb, sx, yOffset + gy, intensity, height, tag, hdrBoost);
      }
    }
  }
}

export function drawCentered5x9(
  fb: LedFrameBuffer,
  text: string,
  yOffset: number,
  tag: number,
  intensity = 235,
  height = 170,
  hdrBoost = 180
): void {
  const upper = toTurkishUpper(text);
  const charStep = 6;
  const textWidth = upper.length * charStep - 1;
  const startX = Math.floor((fb.width - textWidth) / 2);

  for (let i = 0; i < upper.length; i++) {
    const glyph = getGlyph5x9(upper[i] ?? " ");
    const gxBase = startX + i * charStep;
    for (let gy = 0; gy < 9; gy++) {
      const rowStr = glyph[gy];
      for (let gx = 0; gx < 5; gx++) {
        if (rowStr?.[gx] === "#") {
          setPixel(fb, gxBase + gx, yOffset + gy, intensity, height, tag, hdrBoost);
        }
      }
    }
  }
}

export function drawCentered5x7(
  fb: LedFrameBuffer,
  text: string,
  yOffset: number,
  tag: number,
  intensity = 240,
  height = 195,
  hdrBoost = 190
): void {
  const ascii = toAsciiUpper(text);
  const charStep = 6;
  const textWidth = ascii.length * charStep - 1;
  const startX = Math.floor((fb.width - textWidth) / 2);

  for (let i = 0; i < ascii.length; i++) {
    const glyph = getGlyph5x7(ascii[i] ?? " ");
    const gxBase = startX + i * charStep;
    for (let gy = 0; gy < 7; gy++) {
      const rowStr = glyph[gy];
      for (let gx = 0; gx < 5; gx++) {
        if (rowStr?.[gx] === "#") {
          setPixel(fb, gxBase + gx, yOffset + gy, intensity, height, tag, hdrBoost);
        }
      }
    }
  }
}

export function drawWavePulse(
  fb: LedFrameBuffer,
  dims: LedDimensions,
  dayGrid: (TelemetryDay | undefined)[],
  layer: LedLayerFilter,
  elapsed: number,
  staticSnapshot: boolean
): void {
  const t = staticSnapshot ? 1.2 : elapsed * 2.1;
  const cx = fb.width * 0.5;
  const cy = fb.height * 0.5;

  for (let y = 0; y < fb.height; y++) {
    for (let x = 0; x < fb.width; x++) {
      const subCol = x - dims.subGridOffsetX;
      const subRow = y - dims.subGridOffsetY;
      const day =
        subCol >= 0 && subCol < 53 && subRow >= 0 && subRow < 7
          ? dayGrid[subRow * 53 + subCol]
          : undefined;
      const sample = sampleDayForLayer(day, layer);

      const dx = (x - cx) * 0.24;
      const dy = (y - cy) * 0.45;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const waveA = 0.5 + 0.5 * Math.sin(dist * 1.35 - t);
      const waveB = 0.5 + 0.5 * Math.cos(x * 0.22 - y * 0.4 + t * 0.7);
      const combined = waveA * 0.65 + waveB * 0.35;

      const energy = sample.intensity > 0 ? 0.3 + sample.intensity * 0.7 : 0.22;
      const intensity = combined * energy;
      const height = Math.min(1, combined * 0.65 + sample.height * 0.45);
      const tag =
        sample.intensity > 0
          ? sample.tag
          : combined > 0.72
            ? LED_TAG.ACCENT
            : LED_TAG.COMMIT;
      const hdr = intensity > 0.7 ? Math.round(150 + intensity * 100) : 0;

      setPixel(
        fb,
        x,
        y,
        Math.round(intensity * 255),
        Math.round(height * 255),
        tag,
        hdr
      );
    }
  }
}

export function drawClockTelemetry(
  fb: LedFrameBuffer,
  dims: LedDimensions,
  dayGrid: (TelemetryDay | undefined)[],
  totalContributions: number,
  totalReviews: number,
  nowMs: number,
  elapsed: number,
  staticSnapshot: boolean
): void {
  const date = new Date(nowMs);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  const colon = staticSnapshot || Math.floor(elapsed * 2) % 2 === 0 ? ":" : " ";
  const clockStr = `${hh}${colon}${mm}${colon}${ss}`;

  if (fb.height >= 16) {
    // 64x16 mode: crisp 5x9 clock on top ribbon + telemetry heatmap & VU bars below
    drawCentered5x9(fb, clockStr, 0, LED_TAG.ACCENT, 245, 200, 215);
    drawHeatmapLayer(fb, dims, dayGrid, "ALL", elapsed, staticSnapshot, 0.72);

    // Side VU telemetry columns on left (0..3) and right (60..63)
    const revBars = Math.min(7, Math.max(2, Math.round((totalReviews / Math.max(1, totalContributions)) * 45)));
    for (let r = 0; r < 7; r++) {
      const y = 15 - r;
      if (r < revBars) {
        setPixel(fb, 1, y, 210, 150, LED_TAG.REVIEW, 175);
        setPixel(fb, 2, y, 210, 150, LED_TAG.REVIEW, 175);
      }
      const pulseBar = staticSnapshot ? 4 : Math.round(3.5 + 2.5 * Math.sin(elapsed * 2.4 + r * 0.4));
      if (r < pulseBar) {
        setPixel(fb, 61, y, 225, 165, LED_TAG.COMMIT, 185);
        setPixel(fb, 62, y, 225, 165, LED_TAG.COMMIT, 185);
      }
    }
  } else {
    // 53x7 compact clock with subtle edge ticks
    drawCentered5x7(fb, clockStr, 0, LED_TAG.COMMIT, 245, 210, 205);
    const secProgress = Math.round((date.getSeconds() / 59) * 6);
    for (let r = 0; r <= secProgress; r++) {
      setPixel(fb, 0, 6 - r, 180, 120, LED_TAG.REVIEW, 145);
      setPixel(fb, 52, 6 - r, 180, 120, LED_TAG.PR, 145);
    }
  }
}

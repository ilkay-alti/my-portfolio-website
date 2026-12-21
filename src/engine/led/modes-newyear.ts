import type { TelemetryDay } from "@/lib/telemetry";
import { computeNewYearCountdown } from "@/lib/countdown";
import { sampleDayForLayer, setPixel } from "./framebuffer";
import {
  drawCentered5x7,
  drawCentered5x9,
  drawHeatmapLayer,
  drawText5x7,
  drawText5x9,
} from "./modes-static";
import {
  LED_TAG,
  type LedDimensions,
  type LedFrameBuffer,
  type LedLayerFilter,
} from "./types";

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  tag: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  tag: number;
}

interface SnowParticle {
  x: number;
  y: number;
  vy: number;
  phase: number;
}

const BURST_TAGS = [LED_TAG.PR, LED_TAG.COMMIT, LED_TAG.REVIEW, LED_TAG.ACCENT] as const;

/**
 * Procedural HDR LED fireworks launching from real GitHub contribution spikes
 * plus interactive user click-to-ignite bursts at any (col, row).
 */
export class NewYearFireworksSimulation {
  private width = 53;
  private height = 7;
  private launchCols: number[] = [];
  private rockets: Rocket[] = [];
  private sparks: Spark[] = [];
  private spawnTimer = 0;
  private seq = 1;

  reset(dims: LedDimensions, dayGrid: (TelemetryDay | undefined)[]): void {
    this.width = dims.width;
    this.height = dims.height;
    this.rockets = [];
    this.sparks = [];
    this.spawnTimer = 0;
    this.launchCols = [];

    for (let c = 0; c < 53; c++) {
      let colSum = 0;
      for (let r = 0; r < 7; r++) {
        colSum += dayGrid[r * 53 + c]?.total ?? 0;
      }
      if (colSum >= 12) {
        this.launchCols.push(dims.subGridOffsetX + c);
      }
    }
    if (this.launchCols.length === 0) {
      this.launchCols = [
        Math.floor(this.width * 0.2),
        Math.floor(this.width * 0.5),
        Math.floor(this.width * 0.8),
      ];
    }

    // Seed two graceful bursts immediately so even a static snapshot looks celebratory
    this.detonate(Math.floor(this.width * 0.32), Math.max(1, Math.floor(this.height * 0.32)), LED_TAG.PR);
    this.detonate(Math.floor(this.width * 0.68), Math.max(1, Math.floor(this.height * 0.38)), LED_TAG.REVIEW);
  }

  private nextRand(): number {
    this.seq = (this.seq * 1664525 + 1013904223) >>> 0;
    return this.seq / 4294967296;
  }

  public triggerBurst(col: number, row: number): void {
    const cx = Math.max(1, Math.min(this.width - 2, col));
    const cy = Math.max(1, Math.min(this.height - 2, row));
    const tag = BURST_TAGS[Math.floor(this.nextRand() * BURST_TAGS.length)];
    this.detonate(cx, cy, tag, 20);
  }

  private launchAutoRocket(): void {
    const col = this.launchCols[Math.floor(this.nextRand() * this.launchCols.length)];
    const tag = BURST_TAGS[Math.floor(this.nextRand() * BURST_TAGS.length)];
    const targetY =
      this.height >= 16
        ? 2 + this.nextRand() * 6
        : 1 + this.nextRand() * 2.5;
    this.rockets.push({
      x: col,
      y: this.height - 0.5,
      vx: (this.nextRand() - 0.5) * 3.5,
      vy: -(this.height >= 16 ? 14 + this.nextRand() * 5 : 9 + this.nextRand() * 3),
      targetY,
      tag,
    });
  }

  private detonate(x: number, y: number, primaryTag: number, count = 16): void {
    const secondaryTag =
      primaryTag === LED_TAG.PR
        ? LED_TAG.ACCENT
        : primaryTag === LED_TAG.REVIEW
          ? LED_TAG.COMMIT
          : LED_TAG.PR;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + this.nextRand() * 0.35;
      const speed = (this.height >= 16 ? 5.5 : 4.2) + this.nextRand() * 6.5;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed * 1.25,
        vy: Math.sin(angle) * speed * 0.72,
        life: 0,
        maxLife: 0.75 + this.nextRand() * 0.55,
        tag: i % 3 === 0 ? secondaryTag : primaryTag,
      });
    }
    if (this.sparks.length > 140) {
      this.sparks.splice(0, this.sparks.length - 140);
    }
  }

  public step(
    dt: number,
    fb: LedFrameBuffer,
    staticSnapshot: boolean,
    autoLaunch: boolean
  ): void {
    if (!staticSnapshot) {
      const cdt = Math.min(dt, 0.05);

      if (autoLaunch) {
        this.spawnTimer -= cdt;
        if (this.spawnTimer <= 0 && this.rockets.length < 4) {
          this.launchAutoRocket();
          this.spawnTimer = 0.65 + this.nextRand() * 0.75;
        }
      }

      // Advance rising rockets
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const r = this.rockets[i];
        r.x += r.vx * cdt;
        r.y += r.vy * cdt;
        r.vy += 4.5 * cdt; // slight gravity deceleration
        if (r.y <= r.targetY || r.vy >= -1) {
          this.detonate(r.x, r.y, r.tag);
          this.rockets.splice(i, 1);
        }
      }

      // Advance explosion sparks
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.life += cdt;
        if (s.life >= s.maxLife) {
          this.sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * cdt;
        s.y += s.vy * cdt;
        s.vx *= Math.pow(0.28, cdt);
        s.vy = s.vy * Math.pow(0.35, cdt) + 6.2 * cdt;
      }
    }

    // Render rising rockets + tail
    for (const r of this.rockets) {
      const rx = Math.round(r.x);
      const ry = Math.round(r.y);
      setPixel(fb, rx, ry, 255, 245, LED_TAG.ACCENT, 250);
      setPixel(fb, rx, ry + 1, 180, 140, r.tag, 170);
    }

    // Render radial HDR explosion sparks
    for (const s of this.sparks) {
      const progress = s.life / s.maxLife;
      const fade = Math.max(0, 1 - progress);
      const sx = Math.round(s.x);
      const sy = Math.round(s.y);
      const intensity = Math.round(fade * 255);
      const height = Math.round((0.35 + fade * 0.65) * 255);
      const hdr = fade > 0.3 ? Math.round(145 + fade * 110) : 0;
      setPixel(fb, sx, sy, intensity, height, s.tag, hdr);
    }
  }
}

/**
 * Physics-driven falling LED snow settling over GitHub contribution peaks
 * and melting with cyan sparkle on hot Code Review cells.
 */
export class LedSnowfallSimulation {
  private width = 53;
  private height = 7;
  private flakes: SnowParticle[] = [];
  private frostGrid = new Float32Array(0);

  reset(dims: LedDimensions): void {
    this.width = dims.width;
    this.height = dims.height;
    this.frostGrid = new Float32Array(this.width * this.height);
    this.flakes = [];

    const count = this.height >= 16 ? 28 : 16;
    for (let i = 0; i < count; i++) {
      this.flakes.push({
        x: (i * 17.3) % this.width,
        y: (i * 4.7) % this.height,
        vy: 3.4 + (i % 4) * 1.15,
        phase: i * 1.37,
      });
    }
  }

  public step(
    dt: number,
    elapsed: number,
    fb: LedFrameBuffer,
    dims: LedDimensions,
    dayGrid: (TelemetryDay | undefined)[],
    staticSnapshot: boolean,
    overlayOnly = false
  ): void {
    if (!staticSnapshot) {
      const cdt = Math.min(dt, 0.05);
      // Gentle natural melt of accumulated frost
      for (let i = 0; i < this.frostGrid.length; i++) {
        this.frostGrid[i] = Math.max(0, this.frostGrid[i] - cdt * 0.14);
      }

      for (const f of this.flakes) {
        f.y += f.vy * cdt;
        f.x =
          (f.x + Math.sin(elapsed * 1.6 + f.phase) * 2.1 * cdt + this.width) %
          this.width;

        const gx = Math.floor(f.x);
        const gy = Math.floor(f.y);

        // Check if flake lands on a contribution peak or bottom ground
        const subCol = gx - dims.subGridOffsetX;
        const subRow = gy - dims.subGridOffsetY;
        const day =
          subCol >= 0 && subCol < 53 && subRow >= 0 && subRow < 7
            ? dayGrid[subRow * 53 + subCol]
            : undefined;

        if (gy >= this.height - 1 || (day && day.level >= 2 && f.y > dims.subGridOffsetY)) {
          const clampY = Math.max(0, Math.min(this.height - 1, gy));
          const idx = clampY * this.width + gx;
          this.frostGrid[idx] = Math.min(1, this.frostGrid[idx] + (day?.reviews ? 0.9 : 0.65));
          f.y = 0;
          f.x = (f.x + 13.7) % this.width;
        }
      }
    }

    if (!overlayOnly) {
      // Base winter contribution hills
      drawHeatmapLayer(fb, dims, dayGrid, "ALL", elapsed, staticSnapshot, 0.68);
    }

    // Draw accumulated frost caps (bright ice/white shimmer; cyan melt on review peaks)
    if (!overlayOnly) {
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          const frost = this.frostGrid[y * this.width + x];
          if (frost > 0.15) {
            const subCol = x - dims.subGridOffsetX;
            const subRow = y - dims.subGridOffsetY;
            const day =
              subCol >= 0 && subCol < 53 && subRow >= 0 && subRow < 7
                ? dayGrid[subRow * 53 + subCol]
                : undefined;
            const isReviewHotspot = Boolean(day && day.reviews > 0);
            setPixel(
              fb,
              x,
              y,
              Math.round(135 + frost * 120),
              Math.round(115 + frost * 140),
              isReviewHotspot ? LED_TAG.REVIEW : LED_TAG.ACCENT,
              frost > 0.55 ? 215 : 140
            );
          }
        }
      }
    }

    // Draw active falling snow LEDs
    for (const f of this.flakes) {
      const fx = Math.floor(f.x);
      const fy = Math.floor(f.y);
      if (overlayOnly && this.height >= 16 && fy < 9) {
        // Keep top countdown ribbon text crisp; sparkle only on quiet outer bezel columns
        if (fx >= 4 && fx < this.width - 4) continue;
      }
      setPixel(
        fb,
        fx,
        fy,
        overlayOnly ? 195 : 240,
        overlayOnly ? 165 : 210,
        LED_TAG.ACCENT,
        overlayOnly ? 155 : 210
      );
    }
  }
}

/**
 * Live 2027 Countdown Ribbon + Snow-dusted Contribution Skyline.
 */
export function drawNyeCountdown(
  fb: LedFrameBuffer,
  dims: LedDimensions,
  dayGrid: (TelemetryDay | undefined)[],
  layer: LedLayerFilter,
  nowMs: number,
  elapsed: number,
  staticSnapshot: boolean
): void {
  const cd = computeNewYearCountdown(nowMs);
  const pulseColon = staticSnapshot || Math.floor(elapsed * 2) % 2 === 0;

  if (fb.height >= 16) {
    // Bottom 53x7 real GitHub contribution skyline
    drawHeatmapLayer(fb, dims, dayGrid, layer, elapsed, staticSnapshot, 0.85);

    // Top 64x9 crisp 5x9 countdown readout
    const text = pulseColon ? cd.ledText64 : cd.ledText64.replace(/:/g, " ");
    drawCentered5x9(fb, text, 0, LED_TAG.PR, 250, 215, 225);

    // Animated seconds progress rail on left/right outer columns (cols 0..1 and 62..63)
    const secFilled = Math.max(1, Math.round((cd.seconds / 59) * 7));
    for (let r = 0; r < secFilled; r++) {
      const y = 15 - r;
      setPixel(fb, 1, y, 220, 155, LED_TAG.REVIEW, 185);
      setPixel(fb, 62, y, 220, 155, LED_TAG.PR, 185);
    }
  } else {
    // 53x7 compact countdown over subtle contribution backdrop
    drawHeatmapLayer(fb, dims, dayGrid, layer, elapsed, staticSnapshot, 0.22);
    const text = pulseColon ? cd.ledText53 : cd.ledText53.replace(/:/g, " ");
    drawCentered5x7(fb, text, 0, LED_TAG.PR, 250, 220, 225);
  }
}

/**
 * Flowing Aurora Borealis ribbon modulated by real daily contribution height.
 */
export function drawAuroraBorealis(
  fb: LedFrameBuffer,
  dims: LedDimensions,
  dayGrid: (TelemetryDay | undefined)[],
  layer: LedLayerFilter,
  elapsed: number,
  staticSnapshot: boolean
): void {
  const t = staticSnapshot ? 1.4 : elapsed * 1.15;

  for (let y = 0; y < fb.height; y++) {
    const ny = y / Math.max(1, fb.height - 1);
    for (let x = 0; x < fb.width; x++) {
      const nx = x / Math.max(1, fb.width - 1);
      const subCol = x - dims.subGridOffsetX;
      const subRow = y - dims.subGridOffsetY;
      const day =
        subCol >= 0 && subCol < 53 && subRow >= 0 && subRow < 7
          ? dayGrid[subRow * 53 + subCol]
          : undefined;
      const sample = sampleDayForLayer(day, layer);

      const curtainCenter =
        0.48 +
        0.24 * Math.sin(nx * 6.5 + t) +
        0.14 * Math.cos(nx * 11.0 - t * 0.7);
      const bandDist = Math.abs(ny - curtainCenter);
      const band = Math.max(0, 1 - bandDist * 2.5);
      const shimmer = 0.68 + 0.32 * Math.sin(x * 0.32 - y * 0.55 + t * 1.8);
      const aurora = band * shimmer;

      const energy = Math.min(1, aurora * 0.85 + sample.intensity * 0.45);
      if (energy < 0.08) continue;

      const height = Math.min(1, aurora * 0.55 + sample.height * 0.55);
      // Cycle naturally between glacier cyan, pine/signal, and golden highlight crests
      const tag =
        aurora > 0.72
          ? LED_TAG.PR
          : ny < curtainCenter
            ? LED_TAG.REVIEW
            : LED_TAG.COMMIT;
      const hdr = energy > 0.65 ? Math.round(145 + energy * 105) : 0;

      setPixel(
        fb,
        x,
        y,
        Math.round(energy * 255),
        Math.round(height * 255),
        tag,
        hdr
      );
    }
  }
}

/**
 * Festive New Year 2027 5x9 Turkish marquee over warm gold-and-pine skyline.
 */
export function drawWinterMarquee(
  fb: LedFrameBuffer,
  dims: LedDimensions,
  dayGrid: (TelemetryDay | undefined)[],
  layer: LedLayerFilter,
  marqueeText: string,
  elapsed: number,
  staticSnapshot: boolean
): void {
  const scrollPx = staticSnapshot ? 0 : Math.floor(elapsed * 19);
  if (fb.height >= 16) {
    drawText5x9(fb, marqueeText, scrollPx, 0, LED_TAG.PR, 250, 215, 225);
    drawHeatmapLayer(fb, dims, dayGrid, layer, elapsed, staticSnapshot, 0.82);
  } else {
    drawHeatmapLayer(fb, dims, dayGrid, layer, elapsed, staticSnapshot, 0.22);
    drawText5x7(fb, marqueeText, scrollPx, 0, LED_TAG.PR, 250, 220, 225);
  }
}

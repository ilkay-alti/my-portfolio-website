import type { GitHubTelemetry, TelemetryDay } from "@/lib/telemetry";
import { clearFrameBuffer, createFrameBuffer } from "./framebuffer";
import {
  drawClockTelemetry,
  drawHeatmapLayer,
  drawReviewFocusLayer,
  drawText5x7,
  drawText5x9,
  drawWavePulse,
} from "./modes-static";
import {
  BreakoutRainSimulation,
  GameOfLifeSimulation,
  SnakeSimulation,
} from "./modes-sim";
import {
  drawAuroraBorealis,
  drawNyeCountdown,
  drawWinterMarquee,
  LedSnowfallSimulation,
  NewYearFireworksSimulation,
} from "./modes-newyear";
import {
  getGridDimensions,
  LED_TAG,
  type LedCellTelemetry,
  type LedDimensions,
  type LedEngineOptions,
  type LedFrameBuffer,
  type LedGridSize,
} from "./types";

export class LedMatrixEngine {
  private telemetry: GitHubTelemetry;
  private gridSize: LedGridSize;
  private dims: LedDimensions;
  private dayGrid: (TelemetryDay | undefined)[];
  public buffer: LedFrameBuffer;

  private snake = new SnakeSimulation();
  private life = new GameOfLifeSimulation();
  private breakout = new BreakoutRainSimulation();
  private fireworks = new NewYearFireworksSimulation();
  private snowfall = new LedSnowfallSimulation();

  constructor(telemetry: GitHubTelemetry, gridSize: LedGridSize = "53x7") {
    this.telemetry = telemetry;
    this.gridSize = gridSize;
    this.dims = getGridDimensions(gridSize);
    this.buffer = createFrameBuffer(gridSize);
    this.dayGrid = new Array(53 * 7).fill(undefined);

    for (const day of telemetry.days) {
      if (day.week >= 0 && day.week < 53 && day.weekday >= 0 && day.weekday < 7) {
        this.dayGrid[day.weekday * 53 + day.week] = day;
      }
    }

    this.resetSimulations();
  }

  public setGridSize(next: LedGridSize): void {
    if (next === this.gridSize) return;
    this.gridSize = next;
    this.dims = getGridDimensions(next);
    this.buffer = createFrameBuffer(next);
    this.resetSimulations();
  }

  public getGridSize(): LedGridSize {
    return this.gridSize;
  }

  public getDimensions(): LedDimensions {
    return this.dims;
  }

  public resetSimulations(): void {
    this.snake.reset(this.dims, this.dayGrid);
    this.life.reset(this.dims, this.dayGrid);
    this.breakout.reset(this.dims, this.dayGrid);
    this.fireworks.reset(this.dims, this.dayGrid);
    this.snowfall.reset(this.dims);
  }

  /**
   * Launches an interactive LED firework burst at the specified grid coordinate.
   */
  public triggerBurst(col?: number, row?: number): void {
    const cx =
      typeof col === "number"
        ? col
        : Math.floor(this.dims.width * (0.25 + Math.random() * 0.5));
    const cy =
      typeof row === "number"
        ? row
        : Math.max(1, Math.floor(this.dims.height * (0.25 + Math.random() * 0.35)));
    this.fireworks.triggerBurst(cx, cy);
  }

  public step(dt: number, elapsed: number, opts: LedEngineOptions): LedFrameBuffer {
    clearFrameBuffer(this.buffer);

    switch (opts.mode) {
      case "HEATMAP_3D": {
        drawHeatmapLayer(
          this.buffer,
          this.dims,
          this.dayGrid,
          opts.layer,
          elapsed,
          opts.staticSnapshot,
          1.0
        );
        if (this.gridSize === "64x16") {
          const scrollPx = opts.staticSnapshot ? 0 : Math.floor(elapsed * 14);
          drawText5x9(
            this.buffer,
            opts.marqueeText,
            scrollPx,
            0,
            LED_TAG.COMMIT,
            190,
            120,
            145
          );
        }
        break;
      }

      case "REVIEW_LAYER": {
        drawReviewFocusLayer(
          this.buffer,
          this.dims,
          this.dayGrid,
          elapsed,
          opts.staticSnapshot
        );
        if (this.gridSize === "64x16") {
          const reviewBanner = `CODE REVIEW: ${this.telemetry.summary.totalReviews} // PR: ${this.telemetry.summary.totalPRs} · `;
          const scrollPx = opts.staticSnapshot ? 0 : Math.floor(elapsed * 16);
          drawText5x9(
            this.buffer,
            reviewBanner,
            scrollPx,
            0,
            LED_TAG.REVIEW,
            235,
            175,
            210
          );
        }
        break;
      }

      case "MARQUEE_TICKER": {
        const scrollPx = opts.staticSnapshot ? 0 : Math.floor(elapsed * 20);
        if (this.gridSize === "64x16") {
          drawText5x9(
            this.buffer,
            opts.marqueeText,
            scrollPx,
            0,
            LED_TAG.COMMIT,
            250,
            205,
            220
          );
          drawHeatmapLayer(
            this.buffer,
            this.dims,
            this.dayGrid,
            opts.layer,
            elapsed,
            opts.staticSnapshot,
            0.78
          );
        } else {
          drawHeatmapLayer(
            this.buffer,
            this.dims,
            this.dayGrid,
            opts.layer,
            elapsed,
            opts.staticSnapshot,
            0.22
          );
          drawText5x7(
            this.buffer,
            opts.marqueeText,
            scrollPx,
            0,
            LED_TAG.COMMIT,
            250,
            215,
            225
          );
        }
        break;
      }

      case "SNAKE_AUTO": {
        drawHeatmapLayer(
          this.buffer,
          this.dims,
          this.dayGrid,
          opts.layer,
          elapsed,
          opts.staticSnapshot,
          0.18
        );
        this.snake.step(dt, this.buffer, opts.staticSnapshot);
        break;
      }

      case "GAME_OF_LIFE": {
        this.life.step(dt, this.buffer, opts.staticSnapshot);
        break;
      }

      case "WAVE_PULSE": {
        drawWavePulse(
          this.buffer,
          this.dims,
          this.dayGrid,
          opts.layer,
          elapsed,
          opts.staticSnapshot
        );
        break;
      }

      case "CLOCK_TELEMETRY": {
        drawClockTelemetry(
          this.buffer,
          this.dims,
          this.dayGrid,
          this.telemetry.summary.totalContributions,
          this.telemetry.summary.totalReviews,
          opts.nowMs ?? Date.now(),
          elapsed,
          opts.staticSnapshot
        );
        break;
      }

      case "BREAKOUT_RAIN": {
        this.breakout.step(dt, this.buffer, opts.staticSnapshot);
        break;
      }

      /* ===== New Year 2027 Additive Modes ===== */
      case "NYE_COUNTDOWN": {
        drawNyeCountdown(
          this.buffer,
          this.dims,
          this.dayGrid,
          opts.layer,
          opts.nowMs ?? Date.now(),
          elapsed,
          opts.staticSnapshot
        );
        this.snowfall.step(dt, elapsed, this.buffer, this.dims, this.dayGrid, opts.staticSnapshot, true);
        // Also overlay user-clicked interactive bursts cleanly!
        this.fireworks.step(dt, this.buffer, opts.staticSnapshot, false);
        break;
      }

      case "FIREWORKS_2027": {
        drawHeatmapLayer(
          this.buffer,
          this.dims,
          this.dayGrid,
          opts.layer,
          elapsed,
          opts.staticSnapshot,
          0.32
        );
        this.fireworks.step(dt, this.buffer, opts.staticSnapshot, true);
        break;
      }

      case "SNOW_ACCUMULATION": {
        this.snowfall.step(dt, elapsed, this.buffer, this.dims, this.dayGrid, opts.staticSnapshot, false);
        this.fireworks.step(dt, this.buffer, opts.staticSnapshot, false);
        break;
      }

      case "AURORA_BOREALIS": {
        drawAuroraBorealis(
          this.buffer,
          this.dims,
          this.dayGrid,
          opts.layer,
          elapsed,
          opts.staticSnapshot
        );
        this.fireworks.step(dt, this.buffer, opts.staticSnapshot, false);
        break;
      }

      case "WINTER_MARQUEE": {
        drawWinterMarquee(
          this.buffer,
          this.dims,
          this.dayGrid,
          opts.layer,
          opts.marqueeText,
          elapsed,
          opts.staticSnapshot
        );
        this.snowfall.step(dt, elapsed, this.buffer, this.dims, this.dayGrid, opts.staticSnapshot, true);
        this.fireworks.step(dt, this.buffer, opts.staticSnapshot, false);
        break;
      }
    }

    return this.buffer;
  }

  public inspectCell(col: number, row: number): LedCellTelemetry | null {
    if (col < 0 || col >= this.dims.width || row < 0 || row >= this.dims.height) {
      return null;
    }

    const idx = (row * this.dims.width + col) * 4;
    const intensity = (this.buffer.data[idx] ?? 0) / 255;
    const tag = this.buffer.data[idx + 2] ?? LED_TAG.IDLE;

    const subCol = col - this.dims.subGridOffsetX;
    const subRow = row - this.dims.subGridOffsetY;
    const inSubGrid = subCol >= 0 && subCol < 53 && subRow >= 0 && subRow < 7;
    const day = inSubGrid ? (this.dayGrid[subRow * 53 + subCol] ?? null) : null;

    const zone =
      this.gridSize === "64x16" && row < 9
        ? "ribbon"
        : inSubGrid
          ? "heatmap"
          : "canvas";

    return {
      col,
      row,
      zone,
      day,
      intensity,
      tag,
    };
  }
}

export * from "./types";

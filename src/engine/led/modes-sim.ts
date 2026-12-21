import type { TelemetryDay } from "@/lib/telemetry";
import { setPixel } from "./framebuffer";
import { LED_TAG, type LedDimensions, type LedFrameBuffer } from "./types";

interface Point {
  x: number;
  y: number;
}

/**
 * Autonomous path-seeking LED snake harvesting real contribution hotspots.
 */
export class SnakeSimulation {
  private width = 0;
  private height = 0;
  private body: Point[] = [];
  private food: Point = { x: 20, y: 3 };
  private hotspots: Point[] = [];
  private hotspotIdx = 0;
  private accum = 0;
  private flash = 0;

  reset(dims: LedDimensions, dayGrid: (TelemetryDay | undefined)[]): void {
    this.width = dims.width;
    this.height = dims.height;
    this.accum = 0;
    this.flash = 0;
    this.hotspots = [];

    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 53; c++) {
        const d = dayGrid[r * 53 + c];
        if (d && d.level >= 2) {
          this.hotspots.push({
            x: dims.subGridOffsetX + c,
            y: dims.subGridOffsetY + r,
          });
        }
      }
    }
    if (this.hotspots.length === 0) {
      this.hotspots.push({ x: Math.floor(this.width / 2), y: Math.floor(this.height / 2) });
    }

    const startY = Math.floor(this.height / 2);
    const startX = Math.max(5, Math.floor(this.width * 0.25));
    this.body = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY },
      { x: startX - 3, y: startY },
      { x: startX - 4, y: startY },
    ];
    this.hotspotIdx = 0;
    this.pickNextFood();
  }

  private isOccupied(x: number, y: number, ignoreTail = false): boolean {
    const limit = ignoreTail ? this.body.length - 1 : this.body.length;
    for (let i = 0; i < limit; i++) {
      if (this.body[i].x === x && this.body[i].y === y) return true;
    }
    return false;
  }

  private pickNextFood(): void {
    for (let tries = 0; tries < this.hotspots.length; tries++) {
      const candidate = this.hotspots[(this.hotspotIdx + tries * 7) % this.hotspots.length];
      if (!this.isOccupied(candidate.x, candidate.y)) {
        this.food = { x: candidate.x, y: candidate.y };
        this.hotspotIdx = (this.hotspotIdx + tries * 7 + 1) % this.hotspots.length;
        return;
      }
    }
    this.food = {
      x: (this.food.x + 11) % this.width,
      y: (this.food.y + 3) % this.height,
    };
  }

  step(dt: number, fb: LedFrameBuffer, staticSnapshot: boolean): void {
    if (!staticSnapshot) {
      this.accum += dt;
      this.flash = Math.max(0, this.flash - dt * 3.5);

      const stepInterval = 0.085;
      while (this.accum >= stepInterval) {
        this.accum -= stepInterval;
        this.advanceOne();
      }
    }

    // Draw food beacon
    setPixel(fb, this.food.x, this.food.y, 255, 245, LED_TAG.REVIEW, 245);

    // Draw snake segments with head-to-tail luminance taper
    const len = this.body.length;
    for (let i = len - 1; i >= 0; i--) {
      const seg = this.body[i];
      const frac = 1 - i / Math.max(1, len);
      const isHead = i === 0;
      const intensity = isHead ? 255 : Math.round(70 + frac * 175);
      const height = isHead ? 255 : Math.round(60 + frac * 165);
      const tag = isHead
        ? this.flash > 0.1
          ? LED_TAG.PR
          : LED_TAG.ACCENT
        : LED_TAG.COMMIT;
      const hdr = isHead || this.flash > 0.25 ? 235 : frac > 0.65 ? 160 : 0;
      setPixel(fb, seg.x, seg.y, intensity, height, tag, hdr);
    }
  }

  private advanceOne(): void {
    const head = this.body[0];
    const dirs: Point[] = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ];

    let best: Point | null = null;
    let bestScore = Infinity;

    for (const d of dirs) {
      const nx = head.x + d.x;
      const ny = head.y + d.y;
      if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) continue;
      if (this.isOccupied(nx, ny, true)) continue;

      const dist = Math.abs(nx - this.food.x) + Math.abs(ny - this.food.y);
      // Small penalty for cramped neighbors so snake avoids dead ends
      let exits = 0;
      for (const d2 of dirs) {
        const tx = nx + d2.x;
        const ty = ny + d2.y;
        if (
          tx >= 0 &&
          tx < this.width &&
          ty >= 0 &&
          ty < this.height &&
          !this.isOccupied(tx, ty, true)
        ) {
          exits++;
        }
      }
      const score = dist - exits * 0.45;
      if (score < bestScore) {
        bestScore = score;
        best = { x: nx, y: ny };
      }
    }

    if (!best) {
      // Gracefully trim tail to recover
      this.body = this.body.slice(0, Math.min(5, this.body.length));
      return;
    }

    this.body.unshift(best);
    if (best.x === this.food.x && best.y === this.food.y) {
      this.flash = 1.0;
      if (this.body.length > 22) {
        this.body.pop();
      }
      this.pickNextFood();
    } else {
      this.body.pop();
    }
  }
}

/**
 * Conway's Game of Life seeded deterministically from real GitHub contribution cells.
 */
export class GameOfLifeSimulation {
  private width = 0;
  private height = 0;
  private cells = new Uint8Array(0);
  private nextCells = new Uint8Array(0);
  private age = new Uint8Array(0);
  private seedBackup = new Uint8Array(0);
  private accum = 0;
  private stagnantTicks = 0;
  private lastPop = 0;

  reset(dims: LedDimensions, dayGrid: (TelemetryDay | undefined)[]): void {
    this.width = dims.width;
    this.height = dims.height;
    const total = this.width * this.height;
    this.cells = new Uint8Array(total);
    this.nextCells = new Uint8Array(total);
    this.age = new Uint8Array(total);
    this.seedBackup = new Uint8Array(total);
    this.accum = 0;
    this.stagnantTicks = 0;
    this.lastPop = 0;

    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 53; c++) {
        const day = dayGrid[r * 53 + c];
        if (day && day.total > 0) {
          const x = dims.subGridOffsetX + c;
          const y = dims.subGridOffsetY + r;
          const idx = y * this.width + x;
          this.cells[idx] = 1;
          this.age[idx] = Math.min(255, 100 + day.level * 35);
          // Mirror lightly into top band in 64x16 so entire matrix blooms organically
          if (this.height >= 16 && day.level >= 2) {
            const topY = (r + 1) % 8;
            const topIdx = topY * this.width + ((x + 7) % this.width);
            this.cells[topIdx] = 1;
            this.age[topIdx] = 140;
          }
        }
      }
    }
    this.seedBackup.set(this.cells);
  }

  private reseed(): void {
    this.cells.set(this.seedBackup);
    for (let i = 0; i < this.cells.length; i++) {
      this.age[i] = this.cells[i] ? 180 : 0;
    }
    this.stagnantTicks = 0;
  }

  step(dt: number, fb: LedFrameBuffer, staticSnapshot: boolean): void {
    if (!staticSnapshot) {
      this.accum += dt;
      const genInterval = 0.175;
      if (this.accum >= genInterval) {
        this.accum -= genInterval;
        this.stepGeneration();
      }
    }

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const idx = y * this.width + x;
        const alive = this.cells[idx] === 1;
        const glow = this.age[idx];

        if (alive) {
          const isNew = glow > 200;
          setPixel(
            fb,
            x,
            y,
            isNew ? 255 : 210,
            isNew ? 235 : 165,
            isNew ? LED_TAG.REVIEW : LED_TAG.COMMIT,
            isNew ? 225 : 155
          );
        } else if (glow > 18) {
          // Phosphor decay trail
          setPixel(fb, x, y, Math.round(glow * 0.4), Math.round(glow * 0.22), LED_TAG.COMMIT, 0);
        }
      }
    }
  }

  private stepGeneration(): void {
    let pop = 0;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        let neighbors = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = (y + dy + this.height) % this.height;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = (x + dx + this.width) % this.width;
            neighbors += this.cells[ny * this.width + nx];
          }
        }
        const idx = y * this.width + x;
        const alive = this.cells[idx] === 1;
        const survives = alive ? neighbors === 2 || neighbors === 3 : neighbors === 3;
        this.nextCells[idx] = survives ? 1 : 0;

        if (survives) {
          pop++;
          this.age[idx] = alive ? Math.max(120, this.age[idx] - 12) : 255;
        } else {
          this.age[idx] = Math.max(0, Math.round(this.age[idx] * 0.55));
        }
      }
    }

    const tmp = this.cells;
    this.cells = this.nextCells;
    this.nextCells = tmp;

    if (pop < 8 || Math.abs(pop - this.lastPop) <= 1) {
      this.stagnantTicks++;
    } else {
      this.stagnantTicks = 0;
    }
    this.lastPop = pop;

    if (this.stagnantTicks > 26) {
      this.reseed();
    }
  }
}

/**
 * User opt-in Breakout + subtle telemetry pixel rain simulation.
 */
export class BreakoutRainSimulation {
  private width = 0;
  private height = 0;
  private bricks = new Uint8Array(0);
  private brickRows = 2;
  private ballX = 16;
  private ballY = 4;
  private vx = 13;
  private vy = -7.5;
  private paddleX = 16;
  private rainDrops: { x: number; y: number; speed: number }[] = [];

  reset(dims: LedDimensions, dayGrid: (TelemetryDay | undefined)[]): void {
    this.width = dims.width;
    this.height = dims.height;
    this.brickRows = this.height >= 16 ? 5 : 2;
    this.bricks = new Uint8Array(this.width * this.brickRows);

    for (let r = 0; r < this.brickRows; r++) {
      for (let c = 0; c < this.width; c++) {
        const day = dayGrid[(r % 7) * 53 + (c % 53)];
        this.bricks[r * this.width + c] = day && day.total > 0 ? Math.max(1, day.level) : (c + r) % 3 === 0 ? 1 : 0;
      }
    }

    this.ballX = this.width * 0.48;
    this.ballY = this.height - 2.2;
    this.vx = this.height >= 16 ? 17 : 14;
    this.vy = this.height >= 16 ? -11 : -6.5;
    this.paddleX = this.width * 0.5;

    this.rainDrops = [];
    const dropCount = Math.floor(this.width / 5);
    for (let i = 0; i < dropCount; i++) {
      this.rainDrops.push({
        x: (i * 5 + 2) % this.width,
        y: (i * 3.7) % this.height,
        speed: 4.5 + (i % 4) * 1.4,
      });
    }
  }

  step(dt: number, fb: LedFrameBuffer, staticSnapshot: boolean): void {
    const paddleHalf = this.height >= 16 ? 4 : 3;

    if (!staticSnapshot) {
      const clampedDt = Math.min(dt, 0.05);
      // Rain backdrop
      for (const drop of this.rainDrops) {
        drop.y = (drop.y + drop.speed * clampedDt) % this.height;
      }

      // Ball physics
      this.ballX += this.vx * clampedDt;
      this.ballY += this.vy * clampedDt;

      if (this.ballX < 0.5) {
        this.ballX = 0.5;
        this.vx = Math.abs(this.vx);
      } else if (this.ballX > this.width - 1.5) {
        this.ballX = this.width - 1.5;
        this.vx = -Math.abs(this.vx);
      }

      if (this.ballY < 0.5) {
        this.ballY = 0.5;
        this.vy = Math.abs(this.vy);
      }

      // Autonomous paddle tracks ball smoothly
      const targetPaddle = Math.max(
        paddleHalf,
        Math.min(this.width - 1 - paddleHalf, this.ballX)
      );
      this.paddleX += (targetPaddle - this.paddleX) * Math.min(1, clampedDt * 11);

      // Brick collision
      const bx = Math.round(this.ballX);
      const by = Math.round(this.ballY);
      if (by >= 0 && by < this.brickRows && bx >= 0 && bx < this.width) {
        const bIdx = by * this.width + bx;
        if (this.bricks[bIdx] > 0) {
          this.bricks[bIdx] = 0;
          this.vy = -this.vy;
        }
      }

      // Paddle bounce
      const paddleY = this.height - 1;
      if (this.ballY >= paddleY - 0.8 && this.vy > 0) {
        if (Math.abs(this.ballX - this.paddleX) <= paddleHalf + 1.2) {
          this.ballY = paddleY - 0.8;
          this.vy = -Math.abs(this.vy);
          const offset = (this.ballX - this.paddleX) / Math.max(1, paddleHalf);
          this.vx = Math.max(-22, Math.min(22, this.vx + offset * 4));
        } else if (this.ballY > this.height) {
          this.ballY = paddleY - 1.2;
          this.vy = -Math.abs(this.vy);
        }
      }

      // Refill bricks if fewer than 6 remain
      let remaining = 0;
      for (let i = 0; i < this.bricks.length; i++) {
        if (this.bricks[i] > 0) remaining++;
      }
      if (remaining < 6) {
        for (let i = 0; i < this.bricks.length; i++) {
          this.bricks[i] = i % 2 === 0 ? 3 : 1;
        }
      }
    }

    // Render subtle pixel rain trails
    for (const drop of this.rainDrops) {
      const rx = Math.floor(drop.x);
      const ry = Math.floor(drop.y);
      setPixel(fb, rx, ry, 54, 32, LED_TAG.REVIEW, 0);
      setPixel(fb, rx, (ry - 1 + this.height) % this.height, 28, 16, LED_TAG.REVIEW, 0);
    }

    // Render bricks
    for (let r = 0; r < this.brickRows; r++) {
      for (let c = 0; c < this.width; c++) {
        const lvl = this.bricks[r * this.width + c];
        if (lvl > 0) {
          const intensity = 95 + lvl * 38;
          const tag = r % 2 === 0 ? LED_TAG.COMMIT : LED_TAG.PR;
          setPixel(fb, c, r, intensity, 110 + lvl * 30, tag, lvl >= 3 ? 165 : 0);
        }
      }
    }

    // Render paddle
    const py = this.height - 1;
    const pCenter = Math.round(this.paddleX);
    for (let px = pCenter - paddleHalf; px <= pCenter + paddleHalf; px++) {
      setPixel(fb, px, py, 240, 175, LED_TAG.REVIEW, 195);
    }

    // Render ball
    setPixel(fb, Math.round(this.ballX), Math.round(this.ballY), 255, 255, LED_TAG.ACCENT, 255);
  }
}

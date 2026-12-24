"use client";

import React, { useEffect, useRef } from "react";
import type { SignalPalette, ThemeMode } from "@/config/site";
import type { GitHubTelemetry } from "@/lib/telemetry";
import {
  LED_TAG,
  LedMatrixEngine,
  type LedCellTelemetry,
  type LedGridSize,
  type LedLayerFilter,
  type LedMode,
} from "@/engine/led";

export interface BurstSignal {
  seq: number;
  col?: number;
  row?: number;
}

interface LedMatrix2DProps {
  telemetry: GitHubTelemetry;
  gridSize: LedGridSize;
  mode: LedMode;
  layer: LedLayerFilter;
  marqueeText: string;
  signalPalette: SignalPalette;
  theme: ThemeMode;
  winterMode: boolean;
  burstSignal: BurstSignal;
  isVisible: boolean;
  paused: boolean;
  staticSnapshot: boolean;
  onHoverCell: (cell: LedCellTelemetry | null) => void;
  onCellClick?: (col: number, row: number) => void;
}

type SpriteAtlas = Record<number, HTMLCanvasElement[]>;

const SPRITE_SIZE = 44;

function rgbString(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

/**
 * Pre-renders offscreen LED glow sprites once per theme/signal change.
 * Zero ctx.shadowBlur is ever invoked inside the draw loop.
 */
function buildSpriteAtlas(
  palette: SignalPalette,
  theme: ThemeMode,
  winterMode: boolean
): SpriteAtlas {
  const isDark = theme === "dark";
  const offRgb: [number, number, number] = winterMode
    ? isDark
      ? [29, 41, 58]
      : [196, 209, 225]
    : isDark
      ? [38, 42, 50]
      : [208, 201, 189];
  const accentRgb: [number, number, number] = isDark ? [242, 248, 255] : [20, 26, 36];

  const commitRgb: [number, number, number] = isDark
    ? palette.rgb
    : palette.key === "orange"
      ? [194, 65, 12]
      : [20, 118, 56];
  const reviewRgb: [number, number, number] = isDark ? palette.reviewRgb : [3, 105, 161];
  const prRgb: [number, number, number] = isDark ? palette.prRgb : [161, 98, 7];

  const tagColors: Record<number, [number, number, number]> = {
    [LED_TAG.IDLE]: offRgb,
    [LED_TAG.COMMIT]: commitRgb,
    [LED_TAG.REVIEW]: reviewRgb,
    [LED_TAG.PR]: prRgb,
    [LED_TAG.ACCENT]: accentRgb,
  };

  const atlas: SpriteAtlas = {};
  const levelAlphas = [0.22, 0.42, 0.64, 0.84, 1.0];
  const glowAlphas = [0.0, 0.14, 0.26, 0.38, 0.54];

  for (const [tagStr, rgb] of Object.entries(tagColors)) {
    const tag = Number(tagStr);
    const levels: HTMLCanvasElement[] = [];

    for (let lvl = 0; lvl < 5; lvl++) {
      const canvas = document.createElement("canvas");
      canvas.width = SPRITE_SIZE;
      canvas.height = SPRITE_SIZE;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const cx = SPRITE_SIZE / 2;
        const cy = SPRITE_SIZE / 2;

        if (tag !== LED_TAG.IDLE && lvl > 0) {
          const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, SPRITE_SIZE * 0.48);
          grad.addColorStop(0, rgbString(rgb, glowAlphas[lvl] * (isDark ? 1 : 0.65)));
          grad.addColorStop(0.55, rgbString(rgb, glowAlphas[lvl] * 0.28));
          grad.addColorStop(1, rgbString(rgb, 0));
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
        }

        const dieSize = 22;
        const dieOffset = (SPRITE_SIZE - dieSize) / 2;
        ctx.fillStyle = isDark ? "rgba(10, 14, 21, 0.9)" : "rgba(15, 23, 42, 0.16)";
        ctx.fillRect(dieOffset - 1, dieOffset - 1, dieSize + 2, dieSize + 2);

        if (tag === LED_TAG.IDLE || lvl === 0) {
          ctx.fillStyle = rgbString(offRgb, isDark ? 0.85 : 0.9);
          ctx.fillRect(dieOffset, dieOffset, dieSize, dieSize);
        } else {
          ctx.fillStyle = rgbString(rgb, levelAlphas[lvl]);
          ctx.fillRect(dieOffset, dieOffset, dieSize, dieSize);

          if (lvl >= 3) {
            ctx.fillStyle = isDark
              ? `rgba(255, 255, 255, ${lvl === 4 ? 0.58 : 0.28})`
              : `rgba(255, 255, 255, ${lvl === 4 ? 0.45 : 0.2})`;
            ctx.fillRect(dieOffset + 5, dieOffset + 5, dieSize - 10, dieSize - 10);
          }
        }
      }
      levels.push(canvas);
    }
    atlas[tag] = levels;
  }

  return atlas;
}

export function LedMatrix2D({
  telemetry,
  gridSize,
  mode,
  layer,
  marqueeText,
  signalPalette,
  theme,
  winterMode,
  burstSignal,
  isVisible,
  paused,
  staticSnapshot,
  onHoverCell,
  onCellClick,
}: LedMatrix2DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<LedMatrixEngine | null>(null);
  const atlasRef = useRef<SpriteAtlas | null>(null);
  const hoveredRef = useRef<{ col: number; row: number } | null>(null);
  const elapsedRef = useRef<number>(0);
  const lastBurstSeqRef = useRef<number>(burstSignal.seq);

  const propsRef = useRef({
    gridSize,
    mode,
    layer,
    marqueeText,
    theme,
    winterMode,
    isVisible,
    paused,
    staticSnapshot,
    onHoverCell,
  });

  useEffect(() => {
    propsRef.current = {
      gridSize,
      mode,
      layer,
      marqueeText,
      theme,
      winterMode,
      isVisible,
      paused,
      staticSnapshot,
      onHoverCell,
    };
  }, [
    gridSize,
    mode,
    layer,
    marqueeText,
    theme,
    winterMode,
    isVisible,
    paused,
    staticSnapshot,
    onHoverCell,
  ]);

  useEffect(() => {
    if (!engineRef.current) {
      engineRef.current = new LedMatrixEngine(telemetry, gridSize);
    } else if (engineRef.current.getGridSize() !== gridSize) {
      engineRef.current.setGridSize(gridSize);
      hoveredRef.current = null;
      onHoverCell(null);
    }
  }, [telemetry, gridSize, onHoverCell]);

  useEffect(() => {
    if (burstSignal.seq === lastBurstSeqRef.current) return;
    lastBurstSeqRef.current = burstSignal.seq;
    engineRef.current?.triggerBurst(burstSignal.col, burstSignal.row);
  }, [burstSignal]);

  useEffect(() => {
    atlasRef.current = buildSpriteAtlas(signalPalette, theme, winterMode);
  }, [signalPalette, theme, winterMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!engineRef.current) {
      engineRef.current = new LedMatrixEngine(telemetry, gridSize);
    }
    const engine = engineRef.current;
    if (!canvas || !container || !engine) return;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let widthPx = 0;
    let heightPx = 0;

    const syncCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      widthPx = Math.max(300, Math.floor(rect.width));
      heightPx = Math.max(170, Math.floor(rect.height));
      canvas.width = Math.floor(widthPx * dpr);
      canvas.height = Math.floor(heightPx * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();
    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(container);

    const drawFrame = (dt: number) => {
      const cur = propsRef.current;
      const atlas = atlasRef.current;
      if (!atlas) return;

      const fb = engine.step(dt, elapsedRef.current, {
        mode: cur.mode,
        layer: cur.layer,
        marqueeText: cur.marqueeText,
        staticSnapshot: cur.staticSnapshot,
      });

      const isDark = cur.theme === "dark";
      ctx.fillStyle = cur.winterMode
        ? isDark
          ? "#090e16"
          : "#e4ecf5"
        : isDark
          ? "#0e1013"
          : "#ebe6dc";
      ctx.fillRect(0, 0, widthPx, heightPx);

      const padX = 16;
      const padY = 14;
      const availW = Math.max(100, widthPx - padX * 2);
      const availH = Math.max(60, heightPx - padY * 2);
      const pitch = Math.min(availW / fb.width, availH / fb.height);
      const boardW = pitch * fb.width;
      const boardH = pitch * fb.height;
      const originX = (widthPx - boardW) * 0.5;
      const originY = (heightPx - boardH) * 0.5;

      if (fb.height === 16) {
        ctx.strokeStyle = isDark ? "rgba(186,224,255,0.12)" : "rgba(20,30,50,0.14)";
        ctx.lineWidth = 1;
        const divY = originY + 9 * pitch;
        ctx.beginPath();
        ctx.moveTo(originX, divY);
        ctx.lineTo(originX + boardW, divY);
        ctx.stroke();
      }

      const spriteDrawSize = pitch * 1.62;
      const spriteHalf = spriteDrawSize * 0.5;
      const idleSprite = atlas[LED_TAG.IDLE][0];
      const data = fb.data;

      for (let y = 0; y < fb.height; y++) {
        const cy = originY + (y + 0.5) * pitch;
        for (let x = 0; x < fb.width; x++) {
          const idx = (y * fb.width + x) * 4;
          const intensity = data[idx];
          const tag = data[idx + 2];

          let sprite = idleSprite;
          if (intensity > 12 && tag !== LED_TAG.IDLE) {
            const level = Math.min(4, Math.max(1, Math.ceil((intensity / 255) * 4)));
            sprite = (atlas[tag] ?? atlas[LED_TAG.COMMIT])[level];
          }

          const cx = originX + (x + 0.5) * pitch;
          ctx.drawImage(sprite, cx - spriteHalf, cy - spriteHalf, spriteDrawSize, spriteDrawSize);
        }
      }

      const hov = hoveredRef.current;
      if (hov && hov.col >= 0 && hov.col < fb.width && hov.row >= 0 && hov.row < fb.height) {
        ctx.strokeStyle = isDark ? "#ffffff" : "#15171b";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(
          originX + hov.col * pitch + 0.5,
          originY + hov.row * pitch + 0.5,
          pitch - 1,
          pitch - 1
        );
      }
    };

    drawFrame(0);

    if (!isVisible || paused || staticSnapshot) {
      return () => {
        ro.disconnect();
      };
    }

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      elapsedRef.current += dt;
      drawFrame(dt);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [
    telemetry,
    gridSize,
    mode,
    layer,
    marqueeText,
    signalPalette,
    theme,
    winterMode,
    isVisible,
    paused,
    staticSnapshot,
  ]);

  function resolvePointerCell(e: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return null;

    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    const dims = engine.getDimensions();
    const padX = 16;
    const padY = 14;
    const availW = Math.max(100, rect.width - padX * 2);
    const availH = Math.max(60, rect.height - padY * 2);
    const pitch = Math.min(availW / dims.width, availH / dims.height);
    const originX = (rect.width - pitch * dims.width) * 0.5;
    const originY = (rect.height - pitch * dims.height) * 0.5;

    const col = Math.floor((px - originX) / pitch);
    const row = Math.floor((py - originY) / pitch);
    if (col >= 0 && col < dims.width && row >= 0 && row < dims.height) {
      return { col, row };
    }
    return null;
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const engine = engineRef.current;
    if (!engine) return;
    const cell = resolvePointerCell(e);
    if (cell) {
      const prev = hoveredRef.current;
      if (!prev || prev.col !== cell.col || prev.row !== cell.row) {
        hoveredRef.current = cell;
        onHoverCell(engine.inspectCell(cell.col, cell.row));
      }
    } else if (hoveredRef.current) {
      hoveredRef.current = null;
      onHoverCell(null);
    }
  }

  function handlePointerLeave() {
    if (hoveredRef.current) {
      hoveredRef.current = null;
      onHoverCell(null);
    }
  }

  function handleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!winterMode) return;
    const engine = engineRef.current;
    const cell = resolvePointerCell(e);
    if (engine && cell) {
      engine.triggerBurst(cell.col, cell.row);
      onCellClick?.(cell.col, cell.row);
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative h-[250px] w-full select-none sm:h-[320px] lg:h-[360px]"
    >
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        className="block h-full w-full cursor-crosshair"
        aria-label="2D LED Contribution Matrix Canvas"
      />
    </div>
  );
}

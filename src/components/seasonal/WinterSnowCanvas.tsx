"use client";

import { useEffect, useRef } from "react";
import { SNOW_LEVEL_PRESETS, type SnowIntensity } from "@/config/site";
import { useConsole } from "@/components/providers/ConsoleProvider";

interface SnowFlake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  swayAmp: number;
  swayFreq: number;
  alpha: number;
  warm: boolean;
}

function createFlakes(width: number, height: number, level: SnowIntensity): SnowFlake[] {
  const preset = SNOW_LEVEL_PRESETS[level];
  const count = width < 768 ? preset.mobileCount : preset.desktopCount;
  const flakes: SnowFlake[] = [];

  for (let i = 0; i < count; i++) {
    const layer = i % 3;
    const r =
      layer === 0
        ? 1.0 + Math.random() * 0.65
        : layer === 1
          ? 1.65 + Math.random() * 0.85
          : 2.35 + Math.random() * 1.1;
    const baseVy =
      layer === 0
        ? 14 + Math.random() * 10
        : layer === 1
          ? 25 + Math.random() * 16
          : 38 + Math.random() * 20;

    flakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r,
      vy: baseVy * preset.speedMult,
      vx: preset.windVx * (0.55 + Math.random() * 0.65),
      phase: Math.random() * Math.PI * 2,
      swayAmp: (layer === 0 ? 8 : layer === 1 ? 14 : 22) * (level === "blizzard" ? 1.5 : 1),
      swayFreq: 0.45 + Math.random() * 0.6,
      alpha: Math.min(
        0.88,
        (layer === 0
          ? 0.22 + Math.random() * 0.14
          : layer === 1
            ? 0.35 + Math.random() * 0.18
            : 0.48 + Math.random() * 0.24) * preset.opacityMult
      ),
      warm: level !== "blizzard" && i % 10 === 0,
    });
  }
  return flakes;
}

/**
 * 3-tier temperature-driven HTML5 Canvas snowfall:
 * - 0°C  ("light"):    gentle sparse drift
 * - -5°C ("medium"):   classic balanced alpine snowfall
 * - -20°C ("blizzard"): intense wind-sheared slanted blizzard streaks
 */
export function WinterSnowCanvas() {
  const { isNewYear, snowEnabled, snowLevel, theme } = useConsole();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });
  const breezeTargetRef = useRef<number>(0);
  const breezeRef = useRef<number>(0);
  const scrollBoostRef = useRef<number>(0);
  const gustEnergyRef = useRef<number>(0);

  useEffect(() => {
    if (!isNewYear || !snowEnabled) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const preset = SNOW_LEVEL_PRESETS[snowLevel];
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let flakes = createFlakes(width, height, snowLevel);
    let lastScrollY = window.scrollY;

    const syncDataset = () => {
      canvas.dataset.flakeCount = String(flakes.length);
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = createFlakes(width, height, snowLevel);
      syncDataset();
    };
    resize();

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;
      const normalized = (e.clientX / Math.max(1, width) - 0.5) * 2;
      breezeTargetRef.current = normalized * (snowLevel === "blizzard" ? 48 : 24);
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    const onScroll = () => {
      const nextY = window.scrollY;
      const delta = Math.max(-60, Math.min(60, nextY - lastScrollY));
      lastScrollY = nextY;
      scrollBoostRef.current = Math.max(-150, Math.min(150, scrollBoostRef.current - delta * 1.4));
    };

    const onGust = () => {
      gustEnergyRef.current = 1.35;
    };

    const onOverdriveGust = () => {
      gustEnergyRef.current = 1.9;
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("matrixfolio:winter-gust", onGust);
    window.addEventListener("matrixfolio:ignite-2027", onGust);
    window.addEventListener("matrixfolio:screen-overdrive", onOverdriveGust);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let running = !document.hidden;

    const draw = (ts: number) => {
      if (!running) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      elapsed += dt;

      breezeRef.current += (breezeTargetRef.current - breezeRef.current) * Math.min(1, dt * 2.5);
      scrollBoostRef.current *= Math.pow(0.06, dt);
      gustEnergyRef.current = Math.max(0, gustEnergyRef.current - dt * 0.55);

      ctx.clearRect(0, 0, width, height);

      const isDark = theme === "dark";
      const isBlizzard = snowLevel === "blizzard";
      const ptr = pointerRef.current;
      const repelRadius = 115;
      const repelSq = repelRadius * repelRadius;
      const gustVx =
        gustEnergyRef.current * 110 +
        (isBlizzard ? Math.sin(elapsed * 1.3) * 32 : 0);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const depthScale = f.r / 3.2;
        const stepVx =
          f.vx +
          (breezeRef.current + gustVx) * depthScale +
          Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp;
        const stepVy = f.vy + scrollBoostRef.current * depthScale;

        f.y += stepVy * dt;
        f.x += stepVx * dt;

        // Interactive cursor deflection
        if (ptr.active) {
          const dx = f.x - ptr.x;
          const dy = f.y - ptr.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > 1 && d2 < repelSq) {
            const dist = Math.sqrt(d2);
            const force = (1 - dist / repelRadius) * 155 * dt;
            f.x += (dx / dist) * force;
            f.y += (dy / dist) * force * 0.7;
          }
        }

        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        } else if (f.y < -14) {
          f.y = height + 6;
          f.x = Math.random() * width;
        }

        if (f.x > width + 14) f.x = -12;
        else if (f.x < -14) f.x = width + 12;

        const color = isDark
          ? f.warm
            ? `rgba(245, 199, 98, ${f.alpha * 0.85})`
            : isBlizzard
              ? `rgba(212, 236, 255, ${f.alpha})`
              : `rgba(226, 240, 255, ${f.alpha})`
          : f.warm
            ? `rgba(180, 110, 30, ${f.alpha * 0.42})`
            : `rgba(74, 114, 166, ${f.alpha * 0.56})`;

        if (isBlizzard && preset.streak > 0 && f.r > 1.45) {
          // Slanted wind-driven blizzard streaks
          const len = preset.streak * depthScale;
          ctx.beginPath();
          ctx.moveTo(f.x, f.y);
          ctx.lineTo(f.x - len * 1.15, f.y - len * 0.58);
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(1, f.r * 0.72);
          ctx.lineCap = "round";
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(rafId);
      } else {
        running = true;
        lastTs = performance.now();
        rafId = requestAnimationFrame(draw);
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    if (running) {
      rafId = requestAnimationFrame(draw);
    }

    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("matrixfolio:winter-gust", onGust);
      window.removeEventListener("matrixfolio:ignite-2027", onGust);
      window.removeEventListener("matrixfolio:screen-overdrive", onOverdriveGust);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isNewYear, snowEnabled, snowLevel, theme]);

  if (!isNewYear || !snowEnabled) return null;

  return (
    <canvas
      ref={canvasRef}
      data-snow-level={snowLevel}
      aria-hidden="true"
      className="winter-snow-canvas pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}

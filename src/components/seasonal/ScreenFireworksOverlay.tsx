"use client";

import { useEffect, useRef, useState } from "react";
import { useConsole } from "@/components/providers/ConsoleProvider";

interface ScreenRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: { x: number; y: number }[];
}

interface ScreenSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  twinkle: boolean;
}

const DARK_COLORS = ["#FF6B1A", "#F5B731", "#38BDF8", "#22C55E", "#F8FAFC"];
const LIGHT_COLORS = ["#EA580C", "#D97706", "#0284C7", "#16A34A", "#1E293B"];

/**
 * Full-screen 5-rocket firework salvo overlay triggered on `matrixfolio:screen-overdrive`
 * (e.g. typing "2027" anywhere on the page or calling `window.matrixfolio.overdrive()`).
 * - Unmounts completely when idle (0% background CPU/GPU cost).
 * - Respects `prefers-reduced-motion: reduce`.
 * - Purely `pointer-events-none` so scrolling and clicking remain unobstructed.
 */
export function ScreenFireworksOverlay() {
  const { theme } = useConsole();
  const [salvoId, setSalvoId] = useState(0);
  const [active, setActive] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const onOverdrive = () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setActive(true);
      setSalvoId((n) => n + 1);
    };
    window.addEventListener("matrixfolio:screen-overdrive", onOverdrive);
    return () => window.removeEventListener("matrixfolio:screen-overdrive", onOverdrive);
  }, []);

  useEffect(() => {
    if (!active || salvoId === 0) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    const palette = themeRef.current === "dark" ? DARK_COLORS : LIGHT_COLORS;
    const rockets: ScreenRocket[] = [];
    const sparks: ScreenSpark[] = [];
    const timers: number[] = [];

    const spawnRocket = (xRatio: number, targetYRatio: number, colorIdx: number) => {
      const startX = width * xRatio;
      const startY = height + 10;
      const targetY = height * targetYRatio;
      const travel = startY - targetY;
      const flightSec = 0.56;
      const vy = -(travel / flightSec + 120);
      rockets.push({
        x: startX,
        y: startY,
        vx: (Math.random() - 0.5) * 65,
        vy,
        targetY,
        color: palette[colorIdx % palette.length],
        trail: [],
      });
    };

    const detonate = (x: number, y: number, primary: string) => {
      const secondary = palette[(palette.indexOf(primary) + 1) % palette.length];
      const count = width < 768 ? 28 : 42;

      for (let i = 0; i < count; i++) {
        const ring = i < count * 0.65 ? 1 : 0.55;
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const speed = (110 + Math.random() * 195) * ring;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.95 + Math.random() * 0.65,
          size: ring > 0.7 ? 2.4 + Math.random() * 1.4 : 1.7 + Math.random() * 0.9,
          color: i % 3 === 0 ? secondary : primary,
          twinkle: i % 4 === 0,
        });
      }
    };

    // Launch 5 choreographed main-screen firework salvos
    const plan: Array<{ delay: number; x: number; y: number; color: number }> = [
      { delay: 0, x: 0.2, y: 0.28, color: 0 },
      { delay: 190, x: 0.78, y: 0.24, color: 1 },
      { delay: 390, x: 0.5, y: 0.2, color: 2 },
      { delay: 620, x: 0.34, y: 0.32, color: 3 },
      { delay: 860, x: 0.66, y: 0.27, color: 4 },
    ];

    let launchedAll = false;
    plan.forEach((item, idx) => {
      const id = window.setTimeout(() => {
        spawnRocket(item.x, item.y, item.color);
        if (idx === plan.length - 1) launchedAll = true;
      }, item.delay);
      timers.push(id);
    });

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation =
        themeRef.current === "dark" ? "lighter" : "source-over";

      // Update & draw rising rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 7) r.trail.shift();

        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 320 * dt;

        // Rocket trail
        for (let t = 0; t < r.trail.length; t++) {
          const pt = r.trail[t];
          const frac = (t + 1) / r.trail.length;
          ctx.globalAlpha = frac * 0.65;
          ctx.fillStyle = r.color;
          ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
        }

        // Rocket head
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(r.x - 2, r.y - 2, 4, 4);

        if (r.y <= r.targetY || r.vy >= -20) {
          detonate(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      // Update & draw bursting hardware sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.pow(0.24, dt);
        s.vy = s.vy * Math.pow(0.32, dt) + 210 * dt;

        const progress = s.life / s.maxLife;
        const fade = Math.max(0, 1 - progress);
        const flicker = s.twinkle ? 0.55 + 0.45 * Math.sin(ts * 0.04 + i) : 1;

        ctx.globalAlpha = fade * flicker;
        ctx.fillStyle = s.color;
        const sz = s.size * (0.55 + fade * 0.45);
        ctx.fillRect(s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      if (launchedAll && rockets.length === 0 && sparks.length === 0) {
        setActive(false);
        return;
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("resize", resize);
    };
  }, [active, salvoId]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      data-overdrive-canvas="active"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
}

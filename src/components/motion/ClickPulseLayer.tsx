"use client";

import { useEffect, useRef, useState } from "react";
import { useConsole } from "@/components/providers/ConsoleProvider";
import { playSfxClick } from "@/lib/sfx";

interface ClickPulse {
  id: number;
  x: number;
  y: number;
}

/**
 * Lightweight hardware-aesthetic click signal pulse rendered on interactive button/link clicks.
 * Respects `prefers-reduced-motion: reduce` and leaves zero DOM residue after 420ms.
 */
export function ClickPulseLayer() {
  const { sfxEnabled } = useConsole();
  const [pulses, setPulses] = useState<ClickPulse[]>([]);
  const seqRef = useRef(0);
  const sfxRef = useRef(sfxEnabled);

  useEffect(() => {
    sfxRef.current = sfxEnabled;
  }, [sfxEnabled]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest("button, a, [role='button'], summary");
      if (!interactive) return;

      if (sfxRef.current) {
        playSfxClick();
      }
      if (reduced) return;

      const id = ++seqRef.current;
      const x = e.clientX;
      const y = e.clientY;

      setPulses((prev) => [...prev.slice(-4), { id, x, y }]);
      window.setTimeout(() => {
        setPulses((prev) => prev.filter((p) => p.id !== id));
      }, 420);
    };

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, []);

  if (pulses.length === 0) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-60 overflow-hidden">
      {pulses.map((p) => (
        <div key={p.id}>
          <span
            className="click-pulse-ring"
            style={{ left: `${p.x}px`, top: `${p.y}px` }}
          />
          <span
            className="click-pulse-core"
            style={{ left: `${p.x}px`, top: `${p.y}px` }}
          />
        </div>
      ))}
    </div>
  );
}

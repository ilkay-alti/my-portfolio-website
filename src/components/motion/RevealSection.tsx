"use client";

import React, { useEffect, useRef, useState } from "react";

interface RevealSectionProps {
  children: React.ReactNode;
  immediate?: boolean;
  delayMs?: number;
  className?: string;
}

/**
 * Progressive GPU-composited scroll & opening reveal wrapper.
 * - `immediate`: plays crisp GPU boot-enter keyframe immediately on page load (for CH.01 & CH.02).
 * - Otherwise: reveals with vertical glide + child `.stagger-item` cascade when scrolled into view.
 */
export function RevealSection({
  children,
  immediate = false,
  delayMs = 0,
  className = "",
}: RevealSectionProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [revealState, setRevealState] = useState<"visible" | "hidden">("visible");

  useEffect(() => {
    if (immediate) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.94) return;

    const frame = requestAnimationFrame(() => {
      setRevealState("hidden");
    });

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRevealState("visible");
          observer.disconnect();
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -30px 0px" }
    );

    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [immediate]);

  if (immediate) {
    return (
      <div
        className={`boot-enter ${className}`}
        style={delayMs > 0 ? { animationDelay: `${delayMs}ms` } : undefined}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      data-reveal={revealState}
      className={`reveal-section ${className}`}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/**
 * Lightweight pointer spotlight CSS variable updater (zero React re-renders).
 */
export function handleSpotlightMove(e: React.PointerEvent<HTMLElement>): void {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

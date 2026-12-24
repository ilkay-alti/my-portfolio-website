"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useConsole } from "@/components/providers/ConsoleProvider";

const CHANNEL_IDS = ["ch-01", "ch-02", "ch-03", "ch-04", "ch-05", "ch-06"];

/**
 * Tracks active console channel (scroll-spy) and renders a compact hardware TOP button.
 */
export function ConsoleChromeEnhancer() {
  const { dict, setActiveChannel } = useConsole();
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setShowTop(y > 540);

      // Determine active section via viewport-relative rect (accurate inside transformed RevealSection wrappers)
      let current = "ch-01";
      for (const id of CHANNEL_IDS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 160) {
          current = id;
        }
      }
      setActiveChannel(current);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [setActiveChannel]);

  if (!showTop) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="mech-btn top-btn-enter fixed right-3 bottom-3 z-40 h-9 w-9 p-0 shadow-lg sm:right-4 sm:bottom-4 sm:w-auto sm:px-3"
      aria-label={dict.nav.backToTop}
    >
      <ArrowUp className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
      <span className="hidden sm:inline">{dict.nav.backToTop}</span>
    </button>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useConsole } from "@/components/providers/ConsoleProvider";

const SMD_DIODES = [
  { color: "#f5b731", delay: "0s", dur: "2.8s", morse: false },
  { color: "#38bdf8", delay: "0.9s", dur: "3.4s", morse: false },
  { color: "#22c55e", delay: "1.6s", dur: "3.0s", morse: false },
  { color: "#ff6b1a", delay: "0.4s", dur: "3.7s", morse: false },
  { color: "#f5b731", delay: "2.1s", dur: "3.1s", morse: false },
  { color: "#7dd3fc", delay: "1.2s", dur: "2.9s", morse: false },
  { color: "#22c55e", delay: "0.7s", dur: "3.5s", morse: false },
  { color: "#ff6b1a", delay: "1.9s", dur: "3.2s", morse: false },
  // Center Morse Beacon Diode (... --- ... SOS signal for curious visitors)
  { color: "#f5b731", delay: "0s", dur: "5.2s", morse: true },
  { color: "#38bdf8", delay: "1.5s", dur: "3.3s", morse: false },
  { color: "#22c55e", delay: "0.5s", dur: "2.9s", morse: false },
  { color: "#ff6b1a", delay: "2.3s", dur: "3.6s", morse: false },
  { color: "#f5b731", delay: "1.0s", dur: "3.1s", morse: false },
  { color: "#7dd3fc", delay: "2.6s", dur: "3.4s", morse: false },
  { color: "#22c55e", delay: "0.8s", dur: "3.0s", morse: false },
  { color: "#ff6b1a", delay: "1.7s", dur: "3.5s", morse: false },
];

/**
 * Subtle architectural SMD micro-LED garland rail tucked beneath TopTelemetryBar.
 * - Ambient diodes gently twinkle with soft warm glow.
 * - Center diode (#8) transmits true Morse Code SOS (`... --- ...`); clicking it
 *   reveals the next secret clue ("type 2027 on your keyboard").
 * - Responds to `matrixfolio:lamp-test-visual` for a crisp sequential hardware sweep.
 */
export function WinterGarlandRail() {
  const { isNewYear, locale } = useConsole();
  const [lampTestActive, setLampTestActive] = useState(false);

  useEffect(() => {
    let timer = 0;
    const onLampTest = () => {
      setLampTestActive(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setLampTestActive(false), 1500);
    };
    window.addEventListener("matrixfolio:lamp-test-visual", onLampTest);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("matrixfolio:lamp-test-visual", onLampTest);
    };
  }, []);

  if (!isNewYear && !lampTestActive) return null;

  return (
    <div
      className={`winter-garland-rail pointer-events-none absolute right-0 -bottom-[4px] left-0 z-20 mx-auto flex max-w-[1380px] items-center justify-between px-6 sm:px-10 ${
        lampTestActive ? "lamp-test-running" : ""
      }`}
    >
      {SMD_DIODES.map((d, i) => {
        const mobileHidden = !d.morse && i % 2 === 1;

        if (d.morse) {
          return (
            <button
              key={i}
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent("matrixfolio:decode-morse"))
              }
              aria-label={
                locale === "tr"
                  ? "Gizli Mors sinyali (... --- ...)"
                  : "Hidden Morse beacon (... --- ...)"
              }
              title="... --- ..."
              className="pointer-events-auto relative -my-2 flex h-4 w-5 cursor-pointer items-center justify-center bg-transparent p-0 focus-visible:outline-1"
            >
              <span
                className={`winter-smd-led ${
                  lampTestActive ? "winter-smd-lamp" : "winter-smd-morse"
                }`}
                style={{
                  backgroundColor: d.color,
                  boxShadow: `0 0 8px ${d.color}`,
                  animationDelay: lampTestActive ? `${i * 55}ms` : d.delay,
                  animationDuration: lampTestActive ? "520ms" : d.dur,
                }}
              />
            </button>
          );
        }

        return (
          <span
            key={i}
            aria-hidden="true"
            className={`winter-smd-led ${
              lampTestActive ? "winter-smd-lamp" : "winter-smd-twinkle"
            } ${mobileHidden ? "hidden sm:inline-block" : "inline-block"}`}
            style={{
              backgroundColor: d.color,
              boxShadow: `0 0 7px ${d.color}`,
              animationDelay: lampTestActive ? `${i * 55}ms` : d.delay,
              animationDuration: lampTestActive ? "520ms" : d.dur,
            }}
          />
        );
      })}
    </div>
  );
}

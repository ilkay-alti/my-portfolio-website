"use client";

import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useConsole } from "@/components/providers/ConsoleProvider";
import {
  playSfxDefrost,
  playSfxLampTest,
  playSfxLaunch,
  playSfxMorseSos,
  playSfxOverdrive,
} from "@/lib/sfx";

interface MatrixFolioConsoleApi {
  morse: () => string;
  ignite: () => string;
  overdrive: () => string;
  lampTest: () => string;
  status: () => Record<string, string | number>;
}

declare global {
  interface Window {
    matrixfolio?: MatrixFolioConsoleApi;
  }
}

/**
 * Orchestrates MatrixFolio's subtle "for the curious" easter eggs:
 * 1. Morse Beacon Decoder (`matrixfolio:decode-morse`) -> gives clue to type "2027"
 * 2. Keyboard sequence `"2027"` -> triggers 5-burst 2027 Overdrive + priority quote code
 * 3. Hardware LED Lamp Test (`matrixfolio:lamp-test`) -> sequential scan + live diagnostics
 * 4. Styled DevTools (`F12`) engineer calling card & `window.matrixfolio` CLI helpers
 */
export function SecretConsoleListener() {
  const { locale, edition, theme, signal, snowLevel, sfxEnabled, openQuoteDrawer } =
    useConsole();

  const stateRef = useRef({
    locale,
    edition,
    theme,
    signal,
    snowLevel,
    sfxEnabled,
  });

  useEffect(() => {
    stateRef.current = { locale, edition, theme, signal, snowLevel, sfxEnabled };
  }, [locale, edition, theme, signal, snowLevel, sfxEnabled]);

  const decodeMorseClue = useCallback(() => {
    const cur = stateRef.current;
    if (cur.sfxEnabled) playSfxMorseSos();

    const message =
      cur.locale === "tr"
        ? 'MORSE ÇÖZÜLDÜ (... --- ...) // GİZLİ İPUCU: KLAVYEDEN "2027" YAZ!'
        : 'MORSE DECODED (... --- ...) // SECRET CLUE: TYPE "2027" ON YOUR KEYBOARD!';

    toast(message, {
      duration: 6000,
    });
    return message;
  }, []);

  const triggerOverdrive2027 = useCallback(() => {
    const cur = stateRef.current;

    // Play full 5-rocket firework salvo + ascending arpeggio + winter wind gust
    if (cur.sfxEnabled) {
      playSfxOverdrive();
      playSfxDefrost();
    }

    // Launch 5-rocket full-screen fireworks directly over the main viewport + strong snow wind gust
    window.dispatchEvent(new CustomEvent("matrixfolio:screen-overdrive"));
    window.dispatchEvent(new CustomEvent("matrixfolio:winter-gust"));

    // Also synchronize CH.02 2D LED matrix bursts quietly in the background
    const delays = [0, 190, 390, 620, 860];
    delays.forEach((ms) => {
      window.setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent("matrixfolio:ignite-2027", { detail: { silentMilestone: true } })
        );
      }, ms);
    });

    const title =
      cur.locale === "tr"
        ? "GİZLİ MOD AÇILDI // 2027 OVERDRIVE"
        : "SECRET UNLOCKED // 2027 OVERDRIVE";
    const description =
      cur.locale === "tr"
        ? "Meraklı mühendis bonusu: MATRIX-2027 koduyla öncelikli keşif görüşmesi."
        : "Curious engineer bonus: Priority discovery call with code MATRIX-2027.";

    toast.success(title, {
      description,
      duration: 7500,
      action: {
        label: cur.locale === "tr" ? "KODU KULLAN" : "APPLY CODE",
        onClick: () =>
          openQuoteDrawer({
            message:
              cur.locale === "tr"
                ? "[MATRIX-2027 // Easter Egg] Merhaba, gizli 2027 sinyalini çözdüm — proje kapsamı için görüşmek istiyorum:"
                : "[MATRIX-2027 // Easter Egg] Found the hidden 2027 signal — requesting a priority discovery call for:",
          }),
      },
    });
    return "2027 OVERDRIVE ENGAGED";
  }, [openQuoteDrawer]);

  const triggerLampTest = useCallback(() => {
    const cur = stateRef.current;
    if (cur.sfxEnabled) playSfxLampTest();

    window.dispatchEvent(new CustomEvent("matrixfolio:lamp-test-visual"));

    const diag =
      cur.locale === "tr"
        ? `LAMP TEST OK // ${window.innerWidth}×${window.innerHeight} · ${cur.edition.toUpperCase()} · İpucu: Alt şeritteki Mors LED'ini incele`
        : `LAMP TEST OK // ${window.innerWidth}×${window.innerHeight} · ${cur.edition.toUpperCase()} · Hint: Inspect the Morse LED below the header`;

    toast(diag, { duration: 5000 });
    return diag;
  }, []);

  // 1. Listen for keyboard sequence "2027" outside text inputs
  useEffect(() => {
    let buffer = "";
    let lastKeyTs = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const now = Date.now();
      if (now - lastKeyTs > 2200) {
        buffer = "";
      }
      lastKeyTs = now;

      if (e.key.length === 1) {
        buffer = (buffer + e.key).slice(-4);
        if (buffer === "2027") {
          buffer = "";
          triggerOverdrive2027();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerOverdrive2027]);

  // 2. Listen for Morse decode & Lamp Test custom events
  useEffect(() => {
    const onDecodeMorse = () => {
      decodeMorseClue();
    };
    const onLampTest = () => {
      triggerLampTest();
    };

    window.addEventListener("matrixfolio:decode-morse", onDecodeMorse);
    window.addEventListener("matrixfolio:lamp-test", onLampTest);
    return () => {
      window.removeEventListener("matrixfolio:decode-morse", onDecodeMorse);
      window.removeEventListener("matrixfolio:lamp-test", onLampTest);
    };
  }, [decodeMorseClue, triggerLampTest]);

  // 3. Print DevTools calling card once & attach `window.matrixfolio` CLI helpers
  useEffect(() => {
    const api: MatrixFolioConsoleApi = {
      morse: () => decodeMorseClue(),
      ignite: () => {
        if (stateRef.current.sfxEnabled) playSfxLaunch();
        window.dispatchEvent(new CustomEvent("matrixfolio:ignite-2027"));
        return "CH.02 FIREWORK LAUNCHED";
      },
      overdrive: () => triggerOverdrive2027(),
      lampTest: () => triggerLampTest(),
      status: () => ({
        edition: stateRef.current.edition,
        theme: stateRef.current.theme,
        signal: stateRef.current.signal,
        snowLevel: stateRef.current.snowLevel,
        viewport: `${window.innerWidth}x${window.innerHeight}`,
      }),
    };

    window.matrixfolio = api;

    // Print styled calling card once per page session
    const flagKey = "__mf_devtools_banner_printed";
    const win = window as unknown as Record<string, boolean>;
    if (!win[flagKey]) {
      win[flagKey] = true;
      console.log(
        "%c MATRIXFOLIO // REV.26 %c ... --- ... ",
        "background:#ff5500;color:#101216;font-weight:700;padding:3px 6px;border-radius:2px 0 0 2px;font-family:monospace",
        "background:#1a1c21;color:#f5b731;font-weight:600;padding:3px 6px;border-radius:0 2px 2px 0;font-family:monospace"
      );
      console.log(
        "%cCurious engineer detected. Try window.matrixfolio.morse(), .overdrive(), .lampTest(), or type '2027' on the page.",
        "color:#8ea2bd;font-family:monospace;font-size:11px"
      );
    }

    return () => {
      delete window.matrixfolio;
    };
  }, [decodeMorseClue, triggerOverdrive2027, triggerLampTest]);

  return null;
}

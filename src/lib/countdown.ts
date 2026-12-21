import { SITE_CONFIG } from "@/config/site";

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  reached: boolean;
  /** Compact 8-char or 10-char readout for 64x16 / 53x7 LED displays */
  ledText64: string;
  ledText53: string;
  hudText: string;
}

const TARGET_MS = new Date(SITE_CONFIG.newYearTargetIso).getTime();

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

export function computeNewYearCountdown(nowMs: number): CountdownParts {
  const diff = Math.max(0, TARGET_MS - nowMs);
  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      reached: true,
      ledText64: "2027 SHIP!",
      ledText53: "2027 OK!",
      hudText: "00D 00:00:00",
    };
  }

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const dd = pad2(days);
  const hh = pad2(hours);
  const mm = pad2(minutes);
  const ss = pad2(seconds);

  return {
    days,
    hours,
    minutes,
    seconds,
    reached: false,
    // 9 chars * 6px - 1 = 53px (centers cleanly inside 64px ribbon with 5.5px bezel margin)
    ledText64: days > 0 ? `${dd}D ${hh}:${mm}` : `${hh}:${mm}:${ss}`,
    // 8 chars * 6px - 1 = 47px (centers cleanly inside 53px matrix)
    ledText53: days > 0 ? `${dd}D${hh}:${mm}` : `${hh}:${mm}:${ss}`,
    hudText: `${dd}D ${hh}:${mm}:${ss}`,
  };
}

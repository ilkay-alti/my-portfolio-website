#!/usr/bin/env node
/**
 * Generates deterministic, realistic 53x7 GitHub telemetry seed data
 * and an exact 371-byte ASCII intensity matrix for future ESP32-S3 HUB75 use.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "public", "data");
const JSON_PATH = path.join(OUT_DIR, "github-telemetry.json");
const MATRIX_PATH = path.join(OUT_DIR, "matrix-53x7.txt");

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

function computeLevel(total) {
  if (total <= 0) return 0;
  if (total <= 2) return 1;
  if (total <= 5) return 2;
  if (total <= 9) return 3;
  return 4;
}

function generateSeed() {
  const rand = mulberry32(20261219);
  const endDate = new Date("2026-12-19T12:00:00Z"); // Saturday (weekday 6)
  const totalDays = 53 * 7; // 371 cells
  const startDate = new Date(endDate);
  startDate.setUTCDate(endDate.getUTCDate() - (totalDays - 1));

  const days = [];
  let totalContributions = 0;
  let totalCommits = 0;
  let totalReviews = 0;
  let totalPRs = 0;
  let activeDays = 0;
  let longestStreak = 0;
  let runningStreak = 0;

  for (let i = 0; i < totalDays; i++) {
    const d = new Date(startDate);
    d.setUTCDate(startDate.getUTCDate() + i);
    const week = Math.floor(i / 7);
    const weekday = i % 7; // 0 = Sun ... 6 = Sat

    // Create realistic sprint waves + periodic shipping bursts + quiet weekends
    const sprintWave = 0.55 + 0.45 * Math.sin(week * 0.42 + 0.8);
    const releaseBurst = week % 9 === 4 || week % 13 === 11 ? 1.45 : 1.0;
    const isWeekend = weekday === 0 || weekday === 6;
    const activeProb = isWeekend ? 0.32 * sprintWave : 0.86 * sprintWave;

    let commits = 0;
    let reviews = 0;
    let prs = 0;

    if (rand() < activeProb) {
      const intensity = rand() * releaseBurst;
      commits = Math.max(1, Math.round(intensity * (isWeekend ? 4 : 9)));
      if (!isWeekend && rand() < 0.42 * releaseBurst) {
        reviews = Math.max(1, Math.round(rand() * 3.5));
      } else if (isWeekend && rand() < 0.12) {
        reviews = 1;
      }
      if (rand() < (isWeekend ? 0.08 : 0.28)) {
        prs = Math.max(1, Math.round(rand() * 2));
      }
    }

    const total = commits + reviews + prs;
    const level = computeLevel(total);

    if (total > 0) {
      activeDays++;
      runningStreak++;
      if (runningStreak > longestStreak) longestStreak = runningStreak;
    } else {
      runningStreak = 0;
    }

    totalContributions += total;
    totalCommits += commits;
    totalReviews += reviews;
    totalPRs += prs;

    days.push({
      date: isoDate(d),
      week,
      weekday,
      commits,
      reviews,
      prs,
      total,
      level,
    });
  }

  // Calculate current streak from end
  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].total > 0) currentStreak++;
    else break;
  }

  // Row-major 53x7 exact 371-byte ASCII string ('0'..'4') for HUB75 / LED matrix
  const matrixChars = new Array(53 * 7).fill("0");
  for (const day of days) {
    matrixChars[day.weekday * 53 + day.week] = String(day.level);
  }
  const matrixPayload = matrixChars.join("");
  if (matrixPayload.length !== 371) {
    throw new Error(`Expected 371 bytes, got ${matrixPayload.length}`);
  }

  const telemetry = {
    schemaVersion: 1,
    source: "seed",
    username: "matrixfolio-dev",
    generatedAt: "2026-12-19T12:00:00.000Z",
    grid: {
      cols: 53,
      rows: 7,
      layout: "row-major-53x7",
    },
    summary: {
      totalContributions,
      totalCommits,
      totalReviews,
      totalPRs,
      activeDays,
      longestStreak,
      currentStreak,
      reviewRatio: Number((totalReviews / Math.max(1, totalContributions)).toFixed(3)),
    },
    pinnedRepos: [
      {
        name: "aegis-agent-router",
        description: "Deterministic multi-model LLM routing proxy with sub-40ms budget guards and OpenTelemetry traces.",
        url: "https://github.com/matrixfolio-dev/aegis-agent-router",
        primaryLanguage: "TypeScript",
        stars: 342,
        forks: 41,
        updatedAt: "2026-12-15T09:12:00Z",
      },
      {
        name: "voxel-grid-telemetry",
        description: "Single-draw-call Three.js InstancedMesh industrial digital twin visualizing 60Hz MQTT sensor arrays.",
        url: "https://github.com/matrixfolio-dev/voxel-grid-telemetry",
        primaryLanguage: "TypeScript",
        stars: 218,
        forks: 29,
        updatedAt: "2026-12-10T16:40:00Z",
      },
      {
        name: "esp32s3-hub75-bridge",
        description: "Zero-allocation ESP32-S3 HUB75 LED matrix telemetry firmware & binary frame encoder over WebSocket.",
        url: "https://github.com/matrixfolio-dev/esp32s3-hub75-bridge",
        primaryLanguage: "C++",
        stars: 184,
        forks: 23,
        updatedAt: "2026-11-28T11:20:00Z",
      },
      {
        name: "forge-bento-commerce",
        description: "Multi-tenant B2B configurator & quoting engine on Next.js App Router, Postgres, and edge caching.",
        url: "https://github.com/matrixfolio-dev/forge-bento-commerce",
        primaryLanguage: "TypeScript",
        stars: 129,
        forks: 17,
        updatedAt: "2026-12-04T14:05:00Z",
      },
    ],
    days,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(JSON_PATH, JSON.stringify(telemetry, null, 2) + "\n", "utf8");
  fs.writeFileSync(MATRIX_PATH, matrixPayload, "ascii");

  console.log(
    `Seeded ${JSON_PATH} (${totalContributions} contribs, ${totalReviews} reviews) and ${MATRIX_PATH} (${Buffer.byteLength(matrixPayload, "ascii")} bytes).`
  );
}

generateSeed();

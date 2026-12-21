import fs from "node:fs";
import path from "node:path";

export interface TelemetryDay {
  date: string;
  week: number; // 0..52
  weekday: number; // 0..6 (Sun..Sat)
  commits: number;
  reviews: number;
  prs: number;
  total: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface PinnedRepo {
  name: string;
  description: string;
  url: string;
  primaryLanguage: string;
  stars: number;
  forks: number;
  updatedAt: string;
}

export interface GitHubTelemetry {
  schemaVersion: number;
  source: "seed" | "github-graphql";
  username: string;
  generatedAt: string;
  grid: {
    cols: number;
    rows: number;
    layout: string;
  };
  summary: {
    totalContributions: number;
    totalCommits: number;
    totalReviews: number;
    totalPRs: number;
    activeDays: number;
    longestStreak: number;
    currentStreak: number;
    reviewRatio: number;
  };
  pinnedRepos: PinnedRepo[];
  days: TelemetryDay[];
}

export function loadTelemetryServer(): GitHubTelemetry {
  const filePath = path.join(process.cwd(), "public", "data", "github-telemetry.json");
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw) as GitHubTelemetry;
}

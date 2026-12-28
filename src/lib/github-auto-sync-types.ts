export type AutoSyncTrigger = "SCHEDULED" | "MANUAL" | "CRON_API" | "WEBHOOK";
export type AutoSyncRunStatus = "OK" | "PARTIAL" | "ERROR";

export interface GitHubAutoSyncConfig {
  enabled: boolean;
  intervalHours: number;
  dailyHourTr: number;
  autoPublishNew: boolean;
  excludeForks: boolean;
  excludeArchived: boolean;
  includePrivate: boolean;
  onlyOwned: boolean;
  minStars: number;
  requiredTopic: string;
  autoCreateMissingTags: boolean;
  fetchReadmeFallback: boolean;
  syncTelemetryToo: boolean;
  syncReleasesToo: boolean;
  ignoredRepos: string[];
  webhookUrl: string;
}

export interface AutoSyncLogEntry {
  id: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  trigger: AutoSyncTrigger;
  status: AutoSyncRunStatus;
  username: string;
  scannedRepos: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  tagsCreatedCount: number;
  releasesSyncedCount?: number;
  telemetrySynced: boolean;
  telemetryNote: string;
  createdProjects: string[];
  errorMessage?: string;
}

export interface GitHubAutoSyncState {
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  lastStatus: AutoSyncRunStatus | null;
  lastTrigger: AutoSyncTrigger | null;
  lastError: string | null;
  runningSince: string | null;
  history: AutoSyncLogEntry[];
}

export const DEFAULT_AUTO_SYNC_CONFIG: GitHubAutoSyncConfig = {
  enabled: true,
  intervalHours: 24,
  dailyHourTr: 4,
  autoPublishNew: true,
  excludeForks: true,
  excludeArchived: true,
  includePrivate: false,
  onlyOwned: true,
  minStars: 0,
  requiredTopic: "",
  autoCreateMissingTags: true,
  fetchReadmeFallback: true,
  syncTelemetryToo: true,
  syncReleasesToo: true,
  ignoredRepos: [],
  webhookUrl: "",
};

export const EMPTY_AUTO_SYNC_STATE: GitHubAutoSyncState = {
  lastRunAt: null,
  lastSuccessAt: null,
  lastStatus: null,
  lastTrigger: null,
  lastError: null,
  runningSince: null,
  history: [],
};

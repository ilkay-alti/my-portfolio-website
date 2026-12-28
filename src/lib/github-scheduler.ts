import {
  getGitHubAutoSyncConfig,
  getGitHubAutoSyncState,
  isSyncDue,
  runGitHubAutoSync,
  type AutoSyncLogEntry,
} from "./github-auto-sync";

const STARTUP_DELAY_MS = 45_000;
const TICK_INTERVAL_MS = 15 * 60 * 1000;

const globalForScheduler = globalThis as unknown as {
  __ilkayAutoSyncSchedulerStarted?: boolean;
};

export function shouldEnableScheduler(): boolean {
  if (process.env.NEXT_PHASE === "phase-production-build") return false;
  if (process.env.DOCKER_BUILD === "1") return false;
  if (process.env.NODE_ENV === "test") return false;
  if (Boolean(process.env.VITEST)) return false;
  if (process.env.GITHUB_AUTO_SYNC_DISABLE === "true") return false;
  return true;
}

export async function tickGitHubAutoSyncScheduler(
  now = new Date()
): Promise<{ ran: boolean; entry?: AutoSyncLogEntry }> {
  const [config, state] = await Promise.all([
    getGitHubAutoSyncConfig(),
    getGitHubAutoSyncState(),
  ]);

  if (!isSyncDue(config, state, now)) {
    return { ran: false };
  }

  const entry = await runGitHubAutoSync({ trigger: "SCHEDULED" });
  return { ran: true, entry };
}

export function startGitHubAutoSyncScheduler(): boolean {
  if (!shouldEnableScheduler()) return false;
  if (globalForScheduler.__ilkayAutoSyncSchedulerStarted) return false;
  globalForScheduler.__ilkayAutoSyncSchedulerStarted = true;

  const runTick = () => {
    void tickGitHubAutoSyncScheduler().catch((err) => {
      console.error("[ILKAY.DEV auto-sync scheduler]", err);
    });
  };

  const startupTimer = setTimeout(runTick, STARTUP_DELAY_MS);
  startupTimer.unref?.();

  const recurringTimer = setInterval(runTick, TICK_INTERVAL_MS);
  recurringTimer.unref?.();

  return true;
}

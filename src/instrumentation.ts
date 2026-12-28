export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startGitHubAutoSyncScheduler } = await import("./lib/github-scheduler");
    startGitHubAutoSyncScheduler();
  }
}

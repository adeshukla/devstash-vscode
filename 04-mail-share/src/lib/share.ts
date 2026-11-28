/** Only local web addresses can be shared: never databases, SSH, or other machines. */
export function isShareableUrl(input: string): boolean {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  const host = url.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".localhost");
}

/** When a share started at `startedAt` must stop. 0 minutes means "never" (shown as a warning in the UI). */
export function autoStopAt(startedAt: Date, minutes: number): Date | undefined {
  if (!Number.isFinite(minutes) || minutes < 0) throw new Error("minutes must be 0 or more");
  if (minutes === 0) return undefined;
  return new Date(startedAt.getTime() + Math.min(minutes, 24 * 60) * 60_000);
}

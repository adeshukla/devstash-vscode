import { createHash } from "node:crypto";
import { open, rm } from "node:fs/promises";
import { isAllowedUrl } from "./manifest";
import { t } from "./i18n";

export interface DownloadOptions {
  sha256: string;
  /** Exact size from the manifest. The download stops as soon as it goes over. */
  sizeBytes: number;
  allowedHosts: readonly string[];
  signal?: AbortSignal;
  onProgress?: (received: number, total: number) => void;
  /** Injected in tests. Defaults to the global fetch. */
  fetch?: typeof fetch;
}

const MAX_REDIRECTS = 5;

/**
 * Downloads `url` to `dest`, checking every redirect hop against the host allowlist, enforcing the
 * size and verifying SHA-256 while streaming. On any failure `dest` is deleted (docs/SECURITY-PLAN.md T3).
 */
export async function downloadVerified(url: string, dest: string, options: DownloadOptions): Promise<void> {
  const doFetch = options.fetch ?? fetch;
  let current = url;
  let res: Response | undefined;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedUrl(current, options.allowedHosts)) throw new Error(t("Download blocked: {0} isn't an allowed host.", hostOf(current)));
    const init: RequestInit = { redirect: "manual" };
    if (options.signal) init.signal = options.signal;
    res = await doFetch(current, init);
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel();
      current = new URL(location, current).toString();
      res = undefined;
      continue;
    }
    break;
  }
  if (!res) throw new Error(t("Download failed: too many redirects."));
  if (res.status !== 200 || !res.body) throw new Error(t("Download failed: the server answered {0}.", res.status));

  const hash = createHash("sha256");
  const file = await open(dest, "w");
  let received = 0;
  try {
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      received += chunk.byteLength;
      if (received > options.sizeBytes) throw new Error(t("Download failed: the file is bigger than expected."));
      hash.update(chunk);
      await file.write(chunk);
      options.onProgress?.(received, options.sizeBytes);
    }
    if (received !== options.sizeBytes) throw new Error(t("Download failed: the file is smaller than expected."));
    if (hash.digest("hex") !== options.sha256) throw new Error(t("Download failed: the checksum doesn't match. The file was deleted."));
  } catch (error) {
    await file.close();
    await rm(dest, { force: true });
    throw error;
  }
  await file.close();
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return t("an invalid address");
  }
}

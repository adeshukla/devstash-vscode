import { randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Platform, RuntimeSpec } from "@devstack/api";
import { downloadVerified, type DownloadOptions } from "./download";
import { extractArchive } from "./extract";
import { t } from "./i18n";
import { fileNameOf, findEntry, type Manifest, type ManifestEntry } from "./manifest";

const READY = ".stackfizz-ready";

export interface RuntimeStoreOptions {
  /** Folder that holds every runtime: <root>/<name>/<version>/ */
  root: string;
  manifest: Manifest;
  platform: Platform | undefined;
  /** Asked before each download. Return false to cancel. */
  consent(entry: ManifestEntry): Promise<boolean>;
  /** Injected in tests. */
  download?: (url: string, dest: string, options: DownloadOptions) => Promise<void>;
}

export class ConsentDeclinedError extends Error {
  constructor(spec: RuntimeSpec) {
    super(t("Download of {0} {1} was cancelled.", spec.name, spec.version));
    this.name = "ConsentDeclinedError";
  }
}

/**
 * Downloads, verifies and unpacks runtimes from the manifest. A runtime counts as installed only
 * when its ready marker holds the manifest's sha256; the marker is written last, so a half-finished
 * install is redone, and so is one whose manifest entry changed (PHP 8.x NTS -> TS in 0.0.4).
 */
export class RuntimeStore {
  private readonly inFlight = new Map<string, Promise<string>>();

  constructor(private readonly options: RuntimeStoreOptions) {}

  ensure(spec: RuntimeSpec, opts: { signal?: AbortSignal; onProgress?: (received: number, total: number) => void } = {}): Promise<string> {
    // Throws before touching the disk when the spec isn't a usable manifest entry.
    const entry = findEntry(this.options.manifest, spec, this.options.platform);
    const key = `${entry.name}@${entry.version}`;
    let job = this.inFlight.get(key);
    if (!job) {
      job = this.install(entry, opts).finally(() => this.inFlight.delete(key));
      this.inFlight.set(key, job);
    }
    return job;
  }

  /** For a single-file runtime (archive "file"): its file name inside the folder ensure() returns. */
  singleFile(spec: RuntimeSpec): string | undefined {
    const entry = findEntry(this.options.manifest, spec, this.options.platform);
    return entry.archive === "file" ? fileNameOf(entry.url) : undefined;
  }

  async installed(): Promise<RuntimeSpec[]> {
    const result: RuntimeSpec[] = [];
    for (const name of await dirs(this.options.root)) {
      for (const version of await dirs(join(this.options.root, name))) {
        if (await exists(join(this.options.root, name, version, READY))) result.push({ name, version });
      }
    }
    return result;
  }

  totalSize(): Promise<number> {
    return sizeOf(this.options.root);
  }

  async removeAll(): Promise<void> {
    if (this.inFlight.size) throw new Error(t("A runtime is downloading. Try again when it's done."));
    await rm(this.options.root, { recursive: true, force: true });
  }

  private async install(entry: ManifestEntry, opts: { signal?: AbortSignal; onProgress?: (r: number, t: number) => void }): Promise<string> {
    const folder = join(this.options.root, entry.name, entry.version);
    const file = entry.archive === "file" ? (fileNameOf(entry.url) ?? "") : "";
    // A single file must be there under its name too (0.0.3 kept cloudflared as cloudflared.exe; redo those).
    const marker = await readFile(join(folder, READY), "utf8").catch(() => "");
    if (marker.trim() === entry.sha256 && (!file || (await exists(join(folder, file))))) return folder;
    if (!(await this.options.consent(entry))) throw new ConsentDeclinedError(entry);

    await mkdir(this.options.root, { recursive: true });
    const archive = join(this.options.root, `.download-${randomBytes(4).toString("hex")}`);
    try {
      const dl: DownloadOptions = { sha256: entry.sha256, sizeBytes: entry.sizeBytes, allowedHosts: this.options.manifest.allowedHosts };
      if (opts.signal) dl.signal = opts.signal;
      if (opts.onProgress) dl.onProgress = opts.onProgress;
      await (this.options.download ?? downloadVerified)(entry.url, archive, dl);
      await mkdir(join(this.options.root, entry.name), { recursive: true });
      await extractArchive(archive, entry.archive, folder, { fileName: file, skip: entry.skip ?? [] });
      await writeFile(join(folder, READY), entry.sha256);
    } finally {
      await rm(archive, { force: true });
    }
    return folder;
  }
}

async function dirs(path: string): Promise<string[]> {
  const entries = await readdir(path, { withFileTypes: true }).catch(() => []);
  return entries.filter((e) => e.isDirectory() && !e.name.includes(".tmp-")).map((e) => e.name);
}

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

/** Total bytes of regular files under `path` (0 if it doesn't exist). Symlinks are not followed. */
export async function sizeOf(path: string): Promise<number> {
  const entries = await readdir(path, { withFileTypes: true }).catch(() => undefined);
  if (!entries) return 0;
  let total = 0;
  for (const e of entries) {
    const p = join(path, e.name);
    if (e.isDirectory()) total += await sizeOf(p);
    else if (e.isFile()) total += (await stat(p)).size;
  }
  return total;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[i]}`;
}

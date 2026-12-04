import { watch, type FSWatcher } from "node:fs";
import { open, stat } from "node:fs/promises";
import { basename, dirname } from "node:path";

/**
 * Follows a log file from its current end and calls `onLine` for every new line. Event-driven
 * (fs.watch on the folder), no polling, so an idle site costs nothing. Handles the file being
 * created later, truncated or rotated.
 */
export class Tail {
  private watcher: FSWatcher | undefined;
  private offset = 0;
  private partial = "";
  private reading = false;
  private again = false;

  constructor(
    private readonly file: string,
    private readonly onLine: (line: string) => void,
  ) {}

  async start(): Promise<void> {
    this.offset = (await stat(this.file).catch(() => undefined))?.size ?? 0;
    const name = basename(this.file);
    this.watcher = watch(dirname(this.file), (_event, changed) => {
      if (!changed || changed === name) void this.read();
    });
    this.watcher.on("error", () => undefined);
  }

  dispose(): void {
    this.watcher?.close();
    this.watcher = undefined;
  }

  private async read(): Promise<void> {
    if (this.reading) {
      this.again = true;
      return;
    }
    this.reading = true;
    try {
      do {
        this.again = false;
        const size = (await stat(this.file).catch(() => undefined))?.size;
        if (size === undefined) continue;
        if (size < this.offset) this.offset = 0; // truncated or rotated
        if (size === this.offset) continue;
        const handle = await open(this.file, "r");
        try {
          const length = Math.min(size - this.offset, 1024 * 1024);
          const buffer = Buffer.alloc(length);
          await handle.read(buffer, 0, length, this.offset);
          this.offset += length;
          const lines = (this.partial + buffer.toString("utf8")).split(/\r?\n/);
          this.partial = lines.pop() ?? "";
          for (const line of lines) if (line) this.onLine(line);
        } finally {
          await handle.close();
        }
      } while (this.again);
    } finally {
      this.reading = false;
    }
  }
}

/** One Caddy access-log JSON line → a short line for this domain, or undefined if it's another site's. */
export function accessLine(json: string, domain: string): string | undefined {
  try {
    const e = JSON.parse(json) as { request?: { host?: string; method?: string; uri?: string }; status?: number; duration?: number };
    const host = (e.request?.host ?? "").toLowerCase().replace(/:\d+$/, "");
    if (host !== domain) return undefined;
    const ms = typeof e.duration === "number" ? ` ${(e.duration * 1000).toFixed(1)} ms` : "";
    return `${e.status ?? "?"} ${e.request?.method ?? ""} ${e.request?.uri ?? ""}${ms}`;
  } catch {
    return undefined;
  }
}

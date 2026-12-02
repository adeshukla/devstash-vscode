/**
 * Per-user font install, planned as data so it can be tested without touching the machine.
 * No admin rights: Windows %LOCALAPPDATA%\Microsoft\Windows\Fonts + an HKCU registry entry,
 * macOS ~/Library/Fonts, Linux ~/.local/share/fonts/stackfizz + fc-cache.
 * The only programs ever run are Windows' own reg.exe and /usr/bin/fc-cache, by absolute path, with
 * shell: false and arguments built from the catalog (suite decision log, 2026-11-30).
 */
import { createHash } from "node:crypto";
import * as path from "node:path";
import { CATALOG, FONT_HOSTS, type PinnedFile } from "./fontCatalog";
import type { FontId } from "./text";

export const REG_KEY = "HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Fonts";
const SAFE_FILE = /^[A-Za-z0-9-]+\.(ttf|txt)$/;
const SAFE_REG = /^[A-Za-z0-9 ]+ \(TrueType\)$/;

export interface Env {
  platform: NodeJS.Platform;
  home: string;
  /** %LOCALAPPDATA% and %SystemRoot% on Windows. */
  localAppData?: string;
  systemRoot?: string;
}

export interface Command {
  file: string;
  args: string[];
}

export interface Plan {
  dir: string;
  downloads: Array<PinnedFile & { dest: string }>;
  commands: Command[];
}

/** Only HTTPS from the allowlisted hosts. */
export function allowedUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && FONT_HOSTS.includes(u.hostname) && !u.username && !u.password && !u.port;
  } catch {
    return false;
  }
}

/** The bytes are exactly the pinned file: same size, same SHA-256. */
export function matches(bytes: Uint8Array, pin: Pick<PinnedFile, "size" | "sha256">): boolean {
  return bytes.byteLength === pin.size && createHash("sha256").update(bytes).digest("hex") === pin.sha256;
}

export function fontDir(env: Env): string {
  if (env.platform === "win32") {
    if (!env.localAppData) throw new Error("LOCALAPPDATA is not set");
    return path.win32.join(env.localAppData, "Microsoft", "Windows", "Fonts");
  }
  if (env.platform === "darwin") return path.posix.join(env.home, "Library", "Fonts");
  return path.posix.join(env.home, ".local", "share", "fonts", "stackfizz");
}

/** Everything an install does, in order. Throws for a font that can't be installed. */
export function planInstall(id: FontId, env: Env): Plan {
  const font = CATALOG[id];
  if (!font) throw new Error(`${id} is not in the install catalog`);
  const dir = fontDir(env);
  const join = env.platform === "win32" ? path.win32.join : path.posix.join;
  const all = [...font.files, font.licence];
  for (const f of all) {
    if (!allowedUrl(f.url)) throw new Error(`Blocked URL: ${f.url}`);
    if (!SAFE_FILE.test(f.file)) throw new Error(`Unsafe file name: ${f.file}`);
    if (!/^[0-9a-f]{64}$/.test(f.sha256) || !(f.size > 0 && f.size < 5_000_000)) throw new Error(`Bad pin for ${f.file}`);
  }
  const downloads = all.map((f) => ({ url: f.url, file: f.file, size: f.size, sha256: f.sha256, dest: join(dir, f.file) }));

  const commands: Command[] = [];
  if (env.platform === "win32") {
    if (!env.systemRoot) throw new Error("SystemRoot is not set");
    const reg = path.win32.join(env.systemRoot, "System32", "reg.exe");
    for (const f of font.files) {
      if (!SAFE_REG.test(f.registryName)) throw new Error(`Unsafe registry name: ${f.registryName}`);
      commands.push({ file: reg, args: ["add", REG_KEY, "/v", f.registryName, "/t", "REG_SZ", "/d", join(dir, f.file), "/f"] });
    }
  } else if (env.platform === "linux") {
    commands.push({ file: "/usr/bin/fc-cache", args: ["-f", dir] });
  }
  return { dir, downloads, commands };
}

/** True when every font file Stackfizz would install for this font is already in the user font folder. */
export function onDisk(id: FontId, env: Env, exists: (path: string) => boolean): boolean {
  if (!CATALOG[id]) return false;
  try {
    return planInstall(id, env).downloads.filter((d) => d.file.endsWith(".ttf")).every((d) => exists(d.dest));
  } catch {
    return false;
  }
}

export function totalSize(id: FontId): number {
  const font = CATALOG[id];
  return font ? [...font.files, font.licence].reduce((n, f) => n + f.size, 0) : 0;
}

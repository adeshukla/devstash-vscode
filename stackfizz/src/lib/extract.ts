import { randomBytes } from "node:crypto";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { promisify } from "node:util";
import { gunzip, inflateRaw } from "node:zlib";
import { resolveInside } from "./safePath";
import { t } from "./i18n";

// Async zlib runs on the thread pool, so a big runtime never blocks the extension host.
const inflateRawAsync = promisify(inflateRaw);
const gunzipAsync = promisify(gunzip);

/**
 * Safe archive extraction for downloaded runtimes (docs/SECURITY-PLAN.md T4). No dependency:
 * we read the formats ourselves so every entry passes our checks before anything is written.
 *  - Only regular files and folders. Symlinks, hardlinks, devices and encrypted entries are refused.
 *  - Every path goes through resolveInside(): no "..", no absolute paths, no drive letters.
 *  - Total unpacked size is capped (zip bombs).
 *  - Extracts into a temp folder next to the target, then renames it into place.
 */

/** "file": the download is not an archive but one file (composer.phar, cloudflared), kept under `fileName`. */
export type ArchiveKind = "zip" | "tar.gz" | "file";

export interface ArchiveEntry {
  name: string;
  dir: boolean;
  executable: boolean;
  data: Buffer;
}

/** Default cap on total unpacked bytes (4 GB). */
export const MAX_UNPACKED_BYTES = 4 * 1024 * 1024 * 1024;

export async function extractArchive(archive: string, kind: ArchiveKind, target: string, maxBytes = MAX_UNPACKED_BYTES, fileName = ""): Promise<void> {
  // ponytail: reads the whole archive into memory; fine for runtimes (< ~200 MB). Stream if that grows.
  const buf = await readFile(archive);
  const entries =
    kind === "zip"
      ? await readZip(buf, maxBytes)
      : kind === "tar.gz"
        ? await readTarGz(buf, maxBytes)
        : [{ name: checkName(fileName), dir: false, executable: true, data: buf }];
  const tmp = `${target}.tmp-${randomBytes(4).toString("hex")}`;
  try {
    await mkdir(tmp, { recursive: true });
    for (const entry of entries) {
      // resolveInside URL-decodes (it's shared with Live Server), so keep a literal "%" literal.
      const path = resolveInside(tmp, entry.name.replace(/%/g, "%25"));
      if (!path) outside(entry.name);
      if (entry.dir) {
        await mkdir(path, { recursive: true });
        continue;
      }
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, entry.data);
      if (entry.executable && process.platform !== "win32") await chmod(path, 0o755);
    }
    await rm(target, { recursive: true, force: true });
    await rename(tmp, target);
  } catch (error) {
    await rm(tmp, { recursive: true, force: true });
    throw error;
  }
}

function fail(message: string): never {
  throw new Error(message);
}

function outside(name: string): never {
  throw new Error(t("\"{0}\" in the archive points outside the install folder.", name));
}

function checkName(raw: string): string {
  const name = raw.replace(/\\/g, "/");
  if (!name || name.includes("\0")) fail(t("The downloaded archive is damaged."));
  // resolveInside() treats "/x" as "x" (right for URLs); an archive with absolute paths is refused outright.
  if (name.startsWith("/") || /^[a-zA-Z]:/.test(name)) outside(name);
  return name;
}

/** Reads a .zip (stored or deflated entries; no zip64, no encryption, no symlinks). */
export async function readZip(buf: Buffer, maxBytes = MAX_UNPACKED_BYTES): Promise<ArchiveEntry[]> {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) fail(t("The downloaded archive is damaged."));
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || p === 0xffffffff) fail(t("The archive uses a format Stackfizz can't unpack."));

  const entries: ArchiveEntry[] = [];
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) fail(t("The downloaded archive is damaged."));
    const madeBy = buf.readUInt16LE(p + 4) >> 8;
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const unixMode = madeBy === 3 ? buf.readUInt32LE(p + 38) >>> 16 : 0;
    const local = buf.readUInt32LE(p + 42);
    const name = checkName(buf.toString("utf8", p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;

    if (flags & 1) fail(t("\"{0}\" in the archive is encrypted.", name));
    const fileType = unixMode & 0o170000;
    if (fileType !== 0 && fileType !== 0o100000 && fileType !== 0o040000) fail(t("\"{0}\" in the archive is a link or special file, which Stackfizz doesn't unpack.", name));
    const dir = name.endsWith("/") || fileType === 0o040000;
    if (dir) {
      entries.push({ name, dir, executable: false, data: Buffer.alloc(0) });
      continue;
    }

    total += size;
    if (total > maxBytes) fail(t("The archive unpacks to more than the size limit."));
    if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) fail(t("The downloaded archive is damaged."));
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    if (start + compSize > buf.length) fail(t("The downloaded archive is damaged."));
    const raw = buf.subarray(start, start + compSize);
    let data: Buffer;
    if (method === 0) data = Buffer.from(raw);
    else if (method === 8) data = await inflateRawAsync(raw, { maxOutputLength: Math.max(size, 1) });
    else fail(t("The archive uses a format Stackfizz can't unpack."));
    if (data.length !== size) fail(t("The downloaded archive is damaged."));
    entries.push({ name, dir: false, executable: (unixMode & 0o111) !== 0, data });
  }
  return entries;
}

/** Reads a .tar.gz (ustar/pax/GNU long names; regular files and folders only). */
export async function readTarGz(gz: Buffer, maxBytes = MAX_UNPACKED_BYTES): Promise<ArchiveEntry[]> {
  const buf = await gunzipAsync(gz, { maxOutputLength: Math.min(maxBytes + 1024 * 1024, 0x7fffffff) });
  const entries: ArchiveEntry[] = [];
  let p = 0;
  let longName: string | undefined;
  let total = 0;
  while (p + 512 <= buf.length) {
    const header = buf.subarray(p, p + 512);
    if (header.every((b) => b === 0)) break;
    const str = (start: number, len: number) => {
      const s = header.subarray(start, start + len);
      const end = s.indexOf(0);
      return s.toString("utf8", 0, end < 0 ? len : end);
    };
    if (header[124]! & 0x80) fail(t("The archive uses a format Stackfizz can't unpack."));
    const size = parseInt(str(124, 12).trim() || "0", 8);
    const mode = parseInt(str(100, 8).trim() || "0", 8);
    const type = String.fromCharCode(header[156]!);
    const prefix = str(257, 6).startsWith("ustar") ? str(345, 155) : "";
    const dataStart = p + 512;
    if (!Number.isFinite(size) || dataStart + size > buf.length) fail(t("The downloaded archive is damaged."));
    const data = buf.subarray(dataStart, dataStart + size);
    p = dataStart + Math.ceil(size / 512) * 512;

    if (type === "L") {
      longName = data.toString("utf8").replace(/\0+$/, "");
      continue;
    }
    if (type === "x") {
      const path = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(data.toString("utf8"));
      if (path) longName = path[1];
      continue;
    }
    if (type === "g") continue;

    const name = checkName(longName ?? (prefix ? `${prefix}/${str(0, 100)}` : str(0, 100)));
    longName = undefined;
    if (type === "5") {
      entries.push({ name, dir: true, executable: false, data: Buffer.alloc(0) });
    } else if (type === "0" || type === "\0" || type === "7") {
      total += size;
      if (total > maxBytes) fail(t("The archive unpacks to more than the size limit."));
      entries.push({ name, dir: false, executable: (mode & 0o111) !== 0, data: Buffer.from(data) });
    } else {
      fail(t("\"{0}\" in the archive is a link or special file, which Stackfizz doesn't unpack.", name));
    }
  }
  return entries;
}

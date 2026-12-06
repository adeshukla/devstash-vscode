import { randomBytes } from "node:crypto";
import { createWriteStream } from "node:fs";
import { chmod, copyFile, mkdir, open, readFile, rename, rm, writeFile, type FileHandle } from "node:fs/promises";
import { dirname } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { createInflateRaw, gunzip } from "node:zlib";
import { resolveInside } from "./safePath";
import { t } from "./i18n";

// Async zlib runs on the thread pool, so a big runtime never blocks the extension host.
const gunzipAsync = promisify(gunzip);

/**
 * Safe archive extraction for downloaded runtimes (docs/SECURITY-PLAN.md T4). No dependency:
 * we read the formats ourselves so every entry passes our checks before anything is written.
 *  - Only regular files and folders. Symlinks, hardlinks, devices and encrypted entries are refused.
 *  - Every path goes through resolveInside(): no "..", no absolute paths, no drive letters.
 *  - Total unpacked size is capped (zip bombs), and no zip entry may inflate past its declared size.
 *  - Zip entries are streamed to disk one at a time, so memory stays flat for large runtimes (MySQL).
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

/** A zip entry from the central directory: where its bytes are, not the bytes themselves. */
export interface ZipEntry {
  name: string;
  dir: boolean;
  executable: boolean;
  method: number;
  compSize: number;
  size: number;
  local: number;
}

export interface ExtractOptions {
  /** Cap on total unpacked bytes. Default MAX_UNPACKED_BYTES. */
  maxBytes?: number;
  /** For kind "file": the name to keep the download under. */
  fileName?: string;
  /** Glob patterns ("**", "*", "?") matched against each file's path in the archive; matches are not written. */
  skip?: readonly string[];
}

/** Default cap on total unpacked bytes (4 GB). */
export const MAX_UNPACKED_BYTES = 4 * 1024 * 1024 * 1024;

export async function extractArchive(archive: string, kind: ArchiveKind, target: string, options: ExtractOptions = {}): Promise<void> {
  const maxBytes = options.maxBytes ?? MAX_UNPACKED_BYTES;
  const skipped = skipMatcher(options.skip ?? []);
  const tmp = `${target}.tmp-${randomBytes(4).toString("hex")}`;
  // resolveInside URL-decodes (it's shared with Live Server), so keep a literal "%" literal.
  const place = async (name: string, dir: boolean): Promise<string> => {
    const path = resolveInside(tmp, name.replace(/%/g, "%25"));
    if (!path) outside(name);
    await mkdir(dir ? path : dirname(path), { recursive: true });
    return path;
  };
  try {
    await mkdir(tmp, { recursive: true });
    if (kind === "file") {
      await copyFile(archive, await place(checkName(options.fileName ?? ""), false));
    } else if (kind === "zip") {
      const fh = await open(archive, "r");
      try {
        for (const entry of await listZip(fh, maxBytes, skipped)) {
          const path = await place(entry.name, entry.dir);
          if (entry.dir) continue;
          await writeZipEntry(fh, entry, path);
          if (entry.executable && process.platform !== "win32") await chmod(path, 0o755);
        }
      } finally {
        await fh.close();
      }
    } else {
      // ponytail: tar.gz stays in memory; only small runtimes (cloudflared on macOS) use it. Stream if one grows.
      for (const entry of await readTarGz(await readFile(archive), maxBytes)) {
        if (!entry.dir && skipped(entry.name)) continue;
        const path = await place(entry.name, entry.dir);
        if (entry.dir) continue;
        await writeFile(path, entry.data);
        if (entry.executable && process.platform !== "win32") await chmod(path, 0o755);
      }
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

function damaged(): never {
  fail(t("The downloaded archive is damaged."));
}

function outside(name: string): never {
  throw new Error(t("\"{0}\" in the archive points outside the install folder.", name));
}

function checkName(raw: string): string {
  const name = raw.replace(/\\/g, "/");
  if (!name || name.includes("\0")) damaged();
  // resolveInside() treats "/x" as "x" (right for URLs); an archive with absolute paths is refused outright.
  if (name.startsWith("/") || /^[a-zA-Z]:/.test(name)) outside(name);
  return name;
}

/** "**" spans folders, "*" and "?" stay inside one path segment. */
export function skipMatcher(patterns: readonly string[]): (name: string) => boolean {
  if (!patterns.length) return () => false;
  const regexes = patterns.map((p) => {
    let src = "";
    for (let i = 0; i < p.length; i++) {
      const c = p[i]!;
      if (c === "*" && p[i + 1] === "*") {
        const slash = p[i + 2] === "/";
        src += slash ? "(?:.*/)?" : ".*";
        i += slash ? 2 : 1;
      } else if (c === "*") src += "[^/]*";
      else if (c === "?") src += "[^/]";
      else src += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
    return new RegExp(`^${src}$`);
  });
  return (name) => regexes.some((r) => r.test(name));
}

async function readAt(fh: FileHandle, position: number, length: number): Promise<Buffer> {
  const buf = Buffer.alloc(length);
  const { bytesRead } = await fh.read(buf, 0, length, position);
  if (bytesRead !== length) damaged();
  return buf;
}

/**
 * Reads a .zip's central directory (stored or deflated entries; no zip64, no encryption, no symlinks)
 * and checks every entry before anything is written. Only the directory is held in memory.
 */
export async function listZip(fh: FileHandle, maxBytes = MAX_UNPACKED_BYTES, skipped: (name: string) => boolean = () => false): Promise<ZipEntry[]> {
  const fileSize = (await fh.stat()).size;
  if (fileSize < 22) damaged();
  const tailLen = Math.min(fileSize, 22 + 0xffff);
  const tail = await readAt(fh, fileSize - tailLen, tailLen);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tail.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) damaged();
  const count = tail.readUInt16LE(eocd + 10);
  const cdSize = tail.readUInt32LE(eocd + 12);
  const cdOffset = tail.readUInt32LE(eocd + 16);
  if (count === 0xffff || cdOffset === 0xffffffff || cdSize === 0xffffffff) fail(t("The archive uses a format Stackfizz can't unpack."));
  if (cdOffset + cdSize > fileSize) damaged();
  const buf = await readAt(fh, cdOffset, cdSize);

  const entries: ZipEntry[] = [];
  let total = 0;
  let p = 0;
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) damaged();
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
    if (p + 46 + nameLen > buf.length) damaged();
    const name = checkName(buf.toString("utf8", p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;

    if (flags & 1) fail(t("\"{0}\" in the archive is encrypted.", name));
    const fileType = unixMode & 0o170000;
    if (fileType !== 0 && fileType !== 0o100000 && fileType !== 0o040000) fail(t("\"{0}\" in the archive is a link or special file, which Stackfizz doesn't unpack.", name));
    const dir = name.endsWith("/") || fileType === 0o040000;
    if (dir) {
      entries.push({ name, dir, executable: false, method: 0, compSize: 0, size: 0, local: 0 });
      continue;
    }
    if (method !== 0 && method !== 8) fail(t("The archive uses a format Stackfizz can't unpack."));
    if (compSize === 0xffffffff || size === 0xffffffff) fail(t("The archive uses a format Stackfizz can't unpack."));
    if (skipped(name)) continue;
    total += size;
    if (total > maxBytes) fail(t("The archive unpacks to more than the size limit."));
    entries.push({ name, dir: false, executable: (unixMode & 0o111) !== 0, method, compSize, size, local });
  }
  return entries;
}

/**
 * Reads a byte range in chunks. Not fh.createReadStream(): each call leaves a "close" listener on the
 * shared handle, so Node warns about a leak after ten files.
 */
async function* readRange(fh: FileHandle, start: number, length: number): AsyncGenerator<Buffer> {
  for (let done = 0; done < length; ) {
    const chunk = await readAt(fh, start + done, Math.min(length - done, 256 * 1024));
    done += chunk.length;
    yield chunk;
  }
}

/** Streams one entry to `path`, failing if it inflates to anything but its declared size. */
async function writeZipEntry(fh: FileHandle, entry: ZipEntry, path: string): Promise<void> {
  const header = await readAt(fh, entry.local, 30);
  if (header.readUInt32LE(0) !== 0x04034b50) damaged();
  const start = entry.local + 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
  if (start + entry.compSize > (await fh.stat()).size) damaged();
  if (entry.compSize === 0) {
    if (entry.size !== 0) damaged();
    await writeFile(path, "");
    return;
  }
  let written = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _enc, done) {
      written += chunk.length;
      done(written > entry.size ? new Error(t("The downloaded archive is damaged.")) : null, chunk);
    },
  });
  const source = readRange(fh, start, entry.compSize);
  const out = createWriteStream(path);
  try {
    if (entry.method === 8) await pipeline(source, createInflateRaw(), limit, out);
    else await pipeline(source, limit, out);
  } catch (error) {
    // zlib's own errors ("invalid block type") mean the same thing to the user.
    if (error instanceof Error && error.message === t("The downloaded archive is damaged.")) throw error;
    damaged();
  }
  if (written !== entry.size) damaged();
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
    if (!Number.isFinite(size) || dataStart + size > buf.length) damaged();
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

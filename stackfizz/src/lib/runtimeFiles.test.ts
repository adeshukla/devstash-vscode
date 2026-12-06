import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, open, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateRawSync, gzipSync } from "node:zlib";
import { downloadVerified } from "./download";
import { extractArchive, listZip, readTarGz, skipMatcher } from "./extract";
import { currentPlatform, fileNameOf, findEntry, isAllowedUrl, parseManifest, type Manifest } from "./manifest";

// ---------------------------------------------------------------------------
// Test archive builders
// ---------------------------------------------------------------------------

interface ZipItem {
  name: string;
  data?: string;
  deflate?: boolean;
  unixMode?: number;
  encrypted?: boolean;
}

function makeZip(items: ZipItem[]): Buffer {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const item of items) {
    const name = Buffer.from(item.name);
    const raw = Buffer.from(item.data ?? "");
    const body = item.deflate ? deflateRawSync(raw) : raw;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(item.encrypted ? 1 : 0, 6);
    local.writeUInt16LE(item.deflate ? 8 : 0, 8);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    locals.push(local, name, body);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(item.unixMode === undefined ? 20 : (3 << 8) | 20, 4);
    cd.writeUInt16LE(item.encrypted ? 1 : 0, 8);
    cd.writeUInt16LE(item.deflate ? 8 : 0, 10);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(name.length, 28);
    cd.writeUInt32LE(((item.unixMode ?? 0) << 16) >>> 0, 38);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, name);
    offset += 30 + name.length + body.length;
  }
  const cdBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(items.length, 8);
  eocd.writeUInt16LE(items.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

function tarHeader(name: string, type: string, size: number, mode = 0o644): Buffer {
  const h = Buffer.alloc(512);
  h.write(name, 0, 100);
  h.write(mode.toString(8).padStart(7, "0"), 100);
  h.write(size.toString(8).padStart(11, "0"), 124);
  h.write(type, 156);
  h.write("ustar", 257);
  return h;
}

function makeTarGz(items: Array<{ name: string; type?: string; data?: string; mode?: number }>): Buffer {
  const parts: Buffer[] = [];
  for (const item of items) {
    const data = Buffer.from(item.data ?? "");
    parts.push(tarHeader(item.name, item.type ?? "0", data.length, item.mode), data, Buffer.alloc((512 - (data.length % 512)) % 512));
  }
  parts.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(parts));
}

// ---------------------------------------------------------------------------

const manifest: Manifest = parseManifest({
  manifestVersion: 1,
  allowedHosts: ["github.com", "objects.githubusercontent.com"],
  runtimes: [
    {
      name: "tool",
      version: "1.0.0",
      platform: "linux-x64",
      url: "https://github.com/o/r/releases/download/v1/tool.zip",
      sha256: "a".repeat(64),
      sizeBytes: 10,
      archive: "zip",
      license: "MIT",
      licenseUrl: "https://opensource.org/license/mit",
    },
    {
      name: "evil",
      version: "1.0.0",
      platform: "linux-x64",
      url: "http://github.com/x.zip",
      sha256: "a".repeat(64),
      sizeBytes: 10,
      archive: "zip",
      license: "MIT",
      licenseUrl: "https://x",
    },
  ],
});

describe("manifest", () => {
  it("parses the shipped manifest", async () => {
    const json: unknown = JSON.parse(await readFile(join(__dirname, "../../runtimes/manifest.json"), "utf8"));
    expect(parseManifest(json).manifestVersion).toBe(1);
  });

  it("rejects unknown keys and bad names", () => {
    expect(() => parseManifest({ manifestVersion: 1, allowedHosts: [], runtimes: [], extra: 1 })).toThrow();
    expect(() =>
      parseManifest({ manifestVersion: 1, allowedHosts: [], runtimes: [{ ...manifest.runtimes[0], name: "../x" }] }),
    ).toThrow();
  });

  it("accepts an optional skip list of non-empty globs", () => {
    const entry = { ...manifest.runtimes[0], skip: ["**/*.pdb"] };
    expect(parseManifest({ manifestVersion: 1, allowedHosts: [], runtimes: [entry] }).runtimes[0]!.skip).toEqual(["**/*.pdb"]);
    expect(() => parseManifest({ manifestVersion: 1, allowedHosts: [], runtimes: [{ ...entry, skip: [""] }] })).toThrow();
  });

  it("allows only HTTPS on listed hosts", () => {
    const hosts = ["github.com"];
    expect(isAllowedUrl("https://github.com/a", hosts)).toBe(true);
    expect(isAllowedUrl("http://github.com/a", hosts)).toBe(false);
    expect(isAllowedUrl("https://evil.com/a", hosts)).toBe(false);
    expect(isAllowedUrl("https://github.com.evil.com/a", hosts)).toBe(false);
    expect(isAllowedUrl("https://user@github.com/a", hosts)).toBe(false);
    expect(isAllowedUrl("https://github.com:8443/a", hosts)).toBe(false);
    expect(isAllowedUrl("not a url", hosts)).toBe(false);
  });

  it("finds entries and refuses unsafe ones", () => {
    expect(findEntry(manifest, { name: "tool", version: "1.0.0" }, "linux-x64").archive).toBe("zip");
    expect(() => findEntry(manifest, { name: "tool", version: "1.0.0" }, "win32-x64")).toThrow(/isn't in/);
    expect(() => findEntry(manifest, { name: "tool", version: "2" }, "linux-x64")).toThrow(/isn't in/);
    expect(() => findEntry(manifest, { name: "evil", version: "1.0.0" }, "linux-x64")).toThrow(/host/);
    expect(() => findEntry(manifest, { name: "tool", version: "1.0.0" }, undefined)).toThrow(/isn't available/);
  });

  it("takes a single-file download's name from a plain last URL segment only", () => {
    expect(fileNameOf("https://getcomposer.org/download/2.11.3/composer.phar")).toBe("composer.phar");
    for (const url of ["https://h/", "https://h/a/..", "https://h/%2e%2e", "https://h/.hidden", "https://h/a%5Cb.phar"]) expect(fileNameOf(url), url).toBeUndefined();
  });

  it("maps the current platform", () => {
    expect(currentPlatform("win32", "x64")).toBe("win32-x64");
    expect(currentPlatform("freebsd", "x64")).toBeUndefined();
  });
});

describe("downloadVerified", () => {
  const body = Buffer.from("0123456789");
  const sha256 = createHash("sha256").update(body).digest("hex");
  const hosts = ["github.com", "objects.githubusercontent.com"];

  function fakeFetch(routes: Record<string, () => Response>): typeof fetch {
    return (async (input: string | URL | Request) => {
      const route = routes[String(input)];
      if (!route) return new Response("not found", { status: 404 });
      return route();
    }) as typeof fetch;
  }

  async function withDest(fn: (dest: string) => Promise<void>): Promise<void> {
    const dir = await mkdtemp(join(tmpdir(), "stackfizz-dl-"));
    try {
      await fn(join(dir, "file.bin"));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  it("follows allowed redirects and verifies the checksum", async () => {
    await withDest(async (dest) => {
      const seen: number[] = [];
      await downloadVerified("https://github.com/a", dest, {
        sha256,
        sizeBytes: 10,
        allowedHosts: hosts,
        onProgress: (n) => seen.push(n),
        fetch: fakeFetch({
          "https://github.com/a": () => new Response(null, { status: 302, headers: { location: "https://objects.githubusercontent.com/b" } }),
          "https://objects.githubusercontent.com/b": () => new Response(body),
        }),
      });
      expect(await readFile(dest, "utf8")).toBe("0123456789");
      expect(seen.at(-1)).toBe(10);
    });
  });

  it("blocks redirects to other hosts", async () => {
    await withDest(async (dest) => {
      const f = fakeFetch({ "https://github.com/a": () => new Response(null, { status: 302, headers: { location: "https://evil.com/x" } }) });
      await expect(downloadVerified("https://github.com/a", dest, { sha256, sizeBytes: 10, allowedHosts: hosts, fetch: f })).rejects.toThrow(
        /evil.com/,
      );
    });
  });

  it("deletes the file when the checksum or size is wrong", async () => {
    await withDest(async (dest) => {
      const f = fakeFetch({ "https://github.com/a": () => new Response(body) });
      await expect(
        downloadVerified("https://github.com/a", dest, { sha256: "b".repeat(64), sizeBytes: 10, allowedHosts: hosts, fetch: f }),
      ).rejects.toThrow(/checksum/);
      expect(existsSync(dest)).toBe(false);
      await expect(downloadVerified("https://github.com/a", dest, { sha256, sizeBytes: 5, allowedHosts: hosts, fetch: f })).rejects.toThrow(
        /bigger/,
      );
      expect(existsSync(dest)).toBe(false);
    });
  });

  it("refuses non-200 answers", async () => {
    await withDest(async (dest) => {
      const f = fakeFetch({});
      await expect(downloadVerified("https://github.com/a", dest, { sha256, sizeBytes: 10, allowedHosts: hosts, fetch: f })).rejects.toThrow(
        /404/,
      );
    });
  });
});

/** Writes `zip` to a temp file and lists it through a real file handle, as extractArchive does. */
async function listZipBuffer(zip: Buffer, maxBytes?: number, skip: string[] = []) {
  const dir = await mkdtemp(join(tmpdir(), "stackfizz-z-"));
  const file = join(dir, "a.zip");
  await writeFile(file, zip);
  const fh = await open(file, "r");
  try {
    return await listZip(fh, maxBytes, skipMatcher(skip));
  } finally {
    await fh.close();
    await rm(dir, { recursive: true, force: true });
  }
}

describe("zip reader", () => {
  it("lists stored and deflated files, folders and exec bits, and streams them to disk", async () => {
    const zip = makeZip([
      { name: "bin/", unixMode: 0o040755 },
      { name: "bin/tool", data: "run", unixMode: 0o100755 },
      { name: "README.txt", data: "hello ".repeat(100), deflate: true },
      { name: "empty.txt" },
    ]);
    const entries = await listZipBuffer(zip);
    expect(entries.map((e) => [e.name, e.dir, e.executable])).toEqual([
      ["bin/", true, false],
      ["bin/tool", false, true],
      ["README.txt", false, false],
      ["empty.txt", false, false],
    ]);
    const dir = await mkdtemp(join(tmpdir(), "stackfizz-x-"));
    try {
      await writeFile(join(dir, "a.zip"), zip);
      await extractArchive(join(dir, "a.zip"), "zip", join(dir, "out"));
      expect(await readFile(join(dir, "out", "README.txt"), "utf8")).toBe("hello ".repeat(100));
      expect(await readFile(join(dir, "out", "bin", "tool"), "utf8")).toBe("run");
      expect(await readFile(join(dir, "out", "empty.txt"), "utf8")).toBe("");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("refuses symlinks, encrypted entries and zip bombs", async () => {
    await expect(listZipBuffer(makeZip([{ name: "link", data: "/etc/passwd", unixMode: 0o120777 }]))).rejects.toThrow(/link/);
    await expect(listZipBuffer(makeZip([{ name: "secret", data: "x", encrypted: true }]))).rejects.toThrow(/encrypted/);
    await expect(listZipBuffer(makeZip([{ name: "big", data: "x".repeat(100), deflate: true }]), 50)).rejects.toThrow(/size limit/);
    await expect(listZipBuffer(Buffer.from("not a zip at all, definitely not"))).rejects.toThrow(/damaged/);
    // Skipped files don't count toward the limit.
    await expect(listZipBuffer(makeZip([{ name: "x.pdb", data: "x".repeat(100) }]), 50, ["**/*.pdb"])).resolves.toEqual([]);
  });

  it("refuses an entry that inflates past its declared size, and leaves nothing behind", async () => {
    // Declare 10 bytes in both headers, but the deflated body holds 10 000.
    const zip = makeZip([{ name: "bomb.bin", data: "x".repeat(10_000), deflate: true }]);
    const cd = zip.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    zip.writeUInt32LE(10, 22);
    zip.writeUInt32LE(10, cd + 24);
    const dir = await mkdtemp(join(tmpdir(), "stackfizz-x-"));
    try {
      await writeFile(join(dir, "b.zip"), zip);
      await expect(extractArchive(join(dir, "b.zip"), "zip", join(dir, "out"))).rejects.toThrow(/damaged/);
      expect(await readdir(dir)).toEqual(["b.zip"]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("unpacks many files, and one larger than a read chunk, without a listener-leak warning", async () => {
    const dir = await mkdtemp(join(tmpdir(), "stackfizz-x-"));
    const warnings: Error[] = [];
    const onWarning = (w: Error) => warnings.push(w);
    process.on("warning", onWarning);
    try {
      const big = "0123456789".repeat(70_000);
      const small = Array.from({ length: 20 }, (_, i) => ({ name: `f${i}.txt`, data: `file ${i}`, deflate: i % 2 === 0 }));
      await writeFile(join(dir, "m.zip"), makeZip([...small, { name: "big.txt", data: big }]));
      await extractArchive(join(dir, "m.zip"), "zip", join(dir, "out"));
      await new Promise((resolve) => setImmediate(resolve));
      expect(await readdir(join(dir, "out"))).toHaveLength(21);
      expect((await readFile(join(dir, "out", "big.txt"), "utf8")) === big).toBe(true);
      expect(warnings.filter((w) => w.name === "MaxListenersExceededWarning")).toEqual([]);
    } finally {
      process.off("warning", onWarning);
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("skips files matching the manifest's skip globs", async () => {
    const zip = makeZip([
      { name: "mysql/bin/mysqld.exe", data: "M" },
      { name: "mysql/bin/mysqld.pdb", data: "D" },
      { name: "mysql/lib/plugin/x-debug.dll", data: "D" },
      { name: "mysql/lib/plugin/x.dll", data: "P" },
      { name: "mysql/lib/mysqlclient.lib", data: "L" },
    ]);
    const dir = await mkdtemp(join(tmpdir(), "stackfizz-x-"));
    try {
      await writeFile(join(dir, "m.zip"), zip);
      await extractArchive(join(dir, "m.zip"), "zip", join(dir, "out"), { skip: ["**/*.pdb", "**/*-debug.dll", "*/lib/*.lib"] });
      expect((await readdir(join(dir, "out", "mysql", "bin"))).sort()).toEqual(["mysqld.exe"]);
      expect(await readdir(join(dir, "out", "mysql", "lib", "plugin"))).toEqual(["x.dll"]);
      expect(existsSync(join(dir, "out", "mysql", "lib", "mysqlclient.lib"))).toBe(false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("matches globs per path segment", () => {
    const m = skipMatcher(["**/*.pdb", "lib/*.lib", "a?.txt"]);
    expect(m("x.pdb")).toBe(true);
    expect(m("a/b/c.pdb")).toBe(true);
    expect(m("a/b/c.pdbx")).toBe(false);
    expect(m("lib/x.lib")).toBe(true);
    expect(m("top/lib/x.lib")).toBe(false);
    expect(m("lib/sub/x.lib")).toBe(false);
    expect(m("ab.txt")).toBe(true);
    expect(m("a/.txt")).toBe(false);
    expect(skipMatcher([])("anything")).toBe(false);
  });
});

describe("tar.gz reader", () => {
  it("reads files, folders, exec bits and GNU long names", async () => {
    const long = "a/".repeat(60) + "file.txt";
    const entries = await readTarGz(
      makeTarGz([
        { name: "pkg/", type: "5" },
        { name: "pkg/run", data: "#!/bin/sh", mode: 0o755 },
        { name: "././@LongLink", type: "L", data: long + "\0" },
        { name: "ignored", data: "deep" },
      ]),
    );
    expect(entries.map((e) => [e.name, e.dir, e.executable])).toEqual([
      ["pkg/", true, false],
      ["pkg/run", false, true],
      [long, false, false],
    ]);
  });

  it("refuses symlinks and hardlinks", async () => {
    await expect(readTarGz(makeTarGz([{ name: "l", type: "2" }]))).rejects.toThrow(/link/);
    await expect(readTarGz(makeTarGz([{ name: "h", type: "1" }]))).rejects.toThrow(/link/);
  });
});

describe("extractArchive", () => {
  it("extracts into the target and refuses traversal without leaving files behind", async () => {
    const dir = await mkdtemp(join(tmpdir(), "stackfizz-x-"));
    try {
      const good = join(dir, "good.zip");
      await writeFile(good, makeZip([{ name: "sub/a.txt", data: "A" }, { name: "100%.txt", data: "P" }]));
      await extractArchive(good, "zip", join(dir, "out"));
      expect(await readFile(join(dir, "out", "sub", "a.txt"), "utf8")).toBe("A");
      expect(await readFile(join(dir, "out", "100%.txt"), "utf8")).toBe("P");

      for (const name of ["../escape.txt", "/abs.txt", "C:/win.txt", "a/../../escape.txt", "..\\escape.txt"]) {
        const bad = join(dir, "bad.zip");
        await writeFile(bad, makeZip([{ name, data: "X" }]));
        await expect(extractArchive(bad, "zip", join(dir, "out2"))).rejects.toThrow(/outside/);
      }
      expect(existsSync(join(dir, "escape.txt"))).toBe(false);
      expect(existsSync(join(dir, "out2"))).toBe(false);
      expect((await readdir(dir)).filter((n) => n.includes(".tmp-"))).toEqual([]);

      const tgz = join(dir, "t.tar.gz");
      await writeFile(tgz, makeTarGz([{ name: "x/y.txt", data: "Y" }]));
      await extractArchive(tgz, "tar.gz", join(dir, "out"));
      expect((await stat(join(dir, "out", "x", "y.txt"))).size).toBe(1);
      expect(existsSync(join(dir, "out", "sub"))).toBe(false); // target replaced, not merged

      // A single-file download (composer.phar, cloudflared) is kept as-is under its own name.
      const phar = join(dir, ".download-1");
      await writeFile(phar, "PHAR");
      await extractArchive(phar, "file", join(dir, "c"), { fileName: "composer.phar" });
      expect(await readFile(join(dir, "c", "composer.phar"), "utf8")).toBe("PHAR");
      expect(await readdir(join(dir, "c"))).toEqual(["composer.phar"]);
      await expect(extractArchive(phar, "file", join(dir, "c2"), { fileName: "../x.phar" })).rejects.toThrow(/outside/);
      await expect(extractArchive(phar, "file", join(dir, "c3"))).rejects.toThrow();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

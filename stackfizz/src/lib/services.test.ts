import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { checkConflicts, checkDisk, checkPorts, checkSyncedFolder, checkTrust, diskFree, runDoctor } from "./doctor";
import { parseManifest } from "./manifest";
import { findOrphans, isAlive, PidStore } from "./pidFiles";
import { processName } from "./portOwner";
import { ConsentDeclinedError, formatBytes, RuntimeStore } from "./runtimes";

async function tempDir(): Promise<string> {
  return mkdtemp(join(tmpdir(), "stackfizz-svc-"));
}

/** One-file zip: tool/hello.txt = "hi". */
function tinyZip(): Buffer {
  const name = Buffer.from("tool/hello.txt");
  const raw = Buffer.from("hi");
  const body = deflateRawSync(raw);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(body.length, 18);
  local.writeUInt32LE(raw.length, 22);
  local.writeUInt16LE(name.length, 26);
  const cd = Buffer.alloc(46);
  cd.writeUInt32LE(0x02014b50, 0);
  cd.writeUInt16LE(8, 10);
  cd.writeUInt32LE(body.length, 20);
  cd.writeUInt32LE(raw.length, 24);
  cd.writeUInt16LE(name.length, 28);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(46 + name.length, 12);
  eocd.writeUInt32LE(30 + name.length + body.length, 16);
  return Buffer.concat([local, name, body, cd, name, eocd]);
}

const manifest = parseManifest({
  manifestVersion: 1,
  allowedHosts: ["github.com"],
  runtimes: [
    {
      name: "tool",
      version: "1.0.0",
      platform: "linux-x64",
      url: "https://github.com/o/r/tool.zip",
      sha256: "c".repeat(64),
      sizeBytes: 100,
      archive: "zip",
      license: "MIT",
      licenseUrl: "https://opensource.org/license/mit",
    },
  ],
});

describe("RuntimeStore", () => {
  it("asks once, installs, reuses, sizes and removes", async () => {
    const root = join(await tempDir(), "runtimes");
    let asked = 0;
    let downloads = 0;
    const store = new RuntimeStore({
      root,
      manifest,
      platform: "linux-x64",
      consent: async () => (asked++, true),
      download: async (_url, dest) => {
        downloads++;
        await writeFile(dest, tinyZip());
      },
    });
    const spec = { name: "tool", version: "1.0.0" };
    const [a, b] = await Promise.all([store.ensure(spec), store.ensure(spec)]);
    expect(a).toBe(b);
    expect(downloads).toBe(1);
    expect(await readFile(join(a, "tool", "hello.txt"), "utf8")).toBe("hi");
    expect(await store.ensure(spec)).toBe(a);
    expect(downloads).toBe(1);
    expect(asked).toBe(1);
    expect(await store.installed()).toEqual([spec]);
    expect(await store.totalSize()).toBeGreaterThan(0);
    await store.removeAll();
    expect(existsSync(root)).toBe(false);
    expect(await store.installed()).toEqual([]);
  });

  it("stops when consent is declined or the spec isn't in the manifest", async () => {
    const root = join(await tempDir(), "runtimes");
    const store = new RuntimeStore({ root, manifest, platform: "linux-x64", consent: async () => false, download: async () => {} });
    await expect(store.ensure({ name: "tool", version: "1.0.0" })).rejects.toBeInstanceOf(ConsentDeclinedError);
    expect(() => store.ensure({ name: "../../etc", version: "1" })).toThrow(/isn't in/);
    expect(await store.installed()).toEqual([]);
  });

  it("leaves no install behind when the download fails", async () => {
    const root = join(await tempDir(), "runtimes");
    const store = new RuntimeStore({
      root,
      manifest,
      platform: "linux-x64",
      consent: async () => true,
      download: async () => {
        throw new Error("checksum doesn't match");
      },
    });
    await expect(store.ensure({ name: "tool", version: "1.0.0" })).rejects.toThrow(/checksum/);
    expect(await store.installed()).toEqual([]);
    expect(await store.totalSize()).toBe(0);
  });

  it("keeps a single-file runtime under its URL name and redoes a 0.0.3 install that used another name", async () => {
    const root = join(await tempDir(), "runtimes");
    const single = parseManifest({
      manifestVersion: 1,
      allowedHosts: ["github.com"],
      runtimes: [{ ...manifest.runtimes[0]!, name: "cloudflared", url: "https://github.com/o/r/cloudflared-linux-amd64", archive: "file" }],
    });
    // What Core 0.0.3 left behind: the right folder and ready marker, but the program as "cloudflared".
    const folder = join(root, "cloudflared", "1.0.0");
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, "cloudflared"), "old");
    await writeFile(join(folder, ".stackfizz-ready"), "x");
    let downloads = 0;
    const store = new RuntimeStore({
      root,
      manifest: single,
      platform: "linux-x64",
      consent: async () => true,
      download: async (_url, dest) => {
        downloads++;
        await writeFile(dest, "new");
      },
    });
    const spec = { name: "cloudflared", version: "1.0.0" };
    expect(store.singleFile(spec)).toBe("cloudflared-linux-amd64");
    expect(await store.ensure(spec)).toBe(folder);
    expect(await readFile(join(folder, "cloudflared-linux-amd64"), "utf8")).toBe("new");
    await store.ensure(spec);
    expect(downloads).toBe(1);
  });

  it("reinstalls when the manifest's sha256 changes for the same name and version (PHP NTS -> TS)", async () => {
    const root = join(await tempDir(), "runtimes");
    let downloads = 0;
    const make = (m: typeof manifest) =>
      new RuntimeStore({
        root,
        manifest: m,
        platform: "linux-x64",
        consent: async () => true,
        download: async (_url, dest) => {
          downloads++;
          await writeFile(dest, tinyZip());
        },
      });
    const spec = { name: "tool", version: "1.0.0" };
    const folder = await make(manifest).ensure(spec);
    const changed = parseManifest({ manifestVersion: 1, allowedHosts: ["github.com"], runtimes: [{ ...manifest.runtimes[0]!, sha256: "d".repeat(64) }] });
    expect(await make(changed).ensure(spec)).toBe(folder);
    expect(downloads).toBe(2);
    expect(await readFile(join(folder, ".stackfizz-ready"), "utf8")).toBe("d".repeat(64));
    await make(changed).ensure(spec);
    expect(downloads).toBe(2);
  });

  it("formats sizes", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(250 * 1024 * 1024)).toBe("250 MB");
  });
});

describe("Doctor", () => {
  it("sorts by severity and turns crashes and hangs into warnings", async () => {
    const findings = await runDoctor(
      [
        { id: "a", label: "A", run: () => [{ id: "a1", severity: "info", title: "i", detail: "" }] },
        { id: "b", label: "B", run: () => [{ id: "b1", severity: "error", title: "e", detail: "" }] },
        {
          id: "c",
          label: "C",
          run: () => {
            throw new Error("boom");
          },
        },
        { id: "d", label: "D", run: () => new Promise(() => {}) },
      ],
      50,
    );
    expect(findings.map((f) => f.id)).toEqual(["b1", "c.failed", "d.failed", "a1"]);
    expect(findings[1]!.detail).toBe("boom");
  });

  it("flags Restricted Mode, synced folders, low disk and conflicting extensions", () => {
    expect(checkTrust(true)).toEqual([]);
    expect(checkTrust(false)[0]!.fix?.commandId).toBe("workbench.trust.manage");

    const env = { OneDrive: "C:\\Users\\me\\OneDrive" };
    expect(checkSyncedFolder("C:\\Users\\me\\OneDrive\\Desktop\\site", env)).toHaveLength(1);
    expect(checkSyncedFolder("C:\\Users\\me\\OneDriveX\\site", env)).toHaveLength(0);
    expect(checkSyncedFolder("/Users/me/Dropbox/site", {})).toHaveLength(1);
    expect(checkSyncedFolder("C:\\dev\\site", env)).toHaveLength(0);

    expect(checkDisk(10 * 1024 ** 3, true)).toEqual([]);
    expect(checkDisk(1 * 1024 ** 3, false)[0]!.severity).toBe("warning");
    const low = checkDisk(0.1 * 1024 ** 3, true)[0]!;
    expect(low.severity).toBe("error");
    expect(low.fix?.commandId).toBe("stackfizz.runtimes.remove");

    expect(checkConflicts(["ritwickdey.LiveServer", "esbenp.prettier-vscode"]).map((f) => f.id)).toEqual(["core.conflict.ritwickdey.liveserver"]);
  });

  it("reports taken ports with their owner", async () => {
    const findings = await checkPorts(
      [
        { port: 80, usage: "web server" },
        { port: 5510, usage: "Live Server" },
      ],
      { isFree: async (p) => p !== 80, whoUses: async () => ({ pid: 4 }) },
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]!.title).toContain("Port 80");
    expect(findings[0]!.detail).toContain("Windows itself");
  });

  it("reads free disk space", async () => {
    expect(await diskFree(tmpdir())).toBeGreaterThan(0);
  });
});

describe("PID files", () => {
  it("writes, lists, removes and drops malformed records", async () => {
    const dir = await tempDir();
    const store = new PidStore(dir);
    await store.write({ serviceId: "databases.mariadb", pid: 1234, processName: "mariadbd", startedAt: "2026-01-01" });
    await store.write({ serviceId: "../evil", pid: 1, startedAt: "x" });
    await writeFile(join(dir, "broken.json"), "{not json");
    await writeFile(join(dir, "web-server.php.json"), JSON.stringify({ serviceId: "other.id", pid: 5, startedAt: "x" }));
    expect((await store.list()).map((r) => r.serviceId)).toEqual(["databases.mariadb"]);
    expect(existsSync(join(dir, "broken.json"))).toBe(false);
    await store.remove("databases.mariadb");
    expect(await store.list()).toEqual([]);
    await rm(dir, { recursive: true, force: true });
  });

  it("only treats alive processes with the same name as orphans", async () => {
    const records = [
      { serviceId: "a", pid: 10, processName: "mariadbd", startedAt: "" },
      { serviceId: "b", pid: 11, processName: "mariadbd", startedAt: "" },
      { serviceId: "c", pid: 12, processName: "php-cgi.exe", startedAt: "" },
      { serviceId: "d", pid: 13, startedAt: "" },
    ];
    const names: Record<number, string> = { 10: "mariadbd", 12: "chrome.exe", 13: "x" };
    const orphans = await findOrphans(records, { isAlive: (pid) => pid !== 11, processName: async (pid) => names[pid] });
    expect(orphans.map((r) => r.serviceId)).toEqual(["a"]);
  });

  it("checks real processes", async () => {
    expect(isAlive(process.pid)).toBe(true);
    expect(isAlive(2 ** 22 + 12345)).toBe(false);
    expect((await processName(process.pid))?.toLowerCase()).toMatch(/node/);
  });
});

describe("dashboard messages", () => {
  it("accepts known messages and drops everything else", async () => {
    const { parseDashboardMessage } = await import("./dashboardMessages");
    expect(parseDashboardMessage({ type: "start", id: "core.live-server" })).toEqual({ type: "start", id: "core.live-server" });
    expect(parseDashboardMessage({ type: "addExtension", id: "webServer" })).toEqual({ type: "addExtension", id: "webServer" });
    expect(parseDashboardMessage({ type: "ready" })).toEqual({ type: "ready" });
    for (const bad of [
      null,
      "start",
      { type: "runCommand", id: "x" },
      { type: "start", id: "../../x" },
      { type: "start", id: "a".repeat(101) },
      { type: "start", id: 5 },
      { type: "start", id: "core.live-server", command: "rm -rf" },
      { type: "__proto__" },
    ]) {
      expect(parseDashboardMessage(bad), JSON.stringify(bad)).toBeUndefined();
    }
  });
});

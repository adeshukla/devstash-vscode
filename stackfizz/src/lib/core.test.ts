import { describe, expect, it } from "vitest";
import { createServer } from "node:net";
import { resolve } from "node:path";
import type { ServiceProvider, ServiceStatus } from "@devstack/api";
import { parseConfig } from "./config";
import { findFree, isFree } from "./ports";
import { detectFromFiles, shouldSuggestPhpServer } from "./project";
import { ServiceRegistry } from "./registry";
import { resolveInside } from "./safePath";

function fakeProvider(id: string, status: ServiceStatus = { state: "stopped" }): ServiceProvider {
  return {
    id,
    label: id,
    category: "other",
    ownerExtensionId: "test.ext",
    start: async () => ({ state: "running" }),
    stop: async () => {},
    status: () => status,
  };
}

describe("ServiceRegistry", () => {
  it("registers, lists and disposes providers and emits changes", () => {
    const registry = new ServiceRegistry();
    const seen: number[] = [];
    registry.onDidChange((s) => seen.push(s.length));
    const d = registry.register(fakeProvider("core.live-server"));
    expect(registry.snapshot()).toHaveLength(1);
    d.dispose();
    expect(registry.snapshot()).toHaveLength(0);
    expect(seen).toEqual([1, 0]);
  });

  it("rejects invalid and duplicate ids", () => {
    const registry = new ServiceRegistry();
    expect(() => registry.register(fakeProvider("Bad Id"))).toThrow(/Invalid service id/);
    registry.register(fakeProvider("a.b"));
    expect(() => registry.register(fakeProvider("a.b"))).toThrow(/already registered/);
  });

  it("survives a provider whose status() throws", () => {
    const registry = new ServiceRegistry();
    const broken = { ...fakeProvider("x.y"), status: () => { throw new Error("boom"); } };
    registry.register(broken);
    expect(registry.snapshot()[0]?.status.state).toBe("error");
  });
});

describe("parseConfig (.stackfizz.json)", () => {
  it("accepts a valid config", () => {
    const r = parseConfig(JSON.stringify({ php: "8.4", web: { server: "caddy", root: "public", domain: "myapp.localhost" }, databases: [{ engine: "mariadb", name: "myapp" }] }));
    expect(r.ok).toBe(true);
  });

  it("accepts the mysql engine (API v2)", () => {
    expect(parseConfig(JSON.stringify({ databases: [{ engine: "mysql", version: "8.4", name: "shop" }] })).ok).toBe(true);
    expect(parseConfig(JSON.stringify({ databases: [{ engine: "oracle", name: "shop" }] })).ok).toBe(false);
  });

  it.each([
    ["unknown keys", { command: "rm -rf /" }],
    ["non-local domain", { web: { domain: "evil.com" } }],
    ["path traversal root", { web: { root: "../../etc" } }],
    ["absolute root", { web: { root: "C:\\Windows" } }],
    ["unsafe db name", { databases: [{ engine: "mariadb", name: "x; DROP DATABASE y" }] }],
    ["privileged port", { liveServer: { port: 80 } }],
  ])("rejects %s", (_label, value) => {
    expect(parseConfig(JSON.stringify(value)).ok).toBe(false);
  });

  it("reports broken JSON", () => {
    const r = parseConfig("{ nope");
    expect(r.ok).toBe(false);
  });
});

describe("detectFromFiles", () => {
  it.each([
    [["artisan", "composer.json"], "laravel"],
    [["wp-config.php", "index.php"], "cms"],
    [["index.php"], "php"],
    [["package.json"], "node"],
    [["pyproject.toml"], "python"],
    [["index.html", "style.css"], "static"],
    [["readme.md"], "unknown"],
  ])("%j is %s", (files, type) => {
    expect(detectFromFiles(files).type).toBe(type);
  });
});

describe("shouldSuggestPhpServer", () => {
  const ok = { published: true, installed: false, shownBefore: false };
  it("suggests PHP Server only in PHP projects, when published, not installed and not shown before", () => {
    for (const type of ["php", "laravel", "cms"] as const) expect(shouldSuggestPhpServer(type, ok)).toBe(true);
    for (const type of ["node", "python", "static", "unknown"] as const) expect(shouldSuggestPhpServer(type, ok)).toBe(false);
    expect(shouldSuggestPhpServer("php", { ...ok, published: false })).toBe(false);
    expect(shouldSuggestPhpServer("php", { ...ok, installed: true })).toBe(false);
    expect(shouldSuggestPhpServer("php", { ...ok, shownBefore: true })).toBe(false);
  });
});

describe("resolveInside (path traversal guard)", () => {
  const root = resolve("/tmp/site");
  it.each(["index.html", "/css/app.css", "a/b/../c.txt", "%2Fimg%2Flogo.png"])("allows %s", (p) => {
    expect(resolveInside(root, p)).toBeDefined();
  });
  it.each(["../secret", "..%2F..%2Fetc%2Fpasswd", "a/../../x", "C:\\Windows\\win.ini", "file\0.txt", "%E0%A4%A"])("blocks %s", (p) => {
    expect(resolveInside(root, p)).toBeUndefined();
  });
});

describe("ports", () => {
  it("detects a busy port and finds the next free one", async () => {
    const server = createServer();
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
    const address = server.address();
    const busy = typeof address === "object" && address ? address.port : 0;
    expect(await isFree(busy)).toBe(false);
    const free = await findFree(busy);
    expect(free).not.toBe(busy);
    expect(await isFree(free)).toBe(true);
    await new Promise<void>((r) => server.close(() => r()));
  });

  it.each(["0.0.0.0", "::", "::1"])("sees a port held on %s as busy (another project, Vite, XAMPP)", async (holder) => {
    const server = createServer();
    const ok = await new Promise<boolean>((r) => {
      server.once("error", () => r(false));
      server.listen(0, holder, () => r(true));
    });
    if (!ok) return; // No IPv6 on this machine.
    const address = server.address();
    const busy = typeof address === "object" && address ? address.port : 0;
    expect(await isFree(busy)).toBe(false);
    expect(await isFree(busy, "0.0.0.0")).toBe(false);
    expect(await findFree(busy)).not.toBe(busy);
    await new Promise<void>((r) => server.close(() => r()));
  });

  it("gives two projects asking for the same port at once different ports once each listens", async () => {
    // Live Server retries on EADDRINUSE; here: two servers take findFree's answer one after the other.
    const first = await findFree(47300);
    const a = createServer();
    await new Promise<void>((r) => a.listen(first, "127.0.0.1", () => r()));
    const second = await findFree(47300);
    expect(second).not.toBe(first);
    await new Promise<void>((r) => a.close(() => r()));
  });

  it("treats invalid ports as not free", async () => {
    expect(await isFree(0)).toBe(false);
    expect(await isFree(70000)).toBe(false);
  });
});

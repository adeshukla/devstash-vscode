import { describe, expect, it } from "vitest";
import { baseConfig, routeId, siteRoute, validateSite, type Site } from "./caddyConfig";

const ok: Site = { id: "myapp", domain: "myapp.localhost", root: "C:\\Users\\me\\My Projects\\myapp\\public", phpPorts: [9001, 9002], reloadPort: 9100 };
const json = (x: unknown) => JSON.stringify(x);
const logs = { caddyLog: "C:\\sf\\caddy.log", accessLog: "C:\\sf\\access.log" };

describe("baseConfig", () => {
  const cfg = json(baseConfig(20190, [8080, 8080, 8081], logs));

  it("binds only to 127.0.0.1 (P1)", () => {
    const addresses = [...cfg.matchAll(/"(\d+\.\d+\.\d+\.\d+):\d+"/g)].map((m) => m[1]);
    expect(addresses.length).toBeGreaterThan(0);
    expect(new Set(addresses)).toEqual(new Set(["127.0.0.1"]));
    expect(cfg).toContain('"listen":["127.0.0.1:8080","127.0.0.1:8081"]');
  });

  it("locks the admin API to its own origin and never persists config (P3)", () => {
    expect(cfg).toContain('"enforce_origin":true,"origins":["127.0.0.1:20190"]');
    expect(cfg).toContain('"persist":false');
  });

  it("turns automatic HTTPS off and answers unknown hosts with 421 (P2)", () => {
    expect(cfg).toContain('"automatic_https":{"disable":true}');
    expect(cfg).toContain('"status_code":421');
  });

  it("rejects bad ports", () => {
    expect(() => baseConfig(80, [8080], logs)).toThrow();
    expect(() => baseConfig(20190, [], logs)).toThrow();
    expect(() => baseConfig(20190, [8080.5], logs)).toThrow();
    expect(() => baseConfig(20190, [8080], { ...logs, accessLog: "C:\\{env.X}\\a.log" })).toThrow();
    expect(() => baseConfig(20190, [8080], { ...logs, caddyLog: "relative.log" })).toThrow();
  });
});

describe("siteRoute", () => {
  const route = json(siteRoute(ok));

  it("matches only its own host (P2)", () => {
    expect(route).toContain('"match":[{"host":["myapp.localhost"]}]');
    expect(route).toContain(`"@id":"${routeId("myapp")}"`);
  });

  it("keeps paths with spaces as plain JSON strings, forward slashes", () => {
    expect(route).toContain('"root":"C:/Users/me/My Projects/myapp/public"');
  });

  it("sends PHP only to loopback upstreams and sets no-store", () => {
    expect(route).toContain('"upstreams":[{"dial":"127.0.0.1:9001"},{"dial":"127.0.0.1:9002"}]');
    expect(route).toContain('"Cache-Control":["no-store"]');
    expect(route).toContain('"try_duration":"3s"');
  });

  it("sends /__stackfizz/* to the owning window's reload server on loopback", () => {
    expect(route).toContain('{"match":[{"path":["/__stackfizz/*"]}],"handle":[{"handler":"reverse_proxy","upstreams":[{"dial":"127.0.0.1:9100"}]}],"terminal":true}');
  });

  it("blocks hidden files before anything else is tried (P5)", () => {
    expect(route.indexOf('"pattern":"/\\\\."')).toBeLessThan(route.indexOf('"handler":"file_server"'));
    expect(route).toContain('"not":[{"path":["/.well-known/*"]}]');
  });

  it("never serves PHP files as static files, also via Windows aliases (index.php., index.php::$DATA)", () => {
    const routes = (JSON.parse(route) as { handle: [{ routes: Array<{ match?: Array<Record<string, unknown>>; handle: Array<{ handler: string }> }> }] }).handle[0].routes;
    const statics = routes.find((r) => r.handle[0]?.handler === "file_server");
    expect(statics?.match?.[0]?.not).toEqual([{ path: ["*/"] }, { path_regexp: { pattern: "(?i)\\.php|:" } }]);
    const re = new RegExp("\\.php|:", "i");
    for (const p of ["/index.php", "/INDEX.PHP", "/index.php.", "/index.php::$DATA", "/a.PhP/x"]) expect(re.test(p)).toBe(true);
    // PHP gets everything else, with the original URL (no rewrite, no FastCGI).
    expect(routes.at(-1)?.handle[0]?.handler).toBe("reverse_proxy");
    expect(route).not.toContain('"handler":"rewrite"');
    expect(route).not.toContain("fastcgi");
  });

  it.each<[string, Partial<Site>]>([
    ["a public domain", { domain: "evil.com" }],
    ["a newline in the domain", { domain: "a.localhost\nevil.com" }],
    ["a brace in the domain", { domain: "a.localhost}" }],
    ["a quote in the domain", { domain: 'a.localhost"' }],
    ["a Unicode look-alike domain", { domain: "аpp.localhost" }],
    ["an over-long domain", { domain: `${"a".repeat(250)}.localhost` }],
    ["a relative root", { root: "public" }],
    ["a root with ..", { root: "C:\\dev\\app\\..\\..\\Windows" }],
    ["a placeholder in the root", { root: "C:\\dev\\{env.APPDATA}" }],
    ["a newline in the root", { root: "C:\\dev\\app\n" }],
    ["a NUL in the root", { root: "C:\\dev\\app\0" }],
    ["an unsafe id", { id: "My App" }],
    ["an id with a slash", { id: "../x" }],
    ["no PHP ports", { phpPorts: [] }],
    ["a privileged PHP port", { phpPorts: [80] }],
    ["a bad reload port", { reloadPort: 0 }],
  ])("rejects %s (P4)", (_label, patch) => {
    expect(validateSite({ ...ok, ...patch })).not.toEqual([]);
    expect(() => siteRoute({ ...ok, ...patch })).toThrow(/Unsafe site config/);
  });

  it("accepts POSIX roots and .test domains", () => {
    expect(validateSite({ ...ok, root: "/home/me/app", domain: "shop.test" })).toEqual([]);
  });
});

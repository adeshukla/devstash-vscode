import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { request } from "node:http";
import WebSocket from "ws";
import {
  CLIENT_PATH,
  LiveServer,
  RELOAD_PATH,
  classifyChanges,
  injectClient,
  isAllowedHost,
  folderRedirect,
  isSameOrigin,
  isHiddenPath,
  isIgnoredChange,
  mimeFor,
  TUNNEL_HOST,
  tunnelAccess,
} from "./liveServer";
import { lanAddresses } from "./network";

describe("pure helpers", () => {
  it("injects the client before </body>", () => {
    expect(injectClient("<html><body><p>x</p></BODY></html>")).toBe(
      `<html><body><p>x</p><script src="${CLIENT_PATH}"></script></BODY></html>`,
    );
    expect(injectClient("<p>no body</p>")).toBe(`<p>no body</p><script src="${CLIENT_PATH}"></script>`);
  });

  it("knows common MIME types", () => {
    expect(mimeFor("a/b/style.CSS")).toBe("text/css; charset=utf-8");
    expect(mimeFor("x.woff2")).toBe("font/woff2");
    expect(mimeFor("x.unknown")).toBe("application/octet-stream");
  });

  it.each([".env", "config/.env.local", ".git/config", "a/.ssh/id_rsa"])("treats %s as hidden", (p) => {
    expect(isHiddenPath(p)).toBe(true);
  });
  it.each(["index.html", "css/app.css", ".well-known/security.txt"])("serves %s", (p) => {
    expect(isHiddenPath(p)).toBe(false);
  });

  it.each(["localhost:5510", "127.0.0.1:5510", "[::1]:5510", "myapp.localhost:5510", "localhost", "abc123-5510.inc1.devtunnels.ms"])("allows host %s", (h) => {
    expect(isAllowedHost(h)).toBe(true);
  });
  it.each([undefined, "evil.com", "evil.com:5510", "localhost.evil.com", "192.168.1.5:5510", "devtunnels.ms.evil.com", "evildevtunnels.ms"])("blocks host %s", (h) => {
    expect(isAllowedHost(h)).toBe(false);
  });
  it("never builds a protocol-relative redirect", () => {
    expect(folderRedirect("/docs")).toBe("/docs/");
    expect(folderRedirect("//evil.com")).toBe("/evil.com/");
    expect(folderRedirect("/\\evil.com")).toBe("/evil.com/");
  });
  it("only lets same-origin pages listen for reloads", () => {
    expect(isSameOrigin(undefined, "localhost:5510")).toBe(true);
    expect(isSameOrigin("http://localhost:5510", "localhost:5510")).toBe(true);
    expect(isSameOrigin("https://abc-5510.inc1.devtunnels.ms", "localhost:5510")).toBe(true);
    expect(isSameOrigin("https://evil.com", "localhost:5510")).toBe(false);
    expect(isSameOrigin("null", "localhost:5510")).toBe(false);
  });
  it("allows LAN IPs only when given", () => {
    expect(isAllowedHost("192.168.1.5:5510", ["192.168.1.5"])).toBe(true);
  });

  it("classifies changes", () => {
    expect(classifyChanges(["a.css", "b/c.CSS"])).toBe("css");
    expect(classifyChanges(["a.css", "index.html"])).toBe("reload");
    expect(classifyChanges([])).toBe("reload");
  });

  it("ignores dependency and VCS folders", () => {
    expect(isIgnoredChange("/p", "/p/node_modules/x/index.js")).toBe(true);
    expect(isIgnoredChange("/p", "/p/.git/HEAD")).toBe(true);
    expect(isIgnoredChange("/p", "/other/file.html")).toBe(true);
    expect(isIgnoredChange("/p", "/p/src/index.html")).toBe(false);
  });

  it("lists LAN addresses, private first, skipping virtual and link-local", () => {
    const result = lanAddresses({
      lo: [{ address: "127.0.0.1", family: "IPv4", internal: true } as never],
      "vEthernet (WSL)": [{ address: "172.20.0.1", family: "IPv4", internal: false } as never],
      eth0: [
        { address: "169.254.3.4", family: "IPv4", internal: false } as never,
        { address: "fe80::1", family: "IPv6", internal: false } as never,
        { address: "203.0.113.9", family: "IPv4", internal: false } as never,
      ],
      wlan0: [{ address: "192.168.1.23", family: "IPv4", internal: false } as never],
    });
    expect(result).toEqual(["192.168.1.23", "203.0.113.9"]);
  });

  it("lets tunnel visitors in only with the secret key", () => {
    const key = "s3cret-KEY_123";
    expect(tunnelAccess("/", undefined, undefined).kind).toBe("deny");
    expect(tunnelAccess("/?stackfizz_key=s3cret-KEY_123", undefined, undefined).kind).toBe("deny"); // sharing stopped
    expect(tunnelAccess("/", undefined, key).kind).toBe("deny");
    expect(tunnelAccess("/?stackfizz_key=wrong", undefined, key).kind).toBe("deny");
    expect(tunnelAccess("/css/a.css", "x=1; stackfizz_key=s3cret-KEY_123", key).kind).toBe("allow");
    expect(tunnelAccess("/", "stackfizz_key=s3cret-KEY_12", key).kind).toBe("deny");
    expect(tunnelAccess("/docs/?a=1&stackfizz_key=s3cret-KEY_123", undefined, key)).toEqual({
      kind: "redirect",
      location: "/docs/?a=1",
      cookie: "stackfizz_key=s3cret-KEY_123; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600",
    });
    // A crafted path can't turn the redirect into another site.
    const r = tunnelAccess("//evil.com/?stackfizz_key=s3cret-KEY_123", undefined, key);
    expect(r.kind === "redirect" && r.location).toBe("/");
  });
});

describe("LiveServer (real HTTP + WebSocket)", () => {
  let dir: string;
  let outside: string;
  let server: LiveServer;
  let port: number;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "stackfizz-live-"));
    outside = await mkdtemp(join(tmpdir(), "stackfizz-outside-"));
    await writeFile(join(dir, "index.html"), "<html><body><h1>Hi</h1></body></html>");
    await writeFile(join(dir, "style.css"), "h1{color:red}");
    await writeFile(join(dir, ".env"), "DB_PASSWORD=secret");
    await mkdir(join(dir, "sub"));
    await writeFile(join(dir, "sub", "index.html"), "<p>sub</p>");
    await writeFile(join(outside, "secret.txt"), "top secret");
    await symlink(join(outside, "secret.txt"), join(dir, "link.txt")).catch(() => undefined);
    server = new LiveServer({ root: dir, port: 0, host: "127.0.0.1" });
    port = await server.start();
  });

  afterAll(async () => {
    await server.stop();
    await rm(dir, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  });

  function get(path: string, host = `localhost:${port}`): Promise<{ status: number; body: string; headers: Record<string, unknown> }> {
    return new Promise((resolve, reject) => {
      const req = request({ host: "127.0.0.1", port, path, headers: { Host: host } }, (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (c) => (body += c));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, body, headers: res.headers }));
      });
      req.on("error", reject);
      req.end();
    });
  }

  it("serves index.html with the reload client injected", async () => {
    const r = await get("/");
    expect(r.status).toBe(200);
    expect(r.body).toContain(`<script src="${CLIENT_PATH}"></script></body>`);
    expect(r.headers["cache-control"]).toBe("no-store");
  });

  it("serves CSS and the client script", async () => {
    expect((await get("/style.css")).body).toBe("h1{color:red}");
    expect((await get(CLIENT_PATH)).body).toContain(RELOAD_PATH);
  });

  it("redirects folders to a trailing slash and serves their index", async () => {
    expect((await get("/sub")).status).toBe(301);
    expect((await get("/sub/")).body).toContain("<p>sub</p>");
  });

  it("never serves hidden files, traversal or symlinks that leave the folder", async () => {
    expect((await get("/.env")).status).toBe(404);
    expect((await get("/%2e%2e/%2e%2e/etc/passwd")).status).toBe(404);
    expect((await get("/..%2F..%2Fetc%2Fpasswd")).status).toBe(404);
    const link = await get("/link.txt");
    expect(link.body).not.toContain("top secret");
  });

  it("rejects foreign Host headers (DNS rebinding)", async () => {
    expect((await get("/", "evil.com")).status).toBe(403);
  });

  it("sends css and reload messages over the socket", async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}${RELOAD_PATH}`, { headers: { Host: `localhost:${port}` } });
    await new Promise((r) => ws.once("open", r));
    const messages: string[] = [];
    ws.on("message", (m) => messages.push(String(m)));

    server.notify(join(dir, "style.css"));
    await new Promise((r) => setTimeout(r, 250));
    server.notify(join(dir, "index.html"));
    await new Promise((r) => setTimeout(r, 250));

    expect(messages).toEqual(['{"type":"css"}', '{"type":"reload"}']);
    ws.close();
  });

  it("gates tunnel traffic with the secret key, pages and reload socket alike", async () => {
    const socket = (headers: Record<string, string>) =>
      new Promise<boolean>((resolve) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}${RELOAD_PATH}`, { headers: { Host: TUNNEL_HOST, ...headers } });
        ws.once("open", () => {
          ws.close();
          resolve(true);
        });
        ws.once("error", () => resolve(false));
      });
    const origin = "https://calm-river-1234.trycloudflare.com";
    expect((await get("/?stackfizz_key=k", TUNNEL_HOST)).status).toBe(403); // not sharing
    server.setTunnelKey("k3y");
    try {
      expect((await get("/", TUNNEL_HOST)).status).toBe(403);
      const first = await get("/sub/?stackfizz_key=k3y", TUNNEL_HOST);
      expect(first.status).toBe(302);
      expect(first.headers.location).toBe("/sub/");
      expect(String(first.headers["set-cookie"])).toContain("stackfizz_key=k3y");
      expect(await socket({ Origin: origin })).toBe(false); // no cookie
      expect(await socket({ Origin: "https://evil.com", Cookie: "stackfizz_key=k3y" })).toBe(false);
      expect(await socket({ Origin: origin, Cookie: "stackfizz_key=k3y" })).toBe(true);
      expect((await get("/", `localhost:${port}`)).status).toBe(200); // local use is unchanged
    } finally {
      server.setTunnelKey(undefined);
    }
  });
});

describe("several projects at once", () => {
  it("gives each project its own port, skipping one another app holds on 0.0.0.0, and localhost reaches the right one", async () => {
    const { createServer } = await import("node:net");
    const { findFree } = await import("./ports");
    const base = await findFree(47400);
    const other = createServer(); // Something else (XAMPP, Vite --host) on the preferred port.
    await new Promise<void>((r) => other.listen(base, "0.0.0.0", () => r()));
    const servers: LiveServer[] = [];
    try {
      const pages: Array<[number, string]> = [];
      for (const name of ["alpha", "beta", "gamma"]) {
        const dir = await mkdtemp(join(tmpdir(), `stackfizz-multi-${name}-`));
        await writeFile(join(dir, "index.html"), `<p>${name}</p>`);
        const port = await findFree(base);
        const server = new LiveServer({ root: dir, port, host: "127.0.0.1" });
        await server.start();
        servers.push(server);
        pages.push([port, name]);
      }
      const ports = pages.map(([p]) => p);
      expect(new Set(ports).size).toBe(3);
      expect(ports).not.toContain(base);
      for (const [port, name] of pages) {
        const body = await (await fetch(`http://localhost:${port}/`)).text();
        expect(body).toContain(`<p>${name}</p>`);
      }
    } finally {
      await Promise.all(servers.map((s) => s.stop()));
      await new Promise<void>((r) => other.close(() => r()));
    }
  });
});

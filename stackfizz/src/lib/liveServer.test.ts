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
} from "./liveServer";
import { lanAddresses, tunnelUrl } from "./network";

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

  it("accepts only VS Code forwarded addresses for the anywhere QR code", () => {
    expect(tunnelUrl(" https://ab12cd-5510.inc1.devtunnels.ms/index.html\n")).toBe("https://ab12cd-5510.inc1.devtunnels.ms/");
    expect(tunnelUrl("http://ab12cd-5510.inc1.devtunnels.ms/")).toBeUndefined();
    expect(tunnelUrl("https://devtunnels.ms.evil.com/")).toBeUndefined();
    expect(tunnelUrl("https://user:pw@ab12cd-5510.inc1.devtunnels.ms/")).toBeUndefined();
    expect(tunnelUrl("5510")).toBeUndefined();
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
});

import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, realpath, stat } from "node:fs/promises";
import { extname, isAbsolute, join, relative, sep } from "node:path";
import { WebSocketServer, type WebSocket } from "ws";
import { resolveInside } from "./safePath";

/** URL paths reserved for Stackfizz. Chosen so they can't collide with normal site files. */
export const RELOAD_PATH = "/__stackfizz/reload";
export const CLIENT_PATH = "/__stackfizz/client.js";

export interface LiveServerOptions {
  /** Absolute folder to serve. */
  root: string;
  port: number;
  /** 127.0.0.1 (default, local only) or 0.0.0.0 (LAN access, user opted in). */
  host: "127.0.0.1" | "0.0.0.0";
  /** Extra Host header values to accept (the LAN IPs) when host is 0.0.0.0. */
  extraHosts?: string[];
}

export type ChangeKind = "css" | "reload";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".pdf": "application/pdf",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json",
};

export function mimeFor(filePath: string): string {
  return MIME[extname(filePath).toLowerCase()] ?? "application/octet-stream";
}

/** Adds the reload client to an HTML page, just before </body> (or at the end if there is none). */
export function injectClient(html: string): string {
  const tag = `<script src="${CLIENT_PATH}"></script>`;
  const idx = html.toLowerCase().lastIndexOf("</body>");
  return idx === -1 ? html + tag : html.slice(0, idx) + tag + html.slice(idx);
}

/**
 * Blocks hidden files and folders (.env, .git, .ssh ...) so secrets in the project
 * are never served, even by accident. `.well-known` is allowed because sites use it.
 */
export function isHiddenPath(relativePath: string): boolean {
  return relativePath
    .split(/[\\/]/)
    .some((seg) => seg.startsWith(".") && seg !== "." && seg !== ".well-known");
}

/**
 * DNS-rebinding guard: only answer requests whose Host header is a local name, or one of
 * the LAN addresses the user chose to expose, or VS Code's private port forwarding (*.devtunnels.ms).
 * Only Microsoft controls devtunnels.ms DNS, so a hostile page can't rebind it to this machine;
 * the tunnel itself is private (sign-in required) unless the user makes it public in the Ports panel.
 */
export function isAllowedHost(hostHeader: string | undefined, extraHosts: readonly string[] = []): boolean {
  if (!hostHeader) return false;
  const h = hostName(hostHeader);
  return h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h.endsWith(".localhost") || h.endsWith(".devtunnels.ms") || extraHosts.includes(h);
}

/** Host header without the port, lower case. */
function hostName(hostHeader: string): string {
  const host = hostHeader.startsWith("[") ? hostHeader.slice(0, hostHeader.indexOf("]") + 1) : hostHeader.replace(/:\d+$/, "");
  return host.toLowerCase();
}

/**
 * "Preview from anywhere": cloudflared sends every tunnelled request with this Host header
 * (--http-host-header), so tunnel traffic is told apart from local traffic without trusting
 * anything the visitor controls. A web page can't set Host, and DNS rebinding sends the attacker's name.
 */
export const TUNNEL_HOST = "stackfizz-tunnel.localhost";
/** Query parameter in the shared link, and the cookie that replaces it after the first visit. */
export const TUNNEL_KEY = "stackfizz_key";

export type TunnelAccess = { kind: "allow" } | { kind: "deny" } | { kind: "redirect"; location: string; cookie: string };

/**
 * Tunnel requests need the secret key: in the cookie, or in the link's query (then we set the
 * cookie and redirect to the same page without the key, so it doesn't stay in the address bar).
 */
export function tunnelAccess(url: string | undefined, cookieHeader: string | undefined, key: string | undefined): TunnelAccess {
  if (!key) return { kind: "deny" };
  for (const part of (cookieHeader ?? "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === TUNNEL_KEY && sameSecret(rest.join("="), key)) return { kind: "allow" };
  }
  let parsed: URL;
  try {
    parsed = new URL(url ?? "/", "http://localhost");
  } catch {
    return { kind: "deny" };
  }
  if (!sameSecret(parsed.searchParams.get(TUNNEL_KEY) ?? "", key)) return { kind: "deny" };
  parsed.searchParams.delete(TUNNEL_KEY);
  return {
    kind: "redirect",
    location: "/" + parsed.pathname.replace(/^[/\\]+/, "") + parsed.search,
    cookie: `${TUNNEL_KEY}=${key}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600`,
  };
}

function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** CSS-only changes can be hot-swapped; anything else needs a full reload. */
export function classifyChanges(paths: readonly string[]): ChangeKind {
  return paths.length > 0 && paths.every((p) => extname(p).toLowerCase() === ".css") ? "css" : "reload";
}

/** Changes in these folders never trigger a reload (build caches, dependencies, VCS). */
export function isIgnoredChange(root: string, changedPath: string): boolean {
  const rel = relative(root, changedPath);
  if (rel.startsWith("..")) return true;
  return rel.split(sep).some((seg) => seg === "node_modules" || seg === ".git" || seg === ".vscode" || seg === ".DS_Store");
}

/** Browser-side script. Reconnects with backoff, so restarting the server doesn't break the page. */
export const CLIENT_SCRIPT = `(() => {
  if (window.__stackfizzLive) return;
  window.__stackfizzLive = true;
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  let retry = 0;
  function swapCss() {
    let found = false;
    document.querySelectorAll('link[rel~="stylesheet"]').forEach((link) => {
      const url = new URL(link.href, location.href);
      if (url.host !== location.host) return;
      url.searchParams.set("__stackfizz", String(Date.now()));
      link.href = url.toString();
      found = true;
    });
    if (!found) location.reload();
  }
  function connect() {
    const ws = new WebSocket(proto + "//" + location.host + "${RELOAD_PATH}");
    ws.onopen = () => { retry = 0; };
    ws.onmessage = (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      if (msg && msg.type === "css") swapCss();
      else if (msg && msg.type === "reload") location.reload();
    };
    ws.onclose = () => { setTimeout(connect, Math.min(1000 * 2 ** retry++, 10000)); };
  }
  connect();
})();
`;

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
} as const;

/** Static file server with live reload. Pure Node: no VS Code import, so it is tested directly. */
export class LiveServer {
  private server: Server | undefined;
  private wss: WebSocketServer | undefined;
  private realRoot = "";
  private pending: string[] = [];
  private timer: NodeJS.Timeout | undefined;
  /** Secret for "Preview from anywhere"; tunnel requests are refused while it's unset. */
  private tunnelKey: string | undefined;
  port = 0;

  constructor(private readonly options: LiveServerOptions) {}

  setTunnelKey(key: string | undefined): void {
    this.tunnelKey = key;
  }

  get clientCount(): number {
    return this.wss?.clients.size ?? 0;
  }

  async start(): Promise<number> {
    this.realRoot = await realpath(this.options.root);
    const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
    const server = createServer((req, res) => {
      this.handle(req, res).catch(() => send(res, 500, "Something went wrong while serving this file."));
    });

    server.on("upgrade", (req, socket, head) => {
      const path = safePathname(req.url);
      const viaTunnel = hostName(req.headers.host ?? "") === TUNNEL_HOST;
      const allowed = viaTunnel
        ? tunnelAccess(req.url, req.headers.cookie, this.tunnelKey).kind === "allow" && isTunnelOrigin(req.headers.origin)
        : isAllowedHost(req.headers.host, this.options.extraHosts) && isSameOrigin(req.headers.origin, req.headers.host);
      if (path !== RELOAD_PATH || !allowed) {
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws: WebSocket) => {
        ws.on("message", () => ws.close(1003)); // server-to-browser only
      });
    });

    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(this.options.port, this.options.host, () => {
        server.off("error", reject);
        resolve();
      });
    });

    const address = server.address();
    this.port = typeof address === "object" && address ? address.port : this.options.port;
    this.server = server;
    this.wss = wss;
    return this.port;
  }

  async stop(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.pending = [];
    for (const client of this.wss?.clients ?? []) client.terminate();
    this.wss?.close();
    const server = this.server;
    this.server = undefined;
    this.wss = undefined;
    if (server) {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }

  /** Call for every changed file. Changes are batched for 100 ms so a "save all" causes one reload. */
  notify(changedPath: string): void {
    if (!this.server || isIgnoredChange(this.options.root, changedPath)) return;
    this.pending.push(changedPath);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 100);
  }

  private flush(): void {
    const kind = classifyChanges(this.pending);
    this.pending = [];
    const message = JSON.stringify({ type: kind });
    for (const client of this.wss?.clients ?? []) {
      if (client.readyState === client.OPEN) client.send(message);
    }
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!isAllowedHost(req.headers.host, this.options.extraHosts)) {
      send(res, 403, "This address isn't allowed. Open the site through localhost.");
      return;
    }
    if (hostName(req.headers.host ?? "") === TUNNEL_HOST) {
      const access = tunnelAccess(req.url, req.headers.cookie, this.tunnelKey);
      if (access.kind === "deny") {
        send(res, 403, "This preview link is private or has stopped. Scan the QR code in Stackfizz again.");
        return;
      }
      if (access.kind === "redirect") {
        res.writeHead(302, { ...SECURITY_HEADERS, Location: access.location, "Set-Cookie": access.cookie });
        res.end();
        return;
      }
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("Allow", "GET, HEAD");
      send(res, 405, "Only GET and HEAD are supported by Live Server.");
      return;
    }

    const pathname = safePathname(req.url);
    if (pathname === undefined) {
      send(res, 400, "Bad request.");
      return;
    }
    if (pathname === CLIENT_PATH) {
      res.writeHead(200, { ...SECURITY_HEADERS, "Content-Type": "text/javascript; charset=utf-8" });
      res.end(req.method === "HEAD" ? undefined : CLIENT_SCRIPT);
      return;
    }

    const target = resolveInside(this.realRoot, pathname);
    if (!target || isHiddenPath(relative(this.realRoot, target))) {
      send(res, 404, "Not found.");
      return;
    }

    let file = target;
    let info = await stat(file).catch(() => undefined);
    if (info?.isDirectory()) {
      if (!pathname.endsWith("/")) {
        res.writeHead(301, { ...SECURITY_HEADERS, Location: folderRedirect(pathname) });
        res.end();
        return;
      }
      file = join(target, "index.html");
      info = await stat(file).catch(() => undefined);
    }
    if (!info?.isFile()) {
      send(res, 404, pathname.endsWith("/") ? "No index.html in this folder." : "Not found.");
      return;
    }

    // Symlinks must not lead outside the served folder.
    const real = await realpath(file);
    const relReal = relative(this.realRoot, real);
    if (relReal.startsWith("..") || isAbsolute(relReal) || isHiddenPath(relReal)) {
      send(res, 404, "Not found.");
      return;
    }

    const type = mimeFor(real);
    if (type.startsWith("text/html")) {
      const html = injectClient(await readFile(real, "utf8"));
      res.writeHead(200, { ...SECURITY_HEADERS, "Content-Type": type, "Content-Length": Buffer.byteLength(html) });
      res.end(req.method === "HEAD" ? undefined : html);
      return;
    }

    res.writeHead(200, { ...SECURITY_HEADERS, "Content-Type": type, "Content-Length": info.size });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(real).on("error", () => res.destroy()).pipe(res);
  }
}

/** "/docs" -> "/docs/". Collapses leading slashes so "//evil.com" can't become a protocol-relative redirect. */
export function folderRedirect(pathname: string): string {
  return "/" + pathname.replace(/^[/\\]+/, "") + "/";
}

/** Browsers send Origin on WebSocket upgrades; only pages served by this server may listen for reloads. */
export function isSameOrigin(origin: string | undefined, hostHeader: string | undefined): boolean {
  if (origin === undefined) return true; // non-browser clients (no cross-site risk)
  try {
    const host = new URL(origin).host.toLowerCase();
    // VS Code's port forwarding may rewrite Host to localhost while the page's origin stays *.devtunnels.ms.
    return host === (hostHeader ?? "").toLowerCase() || host.endsWith(".devtunnels.ms");
  } catch {
    return false;
  }
}

/** Pages opened through the tunnel have a *.trycloudflare.com origin (only Cloudflare controls that name). */
function isTunnelOrigin(origin: string | undefined): boolean {
  try {
    return origin !== undefined && new URL(origin).protocol === "https:" && new URL(origin).hostname.endsWith(".trycloudflare.com");
  } catch {
    return false;
  }
}

function safePathname(url: string | undefined): string | undefined {
  try {
    return new URL(url ?? "/", "http://localhost").pathname;
  } catch {
    return undefined;
  }
}

function send(res: ServerResponse, status: number, message: string): void {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  const body = `<!doctype html><meta charset="utf-8"><title>${status}</title><body style="font-family:system-ui;padding:2rem"><h1>${status}</h1><p>${message}</p><p style="color:#888">Stackfizz Live Server</p>`;
  res.writeHead(status, { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8" });
  res.end(body);
}

import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocketServer, type WebSocket } from "ws";
import { CLIENT_PATH, CLIENT_SCRIPT, isSameOrigin, RELOAD_PATH } from "../../../stackfizz/src/lib/liveServer";

/**
 * Live reload for one site: serves Core's reload client and its WebSocket on 127.0.0.1.
 * Caddy forwards /__stackfizz/* of the site's domain here (caddyConfig.ts). Only pages from that
 * domain may connect (Host and Origin checked), and clients can't send anything but pings.
 */
export class ReloadServer {
  private server: Server | undefined;
  private wss: WebSocketServer | undefined;
  private readonly clients = new Set<WebSocket>();

  constructor(private readonly domain: string) {}

  async start(): Promise<number> {
    const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
    const server = createServer((req, res) => {
      if (req.method === "GET" && new URL(req.url ?? "/", "http://x").pathname === CLIENT_PATH && this.isOurHost(req.headers.host)) {
        res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        res.end(CLIENT_SCRIPT);
        return;
      }
      res.writeHead(404).end();
    });
    server.on("upgrade", (req, socket, head) => {
      const path = new URL(req.url ?? "/", "http://x").pathname;
      if (path !== RELOAD_PATH || !this.isOurHost(req.headers.host) || !isSameOrigin(req.headers.origin, req.headers.host)) {
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        this.clients.add(ws);
        ws.on("close", () => this.clients.delete(ws));
        ws.on("error", () => this.clients.delete(ws));
      });
    });
    await new Promise<void>((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
    this.server = server;
    this.wss = wss;
    return (server.address() as AddressInfo).port;
  }

  /** Tells every open page of this site to hot-swap CSS or reload. */
  send(kind: "css" | "reload"): void {
    const message = JSON.stringify({ type: kind });
    for (const ws of this.clients) ws.send(message);
  }

  get connections(): number {
    return this.clients.size;
  }

  async stop(): Promise<void> {
    for (const ws of this.clients) ws.terminate();
    this.clients.clear();
    this.wss?.close();
    await new Promise<void>((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
    this.server = undefined;
  }

  private isOurHost(host: string | undefined): boolean {
    return (host ?? "").toLowerCase().replace(/:\d+$/, "") === this.domain;
  }
}

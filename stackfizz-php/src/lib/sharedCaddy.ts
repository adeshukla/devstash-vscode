import { spawn } from "node:child_process";
import { request } from "node:http";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isAlive } from "../../../stackfizz/src/lib/pidFiles";
import { baseConfig, CATCH_ALL_ID, routeId, SERVER, siteRoute, type Site } from "./caddyConfig";

/**
 * One Caddy for every VS Code window (spike e). The first window that starts a site starts Caddy;
 * every window adds and removes its own routes through the admin API, so nothing restarts.
 * Caddy stops when its last site is removed. State lives in a folder shared by all windows:
 *   lock.json      { pid, adminPort } of the running Caddy
 *   owners/<id>    pid of the extension host that owns a site route
 *   mutex/         held while a window changes Caddy (mkdir is atomic)
 */
export interface SharedCaddyOptions {
  dir: string;
  caddyExe: string;
  findFreePort(preferred: number): Promise<number>;
  log(line: string): void;
}

interface Lock {
  pid: number;
  adminPort: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class SiteConflictError extends Error {
  constructor(readonly domain: string) {
    super(`${domain} is already served by another VS Code window.`);
  }
}

export class SharedCaddy {
  constructor(private readonly o: SharedCaddyOptions) {}

  get accessLog(): string {
    return join(this.o.dir, "access.log");
  }

  /** Adds or replaces this window's route for `site`, starting Caddy if needed and listening on `port`. */
  async addSite(site: Site, port: number): Promise<void> {
    await this.withMutex(async () => {
      const lock = await this.ensureRunning(port);
      await this.pruneDeadOwners(lock);
      const id = routeId(site.id);
      const owner = await this.owner(id);
      if (owner !== undefined && owner !== process.pid && isAlive(owner)) throw new SiteConflictError(site.domain);
      const listen = (await this.admin<string[]>(lock, "GET", `/config/apps/http/servers/${SERVER}/listen`)) ?? [];
      const address = `127.0.0.1:${port}`;
      if (!listen.includes(address)) await this.admin(lock, "PUT", `/config/apps/http/servers/${SERVER}/listen/0`, address);
      await this.admin(lock, "DELETE", `/id/${id}`).catch(() => undefined);
      await this.admin(lock, "PUT", `/config/apps/http/servers/${SERVER}/routes/0`, siteRoute(site));
      await mkdir(join(this.o.dir, "owners"), { recursive: true });
      await writeFile(join(this.o.dir, "owners", id), String(process.pid));
    });
  }

  /** Removes the route; stops Caddy if no site is left. Never touches other windows' sites. */
  async removeSite(siteId: string): Promise<void> {
    await this.withMutex(async () => {
      const id = routeId(siteId);
      await rm(join(this.o.dir, "owners", id), { force: true });
      const lock = await this.liveLock();
      if (!lock) return;
      await this.admin(lock, "DELETE", `/id/${id}`).catch(() => undefined);
      await this.pruneDeadOwners(lock);
      await this.stopIfEmpty(lock);
    });
  }

  /** Ports the shared Caddy already listens on (those are ours, not busy); empty when it isn't running. */
  async ports(): Promise<number[]> {
    const lock = await this.liveLock();
    if (!lock) return [];
    const listen = await this.admin<string[]>(lock, "GET", `/config/apps/http/servers/${SERVER}/listen`).catch(() => undefined);
    return (listen ?? []).flatMap((a) => {
      const m = /^127\.0\.0\.1:(\d+)$/.exec(a);
      return m ? [Number(m[1])] : [];
    });
  }

  /** On activation: drop routes of crashed windows, and stop a Caddy that serves nothing (all windows crashed). */
  async cleanUp(): Promise<void> {
    await this.withMutex(async () => {
      const lock = await this.liveLock();
      if (!lock) return;
      await this.pruneDeadOwners(lock);
      await this.stopIfEmpty(lock);
    });
  }

  // ---------------------------------------------------------------------------

  private async ensureRunning(port: number): Promise<Lock> {
    const live = await this.liveLock();
    if (live) return live;
    await mkdir(this.o.dir, { recursive: true });
    const adminPort = await this.o.findFreePort(20190);
    const configFile = join(this.o.dir, "caddy.json");
    const config = baseConfig(adminPort, [port], { caddyLog: join(this.o.dir, "caddy.log"), accessLog: this.accessLog });
    await writeFile(configFile, JSON.stringify(config));
    // Detached: Caddy outlives the window that started it, because other windows may still use it.
    const child = spawn(this.o.caddyExe, ["run", "--config", configFile], { shell: false, windowsHide: true, detached: true, stdio: "ignore" });
    const failed = new Promise<never>((_, reject) => child.once("error", reject));
    child.unref();
    if (!child.pid) throw new Error("Caddy didn't start.");
    const lock: Lock = { pid: child.pid, adminPort };
    for (let i = 0; i < 50; i++) {
      const ok = await Promise.race([this.ping(lock), failed]);
      if (ok) {
        await writeFile(join(this.o.dir, "lock.json"), JSON.stringify(lock));
        this.o.log(`Caddy started (PID ${lock.pid}, admin 127.0.0.1:${adminPort}).`);
        return lock;
      }
      if (child.exitCode !== null) break;
      await sleep(100);
    }
    try {
      process.kill(child.pid);
    } catch {
      // Already gone.
    }
    const tail = (await readFile(join(this.o.dir, "caddy.log"), "utf8").catch(() => "")).trim().split("\n").pop() ?? "";
    throw new Error(`Caddy didn't start. ${tail}`.trim());
  }

  /** The lock, if its Caddy is alive and answers. Stale locks are removed. */
  private async liveLock(): Promise<Lock | undefined> {
    const text = await readFile(join(this.o.dir, "lock.json"), "utf8").catch(() => undefined);
    if (!text) return undefined;
    let lock: Lock | undefined;
    try {
      const j = JSON.parse(text) as Partial<Lock>;
      if (Number.isInteger(j.pid) && Number.isInteger(j.adminPort)) lock = { pid: j.pid!, adminPort: j.adminPort! };
    } catch {
      // Malformed: treated as stale.
    }
    if (lock && isAlive(lock.pid) && (await this.ping(lock))) return lock;
    await rm(join(this.o.dir, "lock.json"), { force: true });
    return undefined;
  }

  private async ping(lock: Lock): Promise<boolean> {
    return this.admin(lock, "GET", "/config/admin/listen").then(
      () => true,
      () => false,
    );
  }

  /** Routes whose window is gone (crash, kill) point at dead php-cgi ports: remove them. */
  private async pruneDeadOwners(lock: Lock): Promise<void> {
    const routes = (await this.admin<Array<{ "@id"?: string }>>(lock, "GET", `/config/apps/http/servers/${SERVER}/routes`)) ?? [];
    for (const r of routes) {
      const id = r["@id"];
      if (!id || id === CATCH_ALL_ID) continue;
      const owner = await this.owner(id);
      if (owner === undefined || !isAlive(owner)) {
        await this.admin(lock, "DELETE", `/id/${id}`).catch(() => undefined);
        await rm(join(this.o.dir, "owners", id), { force: true });
        this.o.log(`Removed ${id}: its VS Code window is gone.`);
      }
    }
  }

  private async stopIfEmpty(lock: Lock): Promise<void> {
    const routes = (await this.admin<Array<{ "@id"?: string }>>(lock, "GET", `/config/apps/http/servers/${SERVER}/routes`)) ?? [];
    if (routes.some((r) => r["@id"] !== CATCH_ALL_ID)) return;
    await this.admin(lock, "POST", "/stop").catch(() => undefined);
    await rm(join(this.o.dir, "lock.json"), { force: true });
    this.o.log("Caddy stopped: no sites left.");
  }

  private async owner(id: string): Promise<number | undefined> {
    const n = Number((await readFile(join(this.o.dir, "owners", id), "utf8").catch(() => "")).trim());
    return Number.isInteger(n) && n > 0 ? n : undefined;
  }

  /** Every window changes Caddy one at a time. ponytail: folder mutex, stale after 10 s; fine for a handful of windows. */
  private async withMutex<T>(fn: () => Promise<T>): Promise<T> {
    await mkdir(this.o.dir, { recursive: true });
    const m = join(this.o.dir, "mutex");
    for (let i = 0; ; i++) {
      try {
        await mkdir(m);
        break;
      } catch {
        const age = Date.now() - ((await stat(m).catch(() => undefined))?.mtimeMs ?? Date.now());
        if (age > 10_000) await rm(m, { recursive: true, force: true });
        else if (i > 200) throw new Error("Another VS Code window is busy changing the web server. Try again.");
        else await sleep(50);
      }
    }
    try {
      return await fn();
    } finally {
      await rm(m, { recursive: true, force: true });
    }
  }

  /** Admin API call. Caddy enforces the Origin header (spike e), so every call sends ours. */
  private admin<T = unknown>(lock: Lock, method: string, path: string, body?: unknown): Promise<T | undefined> {
    const origin = `127.0.0.1:${lock.adminPort}`;
    const data = body === undefined ? undefined : JSON.stringify(body);
    return new Promise((resolve, reject) => {
      const req = request(
        {
          host: "127.0.0.1",
          port: lock.adminPort,
          path,
          method,
          timeout: 3000,
          headers: { Origin: `http://${origin}`, ...(data ? { "Content-Type": "application/json" } : {}) },
        },
        (res) => {
          let text = "";
          res.setEncoding("utf8").on("data", (c: string) => (text += c));
          res.on("end", () => {
            if ((res.statusCode ?? 500) >= 400) return reject(new Error(`Caddy ${method} ${path}: ${res.statusCode} ${text.trim()}`));
            try {
              resolve(text.trim() ? (JSON.parse(text) as T) : undefined);
            } catch {
              resolve(undefined);
            }
          });
        },
      );
      req.on("timeout", () => req.destroy(new Error("Caddy admin API timed out")));
      req.on("error", reject);
      req.end(data);
    });
  }
}

import { spawn, type ChildProcess } from "node:child_process";
import { createServer, type AddressInfo } from "node:net";

/**
 * A pool of PHP built-in web servers (php.exe -S) for one site, each on its own 127.0.0.1 port: one
 * serves one request at a time. php.exe, not php-cgi.exe: with Windows Smart App Control on, the
 * official TS php.exe is allowed (Microsoft knows the file) while php-cgi.exe is blocked. A process
 * that exits is started again at once, and Caddy retries another one meanwhile.
 */
export interface PoolOptions {
  php: string;
  /** Arguments before -S, e.g. ["-c", ini, "-d", ..., "-t", root]. */
  args: readonly string[];
  /** Router script, the last argument. */
  router: string;
  ports: readonly number[];
  env: NodeJS.ProcessEnv;
  log(line: string): void;
  /** Called when processes keep dying (bad php.ini, blocked by Windows): the pool has given up. */
  onFailed(message: string): void;
  spawn?: typeof spawn;
}

/**
 * Free 127.0.0.1 ports chosen by the OS, all different. Never count up from a fixed port here: two VS Code
 * windows starting a site at once would choose the same one, and on Windows two php.exe -S can share a port,
 * so both sites would show the same pages.
 */
export async function freePorts(count: number): Promise<number[]> {
  const servers = Array.from({ length: count }, () => createServer());
  try {
    // Held open together, so the OS can't hand out one port twice.
    return await Promise.all(
      servers.map((s) => new Promise<number>((resolve, reject) => s.once("error", reject).listen(0, "127.0.0.1", () => resolve((s.address() as AddressInfo).port)))),
    );
  } finally {
    await Promise.all(servers.map((s) => new Promise<void>((resolve) => s.close(() => resolve()))));
  }
}

/** Processes that die within 2 s of starting, this many times in a row: PHP can't run. */
const FAST_EXIT_MS = 2000;
const MAX_FAST_EXITS = 5;

export class PhpPool {
  private readonly procs = new Map<number, ChildProcess>();
  private fastExits = 0;
  private stopped = true;
  private lastError: string | undefined;

  constructor(private readonly options: PoolOptions) {}

  /** PHP's own last error line (e.g. a fatal startup error) without its timestamp; undefined if PHP printed none. */
  get error(): string | undefined {
    return this.lastError;
  }

  get pids(): number[] {
    return [...this.procs.values()].flatMap((p) => (p.pid ? [p.pid] : []));
  }

  start(): void {
    this.stopped = false;
    this.fastExits = 0;
    this.lastError = undefined;
    try {
      for (const port of this.options.ports) this.startOne(port);
    } catch (error) {
      // Windows refused to run php.exe (Smart App Control: spawn throws UNKNOWN). Don't leave the others running.
      void this.stop();
      throw error;
    }
  }

  /** Clear cache: fresh processes, fresh OPcache. */
  async restart(): Promise<void> {
    await this.stop();
    this.start();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    const waits = [...this.procs.values()].map(
      (p) => new Promise<void>((resolve) => (p.exitCode !== null || p.signalCode !== null ? resolve() : (p.once("exit", () => resolve()), p.kill()))),
    );
    this.procs.clear();
    await Promise.all(waits);
  }

  private startOne(port: number): void {
    const { php, args, router, env, log } = this.options;
    // -q: no line per request on stderr; only PHP's own messages.
    const child = (this.options.spawn ?? spawn)(php, [...args, "-q", "-S", `127.0.0.1:${port}`, router], {
      shell: false,
      windowsHide: true,
      env,
      stdio: ["ignore", "ignore", "pipe"],
    });
    const startedAt = Date.now();
    this.procs.set(port, child);
    child.stderr?.setEncoding("utf8").on("data", (text: string) => {
      for (const line of text.split(/\r?\n/).filter(Boolean)) {
        log(line);
        if (/Development Server \(.*\) started$/.test(line)) continue;
        // "[Sat Dec  5 02:16:45 2026] Failed to listen on ..." -> "Failed to listen on ..."
        this.lastError = line.replace(/^\[\w{3} \w{3} +\d+ [\d:]+ \d{4}\] /, "");
      }
    });
    child.on("error", (error) => log(`PHP on port ${port}: ${error.message}`));
    child.on("exit", () => {
      if (this.stopped || this.procs.get(port) !== child) return;
      this.fastExits = Date.now() - startedAt < FAST_EXIT_MS ? this.fastExits + 1 : 0;
      if (this.fastExits >= MAX_FAST_EXITS) {
        void this.stop().then(() => this.options.onFailed(this.lastError ?? "PHP exits right after starting"));
        return;
      }
      try {
        this.startOne(port);
      } catch (error) {
        // Blocked since the site started (e.g. Smart App Control turned on): give up instead of throwing in an event handler.
        log(`PHP on port ${port}: ${(error as Error).message}`);
        void this.stop().then(() => this.options.onFailed(this.lastError ?? (error as Error).message));
      }
    });
  }
}

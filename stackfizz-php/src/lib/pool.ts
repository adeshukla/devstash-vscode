import { spawn, type ChildProcess } from "node:child_process";

/**
 * A pool of php-cgi processes for one site, each on its own 127.0.0.1 port (spike a: php-cgi on
 * Windows serves one request at a time). php-cgi exits after PHP_FCGI_MAX_REQUESTS (500); it is
 * started again at once, and Caddy retries another process meanwhile.
 */
export interface PoolOptions {
  phpCgi: string;
  /** Arguments before -b, e.g. ["-c", ini, "-d", ...]. */
  args: readonly string[];
  ports: readonly number[];
  env: NodeJS.ProcessEnv;
  log(line: string): void;
  /** Called when processes keep dying (bad php.ini, blocked by Windows): the pool has given up. */
  onFailed(message: string): void;
  spawn?: typeof spawn;
}

/** Processes that die within 2 s of starting, this many times in a row: PHP can't run (not recycling). */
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
      // Windows refused to run php-cgi.exe (Smart App Control: spawn throws UNKNOWN). Don't leave the others running.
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
    const { phpCgi, args, env, log } = this.options;
    const child = (this.options.spawn ?? spawn)(phpCgi, [...args, "-b", `127.0.0.1:${port}`], {
      shell: false,
      windowsHide: true,
      env: { ...env, PHP_FCGI_MAX_REQUESTS: "500" },
      stdio: ["ignore", "ignore", "pipe"],
    });
    const startedAt = Date.now();
    this.procs.set(port, child);
    child.stderr?.setEncoding("utf8").on("data", (text: string) => {
      for (const line of text.split(/\r?\n/).filter(Boolean)) {
        log(line);
        // "Fri Dec  4 00:15:56 2026 (55800): Fatal Error ..." -> "Fatal Error ..."
        this.lastError = line.replace(/^\w{3} \w{3} +\d+ [\d:]+ \d{4} \(\d+\): /, "");
      }
    });
    child.on("error", (error) => log(`php-cgi on port ${port}: ${error.message}`));
    child.on("exit", () => {
      if (this.stopped || this.procs.get(port) !== child) return;
      this.fastExits = Date.now() - startedAt < FAST_EXIT_MS ? this.fastExits + 1 : 0;
      if (this.fastExits >= MAX_FAST_EXITS) {
        void this.stop().then(() => this.options.onFailed(this.lastError ?? "php-cgi exits right after starting"));
        return;
      }
      try {
        this.startOne(port);
      } catch (error) {
        // Blocked since the site started (e.g. Smart App Control turned on): give up instead of throwing in an event handler.
        log(`php-cgi on port ${port}: ${(error as Error).message}`);
        void this.stop().then(() => this.options.onFailed(this.lastError ?? (error as Error).message));
      }
    });
  }
}

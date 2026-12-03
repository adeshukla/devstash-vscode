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

  constructor(private readonly options: PoolOptions) {}

  get pids(): number[] {
    return [...this.procs.values()].flatMap((p) => (p.pid ? [p.pid] : []));
  }

  start(): void {
    this.stopped = false;
    this.fastExits = 0;
    for (const port of this.options.ports) this.startOne(port);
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
    child.stderr?.setEncoding("utf8").on("data", (text: string) => text.split(/\r?\n/).filter(Boolean).forEach(log));
    child.on("error", (error) => log(`php-cgi on port ${port}: ${error.message}`));
    child.on("exit", () => {
      if (this.stopped || this.procs.get(port) !== child) return;
      this.fastExits = Date.now() - startedAt < FAST_EXIT_MS ? this.fastExits + 1 : 0;
      if (this.fastExits >= MAX_FAST_EXITS) {
        void this.stop().then(() => this.options.onFailed("php-cgi exits right after starting"));
        return;
      }
      this.startOne(port);
    });
  }
}

import { spawn } from "node:child_process";
import { connect } from "node:net";
import { access, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isAlive } from "../../../stackfizz/src/lib/pidFiles";
import { myIni, type ServerSettings } from "./myIni";

/**
 * One MySQL server for every VS Code window of this user (spike b, XAMPP style). State lives in
 * `root`, outside projects and outside the extension's own storage, so updates and uninstalls never
 * touch the data:
 *   data/        the databases
 *   my.ini       written on every start from the settings
 *   lock.json    { pid, port } of the running server
 *   owners/<pid> one file per VS Code window that uses the server; the last one to close stops it
 *   mutex/       held while a window starts or stops the server (mkdir is atomic)
 */
export interface ServerOptions {
  root: string;
  /** The unpacked MySQL folder (has bin/mysqld.exe). */
  basedir: string;
  log(line: string): void;
  /** Runs SHUTDOWN as root. Injected so this file has no driver dependency. */
  shutdown(port: number, rootPassword: string): Promise<void>;
}

export interface Lock {
  pid: number;
  port: number;
}

export class BlockedError extends Error {
  constructor(readonly exe: string) {
    super(`Windows didn't let ${exe} start.`);
    this.name = "BlockedError";
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class MySqlServer {
  constructor(private readonly o: ServerOptions) {}

  get dataDir(): string {
    return join(this.o.root, "data");
  }
  get errorLog(): string {
    return join(this.o.root, "mysqld.err");
  }
  /** secure-file-priv: the only folder the server itself may read or write files in. */
  get filesDir(): string {
    return join(this.o.root, "files");
  }
  get binDir(): string {
    return join(this.o.basedir, "bin");
  }

  /** The running server, if any window started it and it still answers. */
  async live(): Promise<Lock | undefined> {
    const text = await readFile(join(this.o.root, "lock.json"), "utf8").catch(() => undefined);
    if (!text) return undefined;
    try {
      const j = JSON.parse(text) as Partial<Lock>;
      if (Number.isInteger(j.pid) && Number.isInteger(j.port) && isAlive(j.pid!) && (await answers(j.port!))) return { pid: j.pid!, port: j.port! };
    } catch {
      // Malformed: stale.
    }
    return undefined;
  }

  /** Starts the server (or joins the one already running) and records this window as a user of it. */
  async start(settings: ServerSettings, rootPassword: string): Promise<Lock> {
    return this.withMutex(async () => {
      const running = await this.live();
      if (running) {
        await this.addOwner();
        return running;
      }
      for (const d of [this.dataDir, join(this.o.root, "tmp"), this.filesDir, join(this.o.root, "owners")]) await mkdir(d, { recursive: true });
      const ini = join(this.o.root, "my.ini");
      await writeFile(ini, myIni(settings, { basedir: this.o.basedir, datadir: this.dataDir, tmpdir: join(this.o.root, "tmp"), filesDir: this.filesDir, errorLog: this.errorLog }));
      const mysqld = join(this.binDir, "mysqld.exe");

      if (!(await exists(join(this.dataDir, "mysql.ibd")))) {
        this.o.log("First start: creating the data folder (takes up to a minute).");
        if ((await readdir(this.dataDir)).length) throw new Error(`The data folder ${this.dataDir} isn't empty and isn't a MySQL data folder.`);
        await run(mysqld, [`--defaults-file=${ini}`, "--initialize-insecure", "--console"], 180_000);
      }

      // Root's password is set by an init file on every start, so it always matches SecretStorage (D2, D5).
      // The file is in our own folder, never on a command line, and deleted as soon as the server answers.
      const initFile = join(this.o.root, `init-${process.pid}.sql`);
      await writeFile(initFile, rootInitSql(rootPassword), { mode: 0o600 });
      try {
        // --no-monitor: otherwise mysqld.exe starts a monitor process that runs the real server as a
        // child, and the PID we track (and stop) would be the monitor's.
        const child = spawn(mysqld, [`--defaults-file=${ini}`, `--init-file=${initFile}`, "--no-monitor"], {
          shell: false,
          detached: true, // other windows may still use it when this one closes
          stdio: "ignore",
          windowsHide: true,
          env: minimalEnv(),
        });
        const failed = new Promise<never>((_, reject) => child.once("error", (e: NodeJS.ErrnoException) => reject(blockedOr(e, "mysqld.exe"))));
        failed.catch(() => undefined);
        child.unref();
        if (!child.pid) throw new BlockedError("mysqld.exe");
        const lock: Lock = { pid: child.pid, port: settings.port };
        for (let i = 0; i < 600; i++) {
          if (await Promise.race([answers(settings.port), failed])) {
            await writeFile(join(this.o.root, "lock.json"), JSON.stringify(lock));
            await this.addOwner();
            this.o.log(`MySQL started (PID ${lock.pid}, 127.0.0.1:${lock.port}).`);
            return lock;
          }
          if (!isAlive(child.pid)) break;
          await sleep(100);
        }
        try {
          process.kill(child.pid);
        } catch {
          // Already gone.
        }
        throw new Error(`MySQL didn't start. ${await this.lastError()}`.trim());
      } finally {
        await rm(initFile, { force: true });
      }
    });
  }

  /** Stops the server for every window. */
  async stop(rootPassword: string): Promise<void> {
    await this.withMutex(() => this.stopLocked(rootPassword));
  }

  /** This window is done with the server; the last window to leave stops it. */
  async release(rootPassword: string): Promise<void> {
    await this.withMutex(async () => {
      await rm(join(this.o.root, "owners", String(process.pid)), { force: true });
      if (!(await this.liveOwners()).length) await this.stopLocked(rootPassword);
    });
  }

  /** Joins a server another window started, so it keeps running while this window is open. */
  async attach(): Promise<Lock | undefined> {
    const lock = await this.live();
    if (lock) await this.addOwner();
    return lock;
  }

  /** After a crash of every window: a server nobody uses any more is stopped. */
  async cleanUp(rootPassword: string): Promise<boolean> {
    return this.withMutex(async () => {
      if (!(await this.live()) || (await this.liveOwners()).length) return false;
      await this.stopLocked(rootPassword);
      return true;
    });
  }

  /** Last lines of the server's own error log, for a start error message. */
  async lastError(): Promise<string> {
    const text = await readFile(this.errorLog, "utf8").catch(() => "");
    const errors = text.split(/\r?\n/).filter((l) => /\[ERROR\]/.test(l));
    return (errors.at(-1) ?? "").replace(/^.*?\[ERROR\]\s*(\[[^\]]*\]\s*)*/, "").trim();
  }

  // ---------------------------------------------------------------------------

  private async stopLocked(rootPassword: string): Promise<void> {
    const lock = await this.live();
    if (lock) {
      await this.o.shutdown(lock.port, rootPassword).catch((e: Error) => this.o.log(`Graceful shutdown failed: ${e.message}`));
      for (let i = 0; i < 300 && isAlive(lock.pid); i++) await sleep(100);
      if (isAlive(lock.pid)) {
        this.o.log(`MySQL didn't stop within 30 seconds; ending PID ${lock.pid}.`);
        try {
          process.kill(lock.pid);
        } catch {
          // Already gone.
        }
        // Wait until it's really gone: a new start would otherwise find the old one still on the port.
        for (let i = 0; i < 50 && isAlive(lock.pid); i++) await sleep(100);
      }
      this.o.log("MySQL stopped.");
    }
    await rm(join(this.o.root, "lock.json"), { force: true });
    await rm(join(this.o.root, "owners"), { recursive: true, force: true });
  }

  private async addOwner(): Promise<void> {
    await mkdir(join(this.o.root, "owners"), { recursive: true });
    await writeFile(join(this.o.root, "owners", String(process.pid)), "");
  }

  private async liveOwners(): Promise<number[]> {
    const names = await readdir(join(this.o.root, "owners")).catch(() => [] as string[]);
    const alive: number[] = [];
    for (const n of names) {
      const pid = Number(n);
      if (Number.isInteger(pid) && pid > 0 && isAlive(pid)) alive.push(pid);
      else await rm(join(this.o.root, "owners", n), { force: true });
    }
    return alive;
  }

  /** ponytail: folder mutex, stale after 60 s (a first start can take that long); fine for a few windows. */
  private async withMutex<T>(fn: () => Promise<T>): Promise<T> {
    await mkdir(this.o.root, { recursive: true });
    const m = join(this.o.root, "mutex");
    for (let i = 0; ; i++) {
      try {
        await mkdir(m);
        break;
      } catch {
        const age = Date.now() - ((await stat(m).catch(() => undefined))?.mtimeMs ?? Date.now());
        if (age > 60_000) await rm(m, { recursive: true, force: true });
        else if (i > 1200) throw new Error("Another VS Code window is busy starting or stopping the database server. Try again.");
        else await sleep(100);
      }
    }
    try {
      return await fn();
    } finally {
      await rm(m, { recursive: true, force: true });
    }
  }
}

/** SQL run by the server at every start: root's password, root from this computer only, nothing anonymous (D2). */
export function rootInitSql(password: string): string {
  if (!/^[A-Za-z0-9]{16,}$/.test(password)) throw new Error("Unexpected root password format.");
  return [
    `ALTER USER 'root'@'localhost' IDENTIFIED BY '${password}';`,
    `CREATE USER IF NOT EXISTS 'root'@'127.0.0.1' IDENTIFIED BY '${password}';`,
    `ALTER USER 'root'@'127.0.0.1' IDENTIFIED BY '${password}';`,
    "GRANT ALL PRIVILEGES ON *.* TO 'root'@'127.0.0.1' WITH GRANT OPTION;",
    "DROP USER IF EXISTS ''@'localhost', ''@'%', 'root'@'%';",
    "DROP DATABASE IF EXISTS test;",
    "",
  ].join("\n");
}

/** Only what MySQL needs from VS Code's environment: no tokens or secrets reach the server (D5). */
export function minimalEnv(): NodeJS.ProcessEnv {
  const systemRoot = process.env.SystemRoot ?? "C:\\Windows";
  return { SystemRoot: systemRoot, windir: process.env.windir ?? systemRoot, PATH: join(systemRoot, "System32"), TEMP: process.env.TEMP ?? "", TMP: process.env.TMP ?? "" };
}

/** Windows refuses to start a blocked program (Smart App Control, antivirus) with EACCES, EPERM or UNKNOWN. */
export function blockedOr(error: NodeJS.ErrnoException, exe: string): Error {
  return error.code === "EACCES" || error.code === "EPERM" || error.code === "UNKNOWN" ? new BlockedError(exe) : error;
}

function run(file: string, args: string[], timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { shell: false, stdio: ["ignore", "ignore", "pipe"], windowsHide: true, env: minimalEnv() });
    let err = "";
    child.stderr.setEncoding("utf8").on("data", (c: string) => (err = (err + c).slice(-4000)));
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.once("error", (e: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      reject(blockedOr(e, "mysqld.exe"));
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`MySQL couldn't create its data folder. ${err.split(/\r?\n/).filter((l) => /ERROR/.test(l)).at(-1) ?? ""}`.trim()));
    });
  });
}

/**
 * True once MySQL sends its greeting. An open port isn't enough: MySQL opens it before it reads
 * --init-file, and we delete that file when the server is ready (0.0.1 deleted it too early).
 */
export function answers(port: number, timeoutMs = 2000): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect(port, "127.0.0.1");
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once("data", () => done(true));
    socket.once("error", () => done(false));
    socket.once("close", () => done(false));
  });
}

const exists = (p: string) => access(p).then(
  () => true,
  () => false,
);

import { spawn } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { Transform } from "node:stream";
import { createGunzip, createGzip } from "node:zlib";
import { clientOptions } from "./myIni";
import { blockedOr, minimalEnv } from "./server";
import { redact } from "./sql";

/**
 * Import and export (feature 7): streamed through mysql.exe and mysqldump.exe, so a dump of any size
 * never sits in memory. .sql.gz works both ways. The password travels in an option file (D5).
 */
export interface DumpOptions {
  binDir: string;
  /** Private folder for the short-lived option file. */
  tmpDir: string;
  port: number;
  user: string;
  password: string;
  database: string;
  file: string;
  signal: AbortSignal;
  onProgress(done: number, total: number | undefined): void;
}

export async function importSql(o: DumpOptions): Promise<void> {
  const total = (await stat(o.file)).size;
  await withOptions(o, async (opt) => {
    let done = 0;
    const count = new Transform({
      transform(chunk: Buffer, _e, cb) {
        done += chunk.length;
        o.onProgress(done, total);
        cb(null, chunk);
      },
    });
    const args = [`--defaults-extra-file=${opt}`, `--database=${o.database}`, "--max-allowed-packet=1G", "--default-character-set=utf8mb4", "--binary-mode"];
    await runTool(join(o.binDir, "mysql.exe"), args, o, (stdin) => pipeline(createReadStream(o.file), count, ...(o.file.endsWith(".gz") ? [createGunzip()] : []), stdin));
  });
}

export async function exportSql(o: DumpOptions): Promise<void> {
  const part = `${o.file}.part`;
  await withOptions(o, async (opt) => {
    const args = [`--defaults-extra-file=${opt}`, "--single-transaction", "--quick", "--routines", "--triggers", "--events", "--no-tablespaces", "--hex-blob", "--default-character-set=utf8mb4", o.database];
    let done = 0;
    const count = new Transform({
      transform(chunk: Buffer, _e, cb) {
        done += chunk.length;
        o.onProgress(done, undefined);
        cb(null, chunk);
      },
    });
    try {
      await runTool(join(o.binDir, "mysqldump.exe"), args, o, undefined, (stdout) =>
        pipeline(stdout, count, ...(o.file.endsWith(".gz") ? [createGzip()] : []), createWriteStream(part)),
      );
      await rename(part, o.file);
    } finally {
      await rm(part, { force: true });
    }
  });
}

async function withOptions<T>(o: DumpOptions, fn: (file: string) => Promise<T>): Promise<T> {
  const file = join(o.tmpDir, `client-${process.pid}-${Date.now()}.cnf`);
  await writeFile(file, clientOptions(o.user, o.password, o.port), { mode: 0o600 });
  try {
    return await fn(file);
  } finally {
    await rm(file, { force: true });
  }
}

function runTool(
  exe: string,
  args: string[],
  o: DumpOptions,
  feed?: (stdin: NodeJS.WritableStream) => Promise<void>,
  drain?: (stdout: NodeJS.ReadableStream) => Promise<void>,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(exe, args, { shell: false, windowsHide: true, env: minimalEnv(), stdio: [feed ? "pipe" : "ignore", drain ? "pipe" : "ignore", "pipe"] });
    let err = "";
    child.stderr!.setEncoding("utf8").on("data", (c: string) => (err = (err + c).slice(-4000)));
    const abort = () => child.kill();
    o.signal.addEventListener("abort", abort, { once: true });
    const io: Array<Promise<void>> = [];
    if (feed) io.push(feed(child.stdin!).catch((e: NodeJS.ErrnoException) => (e.code === "EPIPE" ? undefined : Promise.reject(e))));
    if (drain) io.push(drain(child.stdout!));
    let ioError: Error | undefined;
    const ioDone = Promise.all(io).catch((e: Error) => {
      ioError = e;
      child.kill();
    });
    child.once("error", (e: NodeJS.ErrnoException) => reject(blockedOr(e, exe.split(/[\\/]/).pop() ?? exe)));
    child.once("exit", (code) => {
      void ioDone.then(() => {
        o.signal.removeEventListener("abort", abort);
        if (o.signal.aborted) return reject(new Error("Cancelled."));
        if (code === 0 && !ioError) return resolve();
        const line = err.split(/\r?\n/).filter((l) => l.trim() && !/Using a password/.test(l)).at(-1) ?? ioError?.message ?? `exit code ${code}`;
        reject(new Error(redact(line.replace(/^\S+\.exe: /, ""), [o.password])));
      });
    });
  });
}

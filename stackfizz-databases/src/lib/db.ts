import { readFileSync } from "node:fs";
import { join } from "node:path";
import type * as Mysql from "mysql2/promise";
import type { Connection as CoreConnection } from "mysql2";
import { ident, quoteId } from "./names";

/**
 * Everything that talks SQL to the server. mysql2 lives in its own bundle (dist/mysql.js) and loads
 * on first use, so activation stays fast (docs/TECH.md budgets).
 */
let driver: typeof Mysql | undefined;
function mysql(): typeof Mysql {
  // A computed path, so esbuild leaves it alone and doesn't bundle mysql2 into extension.js.
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- a runtime path; import() would be bundled
  driver ??= require(join(__dirname, "mysql.js")) as typeof Mysql;
  return driver;
}

export interface Login {
  port: number;
  user: string;
  password: string;
  database?: string;
}

let keyFile: string | undefined;
/**
 * MySQL 8.4 logins (caching_sha2_password) without TLS need the server's RSA public key. MySQL writes it
 * into its own data folder; we read it from there instead of asking the server for it over the wire.
 */
export function useServerKey(file: string): void {
  keyFile = file;
}
function serverKey(): string | undefined {
  try {
    return keyFile ? readFileSync(keyFile, "utf8") : undefined;
  } catch {
    return undefined; // not written yet: the login then fails with mysql2's own clear message
  }
}

export async function withConnection<T>(login: Login, fn: (c: Mysql.Connection) => Promise<T>): Promise<T> {
  const key = serverKey();
  const c = await mysql().createConnection({
    host: "127.0.0.1",
    ...(key ? { serverPublicKey: key } : {}),
    port: login.port,
    user: login.user,
    password: login.password,
    ...(login.database ? { database: login.database } : {}),
    charset: "utf8mb4",
    dateStrings: true,
    supportBigNumbers: true,
    bigNumberStrings: true,
    multipleStatements: false,
    connectTimeout: 5000,
  });
  try {
    return await fn(c);
  } finally {
    c.destroy();
  }
}

export async function shutdown(port: number, rootPassword: string): Promise<void> {
  await withConnection({ port, user: "root", password: rootPassword }, (c) => c.query("SHUTDOWN"));
}

/** A utf8mb4 database and a user with privileges on that database only (feature 4, D3). */
export async function createDatabase(port: number, rootPassword: string, db: string, user: string, password: string): Promise<void> {
  await withConnection({ port, user: "root", password: rootPassword }, async (c) => {
    await c.query(`CREATE DATABASE IF NOT EXISTS ${ident(db)} CHARACTER SET utf8mb4`);
    await c.query("CREATE USER IF NOT EXISTS ?@'127.0.0.1' IDENTIFIED BY ?", [user, password]);
    await c.query("ALTER USER ?@'127.0.0.1' IDENTIFIED BY ?", [user, password]);
    await c.query(`GRANT ALL PRIVILEGES ON ${ident(db)}.* TO ?@'127.0.0.1'`, [user]);
  });
}

export async function dropDatabase(port: number, rootPassword: string, db: string, user: string): Promise<void> {
  await withConnection({ port, user: "root", password: rootPassword }, async (c) => {
    await c.query(`DROP DATABASE IF EXISTS ${ident(db)}`);
    await c.query("DROP USER IF EXISTS ?@'127.0.0.1'", [user]);
  });
}

export async function databaseExists(port: number, rootPassword: string, db: string): Promise<boolean> {
  return withConnection({ port, user: "root", password: rootPassword }, async (c) => {
    const [rows] = await c.query("SELECT 1 FROM information_schema.schemata WHERE schema_name = ?", [db]);
    return (rows as unknown[]).length > 0;
  });
}

export interface TableInfo {
  name: string;
  /** InnoDB's estimate; exact counts on big tables are slow. */
  rows: number;
  bytes: number;
}

export async function listTables(login: Login & { database: string }): Promise<TableInfo[]> {
  return withConnection(login, async (c) => {
    const [rows] = await c.query(
      "SELECT table_name AS name, COALESCE(table_rows, 0) AS `rows`, COALESCE(data_length + index_length, 0) AS bytes FROM information_schema.tables WHERE table_schema = ? ORDER BY table_name",
      [login.database],
    );
    return (rows as Array<{ name: string; rows: string | number; bytes: string | number }>).map((r) => ({ name: r.name, rows: Number(r.rows), bytes: Number(r.bytes) }));
  });
}

export type Cell = string | number | null;
export interface Result {
  columns: string[];
  rows: Cell[][];
  /** More rows exist than were returned. */
  truncated: boolean;
  affected?: number;
}

/** One page of a table: never the whole table (feature 8). */
export async function page(login: Login & { database: string }, table: string, offset: number, limit = 100): Promise<Result> {
  return withConnection(login, async (c) => {
    const [rows, fields] = await c.query({ sql: `SELECT * FROM ${quoteId(table)} LIMIT ? OFFSET ?`, rowsAsArray: true }, [limit + 1, offset]);
    const list = rows as unknown[][];
    return { columns: (fields ?? []).map((f) => f.name), rows: list.slice(0, limit).map(cells), truncated: list.length > limit };
  });
}

/** Reads run in a READ ONLY transaction with a time limit, and stop after `max` rows. */
export async function runRead(login: Login & { database: string }, sql: string, max = 1000): Promise<Result> {
  return withConnection(login, async (c) => {
    await c.query("SET SESSION max_execution_time = 30000");
    await c.query("START TRANSACTION READ ONLY");
    return new Promise<Result>((resolve, reject) => {
      const result: Result = { columns: [], rows: [], truncated: false };
      // The promise wrapper has no streaming; its underlying connection (untyped field) does.
      const core = (c as unknown as { connection: CoreConnection }).connection;
      const q = core.query({ sql, rowsAsArray: true });
      q.on("fields", (fields: Array<{ name: string }>) => (result.columns = fields.map((f) => f.name)));
      q.on("result", (row: unknown) => {
        if (!Array.isArray(row)) return; // OK packet of a statement without rows
        if (result.rows.length >= max) {
          result.truncated = true;
          core.destroy();
          resolve(result);
          return;
        }
        result.rows.push(cells(row));
      });
      q.on("error", reject);
      q.on("end", () => resolve(result));
    });
  });
}

/** A statement the user confirmed. */
export async function runWrite(login: Login & { database: string }, sql: string): Promise<Result> {
  return withConnection(login, async (c) => {
    const [res, fields] = await c.query({ sql, rowsAsArray: true });
    if (Array.isArray(res)) return { columns: (fields ?? []).map((f) => f.name), rows: (res as unknown[][]).slice(0, 1000).map(cells), truncated: res.length > 1000 };
    return { columns: [], rows: [], truncated: false, affected: (res as { affectedRows?: number }).affectedRows ?? 0 };
  });
}

function cells(row: unknown[]): Cell[] {
  return row.map((v) => {
    if (v === null || v === undefined) return null;
    if (typeof v === "number" || typeof v === "string") return v;
    if (Buffer.isBuffer(v)) return `(binary, ${v.length} bytes)`;
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  });
}

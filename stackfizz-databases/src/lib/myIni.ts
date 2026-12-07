/**
 * The server's my.ini (spike c). Small by default, adjustable in Database Server Settings for big
 * databases. Security lines (bind-address, local-infile, secure-file-priv) are not settings.
 */
export interface ServerSettings {
  port: number;
  /** InnoDB buffer pool: how much of the data stays in memory. The main knob for big databases. */
  memoryMB: number;
  /** Largest single statement or row (max_allowed_packet). Big imports with large rows need more. */
  maxPacketMB: number;
  maxConnections: number;
  /** Faster writes and imports; may lose the last second of writes if Windows itself crashes. */
  fastWrites: boolean;
}

export const DEFAULT_SETTINGS: ServerSettings = { port: 3306, memoryMB: 128, maxPacketMB: 64, maxConnections: 50, fastWrites: true };

export const LIMITS = {
  port: [1024, 65535],
  memoryMB: [64, 65536],
  maxPacketMB: [4, 1024],
  maxConnections: [10, 1000],
} as const;

/** Names of the settings that are out of range. */
export function invalidSettings(s: ServerSettings): Array<keyof ServerSettings> {
  const bad: Array<keyof ServerSettings> = [];
  for (const key of Object.keys(LIMITS) as Array<keyof typeof LIMITS>) {
    const [min, max] = LIMITS[key];
    const v = s[key];
    if (!Number.isInteger(v) || v < min || v > max) bad.push(key);
  }
  if (typeof s.fastWrites !== "boolean") bad.push("fastWrites");
  return bad;
}

export interface IniPaths {
  basedir: string;
  datadir: string;
  tmpdir: string;
  /** The only folder the server may read or write files in (secure-file-priv). */
  filesDir: string;
  errorLog: string;
}

export function myIni(s: ServerSettings, p: IniPaths): string {
  const redoMB = Math.min(2048, Math.max(48, Math.round(s.memoryMB / 2)));
  const lines = [
    "# Written by Stackfizz Databases each time the server starts. Edit Database Server Settings instead.",
    "[mysqld]",
    `basedir=${path(p.basedir)}`,
    `datadir=${path(p.datadir)}`,
    `tmpdir=${path(p.tmpdir)}`,
    `log-error=${path(p.errorLog)}`,
    `port=${s.port}`,
    // Security (docs/SECURITY.md D1, D4): this computer only, no LOAD DATA LOCAL, file access in one folder.
    "bind-address=127.0.0.1",
    "skip-name-resolve",
    "local-infile=0",
    `secure-file-priv=${path(p.filesDir)}`,
    "character-set-server=utf8mb4",
    // Small and quiet for development (spike c).
    "performance_schema=OFF",
    "skip-log-bin",
    `max_connections=${s.maxConnections}`,
    `max_allowed_packet=${s.maxPacketMB}M`,
    `innodb_buffer_pool_size=${s.memoryMB}M`,
    "innodb_log_buffer_size=16M",
    `innodb_redo_log_capacity=${redoMB}M`,
    `innodb_flush_log_at_trx_commit=${s.fastWrites ? 2 : 1}`,
    "table_open_cache=400",
    "key_buffer_size=8M",
    "tmp_table_size=32M",
    "max_heap_table_size=32M",
    // MySQL's X Protocol would listen on 33060 on every network interface.
    "mysqlx=OFF",
    "",
    "[client]",
    "host=127.0.0.1",
    `port=${s.port}`,
    "default-character-set=utf8mb4",
    "",
  ];
  return lines.join("\n");
}

/** Option-file path: forward slashes, quoted. Quotes and line breaks can't appear in our storage paths. */
function path(p: string): string {
  if (/["\r\n]/.test(p)) throw new Error(`Unusable path: ${p}`);
  return `"${p.replaceAll("\\", "/")}"`;
}

/**
 * Option file that carries a password to the client tools (D5), so it never shows on a command line.
 * Values are quoted; our passwords are letters and digits only, the escaping is a second fence.
 */
export function clientOptions(user: string, password: string, port: number): string {
  const q = (v: string) => `"${v.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
  return ["[client]", `user=${q(user)}`, `password=${q(password)}`, "host=127.0.0.1", `port=${port}`, "default-character-set=utf8mb4", ""].join("\n");
}

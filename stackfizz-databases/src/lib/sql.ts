/**
 * The viewer's SQL box (feature 8). A statement counts as a read only if this check is sure; anything
 * else asks first. The viewer also runs reads in a READ ONLY transaction, so the server is the final word.
 */
const READ = new Set(["select", "show", "describe", "desc", "explain", "help", "table", "values"]);

export function isReadOnly(sql: string): boolean {
  if (sql.includes("/*!") || sql.includes("/*M!")) return false; // executable comments
  const s = stripStrings(stripComments(sql)).trim().replace(/;\s*$/, "");
  if (!s || s.includes(";")) return false; // one statement only
  const first = /^[a-z]+/i.exec(s)?.[0]?.toLowerCase();
  if (!first || !READ.has(first)) return false;
  // SELECT … INTO OUTFILE / @var, row locks, and EXPLAIN ANALYZE (which runs the statement).
  return !/\b(into|for\s+update|lock\s+in\s+share\s+mode|analyze)\b/i.test(s);
}

function stripComments(sql: string): string {
  return sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(--\s|#)[^\n]*/g, " ");
}

function stripStrings(sql: string): string {
  return sql.replace(/'(?:\\.|''|[^'\\])*'|"(?:\\.|""|[^"\\])*"|`(?:``|[^`])*`/g, "''");
}

export interface UrlParts {
  user: string;
  password?: string;
  host: string;
  port: number;
  database: string;
}

/** mysql://user:password@127.0.0.1:3306/db, understood by most clients and frameworks. */
export function connectionUrl(c: UrlParts): string {
  const auth = encodeURIComponent(c.user) + (c.password ? `:${encodeURIComponent(c.password)}` : "");
  return `mysql://${auth}@${c.host}:${c.port}/${encodeURIComponent(c.database)}`;
}

/** Escapes text for a log line: every known secret and anything that looks like a password value. */
export function redact(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const s of secrets) if (s.length >= 8) out = out.split(s).join("********");
  return out
    .replace(/(password\s*[=:]\s*)("[^"]*"|'[^']*'|\S+)/gi, "$1********")
    .replace(/(identified\s+by\s+)('[^']*'|"[^"]*")/gi, "$1'********'")
    .replace(/(mysql:\/\/[^:/@\s]+:)[^@\s]+@/gi, "$1********@");
}

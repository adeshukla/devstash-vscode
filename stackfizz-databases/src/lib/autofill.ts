/**
 * Connection autofill (docs/PLAN.md feature 6). Pure text edits: only the database keys change;
 * every other line, comment, quote style and line ending stays as it was.
 */
export interface Connection {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

export interface Change {
  key: string;
  before: string | undefined;
  after: string;
}

export interface Plan {
  changes: Change[];
  text: string;
}

/** Values for a Laravel or generic .env. `driver` is "mariadb" for Laravel 11+ apps that define it, else "mysql". */
export function envValues(c: Connection, driver: "mariadb" | "mysql"): Record<string, string> {
  return {
    DB_CONNECTION: driver,
    DB_HOST: c.host,
    DB_PORT: String(c.port),
    DB_DATABASE: c.database,
    DB_USERNAME: c.user,
    DB_PASSWORD: c.password,
  };
}

const ENV_LINE = /^(\s*(?:export\s+)?)([A-Za-z_][A-Za-z0-9_]*)(\s*=\s*)(.*)$/;
const ENV_COMMENTED = /^\s*#\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/;

/**
 * Sets `values` in .env text. A key that only exists commented out ("# DB_HOST=…", as in Laravel's
 * SQLite default) is uncommented in place; a missing key goes after the last DB_ line. An existing
 * DATABASE_URL (Prisma, Django, Rails) is updated too, but never added.
 */
export function planEnv(text: string, values: Record<string, string>, databaseUrl?: string): Plan {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.length ? text.split(/\r?\n/) : [];
  const wanted: Record<string, string> = { ...values };
  const changes: Change[] = [];
  const done = new Set<string>();

  lines.forEach((line, i) => {
    const m = ENV_LINE.exec(line);
    if (!m) return;
    const [, prefix, key, eq, rest] = m as unknown as [string, string, string, string, string];
    const after = key === "DATABASE_URL" && databaseUrl !== undefined && !done.has(key) ? databaseUrl : wanted[key];
    if (after === undefined || done.has(key)) return;
    done.add(key);
    const { value, quote, suffix } = splitValue(rest);
    if (value === after) return;
    changes.push({ key, before: value, after });
    lines[i] = `${prefix}${key}${eq}${quote}${quote ? escapeEnv(after, quote) : after}${quote}${suffix}`;
  });

  for (const key of Object.keys(wanted)) {
    if (done.has(key)) continue;
    const commented = lines.findIndex((l) => ENV_COMMENTED.exec(l)?.[1] === key);
    const line = `${key}=${needsQuotes(wanted[key]!) ? `"${escapeEnv(wanted[key]!, '"')}"` : wanted[key]}`;
    if (commented >= 0) lines[commented] = line;
    else {
      const lastDb = lines.reduce((at, l, i) => (/^\s*#?\s*DB_/.test(l) ? i : at), -1);
      if (lastDb >= 0) lines.splice(lastDb + 1, 0, line);
      else {
        if (lines.length && lines.at(-1) === "") lines.pop();
        lines.push(line, "");
      }
    }
    done.add(key);
    changes.push({ key, before: undefined, after: wanted[key]! });
  }
  return { changes, text: lines.join(eol) };
}

function splitValue(rest: string): { value: string; quote: string; suffix: string } {
  const q = rest[0];
  if (q === '"' || q === "'") {
    let end = 1;
    while (end < rest.length && rest[end] !== q) end += rest[end] === "\\" && q === '"' ? 2 : 1;
    if (end < rest.length) return { value: unescapeEnv(rest.slice(1, end), q), quote: q, suffix: rest.slice(end + 1) };
  }
  const hash = rest.search(/\s+#/);
  return hash >= 0 ? { value: rest.slice(0, hash), quote: "", suffix: rest.slice(hash) } : { value: rest.trimEnd(), quote: "", suffix: rest.slice(rest.trimEnd().length) };
}

const needsQuotes = (v: string) => v === "" ? false : /[\s#"'$\\]/.test(v);
const escapeEnv = (v: string, q: string) => (q === '"' ? v.replaceAll("\\", "\\\\").replaceAll('"', '\\"') : v);
const unescapeEnv = (v: string, q: string) => (q === '"' ? v.replace(/\\(.)/g, "$1") : v);

/** wp-config.php keys. WordPress takes the port in DB_HOST as "host:port". */
export function wpValues(c: Connection): Record<string, string> {
  return { DB_NAME: c.database, DB_USER: c.user, DB_PASSWORD: c.password, DB_HOST: `${c.host}:${c.port}` };
}

/** Changes only the value inside define( 'DB_…', '…' ) for the given keys. Missing defines are reported, not added. */
export function planWpConfig(text: string, values: Record<string, string>): Plan & { missing: string[] } {
  const changes: Change[] = [];
  const found = new Set<string>();
  const out = text.replace(/(define\s*\(\s*(['"])(DB_[A-Z_]+)\2\s*,\s*)(['"])((?:\\.|(?!\4).)*)\4/g, (all, head: string, _q: string, key: string, quote: string, raw: string) => {
    const after = values[key];
    if (after === undefined || found.has(key)) return all;
    found.add(key);
    const before = raw.replace(/\\(['"\\])/g, "$1");
    if (before === after) return all;
    changes.push({ key, before, after });
    return `${head}${quote}${after.replaceAll("\\", "\\\\").replaceAll(quote, `\\${quote}`)}${quote}`;
  });
  return { changes, text: out, missing: Object.keys(values).filter((k) => !found.has(k)) };
}

/** Laravel 11+ ships a "mariadb" connection; older apps only know "mysql". */
export function laravelDriver(databasePhp: string | undefined, engine: "mariadb" | "mysql"): "mariadb" | "mysql" {
  return engine === "mariadb" && databasePhp !== undefined && /['"]mariadb['"]\s*=>/.test(databasePhp) ? "mariadb" : "mysql";
}

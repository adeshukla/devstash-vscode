import { isSafeName } from "@devstack/api";

/**
 * The `databases` list in .stackfizz.json. Only names and versions live there: never passwords or
 * paths (it's committed, so teammates get the same database names).
 */
export const ENGINE = "mysql";
export const ENGINE_VERSION = "8.4";
const MAX = 10; // Core's schema limit

type Json = Record<string, unknown>;

export function parseJsonObject(text: string | undefined): Json | undefined {
  if (text === undefined) return {};
  try {
    const j: unknown = JSON.parse(text);
    return typeof j === "object" && j !== null && !Array.isArray(j) ? (j as Json) : undefined;
  } catch {
    return undefined;
  }
}

/** Our databases in the config (other engines and malformed entries are left alone). */
export function databaseNames(config: Json): string[] {
  const list = Array.isArray(config.databases) ? (config.databases as unknown[]) : [];
  return list.flatMap((d) => {
    const e = d as { engine?: unknown; name?: unknown };
    return e && e.engine === ENGINE && typeof e.name === "string" && isSafeName(e.name) ? [e.name] : [];
  });
}

export function withDatabase(config: Json, name: string): Json {
  if (!isSafeName(name)) throw new Error(`Unsafe database name: ${name}`);
  const list = Array.isArray(config.databases) ? [...(config.databases as unknown[])] : [];
  if (databaseNames(config).includes(name)) return config;
  if (list.length >= MAX) throw new Error(`A project can list at most ${MAX} databases.`);
  list.push({ engine: ENGINE, version: ENGINE_VERSION, name });
  return { ...config, databases: list };
}

export function withoutDatabase(config: Json, name: string): Json {
  if (!Array.isArray(config.databases)) return config;
  const list = (config.databases as unknown[]).filter((d) => !((d as { engine?: unknown }).engine === ENGINE && (d as { name?: unknown }).name === name));
  const out: Json = { ...config, databases: list };
  if (!list.length) delete out.databases;
  return out;
}

/** "shop", then "shop-2", "shop-3"… the first name not in `taken`. */
export function freeName(base: string, taken: readonly string[]): string {
  if (!taken.includes(base)) return base;
  for (let i = 2; ; i++) {
    const suffix = `-${i}`;
    const name = base.slice(0, 63 - suffix.length).replace(/-+$/, "") + suffix;
    if (!taken.includes(name)) return name;
  }
}

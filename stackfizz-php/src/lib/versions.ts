/** PHP versions in Core's runtime manifest (Windows x64 NTS). "8.4" means the pinned patch release. */
export const PHP_VERSIONS: Readonly<Record<string, string>> = { "8.3": "8.3.37", "8.4": "8.4.28", "8.5": "8.5.13" };
export const DEFAULT_PHP = "8.4";
export const CADDY_VERSION = "2.11.9";

/** "8.4" or "8.4.28" → "8.4.28"; anything else → undefined. */
export function resolvePhp(version: string): string | undefined {
  return PHP_VERSIONS[version] ?? (Object.values(PHP_VERSIONS).includes(version) ? version : undefined);
}

/** "8.4.28" → "8.4" for display. */
export const shortPhp = (full: string) => full.split(".").slice(0, 2).join(".");

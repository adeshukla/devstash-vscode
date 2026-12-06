/**
 * PHP in Core's runtime manifest: only 8.5.13, the official Windows x64 TS build (decided 2026-12-05).
 * It is the only PHP with the PHP2Shell and PHPAfterShell fixes that Windows Smart App Control lets run
 * (it knows these exact files from XAMPP); 8.4.28 is blocked and 8.3.37's OPcache is blocked.
 */
export const PHP_VERSIONS: Readonly<Record<string, string>> = { "8.5": "8.5.13" };
export const DEFAULT_PHP = "8.5";
export const CADDY_VERSION = "2.11.9";

/**
 * "8.5" or "8.5.13" → "8.5.13". Any other PHP 7 or 8 version (an older .stackfizz.json or setting) runs on
 * the default, so the site still starts; the caller tells the user. Anything else → undefined.
 */
export function resolvePhp(version: string): string | undefined {
  const exact = PHP_VERSIONS[version] ?? (Object.values(PHP_VERSIONS).includes(version) ? version : undefined);
  return exact ?? (/^[78](\.\d+){0,2}$/.test(version) ? PHP_VERSIONS[DEFAULT_PHP] : undefined);
}

/** "8.5.13" → "8.5" for display. */
export const shortPhp = (full: string) => full.split(".").slice(0, 2).join(".");

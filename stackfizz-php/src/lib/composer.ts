/** Composer from Core's runtime manifest (a single composer.phar). */
export const COMPOSER_VERSION = "2.11.3";

/**
 * composer.bat for the terminal PATH: runs the site's PHP on composer.phar with the user's arguments.
 * We never run Composer ourselves (no install, no scripts); the user types `composer ...`.
 * '%' would expand inside a .bat even in quotes, and '"' would end the quoting, so both are refused.
 */
export function composerShim(phpExe: string, phar: string): string {
  for (const p of [phpExe, phar]) if (/[%"\r\n\0]/.test(p)) throw new Error(`Unsafe path for composer.bat: ${JSON.stringify(p)}`);
  return `@echo off\r\n"${phpExe}" "${phar}" %*\r\n`;
}

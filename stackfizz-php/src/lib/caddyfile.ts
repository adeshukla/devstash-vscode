import { posix, win32 } from "node:path";

/** Absolute on either Windows or POSIX, so the check behaves the same on every OS (and in CI). */
const isAbsolute = (p: string) => posix.isAbsolute(p) || win32.isAbsolute(p);

export interface SiteConfig {
  domain: string; // validated: *.localhost or *.test
  port: number; // 1024-65535
  root: string; // absolute path inside the workspace (checked by caller with resolveInside)
  fastcgi: { host: "127.0.0.1"; port: number };
}

const DOMAIN = /^([a-z0-9-]+\.)*[a-z0-9-]+\.(localhost|test)$/;
// Caddyfile tokens are whitespace-delimited; block any character that could start a new directive or token.
const SAFE_PATH = /^[^\s{}"'`#\n\r;]+$/;

export function validateSite(site: SiteConfig): string[] {
  const errors: string[] = [];
  if (!DOMAIN.test(site.domain)) errors.push("domain must end in .localhost or .test");
  if (!Number.isInteger(site.port) || site.port < 1024 || site.port > 65535) errors.push("port must be 1024-65535");
  if (!isAbsolute(site.root) || !SAFE_PATH.test(site.root.replaceAll("\\", "/"))) errors.push("root must be an absolute path without spaces or special characters");
  if (site.fastcgi.host !== "127.0.0.1") errors.push("PHP must listen on 127.0.0.1");
  if (!Number.isInteger(site.fastcgi.port) || site.fastcgi.port < 1024 || site.fastcgi.port > 65535) errors.push("fastcgi port must be 1024-65535");
  return errors;
}

/** Builds a Caddyfile for one local PHP site. Throws if any value is unsafe. */
export function generateCaddyfile(site: SiteConfig): string {
  const errors = validateSite(site);
  if (errors.length) throw new Error(`Unsafe site config: ${errors.join("; ")}`);
  const root = site.root.replaceAll("\\", "/");
  return [
    "{",
    "\tadmin off",
    "\tauto_https off",
    "}",
    "",
    `http://${site.domain}:${site.port} {`,
    `\tbind 127.0.0.1`,
    `\troot * ${root}`,
    `\tphp_fastcgi ${site.fastcgi.host}:${site.fastcgi.port}`,
    "\tfile_server",
    "\tencode gzip",
    "}",
    "",
  ].join("\n");
}

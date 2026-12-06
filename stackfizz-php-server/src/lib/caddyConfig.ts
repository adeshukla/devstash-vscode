import { posix, win32 } from "node:path";
import { isSafeName } from "@devstack/api";

/**
 * Caddy's JSON config for the shared server and for one site route (docs/SECURITY.md P1–P5).
 * Built as objects and sent with JSON.stringify, so there is no text to inject into. Strings that
 * Caddy reads are still checked: Caddy expands {placeholders} inside them (for example {env.SECRET}).
 */

export const SERVER = "sf";
export const CATCH_ALL_ID = "sf-catchall";

export interface Site {
  /** Safe name, unique per Caddy: lowercase letters, digits, dashes. */
  id: string;
  /** Local domain only (*.localhost or *.test), same rule as .stackfizz.json. */
  domain: string;
  /** Absolute document root, already resolved inside the project by the caller. */
  root: string;
  /** PHP built-in server (php.exe -S) ports on 127.0.0.1. */
  phpPorts: readonly number[];
  /** The owning window's live-reload server on 127.0.0.1 (serves /__stackfizz/*). */
  reloadPort: number;
}

const DOMAIN = /^([a-z0-9-]+\.)*[a-z0-9-]+\.(localhost|test)$/;
const isAbsolute = (p: string) => win32.isAbsolute(p) || posix.isAbsolute(p);
const isPort = (p: number) => Number.isInteger(p) && p >= 1024 && p <= 65535;

export function validateSite(site: Site): string[] {
  const errors: string[] = [];
  if (!isSafeName(site.id)) errors.push("id must be lowercase letters, digits and dashes");
  if (site.domain.length > 253 || !DOMAIN.test(site.domain)) errors.push("domain must end in .localhost or .test");
  // Control characters could split log lines; braces would be read as Caddy placeholders.
  // eslint-disable-next-line no-control-regex -- matching control characters is the point
  if (!isAbsolute(site.root) || /[\0-\x1f{}]/.test(site.root) || site.root.split(/[\\/]/).includes("..")) {
    errors.push("root must be an absolute path without control characters, braces or ..");
  }
  if (!isPort(site.reloadPort)) errors.push("reload port must be 1024-65535");
  if (site.phpPorts.length === 0 || site.phpPorts.length > 32 || !site.phpPorts.every(isPort)) errors.push("PHP ports must be 1-32 ports from 1024 to 65535");
  return errors;
}

export const routeId = (siteId: string) => `sf-${siteId}`;

export const ACCESS_LOGGER = "http.log.access.sf";

/**
 * Shared server: loopback only, no automatic HTTPS (it would switch to TLS and touch the trust store),
 * unknown hosts get 421. Caddy's own messages and the access log (JSON lines) go to files the windows read.
 */
export function baseConfig(adminPort: number, listenPorts: readonly number[], logs: { caddyLog: string; accessLog: string }): object {
  if (!isPort(adminPort) || listenPorts.length === 0 || !listenPorts.every(isPort)) throw new Error("Unsafe Caddy config: invalid port");
  for (const f of [logs.caddyLog, logs.accessLog]) {
    // eslint-disable-next-line no-control-regex -- matching control characters is the point
    if (!isAbsolute(f) || /[\0-\x1f{}]/.test(f)) throw new Error("Unsafe Caddy config: invalid log path");
  }
  const admin = `127.0.0.1:${adminPort}`;
  return {
    // persist false: don't write autosave.json into the user's AppData.
    admin: { listen: admin, enforce_origin: true, origins: [admin], config: { persist: false } },
    logging: {
      logs: {
        default: { writer: { output: "file", filename: logs.caddyLog }, level: "WARN", exclude: [ACCESS_LOGGER] },
        access: { writer: { output: "file", filename: logs.accessLog }, encoder: { format: "json" }, include: [ACCESS_LOGGER] },
      },
    },
    apps: {
      http: {
        servers: {
          [SERVER]: {
            listen: [...new Set(listenPorts)].map((p) => `127.0.0.1:${p}`),
            automatic_https: { disable: true },
            logs: { default_logger_name: "sf" },
            routes: [{ "@id": CATCH_ALL_ID, handle: [{ handler: "static_response", status_code: 421, body: "Unknown site" }] }],
          },
        },
      },
    },
  };
}

/** One site: host match, hidden files blocked, no-store, folder redirect, static files, then PHP. */
export function siteRoute(site: Site): object {
  const errors = validateSite(site);
  if (errors.length) throw new Error(`Unsafe site config: ${errors.join("; ")}`);
  return {
    "@id": routeId(site.id),
    match: [{ host: [site.domain] }],
    terminal: true,
    handle: [
      {
        handler: "subroute",
        routes: [
          { handle: [{ handler: "vars", root: site.root.replaceAll("\\", "/") }] },
          { handle: [{ handler: "headers", response: { set: { "Cache-Control": ["no-store"] } } }] },
          // Live-reload client and WebSocket, served by the window that owns this site (spike d).
          {
            match: [{ path: ["/__stackfizz/*"] }],
            handle: [{ handler: "reverse_proxy", upstreams: [{ dial: `127.0.0.1:${site.reloadPort}` }] }],
            terminal: true,
          },
          // .env, .git, .htaccess ...: 404. RE2 has no look-ahead, so .well-known is excluded with "not".
          {
            match: [{ path_regexp: { pattern: "/\\." }, not: [{ path: ["/.well-known/*"] }] }],
            handle: [{ handler: "static_response", status_code: 404 }],
            terminal: true,
          },
          {
            match: [{ file: { try_files: ["{http.request.uri.path}/index.php"] }, not: [{ path: ["*/"] }] }],
            handle: [
              {
                handler: "static_response",
                status_code: 308,
                headers: { Location: ["./{http.request.orig_uri.path.file_escaped}/{http.request.orig_uri.prefixed_query}"] },
              },
            ],
          },
          // Existing files that aren't PHP (CSS, images, JS): Caddy serves them, so PHP's one-at-a-time servers only run PHP.
          // Any ".php" or ":" in the path goes to PHP: Windows opens index.php for "index.php." and "index.php::$DATA",
          // which a plain *.php match would serve as source code.
          {
            match: [{ file: { try_files: ["{http.request.uri.path}"] }, not: [{ path: ["*/"] }, { path_regexp: { pattern: "(?i)\\.php|:" } }] }],
            handle: [{ handler: "file_server" }],
            terminal: true,
          },
          // Everything else: PHP's built-in server with the original URL; its router picks the script (inject.ts ROUTER_PHP).
          {
            handle: [
              {
                handler: "reverse_proxy",
                // A PHP process that is busy or restarting: retry another one meanwhile (spike a).
                load_balancing: { try_duration: "3s", try_interval: "20ms" },
                upstreams: site.phpPorts.map((p) => ({ dial: `127.0.0.1:${p}` })),
              },
            ],
          },
        ],
      },
    ],
  };
}

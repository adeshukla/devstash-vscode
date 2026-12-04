# Stackfizz PHP Server: security

Suite rules in `../docs/SECURITY-PLAN.md` apply (T1–T13). This file is the threat model for what this extension adds. Every control needs a **test** (unit or integration) or a **written check** (manual checklist in PROGRESS.md).

## Assets
Source code and `.env` files in the project; the user's machine (we start long-running processes); the network (we open ports).

## Attackers
1. A **web page** in the user's browser (DNS rebinding, cross-site requests to loopback ports).
2. A **malicious repository** opened in VS Code (`.stackfizz.json`, file names, symlinks).
3. A **device on the same network**.
4. A **tampered download** or npm package.

## Threats and controls

| # | Threat | Control | Proof |
| --- | --- | --- | --- |
| P1 | LAN device reaches Caddy, php-cgi, the admin API or the reload socket | Every listener binds `127.0.0.1` (no firewall prompt). php-cgi `-b 127.0.0.1:<port>` | Unit: generated config has only `127.0.0.1` listeners. Integration: connect via the LAN address fails |
| P2 | DNS rebinding: a hostile page resolves `evil.com` to 127.0.0.1 and reads the site | Every Caddy route matches only our `*.localhost` hosts; a last catch-all route answers 421 | Unit: config has a host matcher per route + catch-all. Integration: request with `Host: evil.com` → 421 |
| P3 | A web page drives Caddy's admin API (load config = run anything) | Admin on loopback only (named pipe if spike e confirms it works on Windows); `enforce_origin` with only our origin; never on the site port | Integration: `fetch` with `Origin: http://evil.com` and with a rebinding `Host` → rejected |
| P4 | Injection into the server config through domain, root or folder names (newlines, braces, quotes, `..`) | Config is a **JSON object** built by a pure function and sent with `JSON.stringify` (no text templating). Domain checked with the schema regex; root must pass `resolveInside(project)`; ports are integers | Unit: injection cases (`\n`, `{}`, `"`, `` ` ``, `..`, absolute paths, Unicode look-alikes) are rejected or stay inert strings |
| P5 | Serving files outside the doc root, or hidden files (`.env`, `.git`) | Root resolved inside the project; a route returns 404 for any path segment starting with `.` (except `.well-known`); PHP `open_basedir` = project + temp dir | Unit: hide route present. Integration: `/.env`, `/.git/config`, `/%2e%2e/` → 404 |
| P6 | Symlink in the repo points outside the root (`public/x → C:\Users`) | PHP: `open_basedir` blocks it. Static files: Caddy follows symlinks and has no switch to refuse them; **open risk**, see "Known gaps" | Integration test for PHP; written check for static |
| P7 | Command injection when spawning PHP/Caddy | `spawn(file, args[], { shell: false })` only, binaries only from `runtimes.ensure()`; no `exec`/`execSync` (ESLint blocks them) | Lint + code review checklist below |
| P8 | Leftover processes keep ports open after a crash | PIDs tracked (Core's PID files, see open question); orphans offered for cleanup on next start; Caddy exits when its last site is removed | Manual: kill the extension host, reopen, no orphans |
| P9 | Malicious `.stackfizz.json` points at a program or a secret | Core validates it (zod, strict); it holds versions, a relative root, a local domain and a port. We never write secrets or program paths to it | Unit: settings validation; written check of the Save output |
| P10 | Restricted Mode workspace starts a server | `untrustedWorkspaces: "limited"`; Core refuses `start` and `runtimes.ensure` when untrusted; we check `isTrusted` before spawning too | Integration: `scripts/test-restricted.mjs` (untrusted folder → start refused, no process, no download) ✓ |
| P11 | Tampered PHP/Caddy/Composer download | Only manifest entries; HTTPS + allowlisted host; SHA-256 pinned; license shown before first download (all in Core) | Core's tests; checksums verified by hand when adding entries |
| P12 | Composer scripts run arbitrary code | We never run Composer ourselves in v0.1. Later: ask first, offer `--no-scripts` | Code review |
| P13 | Reload script injected into JSON, downloads or streams (breaks apps or leaks) | Inject only when `Content-Type: text/html`, not `Content-Disposition: attachment`, not `X-Requested-With`, not chunked streams | Unit: classification table |
| P14 | Reload WebSocket used cross-site | Same-origin check on upgrade (Core's `isSameOrigin`), 1 KB max payload, messages are server→client only | Unit |
| P15 | Webview (settings form, dashboard) XSS or forged messages | CSP `default-src 'none'`, nonce scripts, `--vscode-*` colours only, every message validated with zod | Unit: message schema. Written check: CSP string |
| P16 | Secrets leak to logs or webview | Error log shows PHP's own output only; we never read `.env`; no env vars from the project passed to processes | Written check |
| P17 | Dangerous PHP defaults | `allow_url_include=Off`, `expose_php=Off`, `display_errors` only because it's local-only (P1) | Unit: php.ini generator |

## Known gaps (v0.1)
- **Static-file symlinks (P6):** Caddy follows symlinks. Decision: accept and document it in the README. Sites start only in trusted folders, and a trusted repo's author can already run code on this machine. PHP is still held inside the project by `open_basedir`.
- **INI values (P7/P9):** paths passed to PHP as `-d` are double-quoted. `;` (comment / open_basedir separator), `"` and `${` are refused, since INI expands `${...}`. composer.bat refuses `%` and `"`.
- **Other local users / processes** can reach loopback ports. Same as every local dev server; documented in README.

## Before every release
- [ ] Every row above has its test or written check ticked in PROGRESS.md
- [ ] No new `spawn` without `shell: false` and an args array
- [ ] No network call except manifest downloads the user started
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist, l10n, package.json, package.nls*, README, CHANGELOG, LICENSE

# Stackfizz PHP Server: progress

| Field | Value |
| --- | --- |
| Status | In progress: plan approved, spikes running |
| Current version | 0.0.1 |
| Working on | v0.1 spikes a–e |
| Blocked by | Core must ship the PHP/Caddy/Composer manifest entries before users can run sites |
| Last updated | 2026-12-03 |

## Scaffold (done 2026-12-03)
- [x] Restored from 05b372f^ (02-web-server) as stackfizz-php; DevStack display strings → Stackfizz; IDs stay devstack.*
- [x] Build, Vitest, i18n test, 8 languages, .vscodeignore, integration test (Core loaded from ../stackfizz) copied from stackfizz-utilities
- [x] Checks: typecheck ✓, 18 unit tests ✓, integration ✓ (VS Code 1.105, activation 21.8 ms)

## v0.1 tasks
See PHASES.md.

## Decision log
| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-25 | Scaffold created | Start of project |
| 2026-12-03 | Worktree is the stackfizz-php-server folder, branch feat/stackfizz-php from stackfizz-theme HEAD (4d737ea) | User's choice; utilities setup only exists on that branch |
| 2026-12-03 | Caddy config as JSON through the admin API, not a Caddyfile | Live add/remove without restarts; no text templating to inject into |
| 2026-12-03 | Plan approved; user asked Claude to decide the open questions (below) | – |
| 2026-12-03 | Q1 Core gaps: no Core API change in v0.1. Bundle Core's pure helpers (injectClient, CLIENT_SCRIPT, isAllowedHost, isSameOrigin, isHiddenPath, resolveInside) by importing their source at build time; keep our own PID list for the extra php-cgi/Caddy PIDs (report one PID to Core so its orphan cleanup still sees the site); per-site actions live in our own "PHP Sites" webview view inside Core's activity-bar container | Same code as Core, no API bump, no merge conflict with the Databases branch. Proper Core API members (pids.track, liveReload, dashboard actions) proposed for Core v0.3 |
| 2026-12-03 | Q2 one php-cgi pool per site, not per version | Clear cache and Stop touch only that site; per-site memory limits work; a crash in one site can't take another down |
| 2026-12-03 | Q3 php.ini limits stored as workspace settings (devstack.web.memoryLimit, uploadMaxFilesize, postMaxSize, maxExecutionTime) | .stackfizz.json schema is strict and owned by Core; workspace settings are per project and need no Core change |
| 2026-12-03 | Q4 Composer: add archive "file" (single file, SHA-256 verified, no extraction) to Core's manifest schema in one small, separate commit | composer.phar has no archive; the runtime manager stays the only download path |
| 2026-12-03 | Q5 Add stackfizz-php to the CI integration loop (one line in ci.yml, separate commit) | Same coverage as the other extensions |
| 2026-12-03 | Q6 Keep "Stackfizz PHP Server" | Descriptive use: we ship no PHP code (PHP License clause 4 is about products derived from PHP); runtimes download from php.net with its license shown |
| 2026-12-03 | Q7 PHP 8.3, 8.4, 8.5; default 8.4 | Covers current Laravel and CMS requirements; 8.2 is security-only |
| 2026-12-03 | Bundle target 300 KB (suite TECH-STACK), not 500 KB | Stricter of the two |
| 2026-12-03 | Dropped scaffold placeholders for v0.2+ (listSites API, newProject, Xdebug, HTTPS, server choice) | Backlog in PLAN.md; no speculative code |

## Spike findings
### Runtimes pinned (2026-12-03, checksums verified against the official ones)
| Runtime | URL | Bytes | SHA-256 |
| --- | --- | --- | --- |
| PHP 8.3.37 NTS vs16 x64 | https://downloads.php.net/~windows/releases/archives/php-8.3.37-nts-Win32-vs16-x64.zip | 34185054 | 38808a798485e1c0938dfcce7e942131415fc6c7834f83a5a85a4c4edb5539d6 (releases.json) |
| PHP 8.4.28 NTS vs17 x64 | https://downloads.php.net/~windows/releases/archives/php-8.4.28-nts-Win32-vs17-x64.zip | 35384096 | c1f9280588b7b6ad7b518969022f0b0175f106fab9d0639ad0e4ce7cd47ac1ed (releases.json + downloaded) |
| PHP 8.5.13 NTS vs17 x64 | https://downloads.php.net/~windows/releases/archives/php-8.5.13-nts-Win32-vs17-x64.zip | 36399949 | 4ae6c72bc0ca4f6b8f3e9b107874bae0135699f3aabe6c26a1f6103d040eea97 (releases.json) |
| Caddy 2.11.9 windows_amd64 | https://github.com/caddyserver/caddy/releases/download/v2.11.9/caddy_2.11.9_windows_amd64.zip | 18384117 | ad93112d335ee687100c4c9f11bced16ca590377976b7fe7883882b9e797e472 (official SHA-512 matched, SHA-256 computed) |
| Composer 2.11.3 | https://getcomposer.org/download/2.11.3/composer.phar | 3820169 | 04f8b003da4e3a2459056591fbfebd02b4dc3e5adeb158616b90cf55a65113ec (official .sha256sum) |

windows.php.net redirects to downloads.php.net, so the manifest uses downloads.php.net directly (archives/ path, stable after newer patches ship) and allowlists that host.

### b. Visual C++ runtime + Smart App Control (2026-12-03, partial)
- VC++ 2015–2022 x64 runtime is detectable from `HKLM\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\X64` (Installed=1, Version) or from `System32\vcruntime140.dll` + `vcruntime140_1.dll`. Present on this machine (14.50.35719).
- **Blocker: Smart App Control (Windows 11) blocks php.exe and php-cgi.exe** from windows.php.net ("An Application Control policy has blocked this file"; Code Integrity events 3077/3118). The PHP binaries aren't Authenticode-signed and have no cloud reputation. Caddy (also unsigned) is allowed by reputation. SAC is on by default on clean Windows 11 installs, so real users hit this. Files can't be allowlisted under SAC.

### e. Shared Caddy admin API (2026-12-03, done)
- Admin on `127.0.0.1:<port>` with `enforce_origin: true`, `origins: ["127.0.0.1:<port>"]`: no Origin → 403; `Origin: http://evil.com` → 403; rebinding `Host: evil.com` → 403; cross-site `POST /load` → 403; our client with the matching Origin → 200. **Chosen.**
- Unix-socket admin rejected: Node on Windows connects only to named pipes, not AF_UNIX sockets.
- Lock file in globalStorage (shared by every window of the same VS Code profile): pid + admin port, created with `open(..., "wx")`.
- Live routes (verified): `PUT /config/apps/http/servers/sf/routes/0` inserts a site route (with `@id`) ahead of the catch-all; `DELETE /id/<id>` removes it; `POST /stop` when the last site goes.
- **Must set `automatic_https.disable` on the server**: with a host matcher, Caddy otherwise switches the listener to HTTPS and may try to install its local CA. With it off: no PKI/trust activity in the log.
- **Must keep a catch-all route** (421): with no routes Caddy answers 200 with an empty body. Verified: unknown host → 421, deleted site → 421.

## Manual checklist (v0.1)
- [ ] Clean Windows 11 machine, first run
- [ ] Plain PHP + CMS + Laravel at the same time, each on its own URL
- [ ] CSS hot-swap without reload
- [ ] PHP save reloads
- [ ] No stale page after edit
- [ ] Two VS Code windows share one Caddy; stopping one site leaves the other running
- [ ] VS Code closed → no Caddy/php-cgi left running

## Release history
| Version | Date | Channel | Notes |
| --- | --- | --- | --- |

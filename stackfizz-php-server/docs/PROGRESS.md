# Stackfizz PHP Server: progress

| Field | Value |
| --- | --- |
| Status | v0.1 built on feat/stackfizz-php; manual checklist open |
| Current version | 0.0.1 |
| Working on | v0.1 manual checklist, then merge |
| Blocked by | Core must ship the PHP/Caddy/Composer manifest entries before users can run sites |
| Last updated | 2026-12-03 |

## Scaffold (done 2026-12-03)
- [x] Restored from 05b372f^ (02-web-server) as stackfizz-php; DevStack display strings → Stackfizz; IDs stay devstack.*
- [x] Build, Vitest, i18n test, 8 languages, .vscodeignore, integration test (Core loaded from ../stackfizz) copied from stackfizz-utilities
- [x] Checks: typecheck ✓, 18 unit tests ✓, integration ✓ (VS Code 1.105, activation 21.8 ms)

## v0.1 tasks (build order from PHASES.md)
- [x] Runtime manifest: PHP 8.3.37 / 8.4.28 / 8.5.13, Caddy 2.11.9, Composer 2.11.3 (Core commit adds archive "file")
- [x] Caddy JSON config generator, with injection tests (`caddyConfig.ts`)
- [x] PHP pool manager: 2 PHP processes per site (php.exe -S since 2026-12-05, php-cgi before), respawn, 5 fast exits → error (`pool.ts`)
- [x] ServiceProvider `web-server.php` (`web-server.php.<folder>` in multi-root) registered with Core (`vscode/phpSite.ts`)
- [x] Single site end to end (integration test: start, fetch, hidden files 404, foreign host 421)
- [x] Multi-site with one shared Caddy, across windows (`sharedCaddy.ts`; integration test: 2 sites, stop one)
- [x] Live reload + CSS swap + no stale pages (`inject.ts`, `reloadServer.ts`; integration test: save → reload 191–198 ms)
- [x] php.ini generation and per-site limits; paths quoted in `-d` args (bug found by the integration test: `;` cut open_basedir)
- [x] Site Settings form (`vscode/settingsPanel.ts`, zod-validated, writes `.stackfizz.json` + workspace settings)
- [x] Terminal PATH: php, PHPRC, composer.bat (integration test checks the shim)
- [x] Errors and logs: fatal-error bar with Open log link (integration test), PHP error log + access log into Stackfizz's log
- [x] Databases hint, once per workspace, for Laravel and CMS projects
- [x] Doctor: platform, VC++ runtime, not downloaded, busy port with owner, Smart App Control
- [x] PHP Sites view in the Stackfizz sidebar
- [x] Orphan PHP process cleanup (asks first) and dead-window Caddy routes pruned
- [x] l10n: 81 strings + package.nls in 8 languages; i18n test scans extension.ts and src/vscode
- [x] CI: stackfizz-php in the integration loop; on Windows CI downloads PHP/Caddy/Composer from the manifest (SHA-256 checked, `scripts/fetch-test-runtimes.mjs`) so the site suite runs there too
- [x] Restricted Mode integration test (`scripts/test-restricted.mjs`: own profile, trust prompt off, fixture outside the repo, since test-cli always disables workspace trust)
- [x] Leftover check: the site suite leaves a site running, VS Code closes, `scripts/check-leftovers.mjs` finds no php-cgi or Caddy (also checked that it does catch a leftover Caddy)
- [x] Fix: a start error no longer blocks the Start command until its notification is dismissed (found by the Restricted Mode test)
- [x] Checks (2026-12-03): lint ✓, typecheck ✓, 103 unit tests ✓, Core 116 unit tests ✓, integration: activation 1 ✓, site 6 ✓, leftovers ✓, Restricted Mode ✓; budgets in TECH.md

### Not done in v0.1 (open)
- CI downloads the runtimes (~57 MB) on every Windows run; add actions/cache (pinned SHA) if that gets slow
- Native-speaker review of the 7 translations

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
| 2026-12-05 | Folder renamed `stackfizz-php` → `stackfizz-php-server`; package name and extension ID stay `stackfizz-php` / `devstash.stackfizz-php` | User's choice of final folder name. The ID is in Core's API (`EXTENSION_IDS.webServer`), so changing it would need a Core API change. `pnpm-workspace.yaml` no longer excludes `stackfizz-php-server` (it was the worktree path) |
| 2026-12-05 | Only PHP 8.5.13 is offered (Core manifest, `PHP_VERSIONS`, setting enum); any other PHP 7/8 version in `.stackfizz.json` or the setting runs on 8.5.13 and the log says so | User's choice: the only PHP with the PHPAfterShell fix that Smart App Control lets run. Old projects keep starting instead of failing on a version that is no longer offered |
| 2026-12-05 | gd removed from the enabled extensions | On a fresh copy of the PHP folder (new user, reinstall) Smart App Control blocks `php_gd.dll`; every PHP run then warned, which broke `composer -V`. SAC keeps a verdict per file: the first unzipped copy kept loading gd, every later copy of the same bytes was blocked. Tested all 36 DLLs on a fresh copy: our other 11 (curl, exif, fileinfo, intl, mbstring, mysqli, openssl, pdo_mysql, pdo_sqlite, sqlite3, zip) load; also bz2, ftp, gettext, pdo_pgsql, tidy, com_dotnet. Blocked: gd, sodium, soap, sockets, gmp, ldap, xsl, pgsql, odbc and others. Full integration suite twice on fresh copies with SAC On: 0 Code Integrity blocks |
| 2026-12-07 | The OS chooses each site's PHP ports (`freePorts`), instead of the next free one from 9100; the netstat owner check of 2026-12-04 is removed | Two windows starting at the same moment chose the same ports, `php.exe -S` lets two processes share a port on Windows, and both URLs showed one site (8 of 8 tries). The netstat check missed it: on this PC (Windows build 26300) netstat doesn't list these ports. With the fix 20 of 20 simultaneous starts show the right pages |
| 2026-12-06 | The Databases hint asks Core for API version 1 (`minApiVersion: 1`), like activation does | Core 0.0.6 raises the API version to 2. Without the option the call asks for the latest version, fails against Core 0.0.5 and the `.catch` hides it, so the hint would silently stop showing |
| 2026-12-05 | Default PHP 8.4 → 8.5 (setting, Site Settings, README); integration fixtures on 8.5.13; php.ini loads the OPcache DLL only if the PHP folder has one | With Smart App Control on, only 8.5.13 TS runs (see spike b). PHP 8.5 has OPcache built in: `zend_extension = opcache` printed a warning on every CLI run, which broke `composer -V` in the terminal test |
| 2026-12-05 | "Deprecated" notices (E_DEPRECATED, E_USER_DEPRECATED) are logged, not displayed: the prepend sets an error handler for those two levels that writes PHP's usual "PHP Deprecated:" line to the error log; @ still silences. Kept the latest patched PHP (8.3.37, 8.4.28, 8.5.13), not the older 8.3.36/8.4.27 that Smart App Control knows | User's choice. Older projects on 8.5 printed deprecations at the top of every page and looked broken. Measured on 8.5.13: compile-time and runtime deprecations land in the log, a real warning still shows. 8.3.36 and 8.4.27 run fully under Smart App Control but still have PHPAfterShell (CVE-2026-126714, CVSS 9.2, fixed in 8.3.37/8.4.28/8.5.13); 8.4.28 should become known as XAMPP installs spread: retest before release |
| 2026-12-03 | Bundle target 300 KB (suite TECH-STACK), not 500 KB | Stricter of the two |
| 2026-12-03 | Dropped scaffold placeholders for v0.2+ (listSites API, newProject, Xdebug, HTTPS, server choice) | Backlog in PLAN.md; no speculative code |
| 2026-12-04 | OPcache gets `opcache.cache_id` per PHP folder plus `opcache.file_cache` with `file_cache_fallback = 1` | Found when installing the VSIX in real VS Code: a php-cgi from another PHP folder (a test run, another editor) was running, and ours died with "Opcode handlers are unusable due to ASLR". The start error wrongly blamed Smart App Control; it now shows PHP's own error and keeps the Smart App Control hint for when PHP prints nothing |
| 2026-12-04 | Core changes go through the Core session ("v0.1 remaining tasks"), not this branch | User's rule. Core 0.0.4 (on branch stackfizz-core-0.0.4) carries the PHP, Caddy and Composer entries; take main's stackfizz/ when merging |
| 2026-12-04 | Terminal PATH is scoped per workspace folder when there are several folders (`environmentVariableCollection.getScoped`) | Found by the installed-VSIX run: a second site (no composer.json) overwrote the first site's PATH, so `composer` vanished; with two PHP versions the last site started would have won for every folder |
| 2026-12-04 | If another program has the preferred port, a site joins the port the shared Caddy already uses | Found on the real machine (8080 held by another window's site): each site opened a new port (8081, 8082, …) |
| 2026-12-04 | After starting php-cgi, check (one `netstat -ano -p tcp`, parsed with Core's parseNetstatPid) that each pool port is held by our own process; otherwise retry on new ports, up to 3 times | Measured: on Windows a php-cgi whose port is taken keeps running without it and prints nothing, while the port answers from the other process. Two windows starting at once could otherwise route a site to the other window's PHP. Core's whoUses also runs tasklist (start went 290 → 936 ms), so we parse netstat once |
| 2026-12-04 | A php-cgi.exe that Windows blocks makes `spawn` throw `UNKNOWN` at once (no "error" event). PhpPool.start stops what it started and rethrows; a blocked restart calls onFailed; PhpSite shows the "blocked" message for UNKNOWN/EPERM/EACCES | Found on the real machine with Smart App Control on: the start error read "spawn UNKNOWN", and a recycle (every 500 requests) would have thrown inside an exit handler. Caddy (runs) and php.exe (Code Integrity exit status) are not affected the same way |
| 2026-12-05 | PHP runs as `php.exe -S` (2 per site) behind Caddy `reverse_proxy`, with a generated `router.php` that keeps php_fastcgi's try_files rules; PHP downloads switch to the official TS zips (Core manifest, Core session) | So sites work with Smart App Control on, with nothing for users to install or change (measurements under spike b). Measured with the router: pretty URLs reach index.php with the original REQUEST_URI and no PATH_INFO, /index.php/foo keeps PATH_INFO, uppercase .PHP runs, `index.php.` and `index.php::$DATA` return 404 instead of source. Caddy serves non-PHP files itself and sends any path with `.php` or `:` to PHP. The live-reload prepend runs once per request (constant guard) and is dropped for files PHP sends as is |
| 2026-12-04 | Marketplace icon: option A "Open tag" (teal `<?` and amber fizz on a cream tile). Title "Stackfizz PHP Server: One-Click PHP Sites, Nothing to Install". XAMPP, WAMP and Apache are named only in the description and README, never in the title or keywords, with a trademark line in the README | Picked from three directions (demo with the icon at 28–256 px, in Marketplace search and in the sidebar). A is the clearest at small sizes and adds cream as the suite's third tile colour next to Core's teal and Minify's amber. Naming the other tools only to say they aren't needed is descriptive use |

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

- **Update (Smart App Control turned off by the user on the dev machine):** php.exe and php-cgi.exe run. The extension must detect the block on users' machines and explain it (Doctor + Start error); there is no per-file allowlist under SAC.
- **Update 2026-12-05 (SAC On, measured with the Code Integrity log):** XAMPP's PHP runs (Apache + mod_php, and `php.exe` from Explorer), unsigned. Its 64 PHP `.exe`/`.dll` files are byte-identical to the official PHP 8.5.13 **TS** zip, so SAC allows them by Microsoft cloud reputation. Blocked: `php-cgi.exe` (XAMPP's TS one too, which almost nobody runs), NTS `php.exe`, XAMPP's `mod_info.so`. The official 8.5.13 TS `php.exe -S` started, served pages and loaded all 13 extensions (curl, exif, fileinfo, gd, intl, mbstring, mysqli, openssl, pdo_mysql, pdo_sqlite, sqlite3, zip, OPcache) with 0 blocks; first start took 2–5 s (online check). Same test with 8.4.28 TS: `php.exe` blocked; 8.3.37 TS: `php.exe` runs but `php_opcache.dll` is blocked. Only the version XAMPP ships (8.5.13, OPcache built in) is known, so the default PHP is now 8.5 and Doctor says to choose it. Reputation is Microsoft's call and can change, so the blocked message and Doctor finding stay.

### a. php-cgi pools behind Caddy (2026-12-03, done)
3 sites, 10 concurrent clients each, 8 s, PHP 8.4.28 NTS, `PHP_FCGI_MAX_REQUESTS=200` to force recycling, respawn on exit, Caddy `load_balancing.try_duration=3s`:

| Pool per site | req/s (3 sites) | p50 | p95 | p99 | Errors | Respawns | Idle memory: php-cgi total / Caddy |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1879 | 11.6 ms | 23.1 ms | 103 ms | 0 / 15033 | 75 | 79 MB / 50 MB |
| 2 | 2882 | 7.7 ms | 26.5 ms | 83 ms | 0 / 23058 | 114 | 156 MB / 50 MB |
| 4 | 3591 | 5.5 ms | 23.8 ms | 63 ms | 0 / 28729 | 138 | 311 MB / 51 MB |

- **Chosen: pool of 2 per site** (one php-cgi ≈ 26 MB). One process can't serve a page that calls itself (CMS loopback, Site Health, AJAX in parallel); 4 doubles memory for throughput a dev doesn't need. 3 idle sites ≈ 156 MB PHP + 50 MB Caddy.
- `PHP_FCGI_MAX_REQUESTS`: keep PHP's default 500 (leak guard). **Respawn is mandatory**: php-cgi exits after 500 requests. With `try_duration` Caddy retries another upstream while one restarts: 0 failed requests.
- Stability: no crashes or hangs in ~67,000 requests.

### c. CMS loopback: does PHP resolve `<name>.localhost`? (2026-12-03, done)
| From inside PHP | Result |
| --- | --- |
| `curl` (libcurl 8.23) | **works**: curl resolves `*.localhost` to loopback itself |
| `gethostbyname()` | fails (returns the name) |
| `file_get_contents('http://x.localhost/')`, `fsockopen()` | fail: "No such host is known" |

- The CMS HTTP API (loopback checks, cron spawn, Site Health) and Laravel's HTTP client (Guzzle) use curl when the extension is loaded, and it is always loaded (php.ini). So loopback works.
- Fallback for code that uses streams/sockets: only a hosts-file entry fixes it (needs admin; must be explained, asked and undoable per LEGAL-COMPLIANCE §6). Not in v0.1: README and Doctor say "use curl"; hosts-file opt-in goes to the backlog. To confirm on a real CMS install in the manual checklist (Site Health "loopback request" test).

### d. Reload-script injection (2026-12-03, done)
Same site, 2 php-cgi, 1500 requests at concurrency 1 and 3000 at 10, after warm-up:

| Path | p50 (c=1) | p95 (c=1) | p50 (c=10) | p95 (c=10) |
| --- | --- | --- | --- | --- |
| Caddy → PHP (baseline) | 0.85 ms | 1.10 ms | 2.62 ms | 4.22 ms |
| + `auto_prepend_file` with an output-buffer callback | 0.90 ms | 1.21 ms | 3.18 ms | 5.50 ms |
| + Node proxy in front (Core's `injectClient`) | 0.97 ms | 1.21 ms | 2.65 ms | 4.23 ms |

- Both are far under the 5 ms budget (+0.05 ms and +0.12 ms at p50).
- **Chosen: `auto_prepend_file` + `ob_start` callback** (a `-d` argument on that site's php-cgi only; nothing written into the project). A proxy would need a per-window process in front of a *shared* port and a second hop back through Caddy; the PHP callback needs neither and survives the window that owns another site closing.
- Correctness (all checked): injected into normal pages, pages that `exit`, and fatal-error pages (so fixing the error reloads the page); **not** injected into JSON, `Content-Disposition: attachment`, redirects, `X-Requested-With` requests, `HEAD`, or responses with their own `Content-Length`.
- Limit: plain `.html` files served by Caddy directly don't get the script (rare in PHP projects; Core's Live Server covers static sites). Documented in README.
- The script tag loads `/__stackfizz/client.js`; Caddy routes `/__stackfizz/*` for that site to the owning window's reload server (WebSocket, same-origin check).
- Importing `stackfizz/src/lib/liveServer.ts` pulls in `ws` (~130 KB bundled). We need `ws` for the reload socket anyway; watch the 300 KB budget.

### e. Shared Caddy admin API (2026-12-03, done)
- Admin on `127.0.0.1:<port>` with `enforce_origin: true`, `origins: ["127.0.0.1:<port>"]`: no Origin → 403; `Origin: http://evil.com` → 403; rebinding `Host: evil.com` → 403; cross-site `POST /load` → 403; our client with the matching Origin → 200. **Chosen.**
- Unix-socket admin rejected: Node on Windows connects only to named pipes, not AF_UNIX sockets.
- Lock file in globalStorage (shared by every window of the same VS Code profile): pid + admin port, created with `open(..., "wx")`.
- Live routes (verified): `PUT /config/apps/http/servers/sf/routes/0` inserts a site route (with `@id`) ahead of the catch-all; `DELETE /id/<id>` removes it; `POST /stop` when the last site goes.
- **Must set `automatic_https.disable` on the server**: with a host matcher, Caddy otherwise switches the listener to HTTPS and may try to install its local CA. With it off: no PKI/trust activity in the log.
- **Must keep a catch-all route** (421): with no routes Caddy answers 200 with an empty body. Verified: unknown host → 421, deleted site → 421.

## Manual checklist (v0.1)
- [ ] Clean Windows 11 machine, first run (downloads, license prompts, VC++ hint). Check intl with Smart App Control on: 2026-12-07 a fresh copy of the PHP folder had `php_intl.dll` blocked on every PHP start (48 blocks; sites ran without intl), though fresh copies loaded it on 2026-12-05 and the same file still loads in the installed runtime
- [x] Smart App Control on: Node's spawn throws `UNKNOWN`; the site shows the "blocked" message and Doctor's finding (checked 2026-12-04 with it on)
- [x] Plain PHP + CMS + Laravel at the same time, each on its own URL (2026-12-07: VSIX 0.0.1 + Core 0.0.6 in an isolated VS Code 1.105; CMS and Laravel were small look-alike folders, not real installs)
- [x] CSS hot-swap without reload (2026-12-07: Edge headless, all three sites, about 260 ms, page state kept)
- [x] PHP save reloads (integration test)
- [x] No stale page after edit (integration test)
- [x] Two VS Code windows share one Caddy; stopping one site leaves the other running (2026-12-07, also when both start at the same moment, 20 of 20, after the port fix of that day)
- [x] VS Code closed → no Caddy/php-cgi left running (integration: `check-leftovers.mjs`)
- [ ] Site Settings: save each field, wrong values show the error under the field, NVDA reads hint and error
- [ ] PHP Sites view with keyboard only
- [x] New terminal: `php -v` and `composer -V` use the site's PHP (integration test, also with two folders)
- [ ] VSIX installs in a clean VS Code next to Stackfizz

## Release history
| Version | Date | Channel | Notes |
| --- | --- | --- | --- |

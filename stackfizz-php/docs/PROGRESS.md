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
_a–e from PHASES.md go here._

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

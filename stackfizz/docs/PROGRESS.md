# Stackfizz: progress

| Field | Value |
| --- | --- |
| Status | In progress |
| Current version | 0.0.1 (v0.1 work in progress) |
| Working on | Code for v0.1 to v0.4 done; manual checks, remote testing and release gates open |
| Blocked by | Final suite name (../docs/NAMING.md) before publishing |
| Last updated | 2026-11-27 |

## Scaffold (done)
- [x] Folder, package.json, build (esbuild), tests (Vitest), launch config
- [x] Docs: PLAN, PHASES, PROGRESS, TECH, INTEGRATION, SECURITY
- [x] Unit-tested starter logic

## v0.1 tasks
- [x] Freeze API v1 in shared-api
- [x] Service registry + dashboard webview (strict CSP, postMessage updates, keyboard accessible)
- [x] Static Live Server: Node http, path-traversal guard, hidden-file block, Host-header check, `ws` reload, CSS injection
- [x] LAN toggle (phone preview) with confirmation, warning text and QR code (`qrcode`)
- [x] Port manager: isFree/findFree, whoUses on Windows (netstat + tasklist) and macOS/Linux (lsof), "Show Ports in Use" list with plain-language explanations
- [x] Logs: "Stackfizz" output channel + "Show Logs" command and dashboard button
- [x] .stackfizz.json schema + validation + "Create .stackfizz.json" command
- [x] Walkthrough (3 steps)
- [x] Unit tests for every lib file (68 tests in Core) + cross-platform smoke test (`scripts/smoke.ts`), passed on Linux and Windows 11
- [x] Integration test: activate in real VS Code, commands exist, Live Server provider registered, activation < 100 ms (`pnpm test:integration`, passed on Windows 11)
- [ ] Manual F5 check on Windows: dashboard, start/stop, auto-reload, CSS injection, phone preview with a real phone
- [ ] Manual check on macOS or Linux
- [ ] README GIF of Live Server + phone preview

## v0.2 tasks
- [x] Runtime manager: manifest validation (`lib/manifest.ts`), HTTPS download with redirect allowlist, size limit and SHA-256 (`lib/download.ts`), safe zip/tar.gz extraction with no dependency (`lib/extract.ts`), install store with ready marker (`lib/runtimes.ts`), license consent + progress + cancel (`vscode/runtimeManager.ts`)
- [x] Doctor framework + built-in checks: Restricted Mode, disk, synced folder, conflicting extensions, ports from `.stackfizz.json` (`lib/doctor.ts`, `vscode/doctorView.ts`); provider `doctor()` checks included
- [x] Start All / Stop All, stop everything on deactivate, PID files + orphan cleanup on activate with user confirmation (`lib/pidFiles.ts`)
- [x] Project detection + "Add" suggestions in the dashboard
- [x] Remove downloaded runtimes (size shown, modal confirm)
- [x] Restricted Mode guard on every service start and on `runtimes.ensure` (was missing in v0.1)
- [x] Tests: 93 unit, 7 integration (Start/Stop All serves the fixture, Doctor, runtimes API)
- [ ] Manual: Doctor list and fixes, dashboard project/runtimes sections, orphan prompt (kill VS Code while a service with a PID runs), consent dialog with a real manifest entry
- [ ] First real runtime in the manifest (comes with stackfizz-web-server / stackfizz-databases)

## v0.3 / v0.4 tasks
- [x] Performance: activation 19 ms in VS Code 1.105 (integration test prints it), bundle 183 KB; zip/tar.gz inflate is now async (zlib thread pool) so a large runtime can't freeze the extension host
- [x] Accessibility: dashboard keeps keyboard focus on the same button across re-renders (`data-key`), status changes go to one `role="status"` region instead of re-reading whole lists, Doctor shows severity as a word, `<html lang>` follows VS Code, status dots get a high-contrast outline, phone-preview heading is an h3
- [x] Remote: Doctor and project detection no longer skip `vscode-remote` workspace folders
- [x] CI: Core integration tests on Windows, macOS and Linux (`xvfb-run` on Linux) in `.github/workflows/ci.yml`
- [x] Localization: lib strings through `lib/i18n.ts` (`setTranslator(vscode.l10n.t)` on activation), `package.nls.json`, Hindi bundle + manifest strings, `i18n.test.ts` fails on missing/stale translations, placeholder mismatches or non-literal `l10n.t` calls
- [ ] Manual: NVDA (Windows) and VoiceOver (macOS) run through the dashboard
- [ ] Manual: Remote-SSH and WSL: start Live Server, open it from the local browser, run Doctor
- [x] Six more languages with official VS Code language packs: es, pt-br, zh-cn, ja, de, fr (`l10n/bundle.l10n.<lang>.json` + `package.nls.<lang>.json`); `i18n.test.ts` checks every language for missing/stale strings, placeholders and walkthrough command links
- [ ] Native-speaker review of all 7 languages (machine-quality until then)
- [ ] Manual: switch VS Code to Spanish (Configure Display Language) and check the dashboard, Doctor and Command Palette. The test runner wouldn't switch display language even with the pack installed, so this isn't automated
- [x] Hindi delivery: **Stackfizz: Language** setting (`stackfizz.language`, default "Same as VS Code"). Picking a language loads our own bundle, so Hindi works without a VS Code language pack; it switches at once without a reload. Verified in VS Code 1.105 by the integration test (hi, es, back to English). Command names, settings and the Get Started page still follow VS Code's display language
- [x] Localized the rest: walkthrough pages (`media/walkthrough/<lang>/`, picked through `%walkthrough.<step>.media%`), Show Ports labels, runtime download/manifest/extract errors (archive errors merged into 6 plain messages)
- [x] Walkthrough text corrected: it promised a "Fix button", clicking the red dot and a missing-runtime check, which don't exist as described
- [x] Dashboard messages validated with zod (`lib/dashboardMessages.ts`), as the suite rules require; was a hand-written check

## After rename (2026-11-28)
- [x] IDs, settings and project file renamed to `stackfizz.*` / `.stackfizz.json` (sister extensions keep `devstack-*` IDs; their activation events point at Core's new view and file)
- [x] Sister-extension suggestions and the "Add More" command hidden until one is published (`PUBLISHED` in extension.ts)
- [x] Preview from anywhere: VS Code port forwarding, private by default; Host guard allows `*.devtunnels.ms` (unit-tested)
- [x] Preview from anywhere v2: one click, no sign-in (Cloudflare Quick Tunnel + secret key, 60-minute auto-stop; unit-tested with a fake cloudflared)
- [ ] Try Preview from anywhere on a real phone over mobile data, including reload on save
- [x] One-time "Install PHP Server" hint in PHP, Laravel and CMS projects (`shouldSuggestPhpServer`, unit-tested); dashboard label is now "PHP Server"
- [x] PHP is only 8.5.13, official TS zip. Smart App Control blocks the NTS builds, 8.4.28 TS php.exe and 8.3.37 TS php_opcache.dll; the older 8.3.36/8.4.27 that run have CVE-2026-126714. The ready marker holds the sha256, so a changed entry reinstalls
- [x] 0.0.6 for Stackfizz Databases (MySQL 8.4): zip entries stream to disk (a 600 MB test zip grew memory by 34 MB). The manifest has an optional `skip` glob list for debug files. `.stackfizz.json` accepts engine "mysql", and API_VERSION is 2. Add the 0.0.6 row to the release table once the 0.0.5 "published" row (PR #12) is on main
- [x] 0.0.7: "webServer" is in `PUBLISHED` (PHP Server 0.0.1 is on the Marketplace), the MySQL 8.4.13.1 manifest entry and `cdn.mysql.com` for Stackfizz Databases, and zip reading without the FileHandle listener warning
- [x] 0.0.8: same code as 0.0.7, with the devstash.me link in the README. First release through release.yml to both Open VSX and the Marketplace
- [ ] macOS cloudflared: add once Cloudflare's published checksums match the .tgz files (2026.11.2 didn't; GitHub's own digest did)
- [x] Extension icon: option A "Stack + fizz" (teal #0F5C55, cream #F3E9D2, amber #F2A541). Source `media/stackfizz-icon.svg`, rendered to `media/stackfizz-icon.png` (256×256). Other options were B "Soda S" and C "Reload loop + phone" (looked like a power button)

## Pre-publish review (2026-11-28)
- [x] Security: open redirect, cross-site WebSocket and Windows tool lookup fixed (docs/SECURITY.md); dev advisories cleared with overrides
- [x] Licensing: all bundled code MIT (qrcode, pngjs, dijkstrajs, ws, zod); full texts generated into `dist/THIRD-PARTY-NOTICES.txt` on production builds and shipped in the VSIX
- [x] Performance: activation 20-45 ms, bundle 187 KB minified (budget 500 KB), watcher only while Live Server runs, no work on startup unless `.stackfizz.json` exists or the view opens

## Final fixes before publish (2026-11-28)
- [x] Port owner: accept `127.0.0.1:0` as a listening socket (newer Windows); unit test added
- [x] Leftover "DevStack" words in the ports list, dashboard and walkthrough (8 languages)
- [x] Smoke test: reports SKIP when Windows leaves a fresh listener out of its port table (seen on build 26300 with netstat and Get-NetTCPConnection alike); a wrong owner still fails
- [x] Integration tests: 8 passing in VS Code 1.105.0 and in the user's VS Code 1.148.0; VSIX installed

## Next session: start here
1. `pnpm install` at the repo root (see CONTRIBUTING.md).
2. Open `stackfizz` in VS Code, press **F5**, open any folder with an `index.html` in the new window, click **Start** in the Stackfizz dashboard.
3. Edit a `.css` file and an `.html` file; confirm the CSS swaps without a reload and the HTML reloads the page.
4. Record a README GIF of Live Server + phone preview, then check on macOS or Linux.

## Decision log
| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-25 | Scaffold created | Start of project |
| 2026-11-26 | Dashboard uses plain TypeScript in the webview, not React, for v0.1 | It's small; no extra bundle or build step. React stays the plan for the DB viewer and inbox |
| 2026-11-26 | `zod/mini` instead of full `zod` | Full zod pushed the bundle to 592 KB (budget 500 KB). Now 155 KB |
| 2026-11-26 | Live Server blocks hidden files (`.env`, `.git`, ...) | Prevents leaking secrets when serving a project folder |
| 2026-11-26 | Live Server checks the Host header | Blocks DNS-rebinding attacks from websites the user visits |
| 2026-11-26 | Port owner parser ignores the netstat state column | A real Windows 11 machine showed listening ports as CLOSED/FIN_WAIT_1; localized Windows also translates it |
| 2026-11-26 | Integration test lives in `test/integration/`, bundled by esbuild | Keeps Vitest (`src/` only) and mocha apart; no separate tsc emit step |
| 2026-11-26 | Own zip/tar.gz reader instead of `yauzl`/`tar` | No new dependency (T11); every entry passes our checks before anything is written |
| 2026-11-26 | Orphans are only stopped when the PID still has the recorded program name, and only after the user agrees | PIDs get reused; never kill an unrelated program |
| 2026-11-26 | Runtime license consent is remembered per name@version in globalState | Ask once per version, as ARCHITECTURE.md says |
| 2026-11-26 | Lib strings translated through an injected `t()` | `src/lib` must not import `vscode` (TESTING.md); English is the default in tests |
| 2026-11-26 | Hindi bundle shipped even though VS Code has no official Hindi language pack | It's ready the moment a pack exists; a DevStack-only language setting is the alternative (not built, needs a decision) |
| 2026-11-26 | Ship 7 languages, test strict (every string in every language) | Full coverage feels finished; English fallback would show mixed-language screens. Cost: each new string needs 7 translations |
| 2026-11-28 | Icon: option A "Stack + fizz" | Says the name literally (service stack + reload bubbles); calm teal stands apart from red/blue dev tools |
| 2026-11-27 | `stackfizz.language` setting with Core's own translator for every runtime string | VS Code has no Hindi language pack; this also lets anyone use DevStack in a language other than VS Code's |
| 2026-11-27 | Archive errors merged into a few plain messages | Users can't act on "broken central directory"; "the archive is damaged" tells them the same thing |
| 2026-11-26 | Default Live Server port 5510 | 5500 is used by the popular Live Server extension; avoids a clash |

- **2026-11-28:** Preview from anywhere asks for the forwarded address (VS Code has no API to read it), accepts only `https://*.devtunnels.ms`, and shows it with a QR code until the Live Server stops.

- **2026-12-01:** Preview from anywhere switched from VS Code port forwarding (needs a GitHub/Microsoft sign-in and a typed port; no API to start it or read the link) to a Cloudflare Quick Tunnel: no account, one click, link + QR in the dashboard. Privacy comes from a per-session secret key checked by the Live Server, not from a sign-in.

## Spike findings
- **whoUses on Windows without admin:** works. `netstat -ano` + `tasklist` need no elevation; tested on Windows 11 (found `node.exe` by PID).
- **Hindi in VS Code:** `--locale=hi` falls back to English because there's no Hindi language pack (checked 2026-11-26). Solved with the `stackfizz.language` setting (2026-11-27); command titles stay in VS Code's language.
- **netstat on this dev machine:** listening sockets show as CLOSED and are sometimes missing from `netstat -ano` altogether, so the smoke test's `whoUses` check is flaky here (passed about 1 run in 3 on 2026-11-26). Check on another Windows machine before changing the parser.
- **Sandboxed shells:** `netstat` can't see sockets opened inside a sandboxed process, so the smoke test's `whoUses` check fails there. It passes in a normal terminal.
- **CSS injection:** reload client re-requests same-origin stylesheets with a cache-busting query; falls back to a full reload if the page has none.

## Release history
| Version | Date | Channel | Notes |
| --- | --- | --- | --- |
| 0.0.1 | 2026-11-28 | Marketplace (stable) | First public release, uploaded by hand |
| 0.0.2 | 2026-11-28 | Marketplace (stable) | QR code for Preview from anywhere |
| 0.0.3 | 2026-12-01 | Marketplace (stable) | One-click Preview from anywhere, no sign-in |
| 0.0.4 | 2026-12-04 | Marketplace (stable), uploaded 2026-12-05 | PHP, Caddy, Composer runtimes for PHP Server; single-file downloads by URL name; PHP Server hint (hidden until PHP Server is published). Uploaded from an older build that still listed the PHP NTS zips, which Smart App Control blocks |
| 0.0.5 | 2026-12-05 | Marketplace (stable), uploaded by hand | PHP 8.5.13 TS only, and the sha256 ready marker, so a PHP that 0.0.4 installed is downloaded again. Tested on the user's PC with Smart App Control on: the TS build was downloaded again and the PHP site ran without blocks |

# Stackfizz: technical design

## What's already built
- `lib/liveServer.ts`: static server + live reload (HTTP + WebSocket on one port), CSS hot swap, hidden-file and traversal guards, Host-header check, symlink check
- `lib/portOwner.ts`: which process holds a port (netstat/tasklist on Windows, lsof on macOS/Linux), with plain-language explanations
- `lib/network.ts`: LAN addresses for phone preview (skips virtual adapters and link-local)
- `lib/registry.ts`, `lib/ports.ts`, `lib/config.ts` (`zod/mini`), `lib/project.ts`, `lib/safePath.ts`, `lib/emitter.ts`
- `vscode/liveServerService.ts`: Live Server as a `ServiceProvider` (file watcher, LAN toggle, `asExternalUri` for remote)
- `vscode/dashboard.ts`: sidebar webview, HTML set once, state via `postMessage`, all text rendered with `textContent`
- `vscode/portsView.ts`: "Show Ports in Use" quick pick
- `lib/manifest.ts`, `lib/download.ts`, `lib/extract.ts`, `lib/runtimes.ts`: runtime manager (allowlist on every redirect, exact size, SHA-256 while streaming, own zip/tar.gz reader that refuses links, absolute paths and `..`, temp folder then rename, `.stackfizz-ready` marker written last). Installs go to `globalStorageUri/runtimes/<name>/<version>/`
- `lib/doctor.ts`: `runDoctor()` (parallel, 5 s timeout per check, crashes become warnings) and the built-in checks
- `lib/pidFiles.ts`: PID records in `globalStorageUri/pids/`; `findOrphans()` needs the PID alive *and* the same program name
- `vscode/runtimeManager.ts`: consent dialog (size, license, host; remembered per version), progress with Cancel, Remove Downloaded Runtimes
- `vscode/doctorView.ts`: Doctor quick pick; picking a finding runs its fix command
- `lib/dashboardMessages.ts`: zod schema for every message the dashboard webview sends
- `scripts/smoke.ts`: runs the server and port tools without VS Code (`node scripts/build-smoke.mjs && node .tmp/smoke.cjs`)
- Tests: `lib/core.test.ts`, `lib/liveServer.test.ts` (real HTTP + WebSocket), `lib/portOwner.test.ts` (includes real Windows 11 netstat output)

## File layout
```
src/
  extension.ts        activation, commands, API object
  lib/                pure logic, no 'vscode' import (unit-tested)
  vscode/             dashboard, Live Server service, ports list
scripts/              smoke test (runs without VS Code)
media/                activity-bar icon, walkthrough pages
schemas/              .stackfizz.json JSON schema
runtimes/manifest.json  allowlisted downloads (sha256 pinned)
```

## Stack
See `../docs/TECH-STACK.md`. Summary: TypeScript 6 (strict), esbuild bundle (`dist/extension.js`), Vitest for `src/lib`, `@vscode/test-cli` for integration, `engines.vscode ^1.105.0`, `extensionKind ["workspace"]`.

## npm libraries
| Library | Use |
| --- | --- |
| zod (`zod/mini`) | Config validation, small bundle |
| ws | Live reload socket |
| qrcode | LAN QR code (SVG) |

## Runtimes downloaded on demand
All downloads go through Core's runtime manager and manifest (HTTPS, host allowlist, SHA-256, license shown first). See `../docs/LEGAL-COMPLIANCE.md` §3.

Core itself uses cloudflared (Preview from anywhere). Other extensions add entries to `runtimes/manifest.json` (`archive`: `zip`, `tar.gz`, or `file` for a single download such as composer.phar or cloudflared, kept under its URL file name; `sizeBytes` exact, `sha256` lowercase hex). Current entries: PHP 8.5 (TS build; 8.3 and 8.4 are blocked by Windows Smart App Control) and Caddy 2.11.9 (Windows x64, for PHP Server), Composer 2.11.3, cloudflared 2026.11.2 (Windows and Linux).

## Commands
| Command ID | Title |
| --- | --- |
| `stackfizz.openDashboard` | Stackfizz: Open Dashboard |
| `stackfizz.liveServer.start` | Stackfizz: Start Live Server |
| `stackfizz.liveServer.stop` | Stackfizz: Stop Live Server |
| `stackfizz.doctor` | Stackfizz: Run Doctor |
| `stackfizz.ports.show` | Stackfizz: Show Ports in Use |
| `stackfizz.startAll` | Stackfizz: Start All Services |
| `stackfizz.stopAll` | Stackfizz: Stop All Services |
| `stackfizz.runtimes.remove` | Stackfizz: Remove Downloaded Runtimes |
| `stackfizz.liveServer.shareAnywhere` | Stackfizz: Preview from Anywhere (Private Link) |
| `stackfizz.config.create` | Stackfizz: Create .stackfizz.json |

## Settings
| Setting | Type | Default | Meaning |
| --- | --- | --- | --- |
| `stackfizz.language` | string | `auto` | Language for Stackfizz's dashboard, messages and Doctor. `auto` follows VS Code. |
| `stackfizz.liveServer.port` | number | `5510` | Port for Live Server. If it's taken, the next free port is used. |
| `stackfizz.liveServer.lanAccess` | boolean | `false` | Let other devices on your network open Live Server. Off by default for safety. |
| `stackfizz.liveServer.openBrowser` | boolean | `true` | Open the browser when Live Server starts. |

## Testing
- Unit: every file in `src/lib/` has a `*.test.ts`. Run `pnpm test`.
- Integration: `pnpm test:integration` builds `test/integration/*.test.ts` into `.tmp/integration/` and runs it with `@vscode/test-cli` in VS Code 1.105.0 (config: `.vscode-test.mjs`, workspace: `test/fixture/`). Checks the API version, every contributed command, the Live Server provider, Start All / Stop All serving the fixture (the fixture turns off `openBrowser`), Doctor, the runtimes API and activation under 100 ms. First run downloads VS Code (~150 MB) into `.vscode-test/`. Vitest only runs `src/`.
- Manual: `../docs/TESTING.md` first-run script.

## Performance budget
Measured 2026-11-26: activation 19 ms, `dist/extension.js` 183 KB (production). Lazy activation only. `dist/extension.js` under 500 KB (webview bundles separate). No work on the extension host's main path longer than 50 ms; heavy work goes to child processes.

## Localization
- Runtime strings: always `t("literal")` from `lib/i18n.ts`, in `src/lib`, `src/vscode` and `extension.ts`. Never call `vscode.l10n.t` directly: the `stackfizz.language` setting swaps the translator behind `t`. Always a string literal, so `i18n.test.ts` can find it.
- `stackfizz.language`: "auto" uses `vscode.l10n.t` (VS Code's display language); any other value reads `l10n/bundle.l10n.<lang>.json` and uses `bundleTranslator` (missing entries fall back to English). Changing it re-renders the dashboard and status bar at once. `package.json` strings (commands, settings, walkthrough) can't follow it; VS Code controls those.
- Translations: `l10n/bundle.l10n.<lang>.json` (key = English text) and `package.nls.<lang>.json` for package.json strings.
- Languages: hi, es, pt-br, zh-cn, ja, de, fr. Adding a string: add it to every `l10n/bundle.l10n.<lang>.json`, or `pnpm test` fails.
- Adding a language: copy one bundle, one `package.nls.<lang>.json` and `media/walkthrough/<lang>/`, translate, and add the code to the list in `i18n.test.ts`. Pick codes VS Code uses for its display languages.

## Open questions / spikes
- Extraction reads the whole archive into memory; stream it if a runtime grows past ~200 MB.

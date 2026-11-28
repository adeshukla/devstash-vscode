# Stackfizz: phases

Versions follow the suite rule: **odd minor = pre-release, even minor = release** (see ../docs/PUBLISHING.md). Don't start a version until the previous gate passes.

## v0.1: Pre-release: dashboard + Live Server

- [x] Freeze API v1 in 00-shared-api
- [x] Service registry + dashboard webview (plain TS for v0.1, strict CSP)
- [x] Static Live Server: Node http, path-traversal guard, `ws` reload, CSS injection
- [x] LAN toggle + QR code (`qrcode`), warning when on
- [x] Port manager: isFree/findFree (done), whoUses on Windows/macOS/Linux with execFile
- [x] Logs view + `log()` API
- [x] .stackfizz.json schema + validation (done) + Create command
- [x] Walkthrough (3 steps)
- [x] Unit tests for every lib file
- [x] Integration test: activate + commands exist

**Exit gate:** Live Server works on Windows, macOS, Linux; activation under 100 ms; zero lint/type errors

## v0.2: Release: Doctor + runtime manager

- [x] Runtime manager: manifest, HTTPS download with progress, SHA-256 verify, safe extract, license consent
- [x] Doctor framework + built-in checks (ports, disk, OneDrive path, conflicting tools, Restricted Mode)
- [x] Start All / Stop All, PID files, orphan cleanup on activate
- [x] Project detection + 'Add more' suggestions in the dashboard
- [x] Remove downloaded runtimes (with size shown)

**Exit gate:** 500+ installs or 10+ pieces of feedback; no open security issues

## v0.3: Pre-release: polish

- [ ] Remote (WSL/SSH) testing and fixes (code fix done: Doctor and project detection accept `vscode-remote` folders; real WSL/SSH test still to do)
- [x] Performance pass (bundle size, activation time): activation 19 ms, bundle 183 KB, archive unpacking moved off the extension host's main thread
- [x] Accessibility pass on the dashboard (keyboard, screen reader): focus kept across updates, one status live region, severity words in Doctor, `lang` from VS Code, high-contrast dot outline. NVDA/VoiceOver run still manual

**Exit gate:** All UX-GUIDELINES accessibility items pass

## v0.4: Localization

- [x] Every user-facing string through `vscode.l10n.t()` (lib strings via `lib/i18n.ts`)
- [x] `package.nls.json` for commands, settings, view and walkthrough
- [x] Hindi: `l10n/bundle.l10n.hi.json` (109 strings) and `package.nls.hi.json` (27), checked by `i18n.test.ts`
- [x] Spanish, Portuguese (Brazil), Chinese (Simplified), Japanese, German, French: same files per language (`es`, `pt-br`, `zh-cn`, `ja`, `de`, `fr`)
- [ ] Native-speaker review of every language
- [ ] Check each language in a real VS Code with its language pack (Configure Display Language)
- [x] Hindi without a VS Code language pack: **Stackfizz: Language** setting (also works for every other shipped language)

## v1.0: Stable

- [ ] All features stable on all three OSes (CI now runs the integration suite on Windows, macOS and Linux)
- [ ] README GIFs
- [ ] 30 days without high-severity issues

**Exit gate:** ROADMAP 1.0 criteria

## Spikes to do first (half a day each, write findings in PROGRESS.md)
- [x] `whoUses` on Windows without admin rights (netstat + tasklist)
- [x] CSS injection approach for Live Server
- [x] Bundle size: switched to `zod/mini` (155 KB total)

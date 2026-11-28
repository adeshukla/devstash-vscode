# Stackfizz: security

Suite-wide rules are in `../docs/SECURITY-PLAN.md` and apply here too. These are the threats specific to this extension.

| Threat | Control |
| --- | --- |
| Path traversal in Live Server (`/../../secret`) | `resolveInside()` guard (unit-tested); serve only files under the chosen root; no directory listing outside it |
| Live Server reachable from the LAN | Bind 127.0.0.1; LAN is a per-session toggle with a warning badge |
| Live Server reachable from the internet | Only through VS Code's own port forwarding, started by the user ("Preview from anywhere"). Stackfizz makes no network call and stays on 127.0.0.1. VS Code's forwarded ports are private by default (sign-in with the same account). The Host guard accepts `*.devtunnels.ms`, whose DNS only Microsoft controls, so DNS rebinding stays blocked |
| Tampered runtime download (T3, T4) | Manifest allowlist checked on every redirect hop, HTTPS only, exact size, SHA-256 pinned, license consent first; extraction refuses symlinks, hardlinks, encrypted entries, absolute paths and `..`, caps unpacked size, writes to a temp folder then renames (unit-tested in `runtimeFiles.test.ts`) |
| Malicious `.stackfizz.json` | Strict zod schema rejects unknown keys, absolute paths, `..`, non-local domains, unsafe names (tested) |
| Webview XSS from service names/messages | Escape all text; CSP `default-src 'none'` + nonce; every message parsed with a strict zod schema (`lib/dashboardMessages.ts`, unknown types and extra keys dropped, ids re-checked against the registry) |
| Doctor 'fixes' that change the OS | Every fix explains what it does and asks first; no silent elevation |
| Restricted Mode (untrusted workspace) | `untrustedWorkspaces: limited`: every start (`startService`, Start All) and `runtimes.ensure` checks `isTrusted`; the message offers Manage Workspace Trust |
| Orphan cleanup kills the wrong process (PID reuse) | Only PIDs still running with the recorded program name are offered, and only stopped after the user agrees |

## Before every release
- [ ] Every control above has a test or a manual check in `../docs/TESTING.md`
- [ ] No new `spawn` call without `shell: false` and an args array
- [ ] No new network call except manifest downloads the user started
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist, media, package.json, README, CHANGELOG, LICENSE

## Pre-publish review (2026-11-28)
Fixed:
- **Open redirect** in Live Server's folder redirect: `/.//evil.com` parsed to `//evil.com`, and `Location: //evil.com/` is protocol-relative. `folderRedirect()` now collapses leading slashes.
- **Cross-site WebSocket**: any web page could open `ws://localhost:5510/__stackfizz/reload` and learn when files were saved. The upgrade now requires a same-origin `Origin` (or a `*.devtunnels.ms` origin for Preview from anywhere).
- **Windows program lookup**: `netstat`/`tasklist` were run by bare name, and Windows searches the current folder before PATH. They now run from `%SystemRoot%\System32` by full path.
- **Dev tooling advisories** (mocha's serialize-javascript, diff, glob, minimatch; never shipped): pinned patched versions with `pnpm.overrides` in the root `package.json`. `pnpm audit` is clean.

Checked, no change needed: no shell spawns; path traversal, symlink escape, hidden files and foreign Host headers blocked (unit + smoke tests); webview CSP is nonce-only with no remote content and zod-checked messages; no secrets or source maps in the VSIX; runtime manifest has only a disabled example entry.

Known and accepted: phone preview (LAN) serves every non-hidden file in the folder to the Wi-Fi while it's on (warned in the UI). Preview from anywhere relies on VS Code's port forwarding staying private; if the user makes the port public in the Ports panel, anyone with the link can open the site.

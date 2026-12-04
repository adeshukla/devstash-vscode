# Stackfizz: security

Suite-wide rules are in `../docs/SECURITY-PLAN.md` and apply here too. These are the threats specific to this extension.

| Threat | Control |
| --- | --- |
| Path traversal in Live Server (`/../../secret`) | `resolveInside()` guard (unit-tested); serve only files under the chosen root; no directory listing outside it |
| Live Server reachable from the LAN | Bind 127.0.0.1; LAN is a per-session toggle with a warning badge |
| Live Server reachable from the internet | Only through "Preview from anywhere", started by the user: a Cloudflare Quick Tunnel run by `cloudflared` from the runtime manifest (pinned SHA-256, Windows and Linux; macOS left out until Cloudflare's published checksums match its files). The server stays on 127.0.0.1. cloudflared sends every request with Host `stackfizz-tunnel.localhost`; those requests need a 32-character random key (link query once, then an HttpOnly Secure cookie), compared in constant time, so a guessed tunnel URL gets 403. The key changes every time sharing starts. Sharing stops on Stop sharing, when Live Server stops, after 60 minutes, or if cloudflared exits. First use asks for consent; the button is the consent after that. Manual forwarding in VS Code's Ports panel still works (`*.devtunnels.ms` Host) |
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
- **Cross-site WebSocket**: any web page could open `ws://localhost:5510/__stackfizz/reload` and learn when files were saved. The upgrade now requires a same-origin `Origin` (or a `*.devtunnels.ms` origin for VS Code port forwarding; tunnel requests need the key cookie and a `https://*.trycloudflare.com` origin).
- **Windows program lookup**: `netstat`/`tasklist` were run by bare name, and Windows searches the current folder before PATH. They now run from `%SystemRoot%\System32` by full path.
- **Dev tooling advisories** (mocha's serialize-javascript, diff, glob, minimatch; never shipped): pinned patched versions with `pnpm.overrides` in the root `package.json`. `pnpm audit` is clean.

Checked, no change needed: no shell spawns; path traversal, symlink escape, hidden files and foreign Host headers blocked (unit + smoke tests); webview CSP is nonce-only with no remote content and zod-checked messages; no secrets or source maps in the VSIX; runtime manifest has only a disabled example entry.

Known and accepted: phone preview (LAN) serves every non-hidden file in the folder to the Wi-Fi while it's on (warned in the UI). Preview from anywhere: anyone the user gives the link or QR code to can open the site until it stops; Cloudflare can see the traffic, as with any tunnel service.

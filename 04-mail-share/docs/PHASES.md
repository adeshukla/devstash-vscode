# DevStack Mail + Share: phases

Versions follow the suite rule: **odd minor = pre-release, even minor = release** (see ../docs/PUBLISHING.md). Don't start a version until the previous gate passes.

## v0.1: Pre-release: inbox

- [ ] Add Mailpit to Core's runtime manifest
- [ ] Provider `mail-share.mailpit` (SMTP + API on 127.0.0.1)
- [ ] Inbox webview using Mailpit's REST API (React, sandboxed HTML iframe, remote images blocked by default)
- [ ] Copy SMTP settings + `getSmtpEndpoint()` API

**Exit gate:** A Laravel app's password-reset email appears in the inbox

## v0.2: Release: share link

- [ ] Add cloudflared to the manifest; show Cloudflare license/terms links before first download
- [ ] Provider `mail-share.tunnel`: consent dialog, Public badge, auto-stop timer (pure timer logic tested)
- [ ] QR code for the public URL
- [ ] Protected mode (`--allowed-mail`, cloudflared 2026.9.3+)

**Exit gate:** Share link opens on a phone over mobile data; timer stops it

## v0.3: Pre-release: checks

- [ ] Email HTML checks
- [ ] New-mail notification (opt-in)
- [ ] `listMessages()` API for AI Agents

**Exit gate:** Checks catch the sample broken email

## v1.0: Stable

- [ ] ROADMAP 1.0 criteria

**Exit gate:** ROADMAP 1.0 criteria

## Spikes to do first (half a day each, write findings in PROGRESS.md)
- [ ] Mailpit per-project separation (tags vs SMTP username)
- [ ] cloudflared quick tunnel output parsing across versions

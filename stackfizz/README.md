# Stackfizz: Live Server & Phone Preview

Live Server with instant reload, and one click to see your site on a phone: scan a QR code on the same Wi-Fi, or get a private link that works anywhere, even on mobile data, with no sign-in. Also a port manager that tells you what's blocking a port, and one dashboard for every local service. Free, open source, no account, no telemetry.

More about it, with a live demo: [devstash.me/extensions/live-server](https://devstash.me/extensions/live-server).

## Quick start
1. Open a folder with an `index.html`.
2. Click the Stackfizz icon in the Activity Bar, then **Start** under Live Server. Your browser opens `http://localhost:5510`.
3. Edit and save. The page reloads by itself; CSS changes apply without a reload.

## See it on your phone
**Same Wi-Fi:** click **Turn on phone preview** and scan the QR code. Turn it off when you're done; until then, devices on your Wi-Fi can open the site.

**Anywhere (mobile data, another network, a friend's phone):** click **Get link and QR code** under *Preview from anywhere*.
1. The first time, Stackfizz asks before it shares anything, then asks to download **cloudflared**, Cloudflare's free tunnel program (about 55 MB on Windows, Apache-2.0). It comes from Cloudflare's official GitHub release and is checked against a pinned SHA-256 checksum before use.
2. Stackfizz starts a **Cloudflare Quick Tunnel** (no Cloudflare account needed) and shows a link like `https://some-words.trycloudflare.com/?stackfizz_key=…` with a QR code in the dashboard.
3. Scan it or send the link. The page reloads on the phone when you save, just like on your computer.
4. The link carries a random secret key that changes every time. Anyone without it gets "This preview link is private". Your Live Server itself stays on your own computer (127.0.0.1).
5. Sharing stops when you click **Stop sharing**, stop Live Server, or after 60 minutes. Next time you get a new link.

Preview from anywhere works on Windows and Linux; macOS is coming. Traffic goes through Cloudflare's network, as with any tunnel service.

## Features
- **Dashboard**: Sidebar with every service, status lights, start/stop and logs
- **Live Server**: Serves static HTML/CSS/JS, reloads on save, injects CSS without a full reload
- **Mobile preview**: LAN URL and QR code on the same Wi-Fi, off by default, per-session toggle
- **Preview from anywhere**: one click gives a private link and QR code (a free Cloudflare Quick Tunnel, no account or sign-in). Works on mobile data and reloads on save; only people with the link can open it, and it stops after 60 minutes. Windows and Linux for now
- **Port manager**: Shows which app holds a port and picks a free one
- **Logs**: One searchable log view for every service
- **.stackfizz.json**: Project config with autocomplete and validation
- **Walkthrough**: Native VS Code Get Started page
- **Doctor**: Health check with one-click fixes (ports, runtimes, disk, OneDrive folders, conflicting tools)
- **Start All / Stop All**: Starts everything the project needs; stops everything on close
- **Runtime manager**: Downloads runtimes from the manifest, verifies SHA-256, extracts safely, shows license first
- **Project detection + Add more**: Detects project type and suggests the right extensions
- **Remove downloaded runtimes**: Shows disk usage and frees it in one click

## Languages
English, Español, Português (Brasil), 简体中文, 日本語, Deutsch, Français and हिन्दी. Stackfizz follows VS Code's display language, or pick one in the **Stackfizz: Language** setting (needed for हिन्दी, which VS Code itself doesn't offer). The setting changes the dashboard, messages and Doctor right away; command names and settings stay in VS Code's language.

## Requirements
- Visual Studio Code 1.105 or newer (also works in editors that use Open VSX)
- Nothing else

## Commands
Open the Command Palette and type **Stackfizz**.

## Privacy
This extension collects no data and sends nothing anywhere. Live Server listens only on your own computer. Two things reach other devices, and only when you turn them on: **phone preview** opens the site to devices on your Wi-Fi, and **Preview from anywhere** sends the site through a Cloudflare Quick Tunnel (run by Cloudflare) with a secret key in the link, so only people with the link or QR code get in. It stops when you click Stop sharing, stop Live Server, or after 60 minutes. Runtimes are downloaded only when you agree, and each file is checked against a pinned SHA-256 checksum.

## Disclaimer
For **local development only**. Don't use it to run production servers. Provided "as is" under the MIT license.

## License
MIT

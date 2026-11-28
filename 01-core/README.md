# Stackfizz

Your local dev dashboard inside VS Code. Live Server with instant reload, phone preview by QR code, a port manager that tells you what's blocking a port, and one dashboard for every local service. Free, open source, no account.

> **Status: in development.** Not published yet.

## Features
- **Dashboard**: Sidebar with every service, status lights, start/stop and logs
- **Live Server**: Serves static HTML/CSS/JS, reloads on save, injects CSS without a full reload
- **Mobile preview**: LAN URL and QR code on the same Wi-Fi, off by default, per-session toggle
- **Preview from anywhere**: a private link through VS Code's built-in port forwarding. Works on mobile data; only your GitHub account can open it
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
This extension collects no data and sends nothing anywhere. Live Server listens only on your own computer. Two things reach other devices, and only when you turn them on: **phone preview** opens the site to devices on your Wi-Fi, and **Preview from anywhere** uses VS Code's built-in port forwarding (run by Microsoft), which is private to your GitHub account by default. Runtimes are downloaded only when you agree, and each file is checked against a pinned SHA-256 checksum.

## Disclaimer
For **local development only**. Don't use it to run production servers. Provided "as is" under the MIT license.

## License
MIT

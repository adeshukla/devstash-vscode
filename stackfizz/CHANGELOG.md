# Changelog

All notable changes to this extension are listed here. Versions with an odd minor number (0.1.x, 0.3.x) are pre-releases.

## [0.0.8] - 2026-12-10
### Added
- Also published on Open VSX, for editors that install extensions from there.
- The README links to the extension's page on devstash.me, with a live demo.

## [0.0.7] - 2026-12-07
### Added
- MySQL 8.4.13.1 (Windows x64) is in the runtime list, for Stackfizz Databases. It is downloaded from cdn.mysql.com only when you ask for it, and checked against a pinned SHA-256.
- Stackfizz PHP Server is suggested in PHP, Laravel and CMS projects: an "Add" button in the dashboard and a one-time hint.

### Fixed
- Unpacking a runtime with more than ten files no longer logs a "MaxListenersExceededWarning".

## [0.0.6] - 2026-12-06
### Changed
- Large runtimes unpack with little memory. Each file in a zip is written to disk as it is unpacked, instead of the whole archive being held in memory first. A runtime can also leave out files it doesn't need, such as debug symbols, so less disk space is used.

### Added
- `.stackfizz.json` accepts `"mysql"` as a database engine. Core's API version is now 2.

## [0.0.5] - 2026-12-05
### Fixed
- PHP now runs when Windows 11 Smart App Control is on. Core downloads only the official thread-safe (TS) PHP 8.5.13 build, the one Smart App Control lets run. 0.0.4 listed the non-thread-safe 8.3, 8.4 and 8.5 builds, and Smart App Control blocks those.

### Changed
- A runtime is downloaded again when its pinned SHA-256 changes, even if the version number stays the same. A PHP that 0.0.4 installed is replaced with the TS build the next time Stackfizz PHP Server needs it, after asking.

## [0.0.4] - 2026-12-04
### Added
- PHP, Caddy and Composer runtimes; single-file runtime downloads. Stackfizz PHP Server asks Core for PHP, Caddy and Composer (Windows x64), each checked against a pinned SHA-256 before use.
- A one-time hint to install Stackfizz PHP Server when you open a PHP, Laravel or WordPress project. It appears once Stackfizz PHP Server is on the Marketplace.

### Fixed
- Port conflicts between projects: a port another program holds on 0.0.0.0, :: or ::1 (XAMPP, Vite, another Live Server with LAN on) now counts as busy, so two projects never end up on the same port and localhost opens the right site. Live Server also moves to the next port if another window takes its port at the same moment.

### Changed
- Single-file runtimes are kept under their download name. cloudflared is downloaded once more the first time you use Preview from anywhere after updating.

## [0.0.3] - 2026-12-01
### Changed
- Preview from anywhere is one click and needs no sign-in: Stackfizz opens a free Cloudflare Quick Tunnel and shows the link and a QR code in the dashboard. Only people with the link can open the site, the page still reloads on save, and sharing stops with **Stop sharing**, when Live Server stops, or after 60 minutes. The first time, Stackfizz downloads cloudflared (about 55 MB on Windows) after asking. Windows and Linux for now.
- Marketplace name is now **Stackfizz: Live Server & Phone Preview**, with a description and README that explain how phone preview and the Cloudflare link work. The homepage link points to the README.

## [0.0.2] - 2026-11-28
### Added
- Preview from anywhere shows a QR code: paste the forwarded address from the Ports panel and scan it with your phone.

## [0.0.1] - 2026-11-28
### Security
- Live Server: folder redirects can no longer point to another site, and only pages it serves can listen for reloads.
- Show Ports in Use runs Windows' own netstat and tasklist by full path.

### Changed
- The extension is now called **Stackfizz** (ID `devstash.stackfizz`). Its commands are under "Stackfizz:" in the Command Palette. Command and setting IDs are now `stackfizz.*`, and the project file is `.stackfizz.json`.
- Sister-extension suggestions and "Add More Extensions" are hidden until one of them is on the Marketplace.
- Show Ports in Use labels ports by what usually runs there (no more "DevStack" names), and the walkthrough and dashboard call add-ons "Stackfizz extensions".

### Fixed
- Show Ports in Use and Doctor name the program holding a port on newer Windows builds, which print listening ports as 127.0.0.1:0.

### Added
- Live Server: serves the open folder at http://localhost:5510, reloads the browser on save, and swaps CSS without a full reload.
- Phone preview: turn on LAN access for the session and scan a QR code with your phone.
- Extension icon.
- THIRD-PARTY-NOTICES.txt with the licenses of the bundled libraries.
- Preview from anywhere: a private link through VS Code's built-in port forwarding, for phones on mobile data or another network.
- Dashboard: see every service, start and stop it, open Live Server, and reach tools in one place.
- Show Ports in Use: see which program holds common development ports, with a plain explanation.
- Create .stackfizz.json with autocomplete and validation.
- Get Started walkthrough.
- Doctor: checks Workspace Trust, disk space, synced folders (OneDrive, Dropbox), conflicting preview extensions, taken ports and every service's own checks. Pick a finding to run its fix.
- Start All / Stop All, in the Command Palette and the dashboard. Services stop when VS Code closes.
- Leftover services: if VS Code crashed, DevStack offers to stop services from the last session that still hold ports.
- Runtime manager for other DevStack extensions: shows size and license before the first download, with progress and Cancel.
- Remove Downloaded Runtimes: shows how much space runtimes use and frees it.
- Dashboard shows the project type and suggests DevStack extensions that would help.
- Translations of every message, command and setting in Spanish, Portuguese (Brazil), Chinese (Simplified), Japanese, German, French and Hindi. They follow VS Code's display language.
- **Stackfizz: Language** setting: use DevStack in any of these languages whatever VS Code's own language is. This is how to get Hindi, since VS Code has no Hindi language pack. It switches instantly.

### Changed
- Dashboard keeps keyboard focus where it was when a service starts or stops, and screen readers hear one short status message instead of the whole list.
- Doctor shows each finding's severity as a word, not only an icon.
- Doctor and project detection also work in Remote-SSH and WSL folders.
- Unpacking a large runtime no longer freezes VS Code.
- The Get Started walkthrough describes what DevStack really does, in every supported language.
- Download and unpack errors are shorter, plainer and translated.

### Security
- Live Server never serves hidden files such as `.env` or `.git`, blocks path traversal, and rejects requests from other host names.
- Services can't start in Restricted Mode (untrusted folders).
- Runtime downloads: HTTPS from allowlisted hosts only (checked on every redirect), exact size and pinned SHA-256 verified before unpacking, archives with links, absolute paths or `..` refused.

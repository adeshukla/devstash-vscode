# DevStack Web Server

Run PHP sites from VS Code: switch PHP versions per project, *.localhost domains, live reload and Composer. No separate server app needed.

> **Status: in development.** Not published yet.

## Features
- **PHP runtimes**: Download PHP 8.2–8.5 on demand; a different version per project
- **Caddy web server**: Default on all OSes; config generated from validated values
- ***.localhost domains**: myapp.localhost works without admin rights or hosts-file edits
- **PHP live reload**: Save a .php/.blade/.twig file and the browser refreshes
- **Composer**: Bundled download, checksum verified
- **macOS + Linux**: Static PHP builds; same experience everywhere
- **New project wizard**: Plain PHP, Laravel, CMS starter (WordPress)
- **PHP settings**: Safe presets for upload size, memory, timezone; no raw php.ini editing needed
- **Nginx / Apache option**: For teams that need to match production

## Requirements
- Visual Studio Code 1.105 or newer (also works in editors that use Open VSX)
- DevStack Core

## Commands
Open the Command Palette and type **DevStack**.

## Privacy
This extension collects no data and sends nothing anywhere. Network access happens only when you download a runtime or start a share link yourself.

## Disclaimer
For **local development only**. Don't use it to run production servers. Provided "as is" under the MIT license.

## License
MIT

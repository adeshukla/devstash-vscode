# Changelog

All notable changes to this extension are listed here. Versions with an odd minor number (0.1.x, 0.3.x) are pre-releases.

## [0.0.3] - 2026-12-10
- The README links to the extension page with a live demo
- Also published on Open VSX

## [0.0.2] - 2026-12-07
- Fixed: two VS Code windows starting a site at the same moment could both show the same site

## [0.0.1] - 2026-12-05
First pre-release (0.1), Windows x64.
- Start, stop and open PHP sites at `http://<folder>.localhost`, on PHP 8.5.13, the latest release with all security fixes; a project that asks for an older PHP runs on 8.5 and the log says so
- Several sites at once, served by one shared Caddy web server, also across VS Code windows
- Live reload when you save PHP, Twig, JavaScript or HTML files, and CSS swaps without a reload
- No stale pages: `no-store` responses, and PHP rechecks changed files on every request
- Site Settings form for the PHP version, document root, domain, port and PHP limits
- PHP, and Composer for projects with `composer.json`, on the PATH of new terminals
- Error bar with an Open log link on PHP fatal errors; PHP and access logs in Stackfizz's log
- Doctor checks for missing downloads, busy ports, the Visual C++ runtime and Smart App Control
- PHP Sites view in the Stackfizz sidebar
- Suggests Stackfizz Databases for Laravel and CMS projects, once per workspace
- Offers to stop PHP processes left behind by a VS Code window that crashed
- PHP no longer fails to start when another copy of PHP is running (another editor or PHP folder); start errors now show PHP's own message
- With several project folders, each folder's terminals get that site's PHP and Composer, and all sites share one port even when another program has the preferred one
- When Windows Smart App Control blocks PHP, the site shows a clear message (not "spawn UNKNOWN"), and turning it on while a site runs no longer causes an extension error
- Sites work with Windows Smart App Control turned on: PHP now runs as its own built-in web server from the official thread-safe builds, which Windows recognises
- "Deprecated" notices go to the site's log instead of the page, so older projects look right on newer PHP; real errors and warnings still show on the page
- The gd extension is no longer enabled: Smart App Control blocks it, and PHP warned about it on every run
- Marketplace icon, title and description
- In 8 languages: English, German, Spanish, French, Hindi, Japanese, Portuguese (Brazil), Chinese (Simplified)

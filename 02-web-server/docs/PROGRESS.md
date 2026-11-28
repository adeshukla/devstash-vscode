# DevStack Web Server: progress

| Field | Value |
| --- | --- |
| Status | Planned |
| Current version | 0.0.1 (scaffold) |
| Working on | v0.1: Pre-release: PHP + Caddy on Windows |
| Blocked by | Core v0.1 |
| Last updated | 2026-11-25 |

## Scaffold (done)
- [x] Folder, package.json, build (esbuild), tests (Vitest), launch config
- [x] Docs: PLAN, PHASES, PROGRESS, TECH, INTEGRATION, SECURITY
- [x] Unit-tested starter logic (see TECH.md → "What's already built")

## Current version tasks (copy from PHASES.md as you start them)
- [ ] Spike: php-cgi (Windows) and php-fpm (macOS/Linux) behind Caddy `php_fastcgi`
- [ ] Add PHP and Caddy entries to Core's runtime manifest (URLs, SHA-256, licenses)
- [ ] ServiceProvider `web-server.php` + `web-server.caddy` registered with Core
- [ ] Caddyfile generator from `.stackfizz.json` (pure, unit-tested, no string injection)
- [ ] *.localhost domain + port from Core's port manager
- [ ] Live reload for PHP templates via Core's reload socket
- [ ] Composer download + verify

## Decision log
| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-25 | Scaffold created | Start of project |

## Spike findings
_Write what you learned from each spike in PHASES.md here._

## Release history
| Version | Date | Channel | Notes |
| --- | --- | --- | --- |

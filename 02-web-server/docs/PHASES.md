# DevStack Web Server: phases

Versions follow the suite rule: **odd minor = pre-release, even minor = release** (see ../docs/PUBLISHING.md). Don't start a version until the previous gate passes.

## v0.1: Pre-release: PHP + Caddy on Windows

- [ ] Spike: php-cgi (Windows) and php-fpm (macOS/Linux) behind Caddy `php_fastcgi`
- [ ] Add PHP and Caddy entries to Core's runtime manifest (URLs, SHA-256, licenses)
- [ ] ServiceProvider `web-server.php` + `web-server.caddy` registered with Core
- [ ] Caddyfile generator from `.stackfizz.json` (pure, unit-tested, no string injection)
- [ ] *.localhost domain + port from Core's port manager
- [ ] Live reload for PHP templates via Core's reload socket
- [ ] Composer download + verify

**Exit gate:** A Laravel app and a CMS site run on Windows from a clean machine

## v0.2: Release: all OSes + wizard

- [ ] macOS/Linux PHP via static-php-cli builds (pinned checksums)
- [ ] New project wizard (consent before running Composer scripts)
- [ ] PHP settings presets
- [ ] Nginx/Apache option
- [ ] Expose `listSites()` API

**Exit gate:** Gate in ROADMAP Phase 2

## v0.3: Pre-release: HTTPS + Xdebug

- [ ] Name-constrained CA, trust prompt, 'Remove local CA' command
- [ ] Xdebug toggle (spike: static PHP builds can't load extensions at runtime)
- [ ] Multiple sites

**Exit gate:** HTTPS works in Chrome, Edge, Firefox; Xdebug breakpoints hit

## v1.0: Stable

- [ ] ROADMAP 1.0 criteria

**Exit gate:** ROADMAP 1.0 criteria

## Spikes to do first (half a day each, write findings in PROGRESS.md)
- [ ] Xdebug with static PHP builds
- [ ] Safari support for *.localhost
- [ ] php-cgi stability on Windows under load

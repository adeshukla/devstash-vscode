# Stackfizz PHP Server: phases

Odd minor = pre-release, even minor = release (`../docs/PUBLISHING.md`). Don't start a version until the previous gate passes.

## v0.1: pre-release, Windows x64

### Spikes first (results go in PROGRESS.md before building on them)
- [ ] a. NTS php-cgi behind Caddy `php_fastcgi`: 3 sites under load, pool size, `PHP_FCGI_MAX_REQUESTS` and respawn
- [ ] b. Visual C++ runtime: detect; guide the user or ship app-local if the license allows. Write down the choice
- [ ] c. CMS loopback / cron / Site Health: can PHP resolve `<name>.localhost` from inside? If not, propose and test a fallback
- [ ] d. Reload-script injection: small proxy reusing `injectClient()` vs `auto_append_file`. Measure; inject only into `text/html`
- [ ] e. Shared Caddy across windows: admin API on loopback only (or a named pipe), origin enforced, lock file so two windows never start two Caddys

### Build (each step: tests → run the app → confirm)
- [ ] 1. PHP, Caddy, Composer entries in Core's runtime manifest (+ allowedHosts)
- [ ] 2. Caddy config generator (pure, JSON, injection tests)
- [ ] 3. PHP pool manager (spawn `shell: false`, respawn, PIDs tracked)
- [ ] 4. ServiceProvider `web-server.php` registered with Core
- [ ] 5. One site end to end
- [ ] 6. Several sites (shared Caddy, per-site PHP version)
- [ ] 7. Live reload + no-stale cache + Clear cache
- [ ] 8. Site settings form
- [ ] 9. Terminal PATH (php, composer)
- [ ] 10. Doctor checks + Databases hint
- [ ] 11. Dashboard polish (a11y)
- [ ] 12. l10n complete (8 languages)

**Exit gate:** plain PHP + CMS + Laravel run at the same time on a clean Windows 11 VM; manual checklist in PROGRESS.md done; `pnpm lint`, `pnpm -r typecheck`, `pnpm -r test` pass; budgets met; VSIX installs. Core released with the new manifest entries.

## v0.2: release, all OSes
- [ ] macOS/Linux PHP (static-php-cli, pinned checksums); Safari `*.localhost` check
- [ ] Nginx / Apache option
- [ ] `listSites()` API
- [ ] New-project wizard (consent before Composer scripts)
- [ ] Mailpit SMTP in php.ini (if Mail + Share has shipped)

**Exit gate:** ROADMAP Phase 2 gate.

## v0.3: pre-release, HTTPS + Xdebug
- [ ] Name-constrained local CA, trust prompt, **Remove local CA**
- [ ] Xdebug toggle (static builds can't load extensions at runtime: spike)
- [ ] "Stackfizz PHP Stack" extension pack

**Exit gate:** HTTPS works in Chrome, Edge, Firefox; Xdebug breakpoints hit.

## v1.0
ROADMAP 1.0 criteria.

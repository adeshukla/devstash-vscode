# Stackfizz PHP Server: technical design

## Shape
```
Browser ──http://app.localhost:8080──▶ Caddy (shared, one per user, 127.0.0.1)
                                         ├─ route host=app.localhost  → php_fastcgi → php-cgi pool (PHP 8.4)
                                         ├─ route host=shop.localhost → php_fastcgi → php-cgi pool (PHP 8.3)
                                         └─ catch-all → 421
VS Code window A ──admin API (loopback/pipe)──▶ adds/removes its routes
VS Code window B ──────────────┘          lock file in globalStorage: who started Caddy, admin address
```
- **Caddy config is JSON**, built by a pure function and pushed with the admin API (`POST /config/...`, `DELETE /id/<site>`), so adding or removing a site never restarts Caddy. No Caddyfile text is generated (removes the injection class; `src/lib/caddyfile.ts` from the scaffold is replaced).
- **php-cgi on Windows serves one request per process** (no `PHP_FCGI_CHILDREN` on Windows), so a pool is N processes on N loopback ports, listed as upstreams in `php_fastcgi`. Each exits after `PHP_FCGI_MAX_REQUESTS` and is respawned. Pool size and limit come from spike a.
- **Service registration:** one `ServiceProvider` per workspace folder (`web-server.php` for a single folder), so Core's Start/Stop All, Doctor and Logs work unchanged.

## File layout
```
src/
  extension.ts        activation, commands, providers registered with Core
  vscode/             VS Code glue (settings form webview, terminal env, watcher)
  lib/                pure logic, no 'vscode' import, each with *.test.ts
    caddyConfig.ts    site → Caddy JSON (routes, host check, hide, no-store)
    docroot.ts        project type → document root
    phpIni.ts         php.ini text for a version + limits
    hostCheck.ts      our-domain check (reuses Core's isAllowedHost rules)
    reload.ts         file change → css | reload | ignore (vendor/, node_modules/, .git)
    settings.ts       form values ↔ .stackfizz.json validation
    pool.ts           php-cgi pool (spawn, respawn, stop), process API injected for tests
    caddyLock.ts      shared-Caddy lock file + admin client
```

## Reused from Core (never re-implemented)
Through `getCoreApi()`: `registerProvider` (dashboard row, Start/Stop All, Doctor via `provider.doctor()`), `ports.findFree / whoUses`, `runtimes.ensure` (manifest, SHA-256, license consent), `project.detect / readConfig`, `log`.
Not exposed by the API today: PID tracking for more than one PID per service, the Live Server reload socket and `injectClient()`, and dashboard buttons beyond Start/Stop. See open questions in PROGRESS.md.

## Runtimes (through Core's manifest)
| Runtime | License | Source |
| --- | --- | --- |
| PHP 8.x NTS x64 (VS17) | PHP License 3.01 | windows.php.net |
| Caddy 2.x windows_amd64 | Apache-2.0 | github.com/caddyserver/caddy releases |
| Composer 2.x (phar) | MIT | getcomposer.org |

## Commands and settings
| ID | Title |
| --- | --- |
| `devstack.web.start` | Stackfizz: Start PHP Site |
| `devstack.web.stop` | Stackfizz: Stop PHP Site |
| `devstack.web.openSite` | Stackfizz: Open Site in Browser |
| `devstack.web.clearCache` | Stackfizz: Clear Cache (Restart PHP) |
| `devstack.web.siteSettings` | Stackfizz: Site Settings |

| Setting | Default | Meaning |
| --- | --- | --- |
| `devstack.web.defaultPhp` | `8.4` | PHP version when `.stackfizz.json` sets none |
| `devstack.web.port` | `8080` | Preferred port; the next free one is used if taken |

## Performance budgets (measured numbers go in the last column)
| Budget | Target | How measured | Measured |
| --- | --- | --- | --- |
| `dist/extension.js` | < 500 KB (suite TECH-STACK says < 300 KB for non-Core; we aim for that) | `build:prod` output | 125 KB ✓ |
| Activation | < 100 ms local, < 500 ms CI | integration test ("activation" config, no folder open) | 26.7 ms ✓ |
| Startup activation without `.stackfizz.json` | none | `activationEvents` = `workspaceContains:.stackfizz.json` + command activation | ✓ |
| Site start (runtimes present) | < 3 s | integration test (`site.test.ts`), runtimes already downloaded | 272–293 ms; 690 ms on the very first start of fresh binaries ✓ |
| Proxy overhead (if spike d picks a proxy) | < 5 ms/request | spike d: auto_prepend injection chosen, no proxy | +0.05 ms p50 ✓ |
| Save → browser updated | < 300 ms | integration test: file write → reload message on the site's WebSocket | 193–198 ms ✓ |
| Idle | no polling loops; watcher scoped to the project and debounced (100 ms) | code review: fs.watch for logs, FileSystemWatcher for files, no timers | ✓ |
| Memory, 3 idle sites | write it down | 6 idle php-cgi (pool 2 × 3 sites) + 1 Caddy, Windows 11 | php-cgi 79 MB private / 155 MB working set; Caddy 61 MB private / 35 MB working set: **about 140 MB private in total** |

## Testing
- Unit (Vitest, `src/lib`): config generator incl. injection cases, docroot, php.ini, host check, reload classification, settings validation, i18n completeness.
- Integration (`@vscode/test-cli`, Core loaded from `../stackfizz`): activation with no folder open; two fixture sites (`test/fixtures/sites.code-workspace`) started, fetched over HTTP, Composer shim, error bar, hidden files, save → reload; then `scripts/check-leftovers.mjs` (no php-cgi/Caddy after VS Code closes) and `scripts/test-restricted.mjs` (Restricted Mode). The site suite needs `STACKFIZZ_TEST_RUNTIMES`; `scripts/fetch-test-runtimes.mjs <dir>` fills it from the manifest (CI does this on Windows).
- Manual: checklist in PROGRESS.md.

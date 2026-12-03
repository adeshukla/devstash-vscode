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
| `dist/extension.js` | < 500 KB (suite TECH-STACK says < 300 KB for non-Core; we aim for that) | build output | – |
| Activation | < 100 ms local, < 500 ms CI | integration test | 21.8 ms (scaffold) |
| Startup activation without `.stackfizz.json` | none | `activationEvents` = `workspaceContains:.stackfizz.json` + command activation | ✓ |
| Site start (runtimes present) | < 3 s | timer in provider, logged | – |
| Proxy overhead (if spike d picks a proxy) | < 5 ms/request | autocannon-style loop, p50 with vs without | – |
| Save → browser updated | < 300 ms | timestamp in reload message vs page event | – |
| Idle | no polling loops; watcher scoped to the project and debounced (100 ms) | code review + CPU at idle | – |
| Memory, 3 idle sites | write it down | Task Manager: Caddy + php-cgi working sets | – |

## Testing
- Unit (Vitest, `src/lib`): config generator incl. injection cases, docroot, php.ini, host check, reload classification, settings validation, i18n completeness.
- Integration (`@vscode/test-cli`, Core loaded from `../stackfizz`): activation, commands, start/stop a fixture PHP site and fetch it over HTTP.
- Manual: checklist in PROGRESS.md.

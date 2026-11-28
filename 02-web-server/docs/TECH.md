# DevStack Web Server: technical design

## What's already built
`lib/caddyfile.ts`: safe Caddyfile generator that rejects injection, public domains and relative roots. Tests: `lib/caddyfile.test.ts`.

## File layout
```
src/
  extension.ts   activation: commands, register providers with Core, return API
  providers.ts   ServiceProvider objects registered with Core
  api.ts         API other DevStack extensions can read
  lib/           pure logic, no 'vscode' import (unit-tested)
```

## Stack
See `../docs/TECH-STACK.md`. Summary: TypeScript 6 (strict), esbuild bundle (`dist/extension.js`), Vitest for `src/lib`, `@vscode/test-cli` for integration, `engines.vscode ^1.105.0`, `extensionKind ["workspace"]`.

## npm libraries
No runtime npm libraries yet. Add them only when a task needs them, and check their license (`pnpm run licenses`).

## Runtimes downloaded on demand
All downloads go through Core's runtime manager and manifest (HTTPS, host allowlist, SHA-256, license shown first). See `../docs/LEGAL-COMPLIANCE.md` §3.

| Runtime | License | Source |
| --- | --- | --- |
| PHP (Windows NTS x64) | PHP License | windows.php.net |
| PHP (macOS/Linux static) | PHP License | static-php-cli builds |
| Caddy | Apache-2.0 | github.com/caddyserver/caddy releases |
| Nginx (optional) | BSD-2-Clause | nginx.org |
| Composer | MIT | getcomposer.org |
| Xdebug | Xdebug License | xdebug.org |

## Commands
| Command ID | Title |
| --- | --- |
| `devstack.web.start` | DevStack: Start PHP Site |
| `devstack.web.stop` | DevStack: Stop PHP Site |
| `devstack.web.switchPhp` | DevStack: Switch PHP Version |
| `devstack.web.newProject` | DevStack: New PHP Project… |
| `devstack.web.openSite` | DevStack: Open Site in Browser |
| `devstack.web.phpSettings` | DevStack: Edit PHP Settings |
| `devstack.web.toggleXdebug` | DevStack: Toggle Xdebug |
| `devstack.web.enableHttps` | DevStack: Enable Local HTTPS |

## Settings
| Setting | Type | Default | Meaning |
| --- | --- | --- | --- |
| `devstack.web.defaultPhp` | string | `"8.4"` | PHP version for projects without a .stackfizz.json. |
| `devstack.web.server` | string | `"caddy"` | Web server: caddy (default, all OSes), nginx or apache. |
| `devstack.web.port` | number | `8080` | Preferred port. If it's taken, the next free port is used. |

## Testing
- Unit: every file in `src/lib/` has a `*.test.ts`. Run `pnpm test`.
- Integration (add in v0.1): activate in a real VS Code, assert commands are registered, and that providers appear in Core.
- Manual: `../docs/TESTING.md` first-run script.

## Performance budget
Lazy activation only. `dist/extension.js` under 300 KB (webview bundles separate). No work on the extension host's main path longer than 50 ms; heavy work goes to child processes.

## Open questions / spikes
- Xdebug with static PHP builds
- Safari support for *.localhost
- php-cgi stability on Windows under load

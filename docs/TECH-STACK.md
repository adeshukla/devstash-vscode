# Tech stack

Picked for three things: **reliable** (boring, widely used tools), **fast** (tiny bundles, lazy activation), and **easy to maintain alone**. Versions checked against the npm registry on 25 November 2026. Dependabot keeps them current after that.

## Core decisions

| Area | Choice | Version | Why |
| --- | --- | --- | --- |
| Language | TypeScript (strict) | 6.0.x | typescript-eslint supports TypeScript below 6.1, so stay on 6.0 until it supports the native TypeScript 7 compiler |
| Runtime | Node in the VS Code extension host | Node 22 target | Matches VS Code's Electron |
| VS Code engine | `engines.vscode` | `^1.105.0` | Cursor reports extension API 1.105.1 ([Cursor forum](https://forum.cursor.com/t/request-upgrade-vs-code-extension-api-base-beyond-1-105-1/164443)); a higher engine hides us from Cursor users |
| `@types/vscode` | pinned | 1.105.0 | Must not be newer than the engine |
| Package manager | pnpm workspaces | 12.x | Fast, strict, `minimumReleaseAge` protection |
| Bundler | esbuild | 0.28.x | One minified `dist/extension.js`, builds in milliseconds |
| Webview UI | Plain TypeScript for small views (Core dashboard); React + Vite for big ones | React 19.3, Vite 8.3 | DB viewer, mail inbox. Styled only with VS Code theme variables (`--vscode-*`) |
| Icons | @vscode/codicons | 0.0.46 | Native look; no third-party icon sets |
| Validation | zod (`zod/mini` in extensions) | 4.x | `.stackfizz.json`, webview messages, MCP tool inputs. `zod/mini` keeps bundles small (full zod added ~450 KB) |
| Unit tests | Vitest | 5.1.x | Fast; tests pure logic without VS Code |
| Integration tests | @vscode/test-cli + @vscode/test-electron | 0.0.15 / 3.1.x | Runs real VS Code in CI on Windows, macOS, Linux |
| Lint | ESLint + typescript-eslint | 10.x / 8.74.x | Flat config at repo root |
| Packaging | @vscode/vsce, ovsx | 4.1.x, 1.4.x | `vsce` needs Node 22+ |

The deprecated `@vscode/webview-ui-toolkit` isn't used. Build plain React components on VS Code CSS variables instead.

## Per-extension libraries

| Extension | Libraries | Runtimes (downloaded on demand) |
| --- | --- | --- |
| Core | `ws` (live reload), `qrcode` (LAN QR), Node `http` | – |
| Web Server | – | PHP, Caddy (default on every OS), Nginx/Apache (optional), Composer, Xdebug |
| Databases | `mysql2`, `pg`, `iovalkey` | MariaDB, PostgreSQL, Valkey (macOS/Linux), Garnet (Windows) |
| Mail + Share | Mailpit REST API over `fetch` | Mailpit, cloudflared |
| AI Agents | `@modelcontextprotocol/sdk` 1.32.x | – |
| Utilities | `esbuild` transform (JS minify), `lightningcss` (CSS), `prettier` + `@prettier/plugin-php` | Ruff (Python format), Phpactor |
| Container Templates | `dockerode` 5.x | Uses the user's Docker or Podman |
| Theme (`stackfizz-theme`) | zod (webview messages, look import) | Font files from official releases (v0.2) |

## Performance budgets (checked in CI)
- Activation: lazy (`onCommand`, `onView`, `workspaceContains:.stackfizz.json`). No `*` activation.
- `dist/extension.js` under 500 KB for Core, under 300 KB for the others (webview bundles separate).
- Activation time under 100 ms on a mid-range laptop (measured with the "Developer: Show Running Extensions" view).
- Dashboard first paint under 300 ms.

## Why Caddy is the default web server
Nginx publishes no official macOS binaries, and Apache publishes none for Windows. Caddy (Apache-2.0) ships one official binary per OS from its GitHub releases, serves PHP through `php_fastcgi`, and can use our own certificates for local HTTPS. Nginx and Apache stay available as options for teams that must match production.

## Things to verify in a spike before building (marked in each PHASES.md)
- Prebuilt PostgreSQL binaries for macOS/Linux that we can pin by checksum
- Garnet's Windows release format (self-contained or needs a .NET runtime)
- Xdebug with static PHP builds on macOS/Linux (static builds can't load extensions at runtime)
- `*.localhost` resolution in Safari
- Browser support for name-constrained local root certificates

# Suite progress board

Update this table when an extension changes status. Details live in each extension's `docs/PROGRESS.md`.

Status values: Planned · In progress · Pre-release · Released · Paused

| Extension | Status | Version | Next milestone | Blocked by |
| --- | --- | --- | --- | --- |
| shared-api | Done for v1 | 1.0.0 | – | – |
| stackfizz | Published (Marketplace + Open VSX); Windows, macOS, Linux; phone tunnel on Windows and Linux | 0.0.8 | macOS tunnel | – |
| stackfizz-php-server (Stackfizz PHP Server) | Published (Marketplace + Open VSX), pre-release; Windows x64 only | 0.0.3 | macOS and Linux | – |
| stackfizz-databases (Stackfizz Databases) | Published (Marketplace + Open VSX), pre-release; MySQL 8.4, Windows x64 only | 0.0.3 | macOS and Linux | – |
| stackfizz-mail-share | Planned | 0.0.1 | v0.1: Mailpit inbox | Core v0.2 |
| stackfizz-ai-agents | Planned | 0.0.1 | v0.1: read-only MCP server | Databases v0.2 |
| stackfizz-utilities (Stackfizz Minify & Format) | Published (Marketplace + Open VSX) | 0.2.1 | Encoders + JWT decode (v0.4) | – |
| stackfizz-container-templates | Planned | 0.0.1 | v0.1: compose templates | Core v0.2 |
| stackfizz-theme (Stackfizz Theme) | Published (Marketplace + Open VSX) | 0.2.1 | – | – |

## Suite-level to-dos
- [x] Name: Stackfizz; later extensions are `stackfizz-<name>`. Planned extensions aren't in the repo until work starts
- [x] Public repo: github.com/adeshukla/devstash-vscode
- [ ] Create the Marketplace publisher `devstash` and an Open VSX namespace
- [ ] Turn on 2FA for GitHub, Microsoft and Eclipse accounts
- [ ] Set up Trusted Publishing (docs/PUBLISHING.md)
- [ ] Publish a privacy page on devstash.me ("we collect nothing")
- [ ] Phase 0 validation: landing page + community posts (docs/ROADMAP.md)

## Decision log
| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-25 | Monorepo with pnpm workspaces | One install, shared tooling, one CI |
| 2026-11-25 | `engines.vscode` ^1.105.0 | Cursor's extension API is 1.105.1; a higher engine blocks Cursor users |
| 2026-11-25 | Valkey/Garnet instead of Redis binaries | Redis 8 is RSALv2/SSPLv1/AGPLv3; Valkey is BSD, Garnet is MIT |
| 2026-11-25 | `*.localhost` domains by default | Browsers resolve them to 127.0.0.1, so no hosts-file edit and no admin rights |
| 2026-11-25 | No "Docker" or "WordPress" in names | Trademark policies |
| 2026-11-25 | Static Live Server lives in Core | Core is useful on its own from day one |
| 2026-11-25 | Caddy is the default web server | One official binary per OS; Nginx has no official macOS build |
| 2026-11-25 | AI Agents needs only Core; Databases optional | Services and logs are useful without a database |
| 2026-11-26 | `zod/mini` in Core | Keeps Core under its 500 KB bundle budget (now 181 KB) |
| 2026-11-27 | Core ships 8 languages (en, es, pt-br, zh-cn, ja, de, fr, hi) | Follows VS Code's display language; a test keeps every language complete |
| 2026-11-27 | Core is named **Stackfizz** (ID `stackfizz`); the suite keeps its working name | Name was free on Marketplace, Open VSX, npm and GitHub (stackfizz.com is parked by someone else; .dev/.io/.app were free). Setting and command IDs stay `devstack.*`, shared by the whole suite |
| 2026-11-29 | Utilities restored as **Stackfizz Minify & Format** (`stackfizz-utilities`), standalone; esbuild as in-process WASM for JS and CSS (no lightningcss) | One universal VSIX, no spawned binary, nothing outside the license allowlist (details in stackfizz-utilities/docs/PROGRESS.md) |
| 2026-11-30 | Exception to "only binaries from Core's runtime manager": Stackfizz Theme may run Windows' `System32\reg.exe` (HKCU only) and `/usr/bin/fc-cache` to install fonts per user | User approved. Absolute paths, `shell: false`, arguments from the pinned font catalog only; see stackfizz-theme/docs/SECURITY.md |
| 2026-11-29 | Theme restored as **Stackfizz Theme** (`stackfizz-theme`), standalone; four looks (Glass, Soft, Clay, Paper) and a Customize panel that writes only theme-scoped user settings | No CSS injection or file patching; details in stackfizz-theme/docs/PROGRESS.md |

# devstash VS Code extensions

Free, open-source (MIT) VS Code extensions: a live server with phone preview, one-click local PHP and database servers, a theme and code formatters. No account, no paid tier, no telemetry.

## Published extensions

All five are published under the `devstash` publisher on the VS Code Marketplace and Open VSX. Versions below match each extension's `package.json`.

| Folder | What it is | Version | Install | Platforms |
| --- | --- | --- | --- | --- |
| [`stackfizz/`](stackfizz) | **Stackfizz**: Live Server with instant reload, phone preview, port manager and Doctor | 0.0.8 | [Marketplace](https://marketplace.visualstudio.com/items?itemName=devstash.stackfizz) · [Open VSX](https://open-vsx.org/extension/devstash/stackfizz) | Windows, macOS, Linux. "Preview from anywhere" works on Windows and Linux only (no macOS yet) |
| [`stackfizz-php-server/`](stackfizz-php-server) | **Stackfizz PHP Server**: one-click PHP sites (PHP, Caddy, Composer); needs Stackfizz | 0.0.3 (pre-release) | [Marketplace](https://marketplace.visualstudio.com/items?itemName=devstash.stackfizz-php) · [Open VSX](https://open-vsx.org/extension/devstash/stackfizz-php) | Windows x64 only |
| [`stackfizz-databases/`](stackfizz-databases) | **Stackfizz Databases**: one-click local MySQL 8.4; needs Stackfizz | 0.0.3 (pre-release) | [Marketplace](https://marketplace.visualstudio.com/items?itemName=devstash.stackfizz-databases) · [Open VSX](https://open-vsx.org/extension/devstash/stackfizz-databases) | Windows x64 only |
| [`stackfizz-theme/`](stackfizz-theme) | **Stackfizz Theme**: colour themes, custom colours and optional font install | 0.2.1 | [Marketplace](https://marketplace.visualstudio.com/items?itemName=devstash.stackfizz-theme) · [Open VSX](https://open-vsx.org/extension/devstash/stackfizz-theme) | Windows, macOS, Linux |
| [`stackfizz-utilities/`](stackfizz-utilities) | **Stackfizz Minify & Format**: minify/unminify and format for many languages | 0.2.1 | [Marketplace](https://marketplace.visualstudio.com/items?itemName=devstash.stackfizz-utilities) · [Open VSX](https://open-vsx.org/extension/devstash/stackfizz-utilities) | Windows, macOS, Linux |
| [`shared-api/`](shared-api) | Shared API types, bundled into the extensions (not published on its own) | 1.0.0 | – | – |

Platform support comes from the code and each extension's README: PHP Server and Databases refuse to start outside Windows x64, and the runtime manifest ([`stackfizz/runtimes/manifest.json`](stackfizz/runtimes/manifest.json)) lists PHP, Caddy, Composer and MySQL only for `win32-x64`.

### Planned extensions

Each gets its own `stackfizz-<name>/` folder when work on it starts. Plans and order: [docs/ROADMAP.md](docs/ROADMAP.md).

| Planned folder | For | Needs |
| --- | --- | --- |
| `stackfizz-mail-share` | Apps that send email, client demos, webhooks | Stackfizz |
| `stackfizz-ai-agents` | Copilot, Claude and Cursor users | Stackfizz (Databases recommended) |
| `stackfizz-container-templates` | Docker or Podman users | Stackfizz + a container engine |

Every extension folder has the same layout:

```
src/                 extension code (TypeScript)
docs/PLAN.md         what it does, for whom, and the feature list
docs/PHASES.md       version-by-version breakdown with exit gates
docs/PROGRESS.md     live checklist and decision log (update as you go)
docs/TECH.md         architecture, libraries, runtimes, tests
docs/INTEGRATION.md  what it provides to and uses from other extensions
docs/SECURITY.md     threats specific to this extension and their fixes
CLAUDE.md            instructions Claude Code reads when you open the folder
README.md            the Marketplace page (user-facing)
```

## Suite-level docs

| Doc | What's inside |
| --- | --- |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Setup, daily commands, how to contribute |
| [PROGRESS.md](PROGRESS.md) | One-page status board for all extensions |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phase-by-phase plan with gates |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the extensions connect: Core API, `.stackfizz.json`, events |
| [docs/SECURITY-PLAN.md](docs/SECURITY-PLAN.md) | Threat model and security controls |
| [docs/LEGAL-COMPLIANCE.md](docs/LEGAL-COMPLIANCE.md) | Trademarks, licenses, privacy, terms |
| [docs/PUBLISHING.md](docs/PUBLISHING.md) | Secure release to VS Code Marketplace and Open VSX |
| [docs/TECH-STACK.md](docs/TECH-STACK.md) | Tools and versions (checked 25 Nov 2026) |
| [docs/UX-GUIDELINES.md](docs/UX-GUIDELINES.md) | How every extension should look and feel |
| [docs/TESTING.md](docs/TESTING.md) | Unit, integration and manual test strategy |
| [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md) | Must-pass list before every publish |
| [docs/NAMING.md](docs/NAMING.md) | Picking a safe final name |

## License

MIT. See [LICENSE](LICENSE). Runtimes the extensions download (PHP, Caddy, Composer, MySQL, cloudflared) keep their own licenses, listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) and [docs/LEGAL-COMPLIANCE.md](docs/LEGAL-COMPLIANCE.md).

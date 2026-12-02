# devstash VS Code extensions

Free, open-source (MIT) VS Code extensions that replace XAMPP-, Laragon- and Herd-style local servers **inside VS Code**: no Docker required, on Windows, macOS and Linux, with no account and no paid tier.

## Folders

| Folder | What it is | Status |
| --- | --- | --- |
| [`stackfizz/`](stackfizz) | **Stackfizz**: Live Server with instant reload, phone preview, port manager and Doctor | Pre-release |
| [`stackfizz-utilities/`](stackfizz-utilities) | **Stackfizz Minify & Format**: minify/unminify JSON, JavaScript and CSS, whitespace and line-ending tools | In development |
| [`shared-api/`](shared-api) | Shared API types, bundled into the extensions (not published on its own) | v1 |

### Planned extensions

Each gets its own `stackfizz-<name>/` folder when work on it starts. Plans and order: [docs/ROADMAP.md](docs/ROADMAP.md).

| Planned folder | For | Needs |
| --- | --- | --- |
| `stackfizz-web-server` | PHP developers (WordPress, Laravel, plain PHP) | Stackfizz |
| `stackfizz-databases` | Anyone using a database | Stackfizz |
| `stackfizz-mail-share` | Apps that send email, client demos, webhooks | Stackfizz |
| `stackfizz-ai-agents` | Copilot, Claude and Cursor users | Stackfizz (Databases recommended) |
| `stackfizz-container-templates` | Docker or Podman users | Stackfizz + a container engine |
| `stackfizz-theme-fonts` | Everyone | Nothing |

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

MIT. See [LICENSE](LICENSE). Runtimes the extensions download (PHP, MariaDB, Nginx and others) keep their own licenses, listed in [docs/LEGAL-COMPLIANCE.md](docs/LEGAL-COMPLIANCE.md).

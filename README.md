# DevStack Suite (working name)

A suite of free, open-source (MIT) VS Code extensions that replace XAMPP-, Laragon- and Herd-style local servers **inside VS Code**: no Docker required, on Windows, macOS and Linux, with no account and no paid tier.

> **The name "DevStack" can't be the public name.** OpenStack already has a well-known project called DevStack, and a VS Code extension is already marketed as "DevStack". Choose the final name before the first Marketplace release. Read [docs/NAMING.md](docs/NAMING.md) and use `scripts/rename-suite.mjs`.

## Folders

| Folder | Extension | Who it's for | Needs | Phase |
| --- | --- | --- | --- | --- |
| `00-shared-api` | Shared API package (not published) | The other extensions | – | 1 |
| `01-core` | Stackfizz | Every user | Nothing | 1 |
| `02-web-server` | DevStack Web Server | PHP developers (WordPress, Laravel, plain PHP) | Core | 2 |
| `03-databases` | DevStack Databases | Anyone using a database | Core | 2 |
| `04-mail-share` | DevStack Mail + Share | Apps that send email, client demos, webhooks | Core | 3 |
| `05-ai-agents` | DevStack AI Agents | Copilot, Claude and Cursor users | Core (Databases recommended) | 4 |
| `06-utilities` | DevStack Utilities | Every frontend developer | Nothing (works alone) | Later |
| `07-container-templates` | DevStack Container Templates | Docker or Podman users | Core + a container engine | Later |
| `08-theme-fonts` | DevStack Theme + Fonts | Everyone | Nothing | Later |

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

# Roadmap

Ship small, publish early, and let installs decide what comes next. Timeline assumes part-time work (about 15–20 hours a week). Each phase ends with a Marketplace release and a gate. Don't start the next phase until the gate passes.

## Phase 0: Validate and set up (week 0–1)
- [ ] Pick the final name (NAMING.md) and run the rename script
- [ ] GitHub repo public, branch protection on `main`, 2FA everywhere
- [ ] Marketplace publisher + Open VSX namespace created
- [ ] Landing page on a devstash.me subdomain with an email/waitlist form
- [ ] Ask in r/PHP, r/webdev, r/laravel and LinkedIn: "What breaks most in XAMPP or Laragon for you?"
- **Gate:** at least 30 responses or signups. The answers adjust the Phase 2 scope.

## Phase 1: Core (weeks 1–4)
| Extension | Version | Scope |
| --- | --- | --- |
| shared-api | 1.0 | API v1 types frozen |
| stackfizz | 0.1 → 0.2 | Dashboard, static Live Server, LAN QR, port manager, Doctor, logs, `.stackfizz.json`, walkthrough |
| stackfizz-utilities | 0.1 (optional quick win) | Minify/unminify, whitespace cleanup |

- Publish Core as a **pre-release** (odd minor, for example 0.1.x), then as a release (0.2.x).
- **Gate:** 500+ installs or 10+ issues or reviews, and zero open security issues.

## Phase 2: PHP + databases (weeks 5–10)
| Extension | Version | Scope |
| --- | --- | --- |
| stackfizz-databases | 0.1 → 0.2 | MariaDB + PostgreSQL, DB viewer, credentials in SecretStorage, `.env` autofill |
| stackfizz-web-server | 0.1 → 0.2 | PHP version switcher, Caddy web server, PHP live reload, `*.localhost` domains, Composer |

- Windows first (week 5–8), then macOS and Linux (week 9–10).
- **Gate:** a fresh WordPress and Laravel site runs with one click on Windows, macOS and Linux, verified on clean VMs.

## Phase 3: Mail + Share (weeks 11–13)
| Extension | Version | Scope |
| --- | --- | --- |
| stackfizz-mail-share | 0.1 → 0.2 | Mailpit inbox per project, quick public share link with consent and an auto-stop timer |
| stackfizz-databases | 0.3 | Valkey/Garnet cache service, snapshots |
| stackfizz-web-server | 0.3 | Local HTTPS with a name-constrained CA, Xdebug toggle |

- **Gate:** a Laravel app sends email that lands in the inbox, and a share link opens on a phone over mobile data.

## Phase 4: AI agents (weeks 14–18)
| Extension | Version | Scope |
| --- | --- | --- |
| stackfizz-ai-agents | 0.1 → 0.2 | Read-only MCP server (services, logs, schema, emails), then approval-gated actions, per-worktree databases |

- **Gate:** Copilot, Claude Code and Cursor can each list services and read the DB schema; no secrets appear in any tool output (automated test).

## Phase 5: Demand-driven (week 19+)
- stackfizz-utilities 0.2+: format-everything, Phpactor setup, encoders
- stackfizz-container-templates: compose templates for users who already run Docker or Podman
- stackfizz-theme: themes, a Customize panel and (later) open-license fonts
- Hindi localization of all UI strings (a real differentiator for Indian developers)
- Extension Packs: Starter, PHP Pack, CMS Pack, Full-stack Pack, AI Pack

## Version 1.0 criteria (per extension)
- Works on Windows, macOS (Intel and Apple Silicon) and Linux x64
- Every command has a test, and the integration suite passes on all three OSes in CI
- README has a GIF for each main feature
- No open high-severity issues for 30 days

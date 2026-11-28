# DevStack Databases: progress

| Field | Value |
| --- | --- |
| Status | Planned |
| Current version | 0.0.1 (scaffold) |
| Working on | v0.1: Pre-release: MariaDB + viewer |
| Blocked by | Core v0.1 |
| Last updated | 2026-11-25 |

## Scaffold (done)
- [x] Folder, package.json, build (esbuild), tests (Vitest), launch config
- [x] Docs: PLAN, PHASES, PROGRESS, TECH, INTEGRATION, SECURITY
- [x] Unit-tested starter logic (see TECH.md → "What's already built")

## Current version tasks (copy from PHASES.md as you start them)
- [ ] Add MariaDB to Core's runtime manifest
- [ ] ServiceProvider `databases.mariadb`: init data dir, start, stop, health check
- [ ] Random password generation + SecretStorage
- [ ] Create database/user (names validated with `isSafeName`)
- [ ] Viewer webview (React): tables, rows, SQL editor; write statements need confirmation
- [ ] `.env` autofill with diff preview
- [ ] Export `getConnection()` / `listDatabases()` API

## Decision log
| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-25 | Scaffold created | Start of project |

## Spike findings
_Write what you learned from each spike in PHASES.md here._

## Release history
| Version | Date | Channel | Notes |
| --- | --- | --- | --- |

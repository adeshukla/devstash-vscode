# DevStack Mail + Share: progress

| Field | Value |
| --- | --- |
| Status | Planned |
| Current version | 0.0.1 (scaffold) |
| Working on | v0.1: Pre-release: inbox |
| Blocked by | Core v0.1 |
| Last updated | 2026-11-25 |

## Scaffold (done)
- [x] Folder, package.json, build (esbuild), tests (Vitest), launch config
- [x] Docs: PLAN, PHASES, PROGRESS, TECH, INTEGRATION, SECURITY
- [x] Unit-tested starter logic (see TECH.md → "What's already built")

## Current version tasks (copy from PHASES.md as you start them)
- [ ] Add Mailpit to Core's runtime manifest
- [ ] Provider `mail-share.mailpit` (SMTP + API on 127.0.0.1)
- [ ] Inbox webview using Mailpit's REST API (React, sandboxed HTML iframe, remote images blocked by default)
- [ ] Copy SMTP settings + `getSmtpEndpoint()` API

## Decision log
| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-25 | Scaffold created | Start of project |

## Spike findings
_Write what you learned from each spike in PHASES.md here._

## Release history
| Version | Date | Channel | Notes |
| --- | --- | --- | --- |

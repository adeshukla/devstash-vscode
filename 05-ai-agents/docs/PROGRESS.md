# DevStack AI Agents: progress

| Field | Value |
| --- | --- |
| Status | Planned |
| Current version | 0.0.1 (scaffold) |
| Working on | v0.1: Pre-release: read-only MCP |
| Blocked by | Core v0.1 |
| Last updated | 2026-11-25 |

## Scaffold (done)
- [x] Folder, package.json, build (esbuild), tests (Vitest), launch config
- [x] Docs: PLAN, PHASES, PROGRESS, TECH, INTEGRATION, SECURITY
- [x] Unit-tested starter logic (see TECH.md → "What's already built")

## Current version tasks (copy from PHASES.md as you start them)
- [ ] Spike: `mcpServerDefinitionProviders` contribution on VS Code ^1.105 and Cursor
- [ ] MCP server over stdio with `@modelcontextprotocol/sdk` (no network listener)
- [ ] Read-only tools backed by Core and Databases APIs
- [ ] Redaction (done, tested) applied to every output
- [ ] Audit log
- [ ] Copy config for other editors

## Decision log
| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-25 | Scaffold created | Start of project |

## Spike findings
_Write what you learned from each spike in PHASES.md here._

## Release history
| Version | Date | Channel | Notes |
| --- | --- | --- | --- |

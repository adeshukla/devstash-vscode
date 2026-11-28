# DevStack AI Agents: phases

Versions follow the suite rule: **odd minor = pre-release, even minor = release** (see ../docs/PUBLISHING.md). Don't start a version until the previous gate passes.

## v0.1: Pre-release: read-only MCP

- [ ] Spike: `mcpServerDefinitionProviders` contribution on VS Code ^1.105 and Cursor
- [ ] MCP server over stdio with `@modelcontextprotocol/sdk` (no network listener)
- [ ] Read-only tools backed by Core and Databases APIs
- [ ] Redaction (done, tested) applied to every output
- [ ] Audit log
- [ ] Copy config for other editors

**Exit gate:** Copilot, Claude Code and Cursor list services and read the schema; redaction test suite passes

## v0.2: Release: approved actions

- [ ] Action tools with VS Code modal confirmation showing the exact action
- [ ] Session toggle 'Allow AI actions'
- [ ] Read-only SQL in a read-only transaction with row limits

**Exit gate:** No action runs without a click (integration test)

## v0.3: Pre-release: worktrees

- [ ] Detect git worktrees
- [ ] Clone/drop databases per worktree with confirmation

**Exit gate:** Two worktrees run with separate databases

## v1.0: Stable

- [ ] ROADMAP 1.0 criteria

**Exit gate:** ROADMAP 1.0 criteria

## Spikes to do first (half a day each, write findings in PROGRESS.md)
- [ ] MCP registration API availability in Cursor/Windsurf
- [ ] Best way to stream logs without flooding the model context

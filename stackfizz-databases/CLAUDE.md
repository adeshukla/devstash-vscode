# CLAUDE.md (stackfizz-databases: Stackfizz Databases)

A local MySQL server for your projects in VS Code (PostgreSQL and a cache later), with a small database viewer. One click, nothing to install by hand.

This extension depends on Stackfizz (Core). Run it with F5: the launch config loads Core from ../stackfizz too.

## Read first (in this order)
1. `docs/PLAN.md`: what and why
2. `docs/PHASES.md`: current version tasks and the exit gate
3. `docs/PROGRESS.md`: what's done; update it as you finish tasks
4. `docs/TECH.md`, `docs/INTEGRATION.md`, `docs/SECURITY.md`
5. Suite rules: `../CLAUDE.md`, `../docs/SECURITY-PLAN.md`, `../docs/UX-GUIDELINES.md`

## Current focus
v0.1: Pre-release: MySQL 8.4 on Windows + viewer (MariaDB dropped: unsigned, blocked by Smart App Control)

## How to work here
- Plan first: list the files you'll create or change and wait for approval.
- Pure logic goes in `src/lib/` with a `*.test.ts` next to it. VS Code code stays in `src/extension.ts` (and `src/vscode/`).
- Every user-facing string goes through `vscode.l10n.t()`.
- Security rules are not optional. If a task needs to break one, stop and ask.
- When a task is done: tests pass, PROGRESS.md ticked, CHANGELOG updated if users will notice.

## Commands
```
pnpm --filter stackfizz-databases typecheck
pnpm --filter stackfizz-databases test
pnpm --filter stackfizz-databases build
pnpm --filter stackfizz-databases package   # creates the .vsix
```
Press F5 in VS Code (with this folder open) to try it.

## Definition of done (per task)
- [ ] Typecheck + unit tests pass
- [ ] Works in the Extension Development Host
- [ ] Docs updated (PROGRESS, and TECH/INTEGRATION if the design changed)

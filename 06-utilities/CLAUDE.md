# CLAUDE.md (06-utilities: DevStack Utilities)

Minify and unminify JSON, JS and CSS, clean up whitespace, and other small file tools, one right-click away.

This extension works on its own.

## Read first (in this order)
1. `docs/PLAN.md`: what and why
2. `docs/PHASES.md`: current version tasks and the exit gate
3. `docs/PROGRESS.md`: what's done; update it as you finish tasks
4. `docs/TECH.md`, `docs/INTEGRATION.md`, `docs/SECURITY.md`
5. Suite rules: `../CLAUDE.md`, `../docs/SECURITY-PLAN.md`, `../docs/UX-GUIDELINES.md`

## Current focus
v0.1: Release: core tools

## How to work here
- Plan first: list the files you'll create or change and wait for approval.
- Pure logic goes in `src/lib/` with a `*.test.ts` next to it. VS Code code stays in `src/extension.ts` (and `src/vscode/`).
- Every user-facing string goes through `vscode.l10n.t()`.
- Security rules are not optional. If a task needs to break one, stop and ask.
- When a task is done: tests pass, PROGRESS.md ticked, CHANGELOG updated if users will notice.

## Commands
```
pnpm --filter devstack-utilities typecheck
pnpm --filter devstack-utilities test
pnpm --filter devstack-utilities build
pnpm --filter devstack-utilities package   # creates the .vsix
```
Press F5 in VS Code (with this folder open) to try it.

## Definition of done (per task)
- [ ] Typecheck + unit tests pass
- [ ] Works in the Extension Development Host
- [ ] Docs updated (PROGRESS, and TECH/INTEGRATION if the design changed)

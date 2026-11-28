# CLAUDE.md (stackfizz: Stackfizz)

Stackfizz: your local dev dashboard inside VS Code. Live Server with instant reload, QR phone preview, port manager and Doctor. Works on its own; it's also the hub other DevStack extensions plug into.

This extension works on its own.

## Read first (in this order)
1. `docs/PLAN.md`: what and why
2. `docs/PHASES.md`: current version tasks and the exit gate
3. `docs/PROGRESS.md`: what's done; update it as you finish tasks
4. `docs/TECH.md`, `docs/INTEGRATION.md`, `docs/SECURITY.md`
5. Suite rules: `../CLAUDE.md`, `../docs/SECURITY-PLAN.md`, `../docs/UX-GUIDELINES.md`

## Current focus
v0.1: Pre-release: dashboard + Live Server. Most of it is built (see docs/PROGRESS.md → "v0.1 tasks").
Left for v0.1: manual F5 checks (Windows + macOS/Linux), README GIF. All code for v0.1 to v0.4 is done (docs/PROGRESS.md). Open: manual checks (F5, real phone, NVDA/VoiceOver, WSL/SSH, each language in a real VS Code), native-speaker reviews, README GIFs, and the suite-level publishing setup (name, repo URL, publisher). Integration test: `pnpm --filter stackfizz test:integration`. Then v0.2 (Doctor + runtime manager).

Quick check without VS Code: `node scripts/build-smoke.mjs && node .tmp/smoke.cjs`

## How to work here
- Plan first: list the files you'll create or change and wait for approval.
- Pure logic goes in `src/lib/` with a `*.test.ts` next to it. VS Code code stays in `src/extension.ts` (and `src/vscode/`).
- Every user-facing string goes through `vscode.l10n.t()`.
- Security rules are not optional. If a task needs to break one, stop and ask.
- When a task is done: tests pass, PROGRESS.md ticked, CHANGELOG updated if users will notice.

## Commands
```
pnpm --filter stackfizz typecheck
pnpm --filter stackfizz test
pnpm --filter stackfizz build
pnpm --filter stackfizz package   # creates the .vsix
```
Press F5 in VS Code (with this folder open) to try it.

## Definition of done (per task)
- [ ] Typecheck + unit tests pass
- [ ] Works in the Extension Development Host
- [ ] Docs updated (PROGRESS, and TECH/INTEGRATION if the design changed)

# CLAUDE.md (stackfizz-theme: Stackfizz Theme)

A calm, modern Night and Day theme you can tune without editing JSON. Coding fonts come in v0.2.

This extension works on its own.

## Read first (in this order)
1. `docs/PLAN.md`: what and why
2. `docs/PHASES.md`: current version tasks and the exit gate
3. `docs/PROGRESS.md`: what's done and the decision log; update it as you finish tasks
4. `docs/TECH.md`, `docs/INTEGRATION.md`, `docs/SECURITY.md`
5. Suite rules: `../CLAUDE.md`, `../docs/SECURITY-PLAN.md`, `../docs/UX-GUIDELINES.md`

## Current focus
v0.1: themes + Customize panel (code done; manual check open)

## How to work here
- Every colour comes from `src/lib/palette.ts`. Never edit `themes/*.json` by hand: change the palette and run `pnpm --filter stackfizz-theme build:themes`.
- Fonts: only from `src/lib/fontCatalog.ts` (pinned URL + size + SHA-256). Re-pinning means downloading and checking every file again. The only programs this extension may run are `System32\reg.exe` (HKCU) and `/usr/bin/fc-cache` (suite exception, 2026-11-30).
- Settings are written only through `src/lib/settings.ts`, only to user settings, only under `[Stackfizz Night]` / `[Stackfizz Day]` (plus the theme and OS-switch keys the user asks for). Never patch VS Code files or inject CSS.
- Pure logic goes in `src/lib/` with a `*.test.ts` next to it. VS Code code stays in `src/extension.ts` and `src/vscode/`. The panel script is `src/webview/` (DOM only, typechecked by its own tsconfig).
- Every user-facing string goes through `vscode.l10n.t()` with a literal, and needs all 7 translations (`i18n.test.ts`).
- When a task is done: tests pass, PROGRESS.md ticked, CHANGELOG updated if users will notice.

## Commands
```
pnpm --filter stackfizz-theme typecheck
pnpm --filter stackfizz-theme test
pnpm --filter stackfizz-theme build
pnpm --filter stackfizz-theme build:themes
pnpm --filter stackfizz-theme test:integration
pnpm --filter stackfizz-theme package   # creates the .vsix
```
Press F5 in VS Code (with this folder open) to try it.

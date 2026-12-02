# CLAUDE.md (stackfizz-theme: Stackfizz Theme)

A modern Night and Day theme: 13 hand-designed presets in four families + "From your colour", a "Make it yours" editor for every syntax and window colour with saved themes, text & fonts, and one-click install of six free fonts. Everything lives in an activity bar side panel.

This extension works on its own.

## Read first (in this order)
1. `docs/PROGRESS.md`: what's done, what's open, and the decision log (read the log before changing behaviour)
2. `docs/PLAN.md`, `docs/PHASES.md`: what and why
3. `docs/PUBLISH.md`: how a release goes out
4. `docs/TECH.md`, `docs/SECURITY.md`, `docs/INTEGRATION.md`
5. Suite rules: `../CLAUDE.md`, `../docs/SECURITY-PLAN.md`, `../docs/UX-GUIDELINES.md`

## Current state (2026-12-02)
- **Version 0.2.0 (first release), code and listing done.** PR [adeshukla/devstash-vscode#3](https://github.com/adeshukla/devstash-vscode/pull/3) (branch `stackfizz-theme`) is stacked on #2 (`stackfizz-utilities`); CI green on Windows, macOS, Linux.
- **Not published.** Waiting on the user: required reviewers on the `marketplace`/`openvsx` GitHub environments, the `devstash` Marketplace publisher with Trusted Publishing, the Open VSX namespace + `OVSX_PAT`, a manual font-install check after a full VS Code restart, then the tag `stackfizz-theme@v0.2.0` (see `docs/PUBLISH.md`). The pushed tag `stackfizz-theme@v0.1.0` was never published; leave it or delete it after 0.2.0 ships.
- **Ideas for next versions** (not started; ask before building, and demo visual changes first per the user's global rule): a "Switch Preset" Command Palette pick with live preview (0.1.x); theme from an image, focus mode that dims code outside the current block (0.2).

## Map
- Colours: `src/lib/palette.ts` (presets, roles, saved themes, `buildTheme`, `check`), `src/lib/contrast.ts` (WCAG, `nearestPassing`)
- Settings: `src/lib/settings.ts` (scoped theme keys, Cancel snapshot, Reset), `src/lib/text.ts` (text & font settings + originals for Reset)
- Fonts: `src/lib/fontCatalog.ts` (pinned files), `src/lib/fontInstall.ts` (plan, checks, `onDisk`), `src/vscode/fontInstaller.ts`
- Panel: `src/vscode/customizePanel.ts` (side view, state, strings, CSS), `src/webview/customize.ts` (DOM, tabs, folds), `src/lib/validate.ts` (zod for messages and look files), `src/lib/panelState.ts`
- Tests: `src/lib/*.test.ts` (283), `test/integration/extension.test.ts` (4)

## Rules for this extension
- Every colour comes from `src/lib/palette.ts`. Never edit `themes/*.json` by hand: change the palette, run `corepack pnpm --filter stackfizz-theme build:themes`; `palette.test.ts` fails if they drift. A new preset must pass the contrast and separation sweep in `contrast.test.ts` (every preset × Night/Day × current-line style).
- Settings are written only through `src/lib/settings.ts` / `src/lib/text.ts`, only to user settings, only our keys. Never patch VS Code files or inject CSS (no blur, gradients or rounded panels: say so if asked).
- Fonts only from `src/lib/fontCatalog.ts` (pinned URL + size + SHA-256; re-pinning means downloading and checking every file again, with the user's OK). The only programs this extension may run are `System32\reg.exe` (HKCU) and `/usr/bin/fc-cache` (suite exception, 2026-11-30).
- Pure logic in `src/lib/` with a `*.test.ts` next to it; VS Code code in `src/extension.ts` and `src/vscode/`; the panel in `src/webview/` (DOM only, own tsconfig).
- When a task is done: tests pass, `docs/PROGRESS.md` ticked, CHANGELOG updated if users will notice.

## Gotchas (learned the hard way)
- **Use `corepack pnpm`**, not plain `pnpm`: the global pnpm is 10.x, the repo pins 12.x, and plain `pnpm install` tries to wipe `node_modules`.
- **Translations:** every `vscode.l10n.t("…")` needs all 7 bundles in `l10n/` (`i18n.test.ts`). Keep the string literal on the same line as `l10n.t(`, or the test flags it. The webview never calls `l10n.t`; it gets its strings from `customizePanel.ts`.
- **The main folder may be shared.** Other sessions work on `stackfizz-utilities` in the same checkout. Check `git status` first; if it holds someone else's uncommitted work, do yours in a separate worktree (`git worktree add --detach <dir> origin/stackfizz-theme`) and push `HEAD:refs/heads/stackfizz-theme`. Never stash or discard their changes.
- **The git remote is `origin`** (`adeshukla/devstash-vscode`). `backup` points at a repo that doesn't exist.
- **Fonts:** VS Code only sees a newly installed font after a **full restart**, not Reload Window. The panel shows "installed, restart VS Code" via `onDisk`.
- **README images** (`media/readme/`) load from the release tag URL (`…/stackfizz-theme%40v0.2.0/…`): bump that in `README.md` with each version. They were rendered from the real palette and panel script; keep it that way (no mock-ups).
- **Integration tests** need VS Code 1.105 in `.vscode-test/`; locally it was a junction to `../stackfizz-utilities/.vscode-test/vscode-win32-x64-archive-1.105.0` to avoid a download.
- Before tagging: bump `version`, add the CHANGELOG entry, keep `.vscodeignore` an allowlist (`vsce ls` must show only dist, themes, l10n, package*.json, icons, README, CHANGELOG, LICENSE).

## Commands
```
corepack pnpm --filter stackfizz-theme typecheck
corepack pnpm --filter stackfizz-theme test
corepack pnpm --filter stackfizz-theme build
corepack pnpm --filter stackfizz-theme build:themes
corepack pnpm --filter stackfizz-theme test:integration
corepack pnpm --filter stackfizz-theme package   # creates the .vsix
```
Whole repo before saying a task is done: `corepack pnpm lint && corepack pnpm -r typecheck && corepack pnpm -r test`.
Press F5 in VS Code (with this folder open) to try it.

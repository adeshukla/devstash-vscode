# Stackfizz Theme: technical design

## File layout
```
themes/                     generated: stackfizz-night/day-color-theme.json
scripts/build-themes.mjs    writes themes/ from src/lib/palette.ts
src/
  extension.ts              registers the two commands
  lib/contrast.ts           WCAG ratio, colour mixing, nearestPassing (the Fix button)
  lib/palette.ts            13 presets + From your colour, editable roles, saved themes, buildTheme(), check()
  lib/settings.ts           scoped write, Reset, snapshot/restore, Follow the OS (pure; takes a Store)
  lib/validate.ts           zod: panel messages, look files, stored choices
  lib/panelState.ts         the state type sent to the panel
  lib/text.ts               text & font settings, profiles, originals for Reset
  lib/fontCatalog.ts        pinned font files (URL, size, SHA-256, registry name, licence)
  lib/fontInstall.ts        install plan per OS, URL allowlist, checksum check (pure)
  vscode/customizePanel.ts  activity bar side view, user-settings Store, Reset command
  vscode/fontInstaller.ts   confirm, download, verify, write, register
  webview/customize.ts      panel UI (DOM only, bundled to dist/webview/customize.js)
```

## How a change reaches the editor
1. The panel posts `{type: "set", choices}`; `parseMessage` (zod, strict) drops anything else.
2. `buildTheme(choices, variant)` makes the full colour set; `overrides()` keeps only what differs from the shipped theme.
3. `applyChoices()` merges that into `workbench.colorCustomizations` / `editor.tokenColorCustomizations` under `[Stackfizz Night]` and `[Stackfizz Day]`, removing our previous keys first (colour keys the theme defines; TextMate rules named `Stackfizz …`). Writes are debounced (150 ms) and serialized.
4. The choices are kept in `globalState` (`devstack.theme.choices`) so the panel reopens where you left it.

Cancel writes back a snapshot of the six keys taken when the panel opened (`SNAPSHOT_KEYS`). Reset merges an empty override for both themes.

## Contrast rules
- Text: 4.5:1 on the editor, side bar, title/activity bar and current-line backgrounds; editor text also on the selection, inactive selection and current line.
- Line numbers, disabled text, cursor: 3:1.
- Preset accents and every generated colour are moved with `nearestPassing` until they pass (High Ink: 7:1). Colours you pick are not moved; `check()` reports them and the panel offers **Fix**.
- Selection alpha is lowered until the editor text reads at 4.5:1 on it (themes can't recolour selected text).

## Presets and roles
Each preset is a hand-designed Night and Day palette of 18 roles: surfaces (frame, side, editor, panel, border), text (fg, muted), accent, selection and nine syntax roles. `paletteFor` applies one separation rule to dark presets (editor a step up, frame a step down). `buildTheme` derives the ~200 workbench colours from the roles. Every role in `SYNTAX` and `WINDOW` can be overridden per Night/Day (`Choices.colours`), and each syntax role has bold/italic (`Choices.styles`). Saved themes (`SavedTheme`) are a preset + those edits under a name, kept in `globalState` (`devstack.theme.saved`).

## Stack
TypeScript 6 (strict), esbuild (extension: node/cjs; panel: browser/iife), Vitest, `@vscode/test-cli`, `engines.vscode ^1.105.0`, `extensionKind ["ui"]`.

## npm libraries
| Library | Why | License |
| --- | --- | --- |
| zod (`zod/mini`) | Validate panel messages and imported looks | MIT |

## Commands
| Command ID | Title |
| --- | --- |
| `devstack.theme.customize` | Stackfizz: Customize Theme |
| `devstack.theme.reset` | Stackfizz: Reset Theme Customizations |

## Settings
None of its own. It writes only the VS Code settings listed in README → "What it changes, exactly".

## Testing
- Unit: `src/lib/*.test.ts` (contrast for both theme files and every preset × Night/Day × current-line style, From your colour with 12 seeds, High Ink at 7:1, area separation, every editable role, saved themes, Fix, theme-file drift, scoped write, Reset, Cancel, import validation, messages, i18n).
- Integration: `test/integration/extension.test.ts` (no startup activation, commands, both themes load, opening the panel writes nothing).

## Performance budget
Lazy activation only (commands). `dist/extension.js` 63.8 KB minified; panel script 6.2 KB.

## Open questions / spikes (v0.2)
- Per-user font install without admin on Windows (HKCU), macOS (`~/Library/Fonts`), Linux (`~/.local/share/fonts` + `fc-cache`)

# Stackfizz Theme: phases

Versions follow the suite rule: **odd minor = pre-release, even minor = release** (see ../docs/PUBLISHING.md). Don't start a version until the previous gate passes.

## v0.1: Pre-release: themes + Customize panel

- [x] Stackfizz Night + Day: original palette, full workbench colours, semantic highlighting, PHP, TS/JS, CSS, HTML, JSON, Markdown, Python
- [x] Theme files generated from the same code the panel uses (`src/lib/palette.ts`), with a test that they never drift
- [x] `Stackfizz: Customize Theme` webview (plain TypeScript, CSP with nonce, zod-validated messages, `--vscode-*` styles only)
  - [x] Night | Day switch; 13 presets in four families + From your colour
  - [x] Make it yours: every syntax colour (bold/italic) and window colour, live preview with highlight, readability check + Fix
  - [x] Save as my theme (switch back, delete); Export/Import
  - [x] Current line fill / border / both / off; bracket pair colours
  - [x] Follow the OS (`window.autoDetectColorScheme` + preferred dark/light theme)
- [x] Live apply through `workbench.colorCustomizations` + `editor.tokenColorCustomizations`, scoped to `[Stackfizz Night]` / `[Stackfizz Day]`, user settings only
- [x] Cancel restores the snapshot; Reset removes only our keys
- [x] Contrast guard (`src/lib/contrast.ts`): ratio + **Fix** to the nearest passing shade
- [x] Export / Import a look as JSON (validated, unknown keys ignored)
- [x] `Stackfizz: Reset Theme Customizations` command

**Exit gate:** lint, typecheck and tests pass for the whole repo; contrast tests pass for both themes and every preset × Night/Day × current-line style, plus From your colour with 12 seed colours; unit tests cover scoped write, Reset, Cancel and import validation; VSIX builds and installs; manual check in PHP, TS, CSS and Markdown written in PROGRESS.md.

## v0.2: Release: themes, Make it yours and fonts (shipping as 0.2.0)

The v0.1 work above ships here as the first release, together with the fonts below.

- [x] Spike: per-user font install without admin (Windows HKCU fonts, macOS `~/Library/Fonts`, Linux `~/.local/share/fonts` + `fc-cache`)
- [x] OFL-only catalog: JetBrains Mono, Fira Code, Cascadia Code, Geist Mono, IBM Plex Mono, Monaspace, with pinned official URLs + SHA-256
- [x] Always ask first; ship each font's licence
- [x] Controls: editor/terminal font, size, line height, letter spacing, weight, ligatures
- [x] Undo restores previous settings

**Exit gate:** works on Windows, macOS and Linux without admin rights. Windows verified by hand (files + HKCU entries, font used after a full restart); macOS and Linux covered by unit tests of the install plan, not yet by hand.

## v0.3: Pre-release: variants

- [ ] High-contrast Night/Day (7:1)
- [ ] Devanagari fallback (Noto Sans Devanagari)

**Exit gate:** HC passes 7:1 for every text colour

## v1.0: Stable

- [ ] ROADMAP 1.0 criteria

**Exit gate:** ROADMAP 1.0 criteria

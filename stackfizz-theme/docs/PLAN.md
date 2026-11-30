# Stackfizz Theme: plan

**One line:** A modern, calm colour theme for VS Code that you can tune without editing JSON.

## Who it's for
Everyone who wants a comfortable, readable editor and would rather click than edit `settings.json`.

## The problem
Many themes look good in screenshots but fail contrast checks. Changing one (accent, cursor, selection, italics) means hand-editing `workbench.colorCustomizations`, and it's easy to break readability or leave junk behind.

## What we promise the user
- Two themes, **Stackfizz Night** and **Stackfizz Day**, where every text colour passes WCAG AA (4.5:1).
- A **Customize** panel that changes the real editor live, warns before you pick an unreadable colour, and can be cancelled or reset cleanly.
- We only ever write our own keys, scoped to our two themes, in your user settings. Nothing else is touched.

## Needs
Nothing (works on its own, no `extensionDependencies`). `extensionKind: ["ui"]`. Activates only when you run one of its commands.

## Features
| Feature | What the user gets | Version |
| --- | --- | --- |
| **Night + Day themes** | Original palette; full workbench colours; syntax for PHP, TS/JS, CSS, HTML, JSON, Markdown, Python; semantic highlighting | 0.1 |
| **Customize panel** | `Stackfizz: Customize Theme` opens a small panel; every change shows in the editor at once | 0.1 |
| **18 presets** | Modern (Glass, Liquid Glass, Aurora, Bento), Calm (Soft, Frost, Forest, Ocean), Warm (Clay, Ember, Espresso, Sepia, Sakura), Focused (Paper, Neo-brutal, Phosphor), Accessible (Clear Sight, High Ink) | 0.1 |
| **Your colours** | Colour picker for background, text, accent, cursor, selection, keywords, functions, strings, comments, per Night/Day | 0.1 |
| **Effects** | Depth, Glow, Tint, See-through sliders on every preset | 0.1 |
| **Accent, contrast, current line** | Accent preset; contrast lower / standard / higher; current line fill, border, both or off (unfocused editors get a lighter selection) | 0.1 |
| **Text style, bracket colours** | Italic comments, italic keywords, bold keywords; bracket pair colours on/off | 0.1 |
| **Follow the OS** | Switch between Night and Day with the OS light/dark setting | 0.1 |
| **Contrast guard** | Every choice is checked; below 4.5:1 the panel shows the ratio and a **Fix** button that moves the colour to the nearest passing shade | 0.1 |
| **Cancel / Reset** | Cancel restores everything as it was when the panel opened; Reset removes only our keys | 0.1 |
| **Export / Import a look** | Save your setup as JSON and load it on another machine (validated; unknown keys ignored) | 0.1 |
| **Coding fonts** | OFL-only catalog (JetBrains Mono, Fira Code, Cascadia Code, Geist Mono, IBM Plex Mono, Monaspace), pinned official URLs + SHA-256, per-user install without admin, always asked first, licence shipped | 0.2 |
| **Font controls** | Editor/terminal font, size, line height, letter spacing, weight, ligatures; Undo restores previous settings | 0.2 |
| **High-contrast Night/Day** | 7:1 for every text colour | 0.3 |
| **Devanagari fallback** | Noto Sans Devanagari for Hindi comments and strings | 0.3 |

## Not in scope (ever)
- Patching VS Code's own files, injecting CSS, or editing any file other than user settings. So: **no real blur, gradients, rounded panels, translucent windows or UI-font changes.** Presets are built from see-through colours, 1px borders and shadows under floating widgets, which themes support natively.
- Writing settings without a user action
- Telemetry
- Icon packs with third-party logos; copying other themes' palettes

## How we'll know it works
- Installs and ratings
- Few "can't read X" issues

## UX notes
- Follow `../docs/UX-GUIDELINES.md`: one primary action per section, plain-language errors with a fix button, theme colours only (`--vscode-*`) in the panel.
- Commands are in the Command Palette under the **Stackfizz** category. Command and setting IDs stay `devstack.*` (suite decision log, 2026-11-27).
- Every OS-level change (fonts, v0.2) is explained, asked for and undoable.

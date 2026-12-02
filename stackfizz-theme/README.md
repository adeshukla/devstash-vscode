# Stackfizz Theme

A modern Night and Day theme for VS Code: 13 hand-designed presets, a theme made from your own colour, and a built-in editor for every syntax and window colour. Every colour the theme makes is readable (WCAG AA), and the panel warns you before a colour you pick isn't.

> **Pre-release.** Everything works; feedback and issues are welcome on [GitHub](https://github.com/adeshukla/devstash-vscode/issues).

![Twelve Stackfizz presets showing the same PHP code: Neon Night, Retro Dusk, Volt, Polar, Mallow, Peach, Vivid and High Ink at night; Carbon, Meadow, Punch and Clear Sight by day](https://raw.githubusercontent.com/adeshukla/devstash-vscode/stackfizz-theme%40v0.1.1/stackfizz-theme/media/readme/presets.png)

## Get started
1. Pick **Stackfizz Night** or **Stackfizz Day**: **File → Preferences → Theme → Color Theme** (**Ctrl+K Ctrl+T**, **Cmd+K Cmd+T** on macOS).
2. Click the **Stackfizz Theme** icon (a half-filled circle) in the activity bar, on the left edge by default, or on the right if you moved it. Can't see it? Right-click the activity bar and tick **Stackfizz Theme**, or run **Stackfizz: Customize Theme**.

Everything is in that side panel: a **Night | Day** switch, the presets, **Make it yours**, **Text & fonts** and **More options**. Changes show in the editor straight away; **Cancel** puts everything back.

<img src="https://raw.githubusercontent.com/adeshukla/devstash-vscode/stackfizz-theme%40v0.1.1/stackfizz-theme/media/readme/side-panel.png" alt="The Stackfizz Theme side panel: Night and Day switch, preset families, and Make it yours with a live preview and every syntax colour with bold and italic" width="360">

## 13 presets
Each one has its own Night and Day palette, and every part of the window (activity bar, side bar, tabs, editor, terminal, status bar) is a clearly separate surface.

| Family | Presets |
| --- | --- |
| **Neon**: vivid on deep dark | **Neon Night** (hot pink, electric cyan) · **Retro Dusk** (violet, magenta, gold, mint) · **Volt** (lime, cyan, coral on black) |
| **Clean**: minimal, product-app feel | **Carbon** (crisp greys, one blue) · **Mono** (black, white, one orange) · **Polar** (cool blue-black, sky accent; the default) |
| **Pastel**: soft and cosy | **Mallow** (lilac, baby blue, mint, peach) · **Meadow** (sage, blush, butter) · **Peach** (apricot, rose, cream) |
| **Contrast**: high energy, accessible | **Vivid** (punchy, easy to scan) · **Punch** (coral, gold, teal) · **Clear Sight** (colour-blind safe) · **High Ink** (7:1 and up) |

### From your colour
Under **Yours**, pick one colour and the whole theme is built from it: surfaces, syntax and highlights, kept readable.

![Themes generated from red, green, yellow and purple, each in Night and Day](https://raw.githubusercontent.com/adeshukla/devstash-vscode/stackfizz-theme%40v0.1.1/stackfizz-theme/media/readme/from-your-colour.png)

## Make it yours
Start from any preset and change anything, separately for Night and Day:
- **Syntax:** keywords, functions, strings, numbers, types, properties, variables, comments, punctuation. Each with a colour picker (or hex), **B** (bold) and **I** (italic).
- **Window:** editor, side bar, activity and title bar, terminal, status bar, borders, accent, selection, cursor, current line, default text.
- **Live preview:** hover a row and the part it changes lights up in the preview at the top.
- **Readability check:** a colour that's hard to read shows its ratio and a **Fix** button. ↺ puts a single colour back; **Back to the preset** clears them all.
- **Save as my theme:** name it and it appears under **Yours**, ready to switch back to any time. Share it with **Export** / **Import**.

## Text & fonts
Font (installed ones are detected), size, line height, letter spacing, weight, ligatures, tab size (and whether to use it in every file), cursor style and width, and the same font in the terminal. One-click profiles: Compact, Balanced, Comfortable, Presentation. **Keep my text settings** puts your own back.

### Installing a font
JetBrains Mono, Fira Code, Cascadia Code, Geist Mono, IBM Plex Mono and Monaspace Neon are free (SIL Open Font License). If one isn't installed, pick it and click **Install**:
1. You're asked first, and can read the licence.
2. The files come over HTTPS from the font's official source (Google Fonts' repository, or GitHub's for Monaspace) at a fixed version, and each is checked against a pinned SHA-256 before anything is written.
3. They're installed **for your user only, without admin rights**: Windows `%LOCALAPPDATA%\Microsoft\Windows\Fonts` (plus an entry in your user registry, via Windows' own `reg.exe`), macOS `~/Library/Fonts`, Linux `~/.local/share/fonts/stackfizz` (then `fc-cache`). The licence is saved next to the font.
4. VS Code only sees a new font after a **full restart**: close every VS Code window and open it again. Until then the list says "installed, restart VS Code".

Consolas, Menlo and SF Mono come with Windows or macOS and are never downloaded.

## More options
Current line (fill, border, both or off), coloured bracket pairs, and **Switch between Night and Day with the OS**.

## What it changes, exactly
Only your **user** settings, and inside them only:
- `workbench.colorCustomizations` and `editor.tokenColorCustomizations`, under `"[Stackfizz Night]"` and `"[Stackfizz Day]"`. Your own entries there, and everything for other themes, are left alone.
- `workbench.colorTheme`, when you use the Night | Day switch.
- `window.autoDetectColorScheme`, `workbench.preferredDarkColorTheme` and `workbench.preferredLightColorTheme`, when you turn on switching with the OS.
- Text & fonts, only for the options you change: `editor.fontFamily`, `editor.fontSize`, `editor.lineHeight`, `editor.letterSpacing`, `editor.fontWeight`, `editor.fontLigatures`, `editor.tabSize`, `editor.detectIndentation`, `editor.cursorStyle`, `editor.cursorWidth`, and (if you ask) `terminal.integrated.fontFamily` / `fontSize`. The value you had before is remembered, and **Reset** puts it back exactly.

Your saved themes are kept in the extension's own storage. **Reset** doesn't delete them; use × on a saved theme for that. Nothing is written until you change something in the panel.

## Limits
- **No real blur, glow, gradients, rounded corners, borders thicker than 1px, shadows under panels, transparent windows, UI font or custom CSS.** Those need patching VS Code's files or injecting CSS, which this extension never does. Depth comes from layered surfaces and the shadow under floating widgets (Find, suggestions, menus).
- VS Code doesn't let a theme change the colour of selected text, so preset selection colours are kept light enough for your text to stay readable.
- Workspace-level colour customizations (in a project's `.vscode/settings.json`) override user settings.

## Requirements
- Visual Studio Code 1.105 or newer (also works in editors that use Open VSX)
- Nothing else. It doesn't need the Stackfizz extension

## Privacy
This extension collects no data and sends nothing anywhere. The only network use is a font download you confirm.

## License
MIT. Bundles zod (MIT); see `dist/THIRD-PARTY-NOTICES.txt`.

# Stackfizz Theme

A calm, modern Night and Day theme for VS Code with 24 presets, a theme made from your own colour, and text & font controls, all tuned without editing JSON. Every text colour the theme makes passes WCAG AA (4.5:1), and the side panel warns you before a colour you pick doesn't.

> **Pre-release.** Everything works; feedback and issues are welcome on [GitHub](https://github.com/adeshukla/devstash-vscode/issues).

![Twelve Stackfizz presets showing the same PHP code: Liquid Glass, Aurora, Iridescent, Midnight Gold, Velvet, Phosphor, Clear Sight, High Ink, Glass, Sakura, Sepia and Neo-brutal](https://raw.githubusercontent.com/adeshukla/devstash-vscode/stackfizz-theme%40v0.1.1/stackfizz-theme/media/readme/presets.png)

## Themes
- **Stackfizz Night**: dark
- **Stackfizz Day**: light

Syntax colours are tuned for PHP, TypeScript/JavaScript, CSS, HTML, JSON, Markdown and Python, and semantic highlighting is on.

1. Pick **Stackfizz Night** or **Stackfizz Day**: **File → Preferences → Theme → Color Theme** (**Ctrl+K Ctrl+T**, **Cmd+K Cmd+T** on macOS).
2. Click the **Stackfizz Theme** icon (a half-filled circle) in the activity bar. It is on the left edge by default, or on the right if you moved it. Can't see it? Right-click the activity bar and make sure **Stackfizz Theme** is ticked, or run **Stackfizz: Customize Theme** from the Command Palette. Everything below is in that side panel. The command **Stackfizz: Customize Theme** opens it too.

The presets aren't separate entries in VS Code's theme list: you switch between them in the side panel, on top of Stackfizz Night/Day.

<img src="https://raw.githubusercontent.com/adeshukla/devstash-vscode/stackfizz-theme%40v0.1.1/stackfizz-theme/media/readme/side-panel.png" alt="The Stackfizz Theme side panel: preset tabs, folded sections, and Text and fonts with profiles, font, size, spacing, tab size and cursor" width="360">

## 24 presets + your own
| Group | Preset | What it's like |
| --- | --- | --- |
| Modern | **Glass** | Cool layers, see-through highlights. The default |
| | **Liquid Glass** | Very light highlights, white glass edges, floating widgets |
| | **Aurora** | Two accent hues across the frame, like a gradient of panels |
| | **Bento** | Every part of the window framed like its own card |
| | **Iridescent** | Holographic: cool slate with shifting teal, pink and violet |
| | **Midnight Gold** | Deep navy with warm gold |
| Calm | **Soft** | One calm surface, no borders, depth only from shadows |
| | **Frost** | Icy blues and greys, low saturation |
| | **Forest** | Deep greens and earthy tones, low glare |
| | **Ocean** | Deep teal with coral highlights |
| | **Graphite** | Pure neutral greys, one blue accent |
| | **Matcha** | Soft green tea and cream, light-first |
| Warm | **Clay** | Warm and bold, strong cursor and selection |
| | **Ember** | No blue at all, for late-night coding |
| | **Espresso** | Coffee browns with sage and berry |
| | **Sepia** | Book-like paper and ink |
| | **Sakura** | Soft pinks and plums, light-first |
| | **Velvet** | Deep wine and plum with rose gold |
| | **Dune** | Sun-washed sand and terracotta |
| Focused | **Paper** | Flat ink on paper, bold keywords |
| | **Neo-brutal** | Hard borders, loud flat colour blocks, no shadows |
| | **Phosphor** | Retro terminal green on black |
| Accessible | **Clear Sight** | Colour-blind safe: blue, orange and yellow, never red against green |
| | **High Ink** | 7:1 contrast or more, for low vision or bright rooms |
| Yours | **From your colour** | Pick one colour; the whole theme (backgrounds, syntax, highlights) is made from it and kept readable |

Every preset has a Night and a Day version.

### From your colour
Pick one colour, and the whole theme is built from it: backgrounds, syntax colours and highlights, kept readable.

![Themes generated from red, green, yellow and purple, each in Night and Day](https://raw.githubusercontent.com/adeshukla/devstash-vscode/stackfizz-theme%40v0.1.1/stackfizz-theme/media/readme/from-your-colour.png)

## Customize it
Open the **Stackfizz Theme** side panel. Presets are grouped in tabs (Modern, Calm, Warm, Focused, Accessible, Yours), and every other section folds away and shows its current value, so the panel stays short. Every change shows in the editor straight away.

| What you can change | How |
| --- | --- |
| Preset | Click a card |
| Accent | The preset's own, or one of 8 presets |
| **Your colours** | A colour picker (or hex field) for background, text, accent, cursor, selection, keywords, functions, strings and comments. Set separately for Night and Day. They stay when you switch presets; ↺ or **Clear all** goes back to the preset's colours |
| **Effects** | Four sliders: **Depth** (how far panels and floating widgets stand apart), **Glow** (hairline borders), **Tint** (how much the accent colours the side bar, title and status bar), **See-through** (how strong selections and highlights are). Each preset has its own starting point |
| Contrast | Lower, standard, higher |
| Current line | Fill, border, both or off |
| Text style | Italic comments, italic keywords, bold keywords |
| Details | Coloured bracket pairs; Follow the OS (switch Night/Day with your OS light/dark setting) |
| **Text & fonts** | Font (installed ones are detected), size, line height, letter spacing, weight, ligatures, tab size (and whether to use it in every file), cursor style and width, same font in the terminal. One-click profiles: Compact, Balanced, Comfortable, Presentation. **Keep my text settings** puts your own back |

- **Contrast check**: colours the preset makes are always kept readable. If a colour you pick is below 4.5:1 (3:1 for the cursor), the panel shows the ratio and a **Fix** button that moves it to the nearest shade that passes. Your selection colour is toned down automatically if it would make selected text hard to read.
- **Save** keeps your changes. **Cancel** puts every setting back as it was when you opened the panel (or last saved). Closing the panel keeps your changes.
- **Reset** (also **Stackfizz: Reset Theme Customizations**) removes only what this extension added.
- **Export / Import** saves your setup as a small JSON file to use on another machine.

## What it changes, exactly
Only your **user** settings, and inside them only:
- `workbench.colorCustomizations` and `editor.tokenColorCustomizations`, under `"[Stackfizz Night]"` and `"[Stackfizz Day]"`. Your own entries there, and everything for other themes, are left alone.
- `workbench.colorTheme`, when you click **Use Stackfizz Night/Day**.
- `window.autoDetectColorScheme`, `workbench.preferredDarkColorTheme` and `workbench.preferredLightColorTheme`, when you turn on **Follow the OS**.
- Text & fonts, only for the options you change: `editor.fontFamily`, `editor.fontSize`, `editor.lineHeight`, `editor.letterSpacing`, `editor.fontWeight`, `editor.fontLigatures`, `editor.tabSize`, `editor.detectIndentation`, `editor.cursorStyle`, `editor.cursorWidth`, and (if you ask) `terminal.integrated.fontFamily` / `fontSize`. The value you had before is remembered, and Reset puts it back exactly.

Nothing is written until you change something in the panel.

## Limits
- **No real blur, gradients, rounded corners, borders thicker than 1px, shadows under panels, transparent windows, UI font or custom CSS.** Those need patching VS Code's files or injecting CSS, which this extension never does. The presets use what themes support natively: flat and see-through colours, 1px borders and shadows under floating widgets (Find, suggestions, menus). So "Glass" is see-through highlights and light hairlines, and "Bento" cards are framed with 1px borders, not separated by gaps.
- VS Code doesn't let a theme change the colour of selected text, so selection colours are kept light enough for your text to stay readable.
- Cursor style (line or block) and line height are editor settings, not theme colours, so they aren't in the panel.
- Workspace-level colour customizations (in a project's `.vscode/settings.json`) override user settings.
- VS Code can only use fonts installed on your computer. The panel shows which ones are.

## Installing a font
JetBrains Mono, Fira Code, Cascadia Code, Geist Mono, IBM Plex Mono and Monaspace Neon are free (SIL Open Font License). If one isn't installed, pick it in **Text & fonts** and click **Install**:
1. You're asked first, and can read the licence.
2. The files are downloaded over HTTPS from the font's official source (Google Fonts' repository, or GitHub's for Monaspace) at a fixed version, and each one is checked against a pinned SHA-256 before anything is written.
3. They're installed **for your user only, without admin rights**: Windows `%LOCALAPPDATA%\Microsoft\Windows\Fonts` (plus an entry in your user registry, via Windows' own `reg.exe`), macOS `~/Library/Fonts`, Linux `~/.local/share/fonts/stackfizz` (then `fc-cache`). The licence is saved next to the font.
4. VS Code only sees a new font after a **full restart**: close every VS Code window and open it again (reloading the window isn't enough). Until then the font list says "installed, restart VS Code".

Consolas, Menlo and SF Mono come with Windows or macOS and are never downloaded.
- Tab size also changes the indentation of code you type. VS Code guesses each file's indentation unless you tick **Use this tab size in every file**.

## Requirements
- Visual Studio Code 1.105 or newer (also works in editors that use Open VSX)
- Nothing else. It doesn't need the Stackfizz extension

## Privacy
This extension collects no data and sends nothing anywhere.

## License
MIT. Bundles zod (MIT); see `dist/THIRD-PARTY-NOTICES.txt`.

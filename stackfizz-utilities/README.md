# Stackfizz Minify & Format

One-click code formatting, plus minify, unminify and whitespace tools. No config files to write. Works offline.

> **Status: in development.** Not published yet.

## Format in one click
Click **Format** in the status bar (bottom right) or the **Format** button at the top right of the editor. That's it.

- **JavaScript, TypeScript, JSX/TSX, JSON, CSS, SCSS, Less, HTML, Vue, Markdown, YAML, GraphQL and PHP** get full formatting (powered by Prettier, bundled): consistent spacing, indentation, quotes, line wrapping and blank lines.
- **Any other file** gets a cleanup: trailing spaces removed, extra blank lines collapsed, a final newline added.
- **Select some code first** to format only that part.
- **Format on save:** run **Stackfizz: Toggle Format On Save** (or tick it in Settings). The status bar then shows **Format · on save**.
- It's also a normal VS Code formatter, so **Shift+Alt+F** and **Format Selection** can use it. If you have more than one formatter, VS Code asks which to use the first time.

Indentation follows your editor: the tab size and spaces/tabs shown in the status bar (VS Code detects them per file).

## Minify and unminify
- **Minify**: JSON (comments in `.jsonc` are dropped), JavaScript, JSX and CSS
- **Unminify (Beautify)**: the same languages. Use **Format** for nicer output in more languages
- Valid JSON in any file works too, such as a response pasted into an untitled file

## Whitespace and line endings
- **Clean Up Whitespace**: trims trailing spaces and tabs, and collapses runs of blank lines
- **Normalize Line Endings**: LF or CRLF for the whole file

Every tool works on the selection or the whole file, and one **Ctrl+Z** (**Cmd+Z** on macOS) undoes it. Code with a syntax error is left untouched, and you see the line with the problem.

## Where to find everything
- **Format** button: editor title bar and status bar
- Right-click in the editor → **Stackfizz**
- Command Palette (**Ctrl+Shift+P**) → type **Stackfizz**

## Settings
All of these are checkboxes or boxes in the Settings UI (**Ctrl+,** → search **Stackfizz**). No JSON editing needed.

| Setting | Default | What it does |
| --- | --- | --- |
| Format On Save | off | Format supported files every time you save |
| Print Width | `80` | Wrap lines longer than this |
| Single Quote | off | `'single'` instead of `"double"` quotes in JS/TS |
| Semicolons | on | End JS/TS statements with `;` |
| Trailing Commas | all | Comma after the last item in multi-line lists |
| Collapse Blank Lines | `1` | Most blank lines in a row that cleanup keeps |
| Max File Size MB | `5` | Larger text is left alone so the editor stays responsive |

## Requirements
- Visual Studio Code 1.105 or newer (also works in editors that use Open VSX)
- Nothing else. It doesn't need the Stackfizz extension

## Privacy
This extension collects no data and sends nothing anywhere. All processing happens on your computer.

## License
MIT. Bundles Prettier and its PHP plugin (MIT), esbuild (MIT) and the Go runtime inside esbuild's WebAssembly build (BSD-3-Clause); see `dist/THIRD-PARTY-NOTICES.txt`.

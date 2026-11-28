# Stackfizz Minify & Format

Minify and unminify JSON, JavaScript and CSS, and clean up whitespace and line endings. Right-click, done. Works offline.

> **Status: in development.** Not published yet.

## Features
- **Minify**: JSON (comments in `.jsonc` are dropped), JavaScript, JSX and CSS
- **Unminify (Beautify)**: JSON uses your editor's tab size or tabs. JavaScript, JSX and CSS are printed with 2-space indentation
- **Clean Up Whitespace**: trims trailing spaces and tabs, and collapses runs of blank lines
- **Normalize Line Endings**: LF or CRLF for the whole file

Every tool works on the selected text (several selections at once) or, with nothing selected, on the whole file. One **Ctrl+Z** (**Cmd+Z** on macOS) undoes the whole change. Invalid code is left untouched, and you see the line with the problem.

Not a JSON, JavaScript or CSS file? Minify and Unminify still work on any selected text that is valid JSON, such as a response pasted into an untitled file.

## How to use
- Right-click in the editor → **Stackfizz** → pick a tool
- Or open the Command Palette (**Ctrl+Shift+P**) and type **Stackfizz**

## Settings
| Setting | Default | What it does |
| --- | --- | --- |
| `devstack.util.maxFileSizeMB` | `5` | Larger text is left alone so the editor stays responsive |
| `devstack.util.collapseBlankLines` | `1` | Most blank lines in a row that Clean Up Whitespace keeps (`0` removes them all) |

## Requirements
- Visual Studio Code 1.105 or newer (also works in editors that use Open VSX)
- Nothing else. It doesn't need the Stackfizz extension

## Privacy
This extension collects no data and sends nothing anywhere. All processing happens on your computer.

## License
MIT. Bundles esbuild (MIT) and the Go runtime inside esbuild's WebAssembly build (BSD-3-Clause); see `dist/THIRD-PARTY-NOTICES.txt`.

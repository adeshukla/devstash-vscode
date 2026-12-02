# Stackfizz Minify & Format: plan

**One line:** Minify and unminify JSON, JS and CSS, clean up whitespace, and other small file tools, one right-click away.

## Who it's for
Every frontend and full-stack developer.

## The problem
Small file chores (minify a snippet, prettify a minified file, fix messy whitespace) need websites or several extensions.

## What we promise the user
Right-click → Stackfizz → done. Works on a selection or the whole file, with normal undo, entirely offline.

## Needs
Nothing (works on its own). Suite phase: 1 (optional quick win).

## Features
| Feature | What the user gets | Version |
| --- | --- | --- |
| **Minify / unminify JSON** | Built in, no dependencies | 0.1 |
| **Clean up whitespace** | Trim trailing spaces, collapse blank lines, remove BOM | 0.1 |
| **Normalize line endings** | LF or CRLF | 0.1 |
| **Minify JS / CSS** | esbuild (WASM, in-process) | 0.1 |
| **Unminify JS / CSS / HTML** | 0.1: JS and CSS through esbuild (2-space indent). 0.2: Prettier, bundled, adds HTML and follows the editor indent | 0.1 / 0.2 |
| **Encoders** | Base64, URL encode/decode, JWT decode (local only, no verification) | 0.2 |
| **Format any file** | Prettier + PHP plugin; Ruff for Python (downloaded on demand) | 0.2 |
| **Batch minify** | Folder → `*.min.*` files, originals untouched | 0.3 |
| **Phpactor setup** | Free PHP rename/find-implementations | 0.3 |

## Not in scope
- Being a full formatter replacement for Prettier/ESLint configs
- Image optimisation (separate project)

## How we'll know it works
- Daily command uses
- Bundle size

## UX notes
- Follow `../docs/UX-GUIDELINES.md`: one primary action per section, plain-language errors with a fix button, theme colours only.
- Every command is in the Command Palette under the **Stackfizz** category.
- Every OS-level change is explained, asked for and undoable.

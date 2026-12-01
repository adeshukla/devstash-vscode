# Stackfizz Minify & Format

One-click formatting for 25+ languages, plus minify and optimize tools. No config files to write. Works offline.

## Format in one click
Click **Format** in the status bar (bottom right) or the **Format** button at the top right of the editor.

| Language | What you get |
| --- | --- |
| JavaScript, TypeScript, JSX/TSX, JSON, CSS, SCSS, Less, HTML, Vue, Markdown, YAML, GraphQL | Prettier formatting (bundled) |
| **PHP**, including **PHP mixed with HTML** (WordPress themes, templates) | The HTML around your PHP is formatted and indented; complete PHP blocks are formatted too |
| **Laravel Blade** (`.blade.php`) | HTML formatted around `@if`, `@foreach`, `{{ }}` and other Blade code |
| **Angular** templates (`*.component.html`), including `@if` / `@for` | Angular-aware formatting |
| **Svelte**, **Handlebars** | Template-aware formatting |
| **XML**, **SVG**, XAML, `.csproj`, `.plist` | Indented, one element per line |
| **Python** | Ruff's formatter (Black style) |
| **Go** | gofmt |
| **SQL** | Keywords and clauses on their own lines |
| Anything else | Trailing spaces removed, extra blank lines collapsed, final newline added |

- **Select some code first** to format only that part.
- **Format on save:** run **Stackfizz Minify & Format: Toggle Format On Save**, or tick it in Settings. The status bar then shows **Format · on save**.
- It's also a normal VS Code formatter, so **Shift+Alt+F** can use it. If your settings point at a formatter that isn't installed, Stackfizz offers once to take over (it only changes the setting if you say yes).

Indentation follows your editor: the tab size and spaces/tabs shown in the status bar.

## Minify and optimize
| What | How |
| --- | --- |
| JavaScript, TypeScript, JSX, CSS | esbuild |
| HTML (with its inline CSS and JS) | PHP, Blade and `{{ }}` template code is left untouched |
| **PHP** pages, including PHP mixed with HTML | The HTML, CSS and JS are minified, and so is the PHP: comments and extra whitespace removed, strings and heredocs untouched |
| **Laravel Blade** (`.blade.php`) | Like HTML; Blade comments are removed, `@php` and `@verbatim` blocks are kept as written |
| **SCSS**, **Less** | Comments and whitespace removed without compiling: variables, mixins and nesting stay. `/*! … */` comments are kept |
| SVG | SVGO: removes editor metadata and comments, shortens paths, keeps the `viewBox` |
| JSON | Whitespace and `.jsonc` comments removed |

Three ways to use it:
- **In the editor:** right-click → **Stackfizz Minify & Format** → **Minify** changes the selection or the file (one Ctrl+Z undoes it).
- **Keep the original:** right-click a file or folder in the Explorer → **Stackfizz Minify & Format** → **Minify to .min Copy**. `app.ts` becomes `app.min.js`, `style.css` becomes `style.min.css` and `home.blade.php` becomes `home.min.blade.php`. Folders include JavaScript, TypeScript, CSS, HTML and SVG; pick PHP, SCSS, Less or JSON files by hand; existing `.min` files are never re-minified, and you're asked before any `.min` file is overwritten.
- **Replace the original:** right-click → **Stackfizz Minify & Format** → **Minify and Replace Original Files**. You confirm first, because files that aren't open can't be restored with Ctrl+Z.

You get a summary of how much was saved, and files with a syntax error are skipped and listed.

**Unminify (Beautify)** turns minified JSON, JavaScript, CSS, HTML and SVG back into readable code.

## All tools in one place
Click the **tools icon** next to Format in the status bar for every tool in one list: Format, Minify, Unminify, Minify to .min Copy, Clean Up Whitespace, Normalize Line Endings, Format On Save, and Use as Default Formatter. They're also in the editor right-click menu under **Stackfizz Minify & Format** and in the Command Palette (type **Stackfizz Minify**).

## Settings
All are checkboxes or boxes in the Settings UI (**Ctrl+,** → search **Stackfizz Minify**). No JSON editing needed.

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
- Nothing else: every formatter is bundled and runs inside VS Code. No Python, Go or Node install needed

## Privacy
This extension collects no data and sends nothing anywhere. All processing happens on your computer.

## Disclaimer
Formatting and minifying rewrite your code. Keep your project in version control (Git) so any change can be reviewed or undone. Provided "as is" under the MIT license.

## License
MIT. Bundles Prettier and its PHP, XML and Svelte plugins, Ruff, gofmt, sql_fmt, html-minifier-terser, SVGO and esbuild, each under its own open-source license; see `dist/THIRD-PARTY-NOTICES.txt`.

# Stackfizz Minify & Format: technical design

## What's built (v0.1)
- `lib/text.ts`: whitespace cleanup, line endings, JSON minify/prettify (JSONC comments stripped). Tests: `lib/text.test.ts`.
- `lib/code.ts`: minify/unminify by language ID. JSON through `lib/text.ts`, JavaScript/JSX/CSS through esbuild; other languages fall back to JSON if the text parses. esbuild is passed in, so unit tests use native `esbuild` and the extension uses `esbuild-wasm` (same version, same API). Tests: `lib/code.test.ts`.
- `extension.ts`: commands, selection or whole file, size guard, one `editor.edit` per run (one undo step), document-version check before applying.

## File layout
```
src/
  extension.ts      commands, status bar, Explorer minify, default-formatter offer
  lib/text.ts       pure text tools (unit-tested)
  lib/code.ts       minify/unminify through esbuild or JSON (unit-tested)
  lib/languages.ts  which formatter/minifier a file gets (language ID or file name)
  lib/format.ts     all formatting -> dist/format.js (lazy)
  lib/templates.ts  PHP+HTML and Blade: mask template code, format HTML, restore
  lib/svelte.ts     -> dist/svelte.js (lazy, only .svelte)
  lib/optimize.ts   HTML, PHP/Blade template, SCSS/Less minify + SVG optimize -> dist/optimize.js (lazy)
  lib/phpmin.ts     PHP minify: comments/whitespace out, strings and heredocs kept
  lib/i18n.test.ts  every l10n bundle and package.nls file is complete
test/integration/   real VS Code: every command on a selection and a whole file, then one undo
```

## Stack
See `../docs/TECH-STACK.md`. Summary: TypeScript 6 (strict), esbuild bundle (`dist/extension.js`), Vitest for `src/lib`, `@vscode/test-cli` for integration, `engines.vscode ^1.105.0`, `extensionKind ["workspace"]`.

## npm libraries
| Library | Use |
| --- | --- |
| esbuild-wasm 0.28.2 | JS and CSS minify/unminify (v0.1). Browser entry bundled, `dist/esbuild.wasm` loaded in-process on first use (PROGRESS.md, spike) |
| @prettier/plugin-xml 3.4.2, prettier-plugin-svelte 4.2.0 + svelte 5.59.2 | XML/SVG; Svelte (own bundle, built against prettier/standalone) |
| @wasm-fmt/ruff_fmt 0.15.20, gofmt 0.7.3, sql_fmt 0.2.2 | Python, Go, SQL. JS glue in format.js, `.wasm` copied to dist and read with `initSync` on first use |
| html-minifier-terser 7.2.0, svgo 4.1.0 | HTML minify, SVG optimize (dist/optimize.js) |
| postcss 8.5.34, postcss-scss 4.0.9, postcss-less 8.1.0 | SCSS/Less minify without compiling (dist/optimize.js) |
| sass, less, php-parser (dev only) | Tests: compile/parse before and after minify and compare |
| prettier 3.10.1 + @prettier/plugin-php 0.26.0 | One-click Format (v0.2). Bundled into `dist/format.js`, loaded with `createRequire` on the first format. The language map lives in `lib/languages.ts` so the main bundle doesn't pull Prettier in |

Keep `esbuild-wasm` pinned to the same version as the `esbuild` dev dependency, so unit tests match what ships.

## Runtimes downloaded on demand
All downloads go through Core's runtime manager and manifest (HTTPS, host allowlist, SHA-256, license shown first). See `../docs/LEGAL-COMPLIANCE.md` §3.

| Runtime | License | Source |
| --- | --- | --- |
| Ruff | MIT | github.com/astral-sh/ruff releases (v0.2, not decided yet) |
| Phpactor | MIT | github.com/phpactor/phpactor releases |

## Commands
| Command ID | Title |
| --- | --- |
| `devstack.util.format` | Stackfizz: Format Document (selection or whole file; editor title + status bar) |
| `devstack.util.toggleFormatOnSave` | Stackfizz: Toggle Format On Save |
| `devstack.util.minifyToCopy` | Stackfizz: Minify to .min Copy (Explorer files/folders, or the open file) |
| `devstack.util.minifyReplace` | Stackfizz: Minify and Replace Original Files (modal confirmation) |
| `devstack.util.showTools` | Stackfizz: Show All Tools (status bar tools button) |
| `devstack.util.useAsDefaultFormatter` | Stackfizz: Use as Default Formatter (for the open file's language) |
| `devstack.util.minify` | Stackfizz: Minify (JS, TS, CSS, HTML, JSON, SVG) |
| `devstack.util.unminify` | Stackfizz: Unminify (Beautify) |
| `devstack.util.cleanWhitespace` | Stackfizz: Clean Up Whitespace |
| `devstack.util.normalizeEol` | Stackfizz: Normalize Line Endings (optional argument `"LF"` or `"CRLF"`, for keybindings) |

## Settings
| Setting | Type | Default | Meaning |
| --- | --- | --- | --- |
| `devstack.util.formatOnSave` | boolean | `false` | Format supported files on manual save. |
| `devstack.util.printWidth` | number | `80` | Prettier printWidth. |
| `devstack.util.singleQuote` | boolean | `false` | Prettier singleQuote. |
| `devstack.util.semicolons` | boolean | `true` | Prettier semi. |
| `devstack.util.trailingCommas` | `all` / `es5` / `none` | `all` | Prettier trailingComma. |
| `devstack.util.maxFileSizeMB` | number | `5` | Largest text the tools will process, to keep the editor responsive. |
| `devstack.util.collapseBlankLines` | number | `1` | Maximum consecutive blank lines kept by Clean Up Whitespace. |

## Testing
- Unit: every file in `src/lib/` has a `*.test.ts`. Run `pnpm test`.
- Integration: `pnpm test:integration` (VS Code 1.105, also in CI on Windows, macOS and Linux).
- Manual: `../docs/TESTING.md` first-run script.

## Performance budget
Activation on `onStartupFinished` (8.6 ms), so the status bar button and formatter are ready. `dist/extension.js` under 300 KB (78 KB in production); `dist/format.js` (Prettier, 2.6 MB) loads on the first format (~70 ms). `esbuild.wasm` (14 MB, 3.7 MB compressed) is compiled on the first minify (~50 ms), then a 100 KB file takes ~50 ms.

## Known limits
- JS/CSS **unminify** always uses 2-space indentation (esbuild's printer) and drops comments other than `/*! legal */` ones. **Format** keeps comments and follows the editor indent.
- An existing `.prettierrc` is not read yet; Format uses the Stackfizz settings.
- PHP+HTML: PHP fragments such as `if ($x):` stay as written (only complete blocks are formatted), and HTML doesn't get extra indentation inside PHP `if`/`foreach` blocks. If the PHP splits HTML in a way the HTML parser can't read (`<<?= $tag ?>>`), only the PHP is formatted.
- Minify of SCSS/Less (needs compiling) and Python/Go: not supported.
- Rust, Kotlin, Swift, Ruby: no in-process formatter yet; they get the whitespace cleanup.
- A VS Code document has a single line ending, so Normalize Line Endings always applies to the whole file.

## Open questions / spikes

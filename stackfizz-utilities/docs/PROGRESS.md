# Stackfizz Minify & Format: progress

| Field | Value |
| --- | --- |
| Status | Released: 0.2.1 on the VS Code Marketplace and Open VSX (encoders open) |
| Current version | 0.2.1 (release run 2026-12-10) |
| Working on | v0.2: more languages, optimize tools, easier access (user feedback, 2026-11-30) |
| Blocked by | – |
| Last updated | 2026-11-30 |

## Scaffold (done)
- [x] Folder, package.json, build (esbuild), tests (Vitest), launch config
- [x] Docs: PLAN, PHASES, PROGRESS, TECH, INTEGRATION, SECURITY
- [x] Unit-tested starter logic (see TECH.md → "What's already built")

## v0.1 tasks
- [x] JSON minify/unminify (unminify follows the editor tab size; valid JSON in any file works too)
- [x] Whitespace tools: Clean Up Whitespace, Normalize Line Endings (whole file, quick pick or "LF"/"CRLF" argument)
- [x] JS minify (esbuild-wasm, in-process), JSX kept as JSX; basic JS unminify (esbuild printer, 2 spaces)
- [x] CSS minify (esbuild; replaces lightningcss, see decision log); basic CSS unminify
- [x] Editor context submenu (hidden in read-only editors) + Command Palette under "Stackfizz"
- [x] Selection (several at once) or whole file; single undo step; syntax errors leave the text untouched and name the line
- [x] 5 MB size guard with an "Open Settings" button
- [x] 8 languages like Core (en + de, es, fr, hi, ja, pt-br, zh-cn); `i18n.test.ts` keeps them complete. Machine-quality until reviewed
- [x] Tests: 26 unit, 18 integration (every command on a selection and a whole file, then one undo; EOL; size guard; syntax error). Passed on Windows 11 in VS Code 1.105, with the dev and the production bundle
- [x] VSIX builds (3.65 MB, 24 files) and installs (`code --install-extension` into a clean VS Code 1.105 profile)
- [ ] Manual F5 check: right-click submenu, Command Palette, a real 4 MB file, Ctrl+Z
- [ ] Integration tests on macOS and Linux (CI runs them on the next push)
- [ ] Native-speaker review of the 7 translations

## v0.2 tasks
- [x] Prettier 3.10 bundled with its PHP plugin: JS, TS, JSX/TSX, JSON/JSONC/JSON5, CSS, SCSS, Less, HTML, Vue, Markdown, MDX, YAML, GraphQL, PHP. Other files get a whitespace cleanup, so one click always does something
- [x] One-click **Format**: editor title button, status bar item (shows when format on save is on), Command Palette, right-click submenu. Selection or whole file, one undo step, one minimal edit so the cursor stays put
- [x] Registered as a VS Code formatter (Format Document, Format Selection, editor.formatOnSave)
- [x] Own **Format On Save** switch (setting + toggle command); manual saves only, like VS Code's
- [x] Settings in the Settings UI: print width, single quotes, semicolons, trailing commas. Indent comes from the editor (detected per file)
- [x] Activation moved to `onStartupFinished` so the status bar button and Shift+Alt+F work before any command runs (8.6 ms)
- [x] Tests: 46 unit, 27 integration (format per language, selection, settings, format on save). Passed on Windows 11 in VS Code 1.105 with the dev and production bundles
- [ ] Manual check: status bar button, editor title button, format on save in a real project
- [ ] Honour an existing `.prettierrc` / `.editorconfig` (teams that already use Prettier)
- [ ] Encoders + JWT decode
- [x] Python, Go and SQL as bundled WASM formatters (Ruff, gofmt, sql_fmt): no program is started, so the spawn rule holds
- [x] PHP mixed with HTML: template code is swapped for placeholders, the HTML is formatted, the code is put back (`lib/templates.ts`); complete PHP blocks go through the PHP formatter. Falls back to PHP-only formatting if the HTML can't be parsed around the PHP
- [x] Laravel Blade (same approach, Blade echoes/directives protected), Angular templates (`*.component.html`), Svelte (own lazy bundle), Handlebars, XML/SVG and friends
- [x] File-name detection, so `.svelte`, `.blade.php`, `.sql`, `.py`, `.go`, `.svg` work without their language extensions
- [x] Minify HTML (html-minifier-terser, inline CSS/JS, template code kept), optimize SVG (SVGO), minify TypeScript/TSX (esbuild)
- [x] Explorer: Minify to .min Copy (files and folders, asks before overwriting a .min file, never re-minifies .min files, JSON only when picked by hand) and Minify and Replace Original Files (modal confirmation; open files stay undoable). Summary with size saved; skipped files listed in an output channel
- [x] Status bar tools button: every tool in one quick pick
- [x] Offer to become the default formatter when `editor.defaultFormatter` names an extension that isn't installed or is turned off (once per formatter per session, "Don't Ask Again" remembered); changes every matching global/workspace/language setting only on "Use Stackfizz". Plus a **Use as Default Formatter** command
- [x] Tests: 71 unit, 36 integration (every new language by file name, HTML/SVG minify, folder .min copy, Use as Default Formatter). Passed on Windows 11 in VS Code 1.105 with the dev and production bundles
- [x] Minify PHP (user feedback 2026-12-01: a PHP page with HTML wasn't minified because PHP wasn't on Minify's list). `lib/phpmin.ts` drops comments and whitespace, copies strings/heredocs/nowdocs exactly, and only removes spaces next to `; , ( ) { } [ ] =`; then the HTML/CSS/JS around the blocks is minified. A selection inside one PHP block is minified as PHP code; one that starts inside and ends outside is refused. The sample page went from 2,120 to 1,249 bytes (41% smaller)
- [x] Blade minify: Blade comments removed, `@php`/`@verbatim` blocks kept, `.min.blade.php` copy names (Laravel needs the ending)
- [x] SCSS and Less minify with postcss-scss / postcss-less (no compiling); `/*! */` kept
- [x] Tests: 83 unit (PHP minify proven by comparing php-parser syntax trees before/after; SCSS and Less proven by compiling with Sass and Less before/after and comparing the CSS), 40 integration in VS Code 1.105 (dev and production bundles)
- [ ] Manual check: Explorer menus, replace-originals confirmation, the default-formatter prompt with a real missing formatter
- [ ] Rust, Kotlin, Swift, Ruby, C/C++/C#/Java: no in-process formatter chosen (clang-format WASM covers the C family and Java, +2 MB; not requested yet)

## Decision log
| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-25 | Scaffold created | Start of project |
| 2026-11-29 | Restored from `05b372f^` as `stackfizz-utilities`; display name **Stackfizz Minify & Format**, ID `devstash.stackfizz-utilities` | Folder naming rule; command and setting IDs stay `devstack.util.*` (suite decision log, 2026-11-27) |
| 2026-11-29 | No `extensionDependencies` on Stackfizz | Text tools need nothing from Core |
| 2026-11-29 | esbuild-wasm run in-process, one universal VSIX | Spike below |
| 2026-11-29 | CSS minify with esbuild, not lightningcss | lightningcss is MPL-2.0 (not on the license allowlist), adds 3.7 MB, and without browser targets rewrote `(min-width:600px)` to `(width>=600px)`, which older browsers don't understand. esbuild's output was within 2% of its size |
| 2026-11-29 | Commands use `registerCommand` + the active editor, not `registerTextEditorCommand` | The latter wraps the callback in its own `edit()` and doesn't wait for async work, so the minify edit landed after the command returned |
| 2026-11-29 | Line endings change through a `WorkspaceEdit` | `editor.edit(e => e.setEndOfLine())` couldn't be undone with Ctrl+Z in VS Code 1.105 (it runs before the undo stop) |
| 2026-11-29 | JS/CSS unminify ships in v0.1 through esbuild | Same code path as minify with `minify: false`; Prettier (v0.2) adds HTML and the editor indent |
| 2026-11-29 | Prettier-style formatting, more languages and their settings stay in v0.2 | Keeps v0.1 small; the Prettier bundle-size spike comes first |
| 2026-11-29 | v0.2 formatting started right after v0.1 testing | Testing showed the right-click tools were hard to use; one-click Prettier-style formatting was wanted |
| 2026-11-29 | Prettier in its own bundle (`dist/format.js`), loaded on the first format | Startup bundle stays 78 KB; activation 8.6 ms |
| 2026-11-29 | Left out Prettier's flow, acorn, meriyah, angular and glimmer plugins, and the XML plugin | Babel and TypeScript parse all JS; flow alone is 1.8 MB. XML pulls in extra dependencies; add on request |
| 2026-11-30 | Python, Go, SQL through WASM builds (@wasm-fmt/*) instead of tools on PATH or downloads | Runs in the extension host: no spawn, no download, no Core needed. Resolves the open decision from v0.1 |
| 2026-11-30 | PHP+HTML and Blade by masking template code, not @shufo/prettier-plugin-blade | The Blade plugin pulls in Tailwind, glob, yargs, Oniguruma and pins an older Prettier; masking reuses Prettier's HTML printer and covers WordPress-style PHP too |
| 2026-11-30 | Svelte in its own bundle, built against prettier/standalone | prettier-plugin-svelte imports all of Prettier (5.6 MB); with standalone it is 1.3 MB (0.36 MB compressed) and loads only for .svelte files |
| 2026-11-30 | html-minifier-terser for HTML, not @minify-html/wasm | 0.24 MB vs 1.7 MB compressed, and it keeps PHP/Blade fragments untouched |
| 2026-12-01 | Marketplace listing: new description (8 languages), README before/after images rendered from the extension's real output (`media/readme/`), FAQ (incl. VS Code's own "PHP installation could not be found" message) | Ready to publish; testers asked whether PHP must be installed (it doesn't) |
| 2026-12-01 | README images use absolute raw.githubusercontent.com URLs on `main` | vsce rewrites relative images to `…/raw/HEAD/media/…` and ignores the extension's sub-folder, which would break them on the Marketplace; the images load once this branch is merged |
| 2026-12-01 | PHP minify written in-house (`lib/phpmin.ts`), not a library | No maintained JS PHP minifier; `php -w` would mean spawning PHP. A small tokenizer that only removes comments/whitespace is easy to prove safe with php-parser syntax-tree comparisons |
| 2026-12-01 | SCSS/Less minify by parsing with postcss-scss / postcss-less, not by compiling | Users keep their variables and mixins; tests compile before/after with Sass and Less (dev-only dependencies) and require identical CSS |
| 2026-12-01 | `@parcel/watcher: false` in pnpm-workspace.yaml allowBuilds | sass (test-only) pulls it in; pnpm 12 fails installs on unapproved build scripts, and it isn't needed |
| 2026-11-30 | Menus, Command Palette category and tools list say **Stackfizz Minify & Format**, not **Stackfizz** | Testing showed the right-click entry could be confused with Stackfizz (Live Server) |
| 2026-11-30 | Icon option A "Tidy lines" (amber tile, teal indented lines, cream fizz); first release is 0.2.0 (release channel) | Picked from three options; amber keeps it apart from Core's teal. Source `media/stackfizz-utilities-icon.svg` |
| 2026-11-30 | Keywords without third-party trademarks (no Prettier, PHP, Python, Go…) | RELEASE-CHECKLIST.md legal rule; those names stay in descriptive README text |
| 2026-11-30 | Minify to a .min copy by default; replacing originals is a separate, confirmed command | The user asked for a choice to overwrite; a silent in-place batch would lose work for closed files |
| 2026-11-29 | Our own format-on-save switch instead of changing `editor.defaultFormatter` | One checkbox, no JSON settings, and it doesn't fight other formatters the user has set up |

## Spike findings

### esbuild native binary inside a VSIX vs the WASM build (2026-11-29, esbuild 0.28.2, Windows 11, Node 24)

| | Native (`esbuild` + `@esbuild/<platform>`) | WASM (`esbuild-wasm`) |
| --- | --- | --- |
| Size | 11.7 MB per platform (4.8 MB compressed) | 14.0 MB once (3.7 MB compressed) |
| VSIX | One per platform (`vsce --target`, 8+ files to build and publish) | One for every platform, including web/remote hosts |
| How it runs | `transform()` **spawns the binary** (1 child process seen in the test) | Default Node entry also spawns (`process.execPath` + `bin/esbuild`). Its browser entry with `worker: false` runs **in-process: 0 child processes** |
| First call | 24 ms | 46 ms init + 141 ms first transform (once per session) |
| Warm call (100 KB JS) | 4–5 ms | ~50 ms |
| Errors | same messages and line numbers in both | |

**Decision:** WASM, in-process. Spawning a native binary from the VSIX breaks the suite rule "run only binaries resolved by Core's runtime manager", and per-platform VSIXs multiply release work. A 50 ms warm call is fine for a command the user runs by hand.

How it's wired: `esbuild-wasm/lib/browser.js` is bundled with `define: { self: "globalThis" }` (scoped to our bundle, so no global is touched), and `esbuild.wasm` is copied to `dist/`. It is compiled on the first minify, not on activation.

lightningcss had the same split (native `.node` addon per platform vs a 15.8 MB WASM build that loads in-process). It was dropped; see the decision log.

### Prettier bundle size (2026-11-29, Prettier 3.10.1, plugin-php 0.26.0)

| Plugin | Size | Compressed |
| --- | --- | --- |
| standalone | 85 KB | 28 KB |
| babel + estree | 541 KB | 144 KB |
| typescript | 904 KB | 214 KB |
| postcss (CSS/SCSS/Less) | 165 KB | 48 KB |
| html (HTML/Vue) | 173 KB | 52 KB |
| markdown | 297 KB | 96 KB |
| yaml + graphql | 184 KB | 55 KB |
| php | 183 KB | 46 KB |
| **dist/format.js (minified, all of the above)** | **2.6 MB** | **0.71 MB** |

Speed: loading every plugin 68 ms (once per session); formatting a small file 1–9 ms per language; a 100 KB JavaScript file 150 ms.

**Gate "bundle under 2 MB":** met for the VSIX growth (+0.71 MB compressed) and the startup bundle (78 KB). The lazily loaded `format.js` is 2.6 MB on disk; dropping TypeScript support would bring it to about 1.7 MB.

### More formatters (2026-11-30)

| Bundle / file | Size | Compressed | Loaded |
| --- | --- | --- | --- |
| dist/extension.js | 87 KB | 26 KB | at startup |
| dist/format.js (Prettier + PHP, XML, Angular, Handlebars plugins, templates) | 3.1 MB | 0.84 MB | first format |
| dist/svelte.js | 1.3 MB | 0.36 MB | first .svelte format |
| dist/optimize.js (html-minifier-terser, SVGO) | 1.4 MB | 0.40 MB | first HTML/SVG minify |
| dist/ruff_fmt_bg.wasm / gofmt.wasm / sql_fmt_bg.wasm | 1.2 / 0.27 / 0.24 MB | 0.50 / 0.13 / 0.09 MB | first Python / Go / SQL format |

Formatting times in Node: Python 7 ms, Go 3 ms, SQL 4 ms, Angular 18 ms, Svelte 15 ms after loading.

## Release history
| Version | Date | Channel | Notes |
| --- | --- | --- | --- |
| 0.2.0 | 2026-12-01 | VS Code Marketplace, release | First release, uploaded by hand (verified: the live listing has the final description, FAQ and images). Tag `stackfizz-utilities@v0.2.0` on main; its release run failed only at the publish steps (Trusted Publishing and the Open VSX token aren't set up), which changed nothing. Open VSX: not published yet, planned with the next release once publishing is automated |
| 0.2.1 | 2026-12-10 | VS Code Marketplace and Open VSX, release | README links to devstash.me/extensions/minify-format; first Open VSX publish (namespace devstash). Published by the release workflow from tag `stackfizz-utilities@v0.2.1`; no code changes |

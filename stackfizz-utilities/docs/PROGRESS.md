# Stackfizz Minify & Format: progress

| Field | Value |
| --- | --- |
| Status | v0.1 code done; manual checks open |
| Current version | 0.0.1 (v0.1 work in progress) |
| Working on | v0.1: Release: core tools |
| Blocked by | – |
| Last updated | 2026-11-29 |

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

## Release history
| Version | Date | Channel | Notes |
| --- | --- | --- | --- |

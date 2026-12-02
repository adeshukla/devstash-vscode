# Stackfizz Minify & Format: phases

Versions follow the suite rule: **odd minor = pre-release, even minor = release** (see ../docs/PUBLISHING.md). Don't start a version until the previous gate passes.

## v0.1: Release: core tools

- [x] JSON minify/unminify
- [x] Whitespace tools
- [x] JS minify (esbuild-wasm, in-process)
- [x] CSS minify (esbuild; lightningcss dropped, see PROGRESS.md)
- [x] Editor context submenu + Command Palette
- [x] Selection or whole file; single undo step
- [x] 5 MB size guard

**Exit gate:** All commands work on selection and file with undo (integration test, 18 cases, passed in VS Code 1.105 on Windows 11)

## v0.2: Release: unminify + encoders + format

- [x] Bundle Prettier + PHP plugin (one-click Format, format on save, formatter provider)
- [ ] Encoders + JWT decode (moved to v0.4: 0.2.0 shipped without them)
- [x] Python through Ruff's WASM build (no download), plus Go and SQL
- [x] PHP+HTML, Blade, Angular, Svelte, Handlebars, XML/SVG formatting; HTML minify, SVG optimize, TS minify
- [x] Batch minify pulled forward from v0.3: .min copies or confirmed replace, from the Explorer

**Exit gate:** Bundle stays under 2 MB

## v0.3: Pre-release: batch + Phpactor

- [x] Batch minify (done in v0.2)
- [ ] Phpactor setup
- [ ] 'Tools' tab in Core dashboard when Core is present

**Exit gate:** Batch never overwrites originals (test)

## v1.0: Stable

- [ ] ROADMAP 1.0 criteria

**Exit gate:** ROADMAP 1.0 criteria

## Spikes to do first (half a day each, write findings in PROGRESS.md)
- [x] Bundle size of Prettier + PHP plugin (0.71 MB compressed, lazy-loaded; see PROGRESS.md)
- [x] esbuild native binary inside a VSIX vs the WASM build (WASM, in-process)

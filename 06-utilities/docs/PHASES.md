# DevStack Utilities: phases

Versions follow the suite rule: **odd minor = pre-release, even minor = release** (see ../docs/PUBLISHING.md). Don't start a version until the previous gate passes.

## v0.1: Release: core tools

- [ ] JSON minify/unminify (done, tested)
- [ ] Whitespace tools (done, tested)
- [ ] JS minify (esbuild transform)
- [ ] CSS minify (lightningcss)
- [ ] Editor context submenu + Command Palette
- [ ] Selection or whole file; single undo step
- [ ] 5 MB size guard

**Exit gate:** All commands work on selection and file with undo

## v0.2: Release: unminify + encoders + format

- [ ] Bundle Prettier + PHP plugin
- [ ] Encoders + JWT decode
- [ ] Ruff download for Python

**Exit gate:** Bundle stays under 2 MB

## v0.3: Pre-release: batch + Phpactor

- [ ] Batch minify
- [ ] Phpactor setup
- [ ] 'Tools' tab in Core dashboard when Core is present

**Exit gate:** Batch never overwrites originals (test)

## v1.0: Stable

- [ ] ROADMAP 1.0 criteria

**Exit gate:** ROADMAP 1.0 criteria

## Spikes to do first (half a day each, write findings in PROGRESS.md)
- [ ] Bundle size of Prettier + PHP plugin
- [ ] esbuild native binary inside a VSIX vs the WASM build

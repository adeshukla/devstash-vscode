# DevStack Theme + Fonts: phases

Versions follow the suite rule: **odd minor = pre-release, even minor = release** (see ../docs/PUBLISHING.md). Don't start a version until the previous gate passes.

## v0.1: Release: themes

- [ ] Night + Day theme files (original palette)
- [ ] Contrast tests (done)
- [ ] Screenshots for README

**Exit gate:** Contrast tests pass; looks right in PHP, TS, CSS, Markdown

## v0.2: Release: fonts

- [ ] Font catalog with pinned URLs + SHA-256
- [ ] Open OS font installer; never install silently
- [ ] Set editor.fontFamily/ligatures with consent; Undo command

**Exit gate:** Works on Windows and macOS

## v0.3: Pre-release: variants

- [ ] High-contrast variants
- [ ] Devanagari fallback

**Exit gate:** HC passes 7:1

## v1.0: Stable

- [ ] ROADMAP 1.0 criteria

**Exit gate:** ROADMAP 1.0 criteria

## Spikes to do first (half a day each, write findings in PROGRESS.md)
- [ ] Per-user font install on Windows without admin

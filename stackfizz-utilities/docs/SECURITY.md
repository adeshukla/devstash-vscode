# Stackfizz Minify & Format: security

Suite-wide rules are in `../docs/SECURITY-PLAN.md` and apply here too. These are the threats specific to this extension.

| Threat | Control |
| --- | --- |
| JWTs pasted by users contain live credentials | Decode locally only, never send anywhere; UI says so; warn that the signature isn't verified |
| Huge files freeze the editor | Size guard (default 5 MB), integration-tested |
| A bundled minifier spawns an unmanaged binary | esbuild runs as WASM inside the extension host: no child process (v0.1 spike) |
| Minify output replaces the wrong text | Edits apply only if the document version is unchanged since the text was read; invalid code is never replaced |
| Batch mode overwrites originals | Default writes new `*.min.*` files (integration-tested) and asks before overwriting an existing `.min` file; replacing originals is a separate command behind a modal confirmation that says closed files can't be undone |
| A formatter for Python/Go/SQL needs a native tool | Bundled WASM builds run in the extension host: still no `spawn`, no download |
| Template formatting drops or duplicates PHP/Blade code | Every placeholder must appear exactly once after formatting, or the result is thrown away (unit-tested) |
| Changing the user's default formatter | Only after "Use Stackfizz" on a prompt that names the missing formatter, or the explicit command; only settings that name the missing formatter are changed |
| Downloaded formatter binaries | Through Core's manifest rules when Core exists; otherwise the same checksum code bundled here |

## Before every release
- [ ] Every control above has a test or a manual check in `../docs/TESTING.md`
- [ ] No new `spawn` call without `shell: false` and an args array
- [ ] No new network call except manifest downloads the user started
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist (extension.js, esbuild.wasm, THIRD-PARTY-NOTICES.txt), package.json, package.nls*.json, l10n, README, CHANGELOG, LICENSE

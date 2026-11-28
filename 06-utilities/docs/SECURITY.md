# DevStack Utilities: security

Suite-wide rules are in `../docs/SECURITY-PLAN.md` and apply here too. These are the threats specific to this extension.

| Threat | Control |
| --- | --- |
| JWTs pasted by users contain live credentials | Decode locally only, never send anywhere; UI says so; warn that the signature isn't verified |
| Huge files freeze the editor | Size guard (default 5 MB) |
| Batch mode overwrites originals | Write to new `*.min.*` files only (tested) |
| Downloaded formatter binaries | Through Core's manifest rules when Core exists; otherwise the same checksum code bundled here |

## Before every release
- [ ] Every control above has a test or a manual check in `../docs/TESTING.md`
- [ ] No new `spawn` call without `shell: false` and an args array
- [ ] No new network call except manifest downloads the user started
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist, media, package.json, README, CHANGELOG, LICENSE

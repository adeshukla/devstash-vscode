# DevStack Theme + Fonts: security

Suite-wide rules are in `../docs/SECURITY-PLAN.md` and apply here too. These are the threats specific to this extension.

| Threat | Control |
| --- | --- |
| Tampered font files | HTTPS from allowlisted release URLs, SHA-256 pinned |
| Settings changed without consent | Ask first; save previous values; Undo command |
| Remote fonts in webviews (privacy) | Never load fonts from the web |

## Before every release
- [ ] Every control above has a test or a manual check in `../docs/TESTING.md`
- [ ] No new `spawn` call without `shell: false` and an args array
- [ ] No new network call except manifest downloads the user started
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist, media, package.json, README, CHANGELOG, LICENSE

# DevStack Databases: security

Suite-wide rules are in `../docs/SECURITY-PLAN.md` and apply here too. These are the threats specific to this extension.

| Threat | Control |
| --- | --- |
| Weak or default passwords (T6) | Random 24+ char passwords; stored in SecretStorage; never logged |
| Database reachable from the network (T5) | Bind 127.0.0.1; no remote root login |
| SQL injection via names | Database/user names validated with `isSafeName`; identifiers quoted by the driver |
| Accidental data loss | SQL editor is read-only until the user switches to write mode; snapshot before destructive actions |
| XSS from cell contents in the viewer | React text rendering only; never `dangerouslySetInnerHTML` |
| Secrets written to `.env` unexpectedly | Show a diff and ask; never overwrite existing keys silently |
| Exports may contain personal data | Warn on export; default to the project folder, never upload |

## Before every release
- [ ] Every control above has a test or a manual check in `../docs/TESTING.md`
- [ ] No new `spawn` call without `shell: false` and an args array
- [ ] No new network call except manifest downloads the user started
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist, media, package.json, README, CHANGELOG, LICENSE

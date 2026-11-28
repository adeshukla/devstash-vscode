# DevStack AI Agents: security

Suite-wide rules are in `../docs/SECURITY-PLAN.md` and apply here too. These are the threats specific to this extension.

| Threat | Control |
| --- | --- |
| Prompt injection from DB rows, emails or logs (T9) | Outputs labelled as untrusted data; no tool can act without a human confirmation |
| Secrets leaking to the model | `redact()` on every output (tested against passwords, tokens, keys, connection strings, JWTs) |
| Destructive SQL | Read-only transaction + statement allowlist (SELECT/SHOW/EXPLAIN) + row limit |
| Other local programs calling the server | stdio transport only; no TCP listener |
| Silent actions | Modal confirmation with the exact action; session-level off switch; audit log |

## Before every release
- [ ] Every control above has a test or a manual check in `../docs/TESTING.md`
- [ ] No new `spawn` call without `shell: false` and an args array
- [ ] No new network call except manifest downloads the user started
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist, media, package.json, README, CHANGELOG, LICENSE

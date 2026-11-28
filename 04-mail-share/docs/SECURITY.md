# DevStack Mail + Share: security

Suite-wide rules are in `../docs/SECURITY-PLAN.md` and apply here too. These are the threats specific to this extension.

| Threat | Control |
| --- | --- |
| Public link exposes a private app (T8) | Consent every time; red Public badge; auto-stop timer (default 60 min); protected mode |
| Email HTML runs scripts or tracks | Sandboxed iframe without scripts; remote images blocked until the user clicks 'Load images' |
| Malicious attachments | Never auto-open; download only on click |
| Mail catcher reachable from LAN | Bind 127.0.0.1 |
| Sharing non-HTTP services | Only http(s) URLs to localhost can be shared |
| Cloudflare terms not accepted | Show license, terms and privacy links before the first cloudflared download |

## Before every release
- [ ] Every control above has a test or a manual check in `../docs/TESTING.md`
- [ ] No new `spawn` call without `shell: false` and an args array
- [ ] No new network call except manifest downloads the user started
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist, media, package.json, README, CHANGELOG, LICENSE

# DevStack Web Server: security

Suite-wide rules are in `../docs/SECURITY-PLAN.md` and apply here too. These are the threats specific to this extension.

| Threat | Control |
| --- | --- |
| Injection into generated server config (domain, root) | Values come only from the validated config; generator escapes nothing because it accepts nothing outside strict regexes (tested) |
| Serving files outside the project | Document root must resolve inside the workspace (`resolveInside`) |
| Composer scripts run arbitrary code | Show a warning and ask before `create-project`; offer `--no-scripts` |
| Local CA key theft (T10) | Name-constrained CA (localhost, *.localhost, *.test); key file readable only by the user; removal command |
| PHP or Xdebug reachable from LAN | FastCGI and Xdebug bind 127.0.0.1 only |
| Dangerous PHP defaults | `allow_url_include=Off`; `display_errors` only for local; `open_basedir` to the project |

## Before every release
- [ ] Every control above has a test or a manual check in `../docs/TESTING.md`
- [ ] No new `spawn` call without `shell: false` and an args array
- [ ] No new network call except manifest downloads the user started
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist, media, package.json, README, CHANGELOG, LICENSE

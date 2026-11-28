# DevStack Container Templates: security

Suite-wide rules are in `../docs/SECURITY-PLAN.md` and apply here too. These are the threats specific to this extension.

| Threat | Control |
| --- | --- |
| Containers exposed on the network | Every template publishes ports as 127.0.0.1:host:container (tested) |
| Privileged containers / socket mounts | Templates never use `privileged` or mount the engine socket (tested) |
| Untrusted images | Official images only, pinned versions |
| Overwriting user files | Diff preview; never overwrite without confirmation |
| License surprise | Docker Desktop needs a paid subscription at larger companies; the README says so and mentions Podman |

## Before every release
- [ ] Every control above has a test or a manual check in `../docs/TESTING.md`
- [ ] No new `spawn` call without `shell: false` and an args array
- [ ] No new network call except manifest downloads the user started
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist, media, package.json, README, CHANGELOG, LICENSE

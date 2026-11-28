# DevStack Mail + Share: technical design

## What's already built
`lib/share.ts`: share-URL allowlist (localhost only) and auto-stop timer. Tests: `lib/share.test.ts`.

## File layout
```
src/
  extension.ts   activation: commands, register providers with Core, return API
  providers.ts   ServiceProvider objects registered with Core
  api.ts         API other DevStack extensions can read
  lib/           pure logic, no 'vscode' import (unit-tested)
```

## Stack
See `../docs/TECH-STACK.md`. Summary: TypeScript 6 (strict), esbuild bundle (`dist/extension.js`), Vitest for `src/lib`, `@vscode/test-cli` for integration, `engines.vscode ^1.105.0`, `extensionKind ["workspace"]`.

## npm libraries
No runtime npm libraries yet. Add them only when a task needs them, and check their license (`pnpm run licenses`).

## Runtimes downloaded on demand
All downloads go through Core's runtime manager and manifest (HTTPS, host allowlist, SHA-256, license shown first). See `../docs/LEGAL-COMPLIANCE.md` §3.

| Runtime | License | Source |
| --- | --- | --- |
| Mailpit | MIT | github.com/axllent/mailpit releases |
| cloudflared | Apache-2.0 + Cloudflare terms | github.com/cloudflare/cloudflared releases |

## Commands
| Command ID | Title |
| --- | --- |
| `devstack.mail.start` | DevStack: Start Mail Catcher |
| `devstack.mail.stop` | DevStack: Stop Mail Catcher |
| `devstack.mail.openInbox` | DevStack: Open Inbox |
| `devstack.mail.copySmtp` | DevStack: Copy SMTP Settings |
| `devstack.share.start` | DevStack: Share Local Site… |
| `devstack.share.stop` | DevStack: Stop Sharing |
| `devstack.share.copyLink` | DevStack: Copy Share Link |

## Settings
| Setting | Type | Default | Meaning |
| --- | --- | --- | --- |
| `devstack.mail.smtpPort` | number | `1025` | SMTP port your app sends to. |
| `devstack.mail.uiPort` | number | `8025` | Port for the mail catcher's API (localhost only). |
| `devstack.share.autoStopMinutes` | number | `60` | Stop a share link automatically after this many minutes (0 = never, not recommended). |
| `devstack.share.requireEmailProtection` | boolean | `false` | Only allow listed email addresses to open share links. |

## Testing
- Unit: every file in `src/lib/` has a `*.test.ts`. Run `pnpm test`.
- Integration (add in v0.1): activate in a real VS Code, assert commands are registered, and that providers appear in Core.
- Manual: `../docs/TESTING.md` first-run script.

## Performance budget
Lazy activation only. `dist/extension.js` under 300 KB (webview bundles separate). No work on the extension host's main path longer than 50 ms; heavy work goes to child processes.

## Open questions / spikes
- Mailpit per-project separation (tags vs SMTP username)
- cloudflared quick tunnel output parsing across versions

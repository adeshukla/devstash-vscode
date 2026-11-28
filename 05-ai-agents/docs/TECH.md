# DevStack AI Agents: technical design

## What's already built
`lib/redact.ts`: secret redaction, untrusted-data wrapper, read-only SQL check. Tests: `lib/redact.test.ts`.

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
| Library | Use |
| --- | --- |
| @modelcontextprotocol/sdk | MCP server (add in v0.1) |

## Runtimes downloaded on demand
All downloads go through Core's runtime manager and manifest (HTTPS, host allowlist, SHA-256, license shown first). See `../docs/LEGAL-COMPLIANCE.md` §3.

None.

## Commands
| Command ID | Title |
| --- | --- |
| `devstack.ai.status` | DevStack: Show AI Context Server Status |
| `devstack.ai.copyConfig` | DevStack: Copy MCP Config for Other Editors |
| `devstack.ai.toggleActions` | DevStack: Allow AI Actions (This Session) |
| `devstack.ai.cloneDbForWorktree` | DevStack: Create Database for This Worktree |

## Settings
| Setting | Type | Default | Meaning |
| --- | --- | --- | --- |
| `devstack.ai.allowActions` | boolean | `false` | Let AI assistants request actions (each still needs your confirmation). |
| `devstack.ai.exposeEmails` | string | `"subjects"` | What AI can read from the inbox: off, subjects, or full. |

## Testing
- Unit: every file in `src/lib/` has a `*.test.ts`. Run `pnpm test`.
- Integration (add in v0.1): activate in a real VS Code, assert commands are registered, and that providers appear in Core.
- Manual: `../docs/TESTING.md` first-run script.

## Performance budget
Lazy activation only. `dist/extension.js` under 300 KB (webview bundles separate). No work on the extension host's main path longer than 50 ms; heavy work goes to child processes.

## Open questions / spikes
- MCP registration API availability in Cursor/Windsurf
- Best way to stream logs without flooding the model context

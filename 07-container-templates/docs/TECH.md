# DevStack Container Templates: technical design

## What's already built
`lib/templates.ts`: two templates and a safety linter (ports on 127.0.0.1, no privileged, pinned images). Tests: `lib/templates.test.ts`.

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
| dockerode | Engine API client (add in v0.1) |

## Runtimes downloaded on demand
All downloads go through Core's runtime manager and manifest (HTTPS, host allowlist, SHA-256, license shown first). See `../docs/LEGAL-COMPLIANCE.md` §3.

None.

## Commands
| Command ID | Title |
| --- | --- |
| `devstack.containers.newFromTemplate` | DevStack: New Stack from Template… |
| `devstack.containers.up` | DevStack: Start Stack |
| `devstack.containers.down` | DevStack: Stop Stack |
| `devstack.containers.logs` | DevStack: Show Stack Logs |
| `devstack.containers.shell` | DevStack: Open Shell in Container… |

## Settings
| Setting | Type | Default | Meaning |
| --- | --- | --- | --- |
| `devstack.containers.engine` | string | `"auto"` | Container engine: auto, docker or podman. |

## Testing
- Unit: every file in `src/lib/` has a `*.test.ts`. Run `pnpm test`.
- Integration (add in v0.1): activate in a real VS Code, assert commands are registered, and that providers appear in Core.
- Manual: `../docs/TESTING.md` first-run script.

## Performance budget
Lazy activation only. `dist/extension.js` under 300 KB (webview bundles separate). No work on the extension host's main path longer than 50 ms; heavy work goes to child processes.

## Open questions / spikes
- Podman socket detection on Windows and macOS

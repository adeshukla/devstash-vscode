# DevStack Theme + Fonts: technical design

## What's already built
Night and Day themes, `lib/contrast.ts` and a test that fails if any colour drops below 4.5:1.

## File layout
```
themes/          colour theme JSON files
src/
  extension.ts   font commands
  lib/contrast.ts  WCAG contrast (unit-tested)
```

## Stack
See `../docs/TECH-STACK.md`. Summary: TypeScript 6 (strict), esbuild bundle (`dist/extension.js`), Vitest for `src/lib`, `@vscode/test-cli` for integration, `engines.vscode ^1.105.0`, `extensionKind ["ui"]`.

## npm libraries
No runtime npm libraries yet. Add them only when a task needs them, and check their license (`pnpm run licenses`).

## Runtimes downloaded on demand
All downloads go through Core's runtime manager and manifest (HTTPS, host allowlist, SHA-256, license shown first). See `../docs/LEGAL-COMPLIANCE.md` §3.

| Runtime | License | Source |
| --- | --- | --- |
| JetBrains Mono | OFL-1.1 | github.com/JetBrains/JetBrainsMono releases |
| Fira Code | OFL-1.1 | github.com/tonsky/FiraCode releases |
| Geist Mono | OFL-1.1 | github.com/vercel/geist-font releases |

## Commands
| Command ID | Title |
| --- | --- |
| `devstack.fonts.pick` | DevStack: Pick a Coding Font… |
| `devstack.fonts.undo` | DevStack: Restore Previous Font Settings |

## Settings
None.

## Testing
- Unit: every file in `src/lib/` has a `*.test.ts`. Run `pnpm test`.
- Integration (add in v0.1): activate in a real VS Code, assert commands are registered.
- Manual: `../docs/TESTING.md` first-run script.

## Performance budget
Lazy activation only. `dist/extension.js` under 300 KB (webview bundles separate). No work on the extension host's main path longer than 50 ms; heavy work goes to child processes.

## Open questions / spikes
- Per-user font install on Windows without admin

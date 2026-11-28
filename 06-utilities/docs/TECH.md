# DevStack Utilities: technical design

## What's already built
`lib/text.ts`: whitespace cleanup, line endings, JSON minify/prettify (with JSONC comments). Commands for these already work. Tests: `lib/text.test.ts`.

## File layout
```
src/
  extension.ts   commands, apply edits with one undo step
  lib/text.ts    pure text tools (unit-tested)
```

## Stack
See `../docs/TECH-STACK.md`. Summary: TypeScript 6 (strict), esbuild bundle (`dist/extension.js`), Vitest for `src/lib`, `@vscode/test-cli` for integration, `engines.vscode ^1.105.0`, `extensionKind ["workspace"]`.

## npm libraries
| Library | Use |
| --- | --- |
| esbuild | JS minify via transform API (v0.1) |
| lightningcss | CSS minify (v0.1) |
| prettier + @prettier/plugin-php | Unminify/format (v0.2) |

## Runtimes downloaded on demand
All downloads go through Core's runtime manager and manifest (HTTPS, host allowlist, SHA-256, license shown first). See `../docs/LEGAL-COMPLIANCE.md` §3.

| Runtime | License | Source |
| --- | --- | --- |
| Ruff | MIT | github.com/astral-sh/ruff releases |
| Phpactor | MIT | github.com/phpactor/phpactor releases |

## Commands
| Command ID | Title |
| --- | --- |
| `devstack.util.minify` | DevStack: Minify |
| `devstack.util.unminify` | DevStack: Unminify (Beautify) |
| `devstack.util.cleanWhitespace` | DevStack: Clean Up Whitespace |
| `devstack.util.normalizeEol` | DevStack: Normalize Line Endings |
| `devstack.util.base64Encode` | DevStack: Base64 Encode |
| `devstack.util.base64Decode` | DevStack: Base64 Decode |
| `devstack.util.jwtDecode` | DevStack: Decode JWT (Local Only) |
| `devstack.util.formatAny` | DevStack: Format Document (Any Language) |

## Settings
| Setting | Type | Default | Meaning |
| --- | --- | --- | --- |
| `devstack.util.maxFileSizeMB` | number | `5` | Largest file the tools will process, to keep the editor responsive. |
| `devstack.util.collapseBlankLines` | number | `1` | Maximum consecutive blank lines kept by Clean Up Whitespace. |

## Testing
- Unit: every file in `src/lib/` has a `*.test.ts`. Run `pnpm test`.
- Integration (add in v0.1): activate in a real VS Code, assert commands are registered.
- Manual: `../docs/TESTING.md` first-run script.

## Performance budget
Lazy activation only. `dist/extension.js` under 300 KB (webview bundles separate). No work on the extension host's main path longer than 50 ms; heavy work goes to child processes.

## Open questions / spikes
- Bundle size of Prettier + PHP plugin
- esbuild native binary inside a VSIX vs the WASM build

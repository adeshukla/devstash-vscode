# DevStack Databases: technical design

## What's already built
`lib/secrets.ts`: password generator and a `.env` change planner that never overwrites silently. Tests: `lib/secrets.test.ts`.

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
| mysql2 | MariaDB client (add in v0.1) |
| pg | PostgreSQL client (v0.2) |
| iovalkey | Cache client (v0.3) |

## Runtimes downloaded on demand
All downloads go through Core's runtime manager and manifest (HTTPS, host allowlist, SHA-256, license shown first). See `../docs/LEGAL-COMPLIANCE.md` §3.

| Runtime | License | Source |
| --- | --- | --- |
| MariaDB | GPL-2.0 (run as a separate program) | archive.mariadb.org |
| PostgreSQL | PostgreSQL License | official binary builds (spike) |
| Valkey | BSD-3-Clause | valkey.io |
| Garnet | MIT | github.com/microsoft/garnet |

## Commands
| Command ID | Title |
| --- | --- |
| `devstack.db.start` | DevStack: Start Database |
| `devstack.db.stop` | DevStack: Stop Database |
| `devstack.db.create` | DevStack: Create Database… |
| `devstack.db.open` | DevStack: Open Database Viewer |
| `devstack.db.import` | DevStack: Import .sql File… |
| `devstack.db.export` | DevStack: Export Database… |
| `devstack.db.snapshot` | DevStack: Save Snapshot |
| `devstack.db.restore` | DevStack: Restore Snapshot… |
| `devstack.db.copyConnection` | DevStack: Copy Connection URL |

## Settings
| Setting | Type | Default | Meaning |
| --- | --- | --- | --- |
| `devstack.db.defaultEngine` | string | `"mariadb"` | Engine for new databases: mariadb or postgresql. |
| `devstack.db.mariadbPort` | number | `3307` | MariaDB port (3307 avoids clashing with an existing MySQL on 3306). |
| `devstack.db.postgresPort` | number | `5433` | PostgreSQL port (5433 avoids clashing with an existing server on 5432). |

## Testing
- Unit: every file in `src/lib/` has a `*.test.ts`. Run `pnpm test`.
- Integration (add in v0.1): activate in a real VS Code, assert commands are registered, and that providers appear in Core.
- Manual: `../docs/TESTING.md` first-run script.

## Performance budget
Lazy activation only. `dist/extension.js` under 300 KB (webview bundles separate). No work on the extension host's main path longer than 50 ms; heavy work goes to child processes.

## Open questions / spikes
- PostgreSQL prebuilt binaries we can pin
- Garnet Windows release format
- MariaDB first-run init on Windows without admin

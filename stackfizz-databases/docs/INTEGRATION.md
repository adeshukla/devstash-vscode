# Stackfizz Databases: integration

See `../docs/ARCHITECTURE.md` for the full picture.

## Depends on
Stackfizz

## Provides to other extensions
Types `DatabasesApi` and `DatabaseConnection` in `shared-api` (additive, no `API_VERSION` bump). The API is the extension's `exports`:
- `listDatabases()` → every database of this workspace: `{ engine: "mysql", host: "127.0.0.1", port, database, user }` (`DatabaseConnection`)
- `getConnection(name)` → the same for one database, or `undefined`
- `getPassword(name)` → reads SecretStorage; the only call that returns a secret
- Later (v0.3): `getSchema(name)`, `cloneDatabase(from, to)`

## Uses from other extensions
- Core: registerProvider, runtimes.ensure, ports.isFree/findFree/whoUses, project.detect/readConfig, log, Doctor (through the provider)
- PHP Server: nothing. It already enables `mysqli`/`pdo_mysql`; both services sit in Core's Start All / Stop All

## When something is missing
Needs Core. Works without every other extension.

## How to connect (code)
```ts
import * as vscode from "vscode";
import { getCoreApi, getOptionalApi } from "@devstack/api";

const core = await getCoreApi(vscode.extensions, { minApiVersion: 1 });
const db = await getOptionalApi<{ getConnection(name: string): unknown }>(vscode.extensions, "databases");
if (!db) { /* show "Install Databases" instead of failing */ }
```

## Rules
- Read other extensions only through their exported API, never through files in their storage.
- Treat a missing or older extension as "feature off", never as a crash.
- Changing what this extension exports? Update this file and `../docs/ARCHITECTURE.md` in the same PR.

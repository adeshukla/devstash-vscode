# DevStack Databases: integration

See `../docs/ARCHITECTURE.md` for the full picture.

## Depends on
DevStack Core

## Provides to other extensions
- `listDatabases()`
- `getConnection(name)` → host, port, user, database; password only via SecretStorage
- `getSchema(name)` → tables + columns
- `cloneDatabase(from, to)` (v0.3)

## Uses from other extensions
- Core: registerProvider, runtimes.ensure, ports.findFree, project.readConfig, log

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

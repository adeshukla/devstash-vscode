# Stackfizz: integration

See `../docs/ARCHITECTURE.md` for the full picture.

## Depends on
Nothing.

## Provides to other extensions
- Core API v1 (`DevStackApi`): registerProvider, getServices, onDidChangeServices, ports, runtimes, project, log
- The activity-bar container `stackfizz` and the dashboard view other extensions add sections to
- JSON schema for `.stackfizz.json`

## Runtimes (`api.runtimes`)
- `ensure({ name, version })` only accepts entries in Core's `runtimes/manifest.json` for the current platform; anything else rejects with a plain message. It also rejects in Restricted Mode, and when the user declines the license dialog or cancels the progress notification.
- Returns the install folder `globalStorageUri/runtimes/<name>/<version>/` with the archive's own layout inside.
- Report the process ID in `status().pid` while running: Core writes a PID file and offers to stop it after a crash.

## Uses from other extensions
- Nothing. Core must work with no other DevStack extension installed.

## When something is missing
Core never depends on other DevStack extensions. It only suggests them.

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

# Stackfizz Theme: integration

See `../docs/ARCHITECTURE.md` for the full picture.

## Depends on
Nothing.

## Provides to other extensions
- Two colour themes (Stackfizz Night, Stackfizz Day). No API is exported

## Uses from other extensions
- Nothing

## When something is missing
Fully independent.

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

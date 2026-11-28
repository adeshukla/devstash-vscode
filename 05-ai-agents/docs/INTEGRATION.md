# DevStack AI Agents: integration

See `../docs/ARCHITECTURE.md` for the full picture.

## Depends on
DevStack Core

## Provides to other extensions
- MCP server definition for VS Code
- Command to copy MCP config for other editors

## Uses from other extensions
- Core: getServices, project, log
- Databases (optional): getSchema, getConnection, cloneDatabase
- Mail + Share (optional): listMessages
- Web Server (optional): listSites

## When something is missing
Tools whose extension isn't installed return a clear 'not installed' message instead of failing.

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

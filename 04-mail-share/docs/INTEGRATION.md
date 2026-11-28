# DevStack Mail + Share: integration

See `../docs/ARCHITECTURE.md` for the full picture.

## Depends on
DevStack Core

## Provides to other extensions
- `getSmtpEndpoint()` → `{ host, port }`
- `listMessages(project)` (v0.3)
- `share(url)` → public URL + stop handle

## Uses from other extensions
- Core: registerProvider, runtimes.ensure, ports.findFree, log
- Web Server (optional): listSites() to pick what to share

## When something is missing
Without Web Server, Share asks for a local URL or port instead.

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

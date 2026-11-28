# DevStack Web Server: integration

See `../docs/ARCHITECTURE.md` for the full picture.

## Depends on
DevStack Core

## Provides to other extensions
- `listSites()` → `{ id, domain, url, root, php, port }[]`

## Uses from other extensions
- Core: registerProvider, runtimes.ensure, ports.findFree, project.readConfig, log
- Databases (optional): getConnection() to fill `.env` DB_* after a diff preview
- Mail + Share (optional): getSmtpEndpoint() for PHP mail settings and `.env` MAIL_*

## When something is missing
Without Databases or Mail + Share, those dashboard buttons say 'Install Databases' instead of failing.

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

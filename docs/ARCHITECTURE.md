# Architecture and integration

All extensions run locally in the VS Code extension host. **Core is the hub.** It owns the dashboard, the process manager, the runtime downloader, port management and the project config. Category extensions plug into Core through a typed API and never touch each other's internals.

```
            ┌────────────────────────────── Stackfizz ──────────────────────────────┐
            │ Dashboard (webview) · Live Server · Port manager · Doctor · Logs       │
            │ Runtime manager (download + verify) · Process manager · .stackfizz.json │
            │                     exports DevStackApi (v2)                           │
            └──────────▲──────────────▲──────────────▲──────────────▲────────────────┘
                       │              │              │              │
               Web Server        Databases      Mail + Share    Container Templates
                                     ▲
                                     │ (Databases API)
                                 AI Agents

  Utilities and Theme (`stackfizz-theme`) work alone. Utilities adds a tab to the dashboard when Core is present.
```

## How an extension connects to Core

1. Its `package.json` lists Core in `extensionDependencies`, so VS Code installs and activates Core first.
2. It calls `getCoreApi(vscode.extensions)` from `@devstack/api`, which returns Core's exported API (the value Core's `activate()` returns).
3. It registers one or more `ServiceProvider` objects. Core then shows them in the dashboard, includes them in Start All / Stop All and Doctor, and routes logs.

```ts
import * as vscode from "vscode";
import { getCoreApi, type ServiceProvider } from "@devstack/api";

export async function activate(context: vscode.ExtensionContext) {
  const core = await getCoreApi(vscode.extensions, { minApiVersion: 1 });
  const provider: ServiceProvider = { /* id, label, start, stop, status ... */ };
  context.subscriptions.push(core.registerProvider(provider));
}
```

## Core API v2 (contract)

Defined in `shared-api/src/index.ts`. Summary:

| Member | Purpose |
| --- | --- |
| `apiVersion` | Number. Consumers check it and ask the user to update Core if it's too old |
| `registerProvider(provider)` | Adds a service to the dashboard; returns a disposable |
| `getServices()` / `onDidChangeServices` | Snapshot and change events for every registered service |
| `ports.isFree / findFree / whoUses` | Port checks with the owning process name |
| `runtimes.ensure(spec)` | Downloads, verifies (SHA-256) and unpacks a runtime from the manifest; returns its folder |
| `project.detect(folder)` / `project.readConfig(folder)` | Project type and parsed, validated `.stackfizz.json` |
| `log(source, line)` | Writes to the shared log viewer |

**Versioning rules**
- Adding optional members: no version bump.
- Changing or removing members: bump `API_VERSION`, keep the old shape working for at least one minor Core release, and note it in CHANGELOG.
- Consumers pass `minApiVersion`. If Core is older, they show "Update Stackfizz" with a button and stay idle.
- `getCoreApi()` without `minApiVersion` requires the `API_VERSION` the extension was built with, so pass the lowest version you actually need.

**History**
- v2 (Core 0.0.6): `.stackfizz.json` `databases[].engine` also accepts `"mysql"`. Nothing was removed, so v1 consumers keep working. Pass `minApiVersion: 2` to be sure Core accepts `"mysql"`.
- v1 (Core 0.0.1): first contract.

## Extension-to-extension APIs (beyond Core)

| Provider | Exposes | Used by |
| --- | --- | --- |
| Databases | `listDatabases()`, `getConnection(name)` (host, port, user; password only through SecretStorage), `getSchema(name)`, `cloneDatabase(from, to)` | Web Server (`.env` autofill), AI Agents (schema, worktree clones), Container Templates |
| Mail + Share | `getSmtpEndpoint()`, `listMessages(project)`, `share(url)` | Web Server (`php.ini` mail settings), AI Agents (read emails), Container Templates |
| Web Server | `listSites()` (domain, root, PHP version, port) | Mail + Share (pick what to share), AI Agents |
| Utilities | Commands only | Dashboard "Tools" tab when Core is present |

Each provider exports these from its own `activate()`; consumers read them with `vscode.extensions.getExtension(id)?.exports` and treat a missing extension as "feature off", never as an error.

## Project config: `.stackfizz.json`

One file at the project root, committed to git so the whole team gets the same setup. Core validates it with a JSON schema (autocomplete in the editor) and zod at runtime. **It never contains secrets or executable paths.**

```json
{
  "$schema": "https://stackfizz.devstash.me/schema/v1.json",
  "php": "8.5",
  "web": { "server": "caddy", "root": "public", "domain": "myapp.localhost" },
  "databases": [{ "engine": "mysql", "version": "8.4", "name": "myapp" }],
  "cache": { "engine": "valkey" },
  "mail": true,
  "liveServer": { "root": ".", "port": 5510 }
}
```

## Runtime manager (in Core)

- A **manifest** shipped inside Core lists every runtime: name, version, OS/arch, official download URL, SHA-256, license and license URL.
- `ensure()` downloads only manifest entries, over HTTPS, from allowlisted hosts. It verifies SHA-256, extracts safely (no `..` paths, no symlinks outside the target) into `globalStorageUri/runtimes/<name>/<version>/`, then marks it ready atomically. Zip entries are streamed to disk one at a time, so memory use stays small for large runtimes. An entry's optional `skip` globs (for example `"**/*.pdb"`) list files that are never written.
- Before the first download of each runtime, the user sees its license and size and confirms.
- "Remove downloaded runtimes" frees disk space; the dashboard shows the total size.

## Events and lifecycle
- Core activates on startup only when the workspace has `.stackfizz.json`, otherwise on the first dashboard or command use (lazy activation).
- On VS Code close, Core stops every service it started (tracked by PID files) and cleans up orphans on the next start.
- Remote (WSL, SSH, Dev Containers): server extensions use `extensionKind: ["workspace"]`, so they run where the code is. Theme (`stackfizz-theme`) is `["ui"]`.

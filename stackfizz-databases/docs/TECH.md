# Stackfizz Databases: technical design

## File layout
```
src/
  extension.ts        activation: commands, sidebar view, provider registration with Core, returns the API
  mysql.ts            entry of the separate dist/mysql.js bundle (mysql2/promise), loaded on first database action
  stubs/              tiny stand-ins for iconv-lite and aws-ssl-profiles (see "Libraries")
  lib/                pure logic, no 'vscode' import, *.test.ts next to it
    names.ts            database/user names, identifier quoting
    myIni.ts            server settings, limits, my.ini and client option-file generators
    secrets.ts          password generator
    sql.ts              read-only statement check, connection URL, log redaction
    autofill.ts         .env and wp-config.php planners (DB lines only)
    projectConfig.ts    databases[] in .stackfizz.json
    server.ts           shared MySQL server: init, start, stop, owners, lock, root init SQL
    db.ts               mysql2 calls: create/drop database + user, tables, pages, read/write queries
    dump.ts             streamed import (mysql.exe) and export (mysqldump.exe), .sql and .sql.gz
  vscode/             VS Code glue
    service.ts          MySqlService: Core provider "databases.mysql", Doctor, port, terminal PATH
    projects.ts         per-workspace databases: create, remove, autofill, import, export, copy URL
    sidebarView.ts      "Databases" view in the Stackfizz sidebar
    viewer.ts           data viewer panel
    settingsPanel.ts    Database Server Settings panel
    webview.ts          shared page shell (CSP with nonce)
test/integration/
  extension.test.ts   activation time, commands, API
  runtime.test.ts     real server (opt-in: STACKFIZZ_MYSQL_DIR)
```

## Reused from Core (through `getCoreApi()`; never re-implemented)
| Core feature | Used for |
| --- | --- |
| `registerProvider` | `databases.mysql` in the dashboard, Start All / Stop All, Doctor, log routing |
| `runtimes.ensure` (manifest + SHA-256 + license consent) | Download and unpack MySQL |
| `ports.isFree / findFree / whoUses` | Port 3306 or the next free one; the program holding it named in errors and Doctor |
| `project.detect / readConfig` | Project type (Laravel, CMS, other) and `databases[]` |
| `log` | Shared log viewer (lines redacted first) |
| `isAlive` (imported from `../stackfizz/src/lib/pidFiles` at build time) | Lock and owner checks |

Core API v1 has no shared-server lock, no dashboard actions and no `.stackfizz.json` writer, so (like PHP Server) we keep our own lock and owner files, put per-database actions in our own view inside Core's sidebar container, and write `.stackfizz.json` ourselves, then re-read it with `readConfig` and undo the write if Core rejects it.

## Libraries
| npm library | License | Why | Loaded |
| --- | --- | --- | --- |
| `mysql2` | MIT | Parameterised queries (create user, viewer, shutdown) | Lazily, `dist/mysql.js` |
| `zod` (`zod/mini`) | MIT | Webview message validation | With the extension |

`iconv-lite` (only needed for non-UTF-8 connection charsets) and `aws-ssl-profiles` (CA bundles for cloud databases) are replaced at build time by stubs in `src/stubs/`: we only ever connect to `127.0.0.1` with utf8mb4. That cut `mysql.js` from about 1 MB to 380 KB.

## Runtime
| Runtime | License | Source |
| --- | --- | --- |
| MySQL 8.4.13.1 LTS, Windows x64 zip | GPL-2.0 with the Universal FOSS Exception (run as a separate program, unmodified) | cdn.mysql.com (added to Core's `allowedHosts`) |

## How MySQL runs
- **Folders:** binaries in Core's runtime folder. Our state in `%LOCALAPPDATA%\Stackfizz\databases\mysql-8.4` (or `devstack.db.dataFolder` + `\mysql-8.4`): `data/`, `my.ini`, `lock.json` `{pid, port}`, `owners/<pid>`, `mutex/`, `tmp/`, `files/` (`secure-file-priv`), `mysqld.err`.
- **Init (first start):** `mysqld --defaults-file=my.ini --initialize-insecure --console`, no admin rights needed.
- **Every start:** `mysqld --defaults-file=my.ini --init-file=<our folder>\init-<pid>.sql --no-monitor` (no monitor process, so the PID we track is the server), `shell: false`, detached, minimal environment. The init file sets root's password from SecretStorage, removes anonymous users, `root@'%'` and `test`, and is deleted once the server answers. Ready when MySQL sends its greeting on 127.0.0.1:port, not when the port opens: MySQL opens the port before it reads the init file (0.0.1 deleted the file too early, and about 1 start in 3 failed).
- **Logins:** accounts use `caching_sha2_password`. Without TLS, mysql2 encrypts the password with the server's RSA public key, which we read from `data/public_key.pem` (never fetched over the wire).
- **Shared across windows:** a folder mutex (`mkdir` is atomic) guards start and stop; each window writes `owners/<its pid>`; the last window to leave runs `SHUTDOWN` as root and kills the process after 30 s if needed. A server left by crashed windows is stopped at the next activation.
- **Port:** `devstack.db.port` (default 3306). If it's taken, Core's `findFree` picks the next one and remembers it.

## Commands
| Command ID | Title |
| --- | --- |
| `devstack.db.start` / `stop` | Start / Stop Database Server |
| `devstack.db.create` | Create Database… |
| `devstack.db.autofill` | Fill In App Config (.env / wp-config.php)… |
| `devstack.db.open` | Open Database Viewer |
| `devstack.db.import` / `export` | Import .sql File… / Export Database… |
| `devstack.db.copyConnection` | Copy Connection URL |
| `devstack.db.remove` | Remove Database… |
| `devstack.db.settings` | Database Server Settings |
| `devstack.db.openLink` | Doctor fix links (hidden) |

## Settings (user level: one server serves every project)
| Setting | Default | Range | Meaning |
| --- | --- | --- | --- |
| `devstack.db.port` | 3306 | 1024–65535 | Preferred port |
| `devstack.db.memoryMB` | 128 | 64 – half the RAM | `innodb_buffer_pool_size`; redo log sized from it |
| `devstack.db.maxPacketMB` | 64 | 4–1024 | `max_allowed_packet` |
| `devstack.db.maxConnections` | 50 | 10–1000 | `max_connections` |
| `devstack.db.fastWrites` | true | | `innodb_flush_log_at_trx_commit=2` |
| `devstack.db.dataFolder` | "" | absolute, outside the workspace | Where the server's state lives (machine scope) |

## Performance budgets
| Budget | Target | How measured | Measured |
| --- | --- | --- | --- |
| `dist/extension.js` | < 300 KB | `build:prod` | **85 KB** |
| Whole bundle incl. lazy `mysql.js` | < 500 KB | same | **465 KB** (85 + 380) |
| Activation | < 100 ms locally, < 500 ms on CI | integration test | **23.7 ms** (VS Code 1.105, full build) |
| Activation at startup without `.stackfizz.json` | none | `activationEvents` = `workspaceContains:.stackfizz.json` + commands | ✓ |
| MySQL start after init | < 5 s | `runtime.test.ts` (asserts it) | **0.54–0.65 s** (first start with init: 2.5–3.1 s) |
| MySQL idle RAM | written down, aim < 150 MB | `runtime.test.ts` (tasklist working set) | **163 MB** with the 128 MB default buffer pool (over the aim; see PROGRESS.md spike c) |
| Viewer first page on a 100k-row table | < 500 ms | `LIMIT 101 OFFSET n`, never a full scan into memory | not yet run |
| Import of a 500 MB `.sql` | extension host stays < 200 MB | streamed through a pipe; nothing buffered beyond stream chunks | not yet run |

## Testing
- Unit (`src/lib`): names, my.ini, settings limits, password generation, `.env` and `wp-config.php` plans (only DB lines; CRLF, quotes, comments kept), read-only SQL check, connection URL, redaction, root init SQL, minimal environment, blocked-program detection, `.stackfizz.json` edits, i18n completeness.
- Integration: activation time, every command registered, the API. `runtime.test.ts` runs the real server when `STACKFIZZ_MYSQL_DIR` points at the unpacked zip: init, start time, idle RAM, hardening, per-database users, stop leaves nothing running.
- Manual: checklist in PROGRESS.md.

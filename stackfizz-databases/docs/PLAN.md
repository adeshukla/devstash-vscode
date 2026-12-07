# Stackfizz Databases: plan

**One line:** run MySQL for your projects with zero setup, for free, inside VS Code.

## Positioning
We **run** databases. We don't compete with full database clients (Database Client, SQLTools, DBCode and others). The viewer stays small: list, page through rows, run a query. Anyone who wants more clicks **Copy connection URL** and uses their own client.

## Who it's for
Anyone whose app needs a database: PHP (Laravel, CMS, plain PHP), Node and Python developers. It needs only Stackfizz (Core). It does **not** need PHP Server, so Node, Python and Laravel-with-its-own-PHP users install it alone.

## The problem
Installing MariaDB or MySQL by hand is slow and error-prone. XAMPP-style stacks ship a root account with no password and open ports. Moving a client site means juggling `.sql` dumps and editing `.env` or `wp-config.php` by hand.

## What we promise
Start → Create database for this project → your `.env` or `wp-config.php` is filled in (after you see the diff) → `php artisan migrate` or the CMS installer just works. Data survives updates and uninstalls.

## v0.1 features (Windows first)
| # | Feature | What the user gets |
| --- | --- | --- |
| 1 | **MySQL 8.4 LTS** | Oracle's official Windows zip (cdn.mysql.com, signed by Oracle) through Core's runtime manager (SHA-256, license consent). Service `databases.mysql`: init, start, stop, health check; in the dashboard and in Start/Stop All. Port 3306, or the next free one (Core names the program holding 3306). |
| 2 | **One shared server** | One MySQL server for every project and every VS Code window (XAMPP style), one database per project. Chosen in spike b (see PROGRESS.md). |
| 3 | **Safe data location** | Data in `%LOCALAPPDATA%\Stackfizz\databases\mysql-8.4`, outside projects, OneDrive and the extension's own storage (which VS Code may delete on uninstall), or a data folder the user picks. Updates and uninstall never delete data. **Remove Database…** asks you to type the database name. |
| 4 | **Create database for this project** | utf8mb4 database + a user with privileges **only** on that database. Adds `{ engine, version, name }` to `.stackfizz.json` (`databases[]`). |
| 5 | **Multiple databases** | A project can have several databases (for example `myapp` and `myapp-test`); each gets its own user. Every command that needs one asks which (Quick Pick; skipped when there's only one). The viewer and sidebar switch between them. Different projects share the one server. |
| 6 | **Connection autofill** | Diff preview with Apply / Cancel, changing only DB lines, a backup of the old file first (in the extension's global storage, so passwords never land in a stray `.bak` inside the project). Laravel / generic `.env`: `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`. CMS `wp-config.php`: `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`. |
| 7 | **Import / export `.sql`** | Streamed through `mysql` / `mysqldump` (never the whole file in memory), progress bar, cancel. Confirmation before importing into a database that already has tables. |
| 8 | **Small viewer** (webview) | Databases and tables, rows paged at 100 (never a whole table), an SQL box. Any statement that isn't a read needs confirmation. **Copy connection URL**. Uses the project user, never root. |
| 9 | **Terminal integration** | Terminals in the workspace get `mysql` and `mysqldump` on PATH, plus `MYSQL_HOST=127.0.0.1` and `MYSQL_TCP_PORT`, so `mysql -u myapp -p` just works. No passwords in the environment. |
| 10 | **API for other extensions** | `listDatabases()`, `getConnection(name)` → engine, host, port, database, user; `getPassword(name)` reads SecretStorage (never returned by the other calls). Types added to shared-api, additively. |
| 11 | **Doctor** | Port busy (owner named), data folder not writable, low disk space, missing Visual C++ runtime, Smart App Control / antivirus blocking `mysqld.exe`, Restricted Mode. |
| 12 | **Server settings for big databases** | *Database Server Settings* panel: port, memory (InnoDB buffer pool, up to half the RAM), largest row/statement, connections, fast writes, data folder. One server, so user-level settings; saving restarts a running server. |
| 13 | **Sidebar card** | "Databases" view in the Stackfizz sidebar: status, port, the databases, Start/Stop, Open viewer, Import, Export. Keyboard and screen-reader friendly; every string through l10n. Core's dashboard also shows the service (status + Start/Stop) like every provider. |

### Works with Stackfizz PHP Server (no dependency either way)
- Both register with Core, so **Start All / Stop All** starts the PHP site and its database together, and Doctor covers both.
- PHP Server's php.ini already enables `mysqli` and `pdo_mysql`, and it suggests installing Databases for Laravel and CMS projects (the shared-api ID fix makes that link point here).
- Autofill writes `DB_HOST=127.0.0.1` and the real port, which PHP Server's PHP reaches directly.
- Laravel: `DB_CONNECTION=mysql`.

### Smart App Control (Windows 11)
Smart App Control blocks unsigned programs that have no reputation; it blocked the official PHP builds (see stackfizz-php-server/docs/PROGRESS.md). Spike a2 found MariaDB's Windows programs unsigned and blocked, and every Oracle MySQL 8.4 program signed, so v0.1 runs MySQL (confirmed: MySQL starts and runs on a PC with Smart App Control on). If Windows or an antivirus blocks it anyway, we **detect and explain** it (Doctor + a plain-language start error); we never try to get around it. Windows offers no per-file exception under Smart App Control.

## Backlog (v0.2 and later, plan only)
| Version | Item |
| --- | --- |
| 0.2 | PostgreSQL (spike: pinned binaries per OS) |
| 0.2 | MySQL on macOS and Linux |
| 0.2 | MariaDB as a second engine, if MariaDB starts signing its Windows programs |
| 0.3 | Key-value cache: Valkey (macOS/Linux), Garnet (Windows); "Redis-compatible clients work" |
| 0.3 | Snapshots and restore (automatic snapshot before destructive actions) |
| 0.3 | `getSchema(name)` and `cloneDatabase(from, to)` for AI Agents (per-worktree databases) |
| 0.3 | Grid editing with undo and a confirmation for deletes |
| later | Optional Adminer link when PHP Server is present (check Adminer's license first: Apache-2.0 or GPL-2.0 dual) |
| later | "Stackfizz PHP Stack" extension pack (Core + PHP Server + Databases) |
| later | PHP Server starts the project's database automatically (through this API) |

## Engine choice (2026-12-06)
The task asked for MariaDB 11.4. Its Windows programs are unsigned, and Smart App Control (on by default on new Windows 11 PCs) blocks them, with no per-file exception. MySQL 8.4 LTS is wire- and SQL-compatible for Laravel, CMS and plain PHP apps, and every program in Oracle's zip is signed. The user chose "something not flagged by SAC", so v0.1 runs MySQL 8.4. The license (GPL-2.0 with the Universal FOSS Exception) is fine: we download Oracle's unmodified build on the user's request and run it as a separate program.

## Not in scope
- Remote or production database administration
- Redis binaries (license); Valkey/Garnet instead
- Being a full database client

## How we'll know it works
- Clean Windows 11: Start → Create database → Autofill `.env` → `php artisan migrate` succeeds
- The CMS installer connects with the autofilled `wp-config.php`
- Zero reports of lost data

## UX notes
- `../docs/UX-GUIDELINES.md`: one primary action per section, plain-language errors with a fix button, theme colours only.
- Commands live in the Command Palette under **Stackfizz**. IDs stay `devstack.db.*`.
- Destructive actions name the thing and ask you to type it.

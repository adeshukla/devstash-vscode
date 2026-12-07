# Stackfizz Databases: progress

| Field | Value |
| --- | --- |
| Status | v0.1 built (MySQL 8.4), live server tests pass; manual checklist still to do |
| Current version | 0.0.1 (not released) |
| Working on | v0.1: MySQL on Windows |
| Blocked by | Nothing in Core: 0.0.7 is on the Marketplace since 2026-12-07 (the MySQL manifest entry ships there, not in 0.0.6; on 0.0.6 the start error and Doctor say to update Stackfizz) |
| Last updated | 2026-12-07 |

## Scaffold (done 2026-12-05)
- [x] Restored from 05b372f^ (03-databases) as stackfizz-databases; DevStack display strings → Stackfizz; IDs stay devstack.*
- [x] Build, Vitest, i18n test, 8 languages, .vscodeignore, integration test (Core loaded from ../stackfizz) copied from stackfizz-php / stackfizz-utilities
- [x] Placeholders for PostgreSQL, cache, snapshot and restore removed (backlog in PLAN.md); default port 3306
- [x] shared-api: `EXTENSION_IDS.databases` → `devstash.stackfizz-databases` (also fixes PHP Server's "install Databases" hint, which pointed at the old ID)
- [x] Checks: typecheck ✓, 14 unit tests ✓, lint ✓, integration ✓ (VS Code 1.105, activation 30.5 ms)

## v0.1 (built 2026-12-06)
See PHASES.md for the ticked build order. Checks: typecheck ✓, lint ✓, 55 unit tests ✓ (incl. 7 languages), integration ✓ (activation 23.7 ms, commands, API), license check ✓, VSIX 203 KB, bundle 85 KB + 380 KB lazy driver.
Live MySQL test (`test/integration/runtime.test.ts`, opt-in with `STACKFIZZ_MYSQL_DIR`): **6/6 pass** on this PC with Smart App Control on (2026-12-07).

## After Core 0.0.6 (merged into main 2026-12-06, main merged here 2026-12-07)
- [x] Manifest entry `mysql`: add `"skip": ["**/*.pdb", "**/*-debug.dll", "*/lib/*.lib"]` (Core 0.0.4's manifest schema is strict, so not before)
- [x] `getCoreApi(vscode.extensions, { minApiVersion: 2 })` in `src/extension.ts`: API 2 is the first Core that accepts `"mysql"` in `.stackfizz.json`
- [x] Re-run the integration tests against Core 0.0.6: 6/6 pass, MySQL run from the folder Core unpacked
- [x] The real 281 MB zip through Core's `RuntimeStore` (local copy, SHA-256 checked): 1.7 s, peak 122 MB memory, 416 MB on disk instead of 1.2 GB
- [x] Repeated with Core 0.0.7 (main merged here 2026-12-07, new zip reading code): 1.7 s, peak 124 MB, no listener warning, all 256 files identical to a separate unpack; integration 6/6

## Decision log
| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-25 | Scaffold created | Start of project |
| 2026-12-05 | Worktree is the `stackfizz-databases` folder in the suite (user's choice, listed in `.git/info/exclude`), branch feat/stackfizz-databases from main (76aa0f3); the extension is at `stackfizz-databases/stackfizz-databases/` | Same pattern as `stackfizz-php-server`. Remove the worktree after the merge, before the root checkout moves to main: main's tracked `stackfizz-databases/` uses the same path |
| 2026-12-05 | Run pnpm through `corepack pnpm` | The global pnpm is v10 and rewrote the lockfile; the repo pins pnpm 12.23.0 |
| 2026-12-06 | **MySQL 8.4 LTS instead of MariaDB 11.4** (user: "use something which is not flagged by SAC") | MariaDB's Windows programs are unsigned and Smart App Control blocks them; every program in Oracle's MySQL zip is signed. Adds a manifest entry and `cdn.mysql.com` to Core's allowed hosts |
| 2026-12-06 | Data in `%LOCALAPPDATA%\Stackfizz\databases\mysql-8.4`, or a folder the user picks | Outside projects, OneDrive and the extension's storage, so updates and uninstalls never touch it |
| 2026-12-06 | One shared server for all windows; the last window to close stops it | XAMPP style; one buffer pool instead of one per project (numbers still to measure) |
| 2026-12-06 | Root password set by `--init-file` on every start | Always matches SecretStorage, never on a command line, survives a lost secret store |
| 2026-12-06 | Backups of `.env` / `wp-config.php` go to the extension's global storage, not a `.bak` next to the file | A `.bak` with a password inside the project could be committed |
| 2026-12-06 | `mysql2` in its own lazily loaded bundle; `iconv-lite` and `aws-ssl-profiles` replaced by small stubs | Activation stays small (85 KB); we only use utf8mb4 and never connect to cloud TLS endpoints |
| 2026-12-06 | Logo option B (plum tile, cream cylinder, amber fizz) | Distinct from Core (teal), PHP Server (cream) and Utilities (amber) while using the suite palette |

## Spike findings

### a / a2. MariaDB on Windows and Smart App Control (2026-12-06, this PC: Windows 11 Pro, Smart App Control **on**)
- Latest 11.4 LTS: **11.4.14**. `mariadb-11.4.14-winx64.zip`, 97,165,882 bytes, SHA-256 `9d9b410eb7b65f6616f29d933d76ee90cf7af4ba179a2d437e0f09f5bf6650df` (matches archive.mariadb.org `sha256sums.txt`). It unpacks to 303 MB under one top folder `mariadb-11.4.14-winx64/`.
- The zip **includes** `vcruntime140.dll`, `vcruntime140_1.dll` and `msvcp140*.dll` next to the programs, so no separate Visual C++ runtime is needed.
- **None of MariaDB's own programs are signed** (`mariadbd.exe`, `mariadb.exe`, `mariadb-dump.exe`, `mariadb-admin.exe`, `server.dll`: NotSigned). Only the Microsoft runtime DLLs are signed.
- **Smart App Control blocks them**: `mariadbd.exe` and `mariadb.exe` don't start (Code Integrity events 3033/3077, "did not meet the Enterprise signing level"). `mariadb-install-db.exe` did start.
- The MSI is signed (MariaDB USA, Inc.), but the programs inside it are byte-for-byte the same unsigned files (same SHA-256 for `mariadbd.exe`), and they are blocked the same way. So no official MariaDB build for Windows runs while Smart App Control is on.
- Oracle's **MySQL 8.4 LTS** (`mysql-8.4.13.1-winx64.zip`, 281,355,352 bytes, SHA-256 `b96b13299bd0e74deaf543ae77d7aea5dac57bfae24ae30902d8899912a43382`, MD5 matches Oracle's download page, cdn.mysql.com): **all 107 `.exe` and `.dll` files are signed by Oracle America, Inc.** It unpacks to 1.2 GB (debug DLLs and .pdb files included) and does not bundle the Visual C++ runtime.
- **MySQL 8.4 runs under Smart App Control** (2026-12-07, same PC, Smart App Control on): init, start, queries and stop all work; nothing blocked.

### b. Shared instance vs one per project (2026-12-07)
- One server: first start with init 2.5–3.1 s, later starts 0.54–0.65 s, idle RAM 162–163 MB (working set, 128 MB buffer pool).
- One per project would cost that RAM for every project, so **one shared server** (as designed).

### c. Minimal dev my.ini (2026-12-07)
- 128 MB buffer pool, `performance_schema=OFF`, no binlog, no X Protocol: idle **163 MB**, about 13 MB over the 150 MB aim. Lowering the default to 64 MB would meet it but slows big imports; kept at 128 MB (users can change it in *Database Server Settings*).

### Bugs the live test found (fixed 2026-12-07)
- **Login failed**: MySQL 8.4 accounts use `caching_sha2_password`; without TLS mysql2 needs the server's RSA public key and (rightly) won't fetch it over the wire. We now read `public_key.pem` from our own data folder (`useServerKey` in `src/lib/db.ts`).
- **Stop left a server running**: on Windows `mysqld.exe` starts a monitor process that runs the real server as a child, so we tracked and killed the monitor. Started with `--no-monitor` now, and stop waits until the process is gone.
- Core risk (for the Core session): Core's extractor reads the whole archive and every unpacked file into memory. That's about 400 MB for MariaDB and about 1.5 GB for MySQL, inside the extension host. It needs to stream to disk (or skip `.pdb` and debug files) before either engine ships.

## Manual checklist (v0.1)
- [x] `STACKFIZZ_MYSQL_DIR=<unpacked zip> corepack pnpm test:integration` passes; start time and idle RAM in TECH.md
- [ ] Clean Windows 11 machine, first run (download, license prompt, Visual C++ hint)
- [x] Smart App Control on: MySQL runs (this PC, runtime test)
- [ ] Start → Create database → Autofill `.env` → `php artisan migrate` succeeds
- [ ] The CMS installer connects with the autofilled `wp-config.php`
- [ ] Two databases in one project; the viewer switches between them; each user sees only its own
- [ ] Import and export a real client dump; a 500 MB import keeps the extension host under 200 MB
- [ ] Data survives a VS Code restart and an extension reinstall
- [ ] VS Code closed (last window) → no `mysqld.exe` running
- [ ] Works next to PHP Server: Start All starts the site and the database
- [ ] Sidebar card and viewer with keyboard only and NVDA
- [ ] New terminal: `mysql -u <user> -p` connects
- [ ] VSIX installs in a clean VS Code next to Stackfizz

## Release history
| Version | Date | Channel | Notes |
| --- | --- | --- | --- |

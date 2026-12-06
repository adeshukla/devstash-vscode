# Stackfizz Databases: phases

Versions follow the suite rule: **odd minor = pre-release, even minor = release** (../docs/PUBLISHING.md). Don't start a version until the previous gate passes.

## Spikes first (write each result in PROGRESS.md before building on it)
- [x] **a. First-run init without admin rights**: `mysqld --initialize-insecure` into a user folder, then root's password from an `--init-file` on every start (never on a command line). MySQL's zip needs the Visual C++ runtime (Doctor checks for it). *Live run still to do.*
- [x] **a2. Smart App Control**: MariaDB's programs are unsigned and blocked; every MySQL 8.4 program is signed by Oracle → engine switched to MySQL 8.4 LTS.
- [x] **b. Shared instance vs one per project**: one shared server (XAMPP style); measured 0.65 s start, 163 MB idle, so one per project would multiply the RAM
- [x] **c. Minimal dev `my.ini`**: `src/lib/myIni.ts` (128 MB buffer pool, `performance_schema=OFF`, no binlog, no X Protocol); idle 163 MB
- [x] **d. Data folder**: `%LOCALAPPDATA%\Stackfizz\databases`, outside the extension's storage, so the uninstall question doesn't matter
- [x] **e. Pin MySQL**: 8.4.13.1 Windows x64 zip, 281,355,352 bytes, SHA-256 in Core's manifest (MD5 matches Oracle's download page)

## v0.1: Pre-release: MySQL on Windows
Build order, each step with its check (tests, then the real app):
- [x] Manifest entry (MySQL 8.4.13.1 win32-x64, `cdn.mysql.com` allowed) → manifest JSON valid; `ensure()` with SHA-256 waits on Core's streaming extractor
- [x] `my.ini` generator (pure) → unit tests (bind 127.0.0.1, `local_infile=0`, `secure_file_priv`, paths quoted)
- [x] Init + start/stop provider `databases.mysql`, shared across windows (lock file, owner files, orphan cleanup) → runtime integration test (opt-in)
- [x] Secure install (random root password, no anonymous users, no `test` DB, root only from this computer) → unit test for the SQL; runtime test checks it live
- [x] Create database + user (several per project) → unit tests for names; runtime test: each user sees only its own database
- [x] Autofill `.env` / `wp-config.php` with diff and backup → unit tests (only DB lines change; CRLF, quotes, comments kept)
- [x] Import / export `.sql` / `.sql.gz` (streamed, progress, cancel) → manual round trip; 500 MB memory check still to do
- [x] Viewer webview → unit test for the read-only check; 100k-row timing still to do
- [x] Terminal PATH + `MYSQL_HOST` / `MYSQL_TCP_PORT`
- [x] API (`listDatabases`, `getConnection`, `getPassword`) + shared-api types → typecheck + integration test
- [x] Doctor checks
- [x] Sidebar card + Database Server Settings (keyboard, labels, `role=alert` errors) → manual NVDA check still to do
- [x] l10n: 8 languages → i18n test
- [x] Logo (option B, plum, picked from a demo)

**Exit gate:** on a clean Windows 11 machine, Start → Create database → Autofill `.env` → `php artisan migrate` succeeds, and the CMS installer connects with the autofilled `wp-config.php`. Full manual checklist in PROGRESS.md.

## v0.2: Release: PostgreSQL + macOS/Linux
- [ ] Spike + pin PostgreSQL binaries per OS
- [ ] Provider `databases.postgresql`, same flows (create, autofill, import/export, viewer)
- [ ] MySQL on macOS and Linux

**Exit gate:** ROADMAP Phase 2 gate

## v0.3: Pre-release: cache, snapshots, AI Agents
- [ ] Spike: Garnet Windows release format
- [ ] Provider `databases.cache`: Valkey (macOS/Linux), Garnet (Windows)
- [ ] Snapshots + restore; snapshot before destructive actions
- [ ] Grid editing (undo, confirm deletes)
- [ ] `getSchema()` and `cloneDatabase()` API for AI Agents

**Exit gate:** snapshot + restore round-trip test passes

## Later
- Optional Adminer link when PHP Server is present (license check first)
- "Stackfizz PHP Stack" extension pack
- PHP Server starts the project's database through this API

## v1.0: Stable
- [ ] ROADMAP 1.0 criteria

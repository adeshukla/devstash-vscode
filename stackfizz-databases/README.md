# Stackfizz Databases

**A local MySQL database for your projects, in one click.** No installer, no admin rights, no root account without a password. Create a database for your project, let it fill in `.env` or `wp-config.php` for you, and get to `php artisan migrate` or the CMS installer in under a minute.

More about it, with a live demo: [devstash.me/extensions/databases](https://devstash.me/extensions/databases).

> **Status: pre-release (0.1), Windows x64 only.** macOS and Linux are planned for 0.2.

## What it does
- **Runs MySQL 8.4 LTS for you.** The first start downloads Oracle's official Windows build (about 270 MB, checked against a pinned SHA-256) through Stackfizz. One server serves all your projects and every VS Code window, and it stops when the last window closes.
- **One database per project, or several.** *Create Database* makes a `utf8mb4` database and a user who can reach **only that database**. A project can have more than one (for example `shop` and `shop-test`); they're listed in `.stackfizz.json`.
- **Fills in your app's config, after you see the change.** `.env` (Laravel and generic: `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`) or `wp-config.php` (`DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`). You get a diff and an **Apply** button; only those lines change, and a backup of the old file is kept outside your project.
- **Imports and exports `.sql` and `.sql.gz`.** Streamed through MySQL's own `mysql` and `mysqldump`, with a progress bar and Cancel, so a multi-GB client dump doesn't fill your memory. You're asked before an import replaces existing tables.
- **A small data viewer.** Tables, rows 100 at a time, and an SQL box. Reads run read-only; anything that changes data asks first. **Copy Connection URL** hands the database to your favourite client.
- **Terminals just work.** New terminals in VS Code get `mysql` and `mysqldump` on `PATH`, with `MYSQL_HOST` and `MYSQL_TCP_PORT` set, so `mysql -u shop -p` connects.
- **Big databases.** *Database Server Settings* (in the Databases view) sets the memory MySQL keeps data in, the largest row or statement, connections, fast writes for quick imports, and a data folder on a bigger drive.
- **Works with Stackfizz PHP Server.** Both appear in the Stackfizz dashboard, so **Start All** starts your site and its database together. PHP Server's PHP already has `mysqli` and `pdo_mysql`.

## Getting started
1. Open your project and click **Databases** in the Stackfizz sidebar.
2. **Start**, then **Create Database**.
3. **Fill in app config**, check the diff, and **Apply**.

## Limits of v0.1
- Windows x64 only. macOS and Linux come in v0.2, PostgreSQL after that.
- The viewer is deliberately small: no grid editing, no schema designer. Use **Copy Connection URL** with a full client for that.
- For local development only. The server listens on `127.0.0.1` and is never reachable from your network.

## Where your data lives
`%LOCALAPPDATA%\Stackfizz\databases\mysql-8.4\data` (or the data folder you chose in *Database Server Settings*). That's outside your projects and outside OneDrive, and updating or uninstalling the extension never touches it. Only **Remove Database…** deletes a database, after you type its name.

**Back up** with **Export Database…** (a `.sql.gz` is small and restores anywhere), or stop the server and copy the data folder.

## Security
- A random root password and per-database passwords, kept in VS Code's secret storage. They're never written to `.stackfizz.json`, logs or the viewer; the only file that gets one is your `.env` or `wp-config.php`, after you click Apply (and you're warned if `.env` isn't in `.gitignore`).
- No anonymous users, no `test` database, root only from this computer, `local_infile` off, server file access limited to one folder.
- Nothing runs in Restricted Mode.

## Smart App Control
MySQL's Windows programs are signed by Oracle, so Smart App Control lets them run. If Windows or your antivirus blocks `mysqld.exe` anyway, the start error and **Stackfizz: Doctor** say so and point you to Windows Security. Stackfizz never tries to get around it.

## Requirements
- Visual Studio Code 1.105 or newer (also Cursor, Windsurf and other editors that use Open VSX)
- Stackfizz 0.0.7 or newer (installed for you)
- Microsoft Visual C++ 2015–2022 Redistributable (x64); Doctor links to it if it's missing

## Privacy
No telemetry. The only network access is the MySQL download, when you first start the server.

## License
MIT. MySQL is downloaded from Oracle when you first use it, under its own license (GPL-2.0 with the Universal FOSS Exception), and runs as a separate program. MySQL is a trademark of Oracle Corporation; this extension isn't affiliated with or endorsed by Oracle.

# Changelog

All notable changes to this extension are listed here. Versions with an odd minor number (0.1.x, 0.3.x) are pre-releases.

## [0.0.1] - 2026-12-08
### Added
- Runs MySQL 8.4 LTS on Windows: downloaded through Stackfizz (SHA-256 checked), one server for every project and window, stopped when the last window closes.
- Create Database: a `utf8mb4` database and a user that can reach only that database; several per project, listed in `.stackfizz.json`.
- Fill In App Config: `.env` and `wp-config.php`, with a diff preview, Apply, and a backup outside the project.
- Import and export `.sql` and `.sql.gz`, streamed, with progress and Cancel.
- Databases view in the Stackfizz sidebar, a small data viewer, and Copy Connection URL.
- Database Server Settings: port, memory, largest row, connections, fast writes, data folder.
- `mysql` and `mysqldump` on PATH in VS Code terminals.
- Doctor checks: port in use (with the program's name), data folder not writable, low disk space, missing Visual C++ runtime, a blocked `mysqld.exe`, Restricted Mode.
- API for other extensions: `listDatabases()`, `getConnection(name)`, `getPassword(name)`.
- Translations: German, Spanish, French, Hindi, Japanese, Portuguese (Brazil), Simplified Chinese.

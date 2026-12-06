# Stackfizz Databases: security

Suite-wide rules in `../docs/SECURITY-PLAN.md` apply here too. This file is the threat model for this extension. **Every control has a test or a written check** (column "Proof").

## What we protect
- The user's database data (their own and their clients')
- Database credentials, and the `.env` / `wp-config.php` files they land in
- The machine and network: no listening port beyond 127.0.0.1, no code run that the user didn't ask for

## Attackers and entry points
| Who | How they get in |
| --- | --- |
| Another device on the same Wi-Fi | A database port on the LAN |
| A malicious repository the user opens | `.stackfizz.json` values, `.env` / `wp-config.php` contents, a crafted `.sql` file |
| Hostile data inside a database | Rows shown in the viewer (HTML/script in cells) |
| Another local program or user | Process list, log files, world-readable data or option files |
| A compromised download mirror | The MySQL zip |
| The user, by accident | Overwriting tables, deleting data, running `DROP` in the SQL box |

## Threats and controls
| # | Threat | Control | Proof |
| --- | --- | --- | --- |
| D1 | Database reachable from the network (T5) | `bind-address=127.0.0.1`, `skip-name-resolve` and `mysqlx=OFF` (MySQL's X Protocol would otherwise listen on 33060 on every interface) in `my.ini`; no firewall prompt because nothing listens on other interfaces; root only as `root@localhost` and `root@127.0.0.1` (`root@%` dropped at every start) | `lib.test.ts` (my.ini lines); manual: `netstat -ano` shows only 127.0.0.1 |
| D2 | Weak or default credentials (T6) | Root (32 chars) and project (24 chars) passwords from `crypto.randomBytes`, letters and digits only; root's password is set by an init file on **every** start, so it always matches SecretStorage; no anonymous users; no `test` database | `secrets.test.ts`, `server.test.ts` (`rootInitSql`) |
| D3 | Project user reaches other projects' data | One user per database (`'name'@'127.0.0.1'`) with `ALL PRIVILEGES ON \`db\`.*` only; the viewer, import, export and Copy URL use that user, never root | Manual checklist: the user can't `USE` another database |
| D4 | Server reads or writes arbitrary files | `local-infile=0`; `secure-file-priv` set to an empty folder we own | `lib.test.ts` (my.ini lines) |
| D5 | Secrets leak (logs, `.stackfizz.json`, webview, errors, process list, environment) | Passwords only in SecretStorage; never in `.stackfizz.json`, logs, webview messages or error text (errors pass through `redact`); `mysql`/`mysqldump` get them through a temporary option file (`--defaults-extra-file`, mode 600, in our data folder, deleted afterwards), the root init file is deleted as soon as the server answers; **never** on a command line; MySQL processes get a minimal environment (no tokens from VS Code's environment) | `lib.test.ts` (redact), `server.test.ts` (minimal env); code review: no password in any `args` array |
| D6 | Secrets written to project files unexpectedly | Autofill shows a diff and needs **Apply**; that is the only place a password lands; the previous file is backed up **outside the project** (extension storage), so a backup with a password can't be committed; warns when `.gitignore` doesn't list `.env` | Manual check + `autofill.test.ts` |
| D7 | Autofill damages the file | Only DB keys change; other lines byte-for-byte equal (comments, CRLF, quotes, ordering) | `autofill.test.ts` (CRLF, quotes, comments, `define()` variants, Laravel's commented SQLite defaults) |
| D8 | SQL injection via names | Database and user names validated with `isSafeName`; identifiers quoted with backticks (`ident`, `quoteId`); table names are only used if the server listed them; values (passwords, user names, offsets) as driver parameters, never string-built | `lib.test.ts` (rejected names, quoting) |
| D9 | Command injection (T2) | `spawn(file, args, { shell: false })`; binaries only from the runtime manager's folder; args are arrays; no paths from config | Code review rule |
| D10 | Malicious `.stackfizz.json` (T1) | Only engine/version/name, validated by Core's schema + our `isSafeName`; nothing runs in Restricted Mode (`untrustedWorkspaces: limited`; every command and the start path check `isTrusted`) | `server.test.ts` (malformed entries); manual Restricted Mode check |
| D11 | Accidental data loss | Data lives in `%LOCALAPPDATA%\Stackfizz\databases` (or a folder the user picks), outside projects, synced folders and the extension's own storage, so updates and uninstall never touch it; **Remove Database** requires typing the name; import into a non-empty database asks first; the viewer runs reads in a `READ ONLY` transaction and asks before anything else; exports write to `.part` and rename | `lib.test.ts` (read-only classifier); manual checklist (reinstall keeps data) |
| D12 | XSS from cell contents (T7) | Webview CSP `default-src 'none'`, nonce scripts and styles, no remote resources; cells set with `textContent` only; every `postMessage` validated with zod strict schemas | Code review (`webview.ts`); manual: a row containing `<img src=x onerror=alert(1)>` renders as text |
| D13 | Tampered download (T3) | Manifest entry with SHA-256 on an allowlisted HTTPS host (`cdn.mysql.com`); MD5 also matched Oracle's published value when the entry was added; license shown before the first download | Core's runtime tests; spike a in PROGRESS.md |
| D14 | Orphan `mysqld` keeps the port open (T13) | `lock.json` (PID, port) and one owner file per VS Code window; graceful `SHUTDOWN` when the last window closes (process killed after 30 s); on activation a server no window uses any more is stopped | Manual: close every VS Code window → no `mysqld.exe` |
| D15 | Exports contain personal data | Exports go only where the user picks; nothing is uploaded | Manual check |
| D16 | Smart App Control / antivirus blocks the server | We use Oracle's MySQL, whose 107 programs and DLLs are all Authenticode-signed (MariaDB's Windows builds are unsigned and SAC blocks them, spike a); a refused start is detected (`BlockedError`) and explained in Doctor and the start error; we never disable or bypass security features | `server.test.ts` (`blockedOr`); manual check with SAC on |
| D17 | Supply chain (T11) | New runtime npm dependencies: `mysql2` (MIT) in its own lazily loaded bundle, and `zod` (MIT, as in PHP Server); `iconv-lite` and `aws-ssl-profiles` replaced by small local stand-ins; license check script passes | `pnpm run licenses`; `server.test.ts` (iconv stand-in) |

## Before every release
- [ ] Every row above still has its proof passing
- [ ] No new `spawn` without `shell: false` and an args array
- [ ] No network call except manifest downloads the user started
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist, media, package.json, package.nls*, l10n, README, CHANGELOG, LICENSE

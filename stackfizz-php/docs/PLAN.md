# Stackfizz PHP Server: plan

**One line:** open a PHP project, click Start, and it runs at `http://<folder>.localhost:8080`, with the right PHP version, live reload and Composer, without leaving Visual Studio Code.

## Who it's for
PHP developers on Windows first (plain PHP, Laravel, CMS sites such as WordPress) who are tired of XAMPP-style port fights and config files, and don't want Docker for local work.

## What we promise the user
- Zero config: Start works on a fresh folder. Settings exist, but nothing has to be set.
- Several projects at once, each on its own `*.localhost` domain and PHP version, in one window or many.
- Saving a file updates the browser; the page is never stale.
- Nothing is exposed beyond this computer, nothing runs in Restricted Mode, nothing is collected.

## Needs
Stackfizz (Core), API v1. Optional: Stackfizz Databases (hint only in v0.1).

## v0.1 features (pre-release, Windows x64)

| # | Feature | What the user gets |
| --- | --- | --- |
| 1 | **Zero config** | Start → `http://<folder>.localhost:8080` (next free port via Core if busy). Doc root: Laravel → `public/`; CMS and plain PHP → project root |
| 2 | **Site settings form** | PHP version, root, domain, port, plus memory_limit, upload_max_filesize, post_max_size, max_execution_time. Writes `.stackfizz.json` only on Save; never secrets or paths to programs |
| 3 | **Several sites at once** | One port, routed by domain. Per-site PHP version. One shared Caddy for all VS Code windows, changed live through its admin API (no restarts). Stopping one site never stops another; Caddy exits with the last site |
| 4 | **Live reload** | `.css` hot-swaps without reload; `.php .js .html .twig .blade.php` reload; batch saves (git pull) debounced into one reload; `vendor/`, `node_modules/`, `.git` ignored |
| 5 | **No stale pages** | `Cache-Control: no-store`; OPcache on with `validate_timestamps=1`, `revalidate_freq=0`; **Clear cache** restarts that site's PHP |
| 6 | **php.ini with dev defaults** | `display_errors` on; mysqli, pdo_mysql, mbstring, intl, curl, zip, openssl, fileinfo, exif enabled (gd left out since 2026-12-05: Smart App Control blocks it); the four limits above from the form |
| 7 | **Terminal integration** | New terminals in the workspace get the project's `php` and `composer` first on PATH (`environmentVariableCollection`), so `php artisan` matches the site |
| 8 | **Composer** | Downloaded and verified by Core's runtime manager. Composer scripts never run without asking |
| 9 | **Errors and logs** | PHP error log and Caddy access log in Core's Logs; a fatal error shows a readable page with **Open log** |
| 10 | **Databases hint** | CMS or Laravel detected and Stackfizz Databases missing → one message with **Install Stackfizz Databases**. `getOptionalApi`; missing = feature off |
| 11 | **Doctor checks** | Port busy (names the owner), Visual C++ runtime missing, PHP or Caddy not downloaded, project in OneDrive, Restricted Mode |
| 12 | **Dashboard** | Every running site: URL (click to open), PHP version, Open / Stop / Clear cache. Keyboard and screen-reader friendly; every string through l10n |

Commands (IDs stay `devstack.*`, category **Stackfizz**): Start PHP Site, Stop PHP Site, Open Site in Browser, Clear Cache (Restart PHP), Site Settings.

## Backlog (v0.2 and later, plan only)

| Item | Target |
| --- | --- |
| macOS/Linux PHP via static-php-cli builds, pinned checksums | 0.2 |
| Nginx / Apache option (for `.htaccess`-heavy sites) | 0.2 |
| `listSites()` API for Mail + Share and AI Agents | 0.2 |
| New-project wizard (CMS, Laravel), with consent before Composer scripts | 0.2 |
| Mailpit SMTP in php.ini (when Mail + Share ships) | 0.2+ |
| Local HTTPS: name-constrained CA, trust prompt, **Remove local CA** | 0.3 |
| Xdebug toggle (+ generated launch.json) | 0.3 |
| "Stackfizz PHP Stack" extension pack | 0.3+ |
| Safari `*.localhost` check | 0.2 (with macOS) |

## Not in scope
Databases (Stackfizz Databases), production server configs, deployment, LAN access to PHP sites (Core's phone preview covers static sites only).

## How we'll know it works
- A plain PHP, a CMS and a Laravel app run side by side on a clean Windows 11 machine, each on its own URL, within 2 minutes of install (download time excluded).
- Budgets in `TECH.md` met and measured.

# DevStack Web Server: plan

**One line:** Run PHP sites from VS Code: switch PHP versions per project, *.localhost domains, live reload and Composer. No separate server app needed.

## Who it's for
PHP developers: plain PHP, Laravel, and CMS sites such as WordPress.

## The problem
XAMPP-style stacks break on port conflicts and need config-file editing; good alternatives are Windows-only or paid.

## What we promise the user
Pick a PHP version, click Start, and your site opens at http://myapp.localhost with live reload, on Windows, macOS and Linux.

## Needs
DevStack Core. Suite phase: 2.

## Features
| Feature | What the user gets | Version |
| --- | --- | --- |
| **PHP runtimes** | Download PHP 8.2–8.5 on demand; a different version per project | 0.1 |
| **Caddy web server** | Default on all OSes; config generated from validated values | 0.1 |
| ***.localhost domains** | myapp.localhost works without admin rights or hosts-file edits | 0.1 |
| **PHP live reload** | Save a .php/.blade/.twig file and the browser refreshes | 0.1 |
| **Composer** | Bundled download, checksum verified | 0.1 |
| **macOS + Linux** | Static PHP builds; same experience everywhere | 0.2 |
| **New project wizard** | Plain PHP, Laravel, CMS starter (WordPress) | 0.2 |
| **PHP settings** | Safe presets for upload size, memory, timezone; no raw php.ini editing needed | 0.2 |
| **Nginx / Apache option** | For teams that need to match production | 0.2 |
| **Local HTTPS** | Name-constrained local CA, trusted after the user agrees | 0.3 |
| **Xdebug** | One toggle + generated launch.json | 0.3 |
| **Several sites at once** | Each with its own domain and PHP version | 0.3 |

## Not in scope
- Databases (Databases extension)
- Production web server configs
- Shared hosting deployment

## How we'll know it works
- Time to a running PHP site under 2 minutes on a clean machine
- Support issues per 100 installs

## UX notes
- Follow `../docs/UX-GUIDELINES.md`: one primary action per section, plain-language errors with a fix button, theme colours only.
- Every command is in the Command Palette under the **DevStack** category.
- Every OS-level change is explained, asked for and undoable.

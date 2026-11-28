# DevStack Databases: plan

**One line:** MariaDB, PostgreSQL and a Redis-compatible cache in VS Code, with a built-in database viewer. One click, nothing to install by hand.

## Who it's for
Anyone whose app uses a database: PHP, Node, Python developers.

## The problem
Installing and configuring database servers is error-prone, default passwords are weak, and good database GUIs inside VS Code are increasingly paid.

## What we promise the user
Start a database with one click, get a ready connection string in your `.env`, and browse your data without leaving VS Code.

## Needs
DevStack Core. Suite phase: 2.

## Features
| Feature | What the user gets | Version |
| --- | --- | --- |
| **MariaDB** | Download, initialise, start/stop; random root password | 0.1 |
| **Create database + user** | One click; credentials stored in SecretStorage | 0.1 |
| **Database viewer** | Tables, paginated rows, SQL editor (read-only by default) | 0.1 |
| **.env autofill** | Fills DB_* after showing a diff | 0.1 |
| **PostgreSQL** | Same flow as MariaDB | 0.2 |
| **Import / export** | `.sql` dumps with progress | 0.2 |
| **Cache** | Valkey (macOS/Linux) and Garnet (Windows), Redis-compatible clients work | 0.3 |
| **Snapshots** | Save and restore the whole database before risky changes | 0.3 |
| **Edit data in the grid** | With undo and a confirmation for deletes | 0.3 |

## Not in scope
- Remote/production database admin
- MySQL (Oracle) binaries; MariaDB covers PHP apps
- Redis binaries (license); Valkey/Garnet instead

## How we'll know it works
- Database ready in under 60 seconds including download
- Zero reports of lost data

## UX notes
- Follow `../docs/UX-GUIDELINES.md`: one primary action per section, plain-language errors with a fix button, theme colours only.
- Every command is in the Command Palette under the **DevStack** category.
- Every OS-level change is explained, asked for and undoable.

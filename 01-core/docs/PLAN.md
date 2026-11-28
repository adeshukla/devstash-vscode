# Stackfizz: plan

**One line:** Stackfizz: your local dev dashboard inside VS Code. Live Server with instant reload, QR phone preview, port manager and Doctor. Works on its own; it's also the hub other DevStack extensions plug into.

## Who it's for
Every user of the suite. Core alone is already useful because it includes a static Live Server.

## The problem
Setting up and debugging a local environment is slow and confusing: ports are taken by other apps, previews need a separate tool, and error messages are cryptic.

## What we promise the user
Open a folder, click once, and see your site with auto-reload. When something blocks you, Doctor explains it in plain language and fixes it.

## Needs
Nothing (works on its own). Suite phase: 1.

## Features
| Feature | What the user gets | Version |
| --- | --- | --- |
| **Dashboard** | Sidebar with every service, status lights, start/stop and logs | 0.1 |
| **Live Server** | Serves static HTML/CSS/JS, reloads on save, injects CSS without a full reload | 0.1 |
| **Mobile preview** | LAN URL and QR code, off by default, per-session toggle | 0.1 |
| **Port manager** | Shows which app holds a port and picks a free one | 0.1 |
| **Logs** | One searchable log view for every service | 0.1 |
| **.stackfizz.json** | Project config with autocomplete and validation | 0.1 |
| **Walkthrough** | Native VS Code Get Started page | 0.1 |
| **Doctor** | Health check with one-click fixes (ports, runtimes, disk, OneDrive folders, conflicting tools) | 0.2 |
| **Start All / Stop All** | Starts everything the project needs; stops everything on close | 0.2 |
| **Runtime manager** | Downloads runtimes from the manifest, verifies SHA-256, extracts safely, shows license first | 0.2 |
| **Project detection + Add more** | Detects project type and suggests the right extensions | 0.2 |
| **Remove downloaded runtimes** | Shows disk usage and frees it in one click | 0.2 |
| **Localization** | All strings through vscode.l10n; Hindi translation | 0.4 |

## Not in scope
- PHP, databases, mail (separate extensions)
- Production hosting or deployment
- Editing OS settings without asking

## How we'll know it works
- Time from install to first preview under 10 seconds
- Activation under 100 ms
- Weekly active installs

## UX notes
- Follow `../docs/UX-GUIDELINES.md`: one primary action per section, plain-language errors with a fix button, theme colours only.
- Every command is in the Command Palette under the **Stackfizz** category.
- Every OS-level change is explained, asked for and undoable.

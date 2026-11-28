# UX guidelines

**Goal:** a developer who has never used XAMPP should get a site running in under 2 minutes without reading docs, and every screen should explain *why* it exists. It should feel like part of VS Code, but noticeably more helpful than anything else in the Marketplace.

## What makes it modern and unique
1. **Doctor** (Core): one command checks ports, disk space, missing runtimes, conflicting tools (XAMPP, Laragon, IIS, Skype on port 80), OneDrive-synced project folders and antivirus slowdowns, and offers a **one-click fix** for each issue.
2. **Plain-language error cards** instead of raw logs: "Port 80 is used by IIS (PID 4). [Use 8080] [Show how to stop IIS] [Details]".
3. **`*.localhost` domains by default**: `myapp.localhost` works in browsers with no hosts-file edit and no admin rights.
4. **One project file** (`.stackfizz.json`) so the whole team gets the same setup with one click.
5. **Built-in walkthroughs** (VS Code's native Get Started pages) for every extension.
6. **Hindi UI** (after v1): all strings go through `vscode.l10n` from day one, so translation is just adding a file.
7. **Everything inside VS Code**: no second app, no tray icon, no browser tab for admin panels.

## Layout rules
- One activity-bar icon for the whole suite (owned by Core). Other extensions add sections to it; they don't add more icons.
- Dashboard order: **Services** (status lights, start/stop) → **Project** (detected type, config) → **Tools** → **Logs**.
- Each section has **one primary action**. Secondary actions go in the `…` menu.
- Status bar: one item (`$(server) 3 running`). Click opens the dashboard.
- Empty states always teach: "No services yet. [Start Live Server] or [Add PHP + database]".

## Interaction patterns
- Prefer **Quick Pick** flows (2–3 steps) over forms.
- Long tasks use `withProgress` notifications with cancel, and show size in MB for downloads.
- Destructive actions use a modal dialog that names the thing ("Delete database `myapp`? A snapshot will be saved first.").
- Never block the editor. Never show more than one notification for one event.
- Every OS change (hosts, trust store, fonts, settings) is explained, asked for, and undoable.

## Visual rules
- Use only VS Code theme tokens (`--vscode-*`) and codicons, so light, dark and high-contrast themes all work.
- 8 px spacing grid, 13 px base font (VS Code default), no custom fonts in webviews.
- Status colours: `testing.iconPassed` (running), `testing.iconFailed` (error), `descriptionForeground` (stopped). Never colour alone: also show an icon and a word.
- Motion: only for state changes, under 150 ms, and off when `prefers-reduced-motion` is set.

## Words
- Talk like a helpful senior developer: short, specific, no jargon without an explanation.
- Buttons are verbs: "Start", "Use port 8080", "Open in browser".
- Errors say what happened, why, and what to do next, in that order.
- Never blame the user.

## Accessibility (must pass before 1.0)
- Full keyboard use of every webview (tab order, visible focus, Enter/Space)
- ARIA labels on icon-only buttons; live regions for status changes
- Contrast: WCAG AA in the theme extension; other extensions inherit the user's theme
- Screen-reader test with NVDA (Windows) and VoiceOver (macOS) once per release

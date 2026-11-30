# Stackfizz Theme: security

Suite-wide rules are in `../docs/SECURITY-PLAN.md` and apply here too. These are the threats specific to this extension.

| Threat | Control |
| --- | --- |
| Settings changed without consent | Nothing is written until the user changes something in the panel or runs Reset (asked first). Integration test: opening the panel writes nothing |
| Clobbering the user's own settings | Only user settings; only our keys under `[Stackfizz Night]` / `[Stackfizz Day]`; Cancel restores a snapshot. Unit tests in `settings.test.ts` |
| Patching VS Code or injecting CSS | Never. Only theme colours and documented settings |
| Hostile webview messages | Strict zod schemas (`validate.ts`); unknown types and extra keys are dropped |
| Hostile look files | 64 KB cap, JSON only, zod-validated, unknown keys ignored, only `#rrggbb` colours |
| Webview content injection | CSP `default-src 'none'`, nonce-only script and style, no remote content, `enableCommandUris: false`, text set with `textContent` |
| Tampered font files | HTTPS only, one allowlisted host (`raw.githubusercontent.com`), files pinned to a commit with exact size and SHA-256 (`src/lib/fontCatalog.ts`); every file is checked before any is written; redirects refused; 30 s timeout. Tests in `fontInstall.test.ts` |
| Command injection while installing fonts | The only programs run are `%SystemRoot%\System32\reg.exe` (Windows, writes HKCU only) and `/usr/bin/fc-cache` (Linux), by absolute path, `shell: false`, arguments built from the catalog; file and registry names checked against strict patterns. Exception to the suite rule "only binaries from Core's runtime manager", approved by the user on 2026-11-30 |
| Installing without consent / with admin rights | Modal confirmation with file count, size, destination and licence every time; per-user folders only, never admin |

## Before every release
- [ ] Every control above has a test or a manual check in `../docs/TESTING.md`
- [ ] No new network call
- [ ] Webview CSP unchanged (or reviewed)
- [ ] `vsce ls` shows only dist, themes, l10n, package.json, package.nls, README, CHANGELOG, LICENSE

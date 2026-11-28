# Testing strategy

| Layer | Tool | What it covers | Runs |
| --- | --- | --- | --- |
| Unit | Vitest | Pure logic: config parsing, port math, manifest lookup, checksum verify, redaction, name validation | Every push, all OSes |
| Integration | @vscode/test-cli in a real VS Code | Activation, commands registered, provider registration with Core, webview opens | Every push, Windows + macOS + Linux |
| Runtime smoke | Scripted test that downloads a runtime, starts it, hits its port, stops it | Real PHP/MariaDB/Nginx behaviour | Nightly + before release |
| Security | Unit tests for T2, T3, T4, T9 from SECURITY-PLAN.md; CodeQL | Injection, zip-slip, checksum mismatch, secret redaction | Every push |
| Manual | Clean VMs (Windows 11, macOS, Ubuntu LTS) | First-run experience, walkthrough, uninstall cleanup | Before each release |

## Rules
- Code under `src/core/` or `src/lib/` must not import `vscode`, so Vitest can test it directly. VS Code glue lives in `src/extension.ts` and `src/vscode/`.
- Every bug fix comes with a test that fails before the fix.
- Security tests are never skipped or marked flaky.
- Test fixtures never contain real secrets; use obviously fake values like `sk-test-000`.

## Manual first-run script (before every release)
1. Install the VSIX in a fresh VS Code profile (`code --profile test-<date>`).
2. Open an empty folder → open the dashboard → follow the walkthrough.
3. Run Doctor on a machine with port 80 busy; confirm the fix button works.
4. Start and stop every service; close VS Code; reopen and confirm there are no orphan processes.
5. Uninstall → confirm "Remove downloaded runtimes" was offered and worked.
6. Repeat the key steps in Cursor (Open VSX build).

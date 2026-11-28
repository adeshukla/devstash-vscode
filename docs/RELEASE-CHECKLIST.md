# Release checklist (every publish)

Copy this into the release PR description and tick every box.

## Code
- [ ] `pnpm -r typecheck`, `pnpm -r test`, `pnpm lint` pass locally and in CI on all three OSes
- [ ] Integration tests pass
- [ ] No `console.log` of secrets; redaction tests pass
- [ ] Bundle size within budget (TECH-STACK.md)

## Security
- [ ] `pnpm audit --prod` shows no high or critical issues
- [ ] `node scripts/check-licenses.mjs` passes
- [ ] New runtimes in the manifest have HTTPS URL, SHA-256, license and size
- [ ] Webview CSP unchanged or reviewed
- [ ] `vsce ls` shows no `.env`, keys, tests, source maps or `node_modules` in the package

## Legal
- [ ] Name, display name, icon and keywords contain no third-party trademarks
- [ ] README has the "local development only" disclaimer and privacy link
- [ ] THIRD-PARTY-NOTICES.md regenerated

## Listing
- [ ] Version bumped (odd minor = pre-release, even minor = release)
- [ ] CHANGELOG entry written for users, not for developers
- [ ] README GIFs/screenshots match the current UI
- [ ] `repository`, `bugs`, `homepage` point to the real GitHub repo (not a placeholder)

## Manual
- [ ] First-run script in TESTING.md done on Windows (minimum) and one other OS
- [ ] Tested in Cursor or another Open VSX editor

## After publish
- [ ] Install from the Marketplace in a clean profile and smoke-test
- [ ] Update PROGRESS.md (suite) and the extension's docs/PROGRESS.md
- [ ] Watch issues and Q&A for 7 days

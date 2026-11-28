# Contributing

Thanks for helping.

1. Read `docs/ARCHITECTURE.md` and `docs/SECURITY-PLAN.md`.
2. `pnpm install`, then `pnpm check` must pass before you open a PR.
3. Keep PRs small: one feature or fix per PR, with a test.
4. Sign off your commits (`git commit -s`) to confirm you wrote the code and can contribute it under the MIT license (Developer Certificate of Origin).
5. User-visible change? Add a line to that extension's `CHANGELOG.md`.

Be kind and constructive in issues and reviews. Harassment isn't tolerated; maintainers may remove comments or block accounts that break this rule.

## Setup

You need Node 22 or newer. pnpm comes through Corepack; the repo pins its version in `package.json` (`packageManager`).

```sh
corepack enable
pnpm install
pnpm -r typecheck
pnpm -r test
```

Keep the clone out of OneDrive, Dropbox and other synced folders. They lock files during builds and try to upload `node_modules`.

## Daily commands

Run these in the repo root.

| What | Command |
| --- | --- |
| Install everything | `pnpm install` |
| Typecheck all | `pnpm -r typecheck` |
| Unit tests all | `pnpm -r test` |
| Build all | `pnpm -r build` |
| Lint all | `pnpm lint` |
| Work on one extension | `pnpm --filter stackfizz watch` |
| Package one extension (.vsix) | `pnpm --filter stackfizz package` |

To try an extension, open its folder in VS Code and press **F5**. A new Extension Development Host window opens with the extension loaded.

Each extension folder has a `CLAUDE.md` with its rules, for contributors who use Claude Code.

## Releases

Each extension is released on its own, from a tag: `stackfizz@v0.2.0`, or `stackfizz-<name>@v0.2.0` for later extensions. See `docs/PUBLISHING.md`.

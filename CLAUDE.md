# CLAUDE.md (suite root)

This is a pnpm monorepo of VS Code extensions. Each top-level folder named after an extension (`stackfizz`, later `stackfizz-<name>`) is one extension; `shared-api` is a private types package bundled into them.

## Read before working
1. `README.md` for the folder map
2. `docs/ARCHITECTURE.md` for how extensions talk to each other (the Core API is the contract)
3. `docs/SECURITY-PLAN.md`, which is mandatory for any code that spawns processes, downloads files, opens ports or renders webviews
4. The extension's own `CLAUDE.md` and `docs/PLAN.md`

## Hard rules
- TypeScript strict. No `any` without a comment explaining why.
- Never spawn a process through a shell. Use `child_process.spawn(file, args, { shell: false })`, and run only binaries resolved by Core's runtime manager.
- Never download from a host that isn't listed in the runtime manifest. Verify SHA-256 before extracting.
- Bind every server to `127.0.0.1` unless the user turns on LAN access.
- Webviews: strict CSP with a nonce, no remote scripts, styles or fonts, and validate every message with zod.
- No telemetry. No network calls except runtime downloads that the user started.
- Don't change the Core API without bumping `API_VERSION` in `shared-api` and updating `docs/ARCHITECTURE.md`.
- Keep `engines.vscode` at `^1.105.0` (Cursor and Windsurf compatibility) unless docs/TECH-STACK.md is updated.
- Don't put trademarks (WordPress, Docker, Redis, Laravel, Google and others) in extension names or display names. Descriptive use in text is fine.
- Update the extension's `docs/PROGRESS.md` when a task is done, and add a CHANGELOG entry for user-visible changes.

## Commands
- `pnpm install` at the root
- `pnpm --filter <package-name> build | watch | typecheck | test | package`
- `pnpm -r typecheck && pnpm -r test` before saying a task is finished

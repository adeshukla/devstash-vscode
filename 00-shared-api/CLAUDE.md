# CLAUDE.md (00-shared-api)

Types-only package shared by all extensions. Keep it small and dependency-free (no "vscode" import, no npm runtime deps).

- Read `../docs/ARCHITECTURE.md` first.
- Any change to an existing member is a breaking change: bump `API_VERSION`, keep the old shape working in Core for one minor release, and document it.
- Every helper gets a test in `src/index.test.ts`.
- Run `pnpm --filter @devstack/api typecheck` and `pnpm --filter @devstack/api test`.

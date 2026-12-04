# Security plan

These extensions download and run servers on the user's machine. That makes them a high-value target. VS Code is explicit that the extension host has the same permissions as VS Code itself: whatever VS Code can do, an extension can do ([VS Code docs](https://code.visualstudio.com/docs/configure/extensions/extension-runtime-security)). Every rule below is mandatory, and each extension's `docs/SECURITY.md` adds its own threats.

## What we protect
- The user's machine (no code execution beyond what the user asked for)
- Their source code, `.env` secrets and database data
- Their network (no services exposed by accident)
- Our publisher account (a hijacked account can push malware to every user through auto-update)

## Threats and controls

| # | Threat | Control |
| --- | --- | --- |
| T1 | **Malicious repo** puts commands or binary paths in `.stackfizz.json` | Config holds only versions and names, validated by zod. Never execute paths from config. Declare `untrustedWorkspaces: "limited"`: in an untrusted workspace, starting services is disabled |
| T2 | **Command injection** through file names, domains or DB names | `spawn(file, args, { shell: false })` only. Validate names against `^[a-z0-9-]{1,63}$`. No string-built commands |
| T3 | **Tampered download** (compromised mirror, MITM) | HTTPS only, host allowlist, SHA-256 pinned in the shipped manifest, size limit, verify before extract |
| T4 | **Zip-slip / symlink escape** during extraction | Reject entries with `..`, absolute paths or links pointing outside the target. Extract to a temp folder, then rename |
| T5 | **Services exposed on the LAN or café Wi-Fi** | Bind to 127.0.0.1 by default. LAN access is a per-session toggle with a visible warning |
| T6 | **Weak default DB passwords** | Generate random passwords, store them in VS Code `SecretStorage`, never write them to logs |
| T7 | **Webview XSS** (log lines, email HTML, DB data shown in UI) | CSP `default-src 'none'`, scripts only with a nonce, `localResourceRoots` limited to `dist/webview`, no remote resources, render email HTML in a sandboxed iframe without scripts, validate every `postMessage` with zod |
| T8 | **Public tunnel leaks a private app** | Consent before the first tunnel, then the click is the consent; a secret key in every link (random per session, checked by the server) so a guessed tunnel URL gets nothing; the dashboard shows the link with a Stop button while it runs; auto-stop after 60 minutes and when the server stops. Stackfizz's Preview from anywhere follows this (stackfizz/docs/SECURITY.md) |
| T9 | **AI agent prompt injection** (a DB row or email says "drop all tables") | MCP tools are read-only by default; actions need a VS Code confirmation dialog; tool output is labelled as untrusted data; secrets are redacted |
| T10 | **Local CA private key theft** (HTTPS feature) | Name-constrained CA (only `localhost`, `*.localhost`, `*.test`), key file readable only by the user, "Remove local CA" command |
| T11 | **Compromised npm dependency** | Lockfile, `minimumReleaseAge` in pnpm, Dependabot, `pnpm audit` and CodeQL in CI, few dependencies, everything bundled with esbuild |
| T12 | **Publisher account takeover / leaked token** | Trusted Publishing (OIDC, no stored PAT), 2FA everywhere, GitHub environment with required reviewer, never commit `.env` |
| T13 | **Orphan processes keep ports open** | PID files, cleanup on activate, "Stop all" on window close |

## Why the publishing rules matter
Wiz found that more than 100 extensions had leaked their own Marketplace access tokens, which could have let attackers push updates to their users ([The Hacker News](https://thehackernews.com/2025/10/over-100-vs-code-extensions-exposed.html)). Microsoft now blocks extensions that contain verified secrets ([CSO Online](https://www.csoonline.com/article/4074948/threat-actors-are-spreading-malicious-extensions-via-vs-marketplaces-2.html)), and `vsce` has added secret scanning and refuses to package `.env` files ([Microsoft](https://developer.microsoft.com/blog/security-and-trust-in-visual-studio-marketplace/)). We go further and store no publishing token at all.

## Supply chain checklist (CI enforces)
- [ ] `pnpm install --frozen-lockfile` in CI
- [ ] `minimumReleaseAge` set in `pnpm-workspace.yaml` (new package versions wait 1 day)
- [ ] GitHub Actions pinned to full commit SHAs, `permissions:` least privilege per job
- [ ] CodeQL (free for public repos) and Dependabot security updates on
- [ ] `scripts/check-licenses.mjs` passes (only MIT, ISC, BSD, Apache-2.0, 0BSD, BlueOak in bundled deps)
- [ ] SBOM (CycloneDX) attached to each GitHub release

## Privacy
No telemetry, no analytics, no crash reporting. Network traffic happens only when the user downloads a runtime, starts a tunnel, or opens a link. If that ever changes: opt-in only, respect `vscode.env.isTelemetryEnabled`, document it in a public privacy page first.

## Reporting vulnerabilities
See `SECURITY.md` at the root. Acknowledge within 72 hours. Fix critical issues within 7 days. If an extension is compromised, **unpublish** it (reversible). Don't **remove** it, because removal reserves the name permanently ([VS Code docs](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)).

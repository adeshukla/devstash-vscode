# Publishing securely to VS Code Marketplace and Open VSX

Publishing is free on both registries. Publish to **both**: the VS Code Marketplace serves VS Code; Open VSX serves Cursor, Windsurf, VSCodium and others.

## One-time setup

### VS Code Marketplace
1. Sign in at the [publisher management page](https://marketplace.visualstudio.com/manage) with a Microsoft account that has 2FA on.
2. Create the publisher. Planned ID: `devstash` (matches devstash.me). The ID is permanent.
3. Fill in the display name, logo, website (`https://devstash.me`), and support link.
4. Open **Trusted Publishing** → **Create** and enter: repository owner, repository name, workflow file `release.yml`, environment `marketplace` ([VS Code docs](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)).
5. **Don't create a Personal Access Token.** Azure DevOps global PATs are being retired on 1 December 2026, and Trusted Publishing needs none.

### Verified publisher badge (later)
The blue check requires that the publisher has had extensions on the Marketplace for at least 6 months, that the domain is at least 6 months old, and that you verify it with a DNS TXT record; the domain must not be a subdomain, must serve HTTPS and must return 200 to a HEAD request ([VS Code docs](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)). Plan: apply ~6 months after the first release, using devstash.me. Changing the publisher display name later removes the badge.

### Open VSX
1. Sign in at open-vsx.org with GitHub (2FA on), sign the **Publisher Agreement**, create the `devstash` namespace.
2. Create an access token and store it only as a secret in the GitHub environment `openvsx` (required reviewer = you). Rotate it every 90 days.

### GitHub repository
- Public repo, `main` protected: PRs only, CI must pass, signed commits recommended.
- Environments `marketplace` and `openvsx` with **required reviewer** so no release goes out without your click.
- Secret scanning and push protection on.

## Release flow
1. Bump the version in the extension's `package.json` and add a CHANGELOG entry.
2. Run the [release checklist](RELEASE-CHECKLIST.md).
3. Tag: `git tag stackfizz@v0.2.0 && git push --tags`.
4. `release.yml` runs: install → typecheck → test → build → `vsce package` → SBOM → you approve the environment → `vsce publish --oidc` → `ovsx publish`.

The Marketplace's own example uses `permissions: id-token: write` and `npx @vscode/vsce publish --oidc`; the credential lasts 15 minutes and each GitHub OIDC token can be exchanged only once ([VS Code docs](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)).

## Versions and pre-releases
- Use `major.minor.patch` only. The Marketplace doesn't support semver pre-release tags, and a pre-release and a release can't share a version number ([VS Code docs](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)).
- Convention: **odd minor = pre-release** (0.1.x, 0.3.x), **even minor = release** (0.2.x, 0.4.x). Publish pre-releases with `--pre-release`.

## Platform-specific packages
We download runtimes at install time, so one universal VSIX works everywhere. If a native module is ever needed, publish per-platform VSIX files with `--target` (`win32-x64`, `darwin-arm64`, `linux-x64` and others) plus a universal fallback.

## Names: be careful
- Extension `name` and `displayName` must be unique on the Marketplace.
- **Removing** an extension reserves its name forever, even for you. **Unpublishing** is reversible ([VS Code docs](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)). Use unpublish in emergencies.

## Listing quality
- Icon: 128×128 PNG, original artwork (no VS Code logo, no third-party logos)
- README: what it does in one line, a GIF per main feature, requirements, privacy line, disclaimer, links
- `categories`, up to ~10 relevant `keywords`, `repository`, `bugs`, `homepage`, `license`, `galleryBanner`
- Images in the README must be HTTPS; badges only from providers `vsce` accepts
- First install shows VS Code's "trust this publisher?" dialog for third-party publishers ([VS Code docs](https://code.visualstudio.com/docs/configure/extensions/extension-marketplace.md)). A clear README and a link to the GitHub repo help users say yes.

## After publishing
- Watch the Marketplace "Q & A" and GitHub issues daily for the first week
- The Marketplace scans every package for malware and signs all extensions on publish ([Microsoft](https://devblogs.microsoft.com/?p=19330)); if a scan flags you, unpublish, investigate, and contact Marketplace support

# Stackfizz Theme: publish kit

Everything needed to publish **0.1.1 (pre-release)** to the VS Code Marketplace and Open VSX. Suite-wide rules: `../../docs/PUBLISHING.md`.

## 1. Ready?

| Check | State |
| --- | --- |
| Lint, typecheck, unit tests (1421), build | Pass |
| Integration tests on Windows, macOS, Linux (CI on PR #3) | Pass |
| `pnpm audit --prod`, licence check | Pass |
| VSIX holds only runtime files (`vsce ls`) | Pass |
| Icon 128×128 PNG, original | `media/stackfizz-theme-icon.png` |
| README with screenshots | Yes (`media/readme/`, linked by tag URL) |
| CHANGELOG entry | 0.1.1 |
| Manual check: a font install shows after a full VS Code restart | **You** |
| Tested in Cursor or another Open VSX editor | **You** (recommended) |
| Publisher accounts + GitHub environments (below) | **You** |

## 2. What the listing shows (all from `package.json`, nothing to type)

| Field | Value |
| --- | --- |
| Extension ID | `devstash.stackfizz-theme` |
| Display name | Stackfizz Theme |
| Short description | A calm, modern Night and Day theme with 25 presets (glass, aurora, bento, warm, retro, colour-blind safe, high contrast) that you tune without editing JSON: your own colours, depth, glow and tint, with a built-in contrast check. (`package.nls.json`, translated into 7 languages) |
| Category | Themes |
| Tags | theme, dark theme, light theme, glassmorphism, neumorphism, color blind, high contrast, customize, accessibility |
| Icon | `media/stackfizz-theme-icon.png` |
| Banner | `#121826`, dark |
| Links | Homepage https://devstash.me · Repository github.com/adeshukla/devstash-vscode · Issues …/issues |
| Licence / price | MIT · Free |
| Pre-release | Yes (odd minor; `release.yml` passes `--pre-release`) |
| Details page | `README.md` |
| Changelog tab | `CHANGELOG.md` |

## 3. Publisher profile (one-time, Marketplace)

At https://marketplace.visualstudio.com/manage (Microsoft account with 2FA):

| Field | What to enter |
| --- | --- |
| Publisher ID | `devstash` (permanent; must match `package.json`) |
| Display name | DevStash |
| Description | Free, local-first developer tools for VS Code: themes, a local dev dashboard and code utilities. No telemetry. |
| Website | https://devstash.me |
| Support / source | https://github.com/adeshukla/devstash-vscode/issues |
| Logo | Optional. Use your DevStash brand mark if you have one (square PNG). Don't reuse an extension's icon, so each extension stays recognisable |

Then **Trusted Publishing → Create**:

| Field | Value |
| --- | --- |
| Repository owner | `adeshukla` |
| Repository name | `devstash-vscode` |
| Workflow file | `release.yml` |
| Environment | `marketplace` |

No Personal Access Token is needed for the Marketplace.

## 4. Open VSX (one-time)

1. Sign in at https://open-vsx.org with GitHub (2FA on) and sign the Publisher Agreement.
2. Create the namespace `devstash`.
3. Create an access token, and save it **only** as the secret `OVSX_PAT` in the GitHub environment `openvsx`.

## 5. GitHub environments (one-time, do this first)

In **github.com/adeshukla/devstash-vscode → Settings → Environments**, for both `marketplace` and `openvsx`:
- **Required reviewers:** add yourself. Right now nothing stops a tag from publishing straight away (the 0.1.0 run went past these steps without waiting).
- **Deployment branches and tags:** allow only tags matching `stackfizz*@v*`.

## 6. Publish 0.1.1

1. Merge PR #3 (or keep releasing from the `stackfizz-theme` branch; the tag decides what ships).
2. Tag the commit that has version 0.1.1 and push the tag:
   ```
   git tag -a stackfizz-theme@v0.1.1 <commit> -m "Stackfizz Theme 0.1.1 (pre-release)"
   git push origin refs/tags/stackfizz-theme@v0.1.1
   ```
   The README images load from this tag, so it must be pushed for them to show.
3. The **Release** workflow tests, packages a pre-release VSIX, then waits. Approve `marketplace` and `openvsx` in the run page.
4. The 0.1.0 tag stays unpublished (its README still said "in development"); you can delete it once 0.1.1 is out.

## 7. After publishing

- Install from the Marketplace in a clean profile; open the side panel; pick a few presets; install a font, restart, confirm.
- Same in Cursor (Open VSX).
- Tick the boxes in `docs/PROGRESS.md` and add a row to its release history; update `../../PROGRESS.md`.
- Watch Marketplace Q&A and GitHub issues daily for a week.

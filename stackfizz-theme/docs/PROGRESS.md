# Stackfizz Theme: progress

| Field | Value |
| --- | --- |
| Status | v0.1 code done; manual editor check open |
| Current version | 0.2.1 on Open VSX (2026-12-10); Marketplace still 0.2.0 (Trusted Publishing for `devstash` not set up: OIDC exchange 401) |
| Working on | v0.2: first release (themes, editor, fonts) |
| Blocked by | – |
| Last updated | 2026-12-10 |

## Scaffold (done)
- [x] Folder, package.json, build (esbuild), tests (Vitest), launch config
- [x] Docs: PLAN, PHASES, PROGRESS, TECH, INTEGRATION, SECURITY

## v0.1 tasks
- [x] Stackfizz Night + Day: original palette, 202 workbench colours, 16 TextMate rules (PHP, TS/JS, CSS, HTML, JSON, Markdown, Python), semantic highlighting (falls back to the TextMate rules, so looks colour it too)
- [x] Theme files generated from `src/lib/palette.ts` (`pnpm build:themes`); `palette.test.ts` fails if they drift
- [x] Customize panel: plain TypeScript, CSP with nonce, no remote content, zod-validated messages (strict objects), `--vscode-*` styles only
- [x] 18 presets in 5 groups (Modern, Calm, Warm, Focused, Accessible), each Night + Day; accent (preset's own or 8 presets); **your colours** for 9 roles with a colour picker, per Night/Day, kept across preset switches; **effects** Depth / Glow / Tint / See-through (0–100, each preset has defaults); contrast; current line; italic/bold; bracket pairs; Follow the OS
- [x] Live apply, scoped to `[Stackfizz Night]` / `[Stackfizz Day]`, user settings only; only differences from the shipped theme are written (default choices write nothing)
- [x] Cancel restores the snapshot; Reset removes only our keys; closing the panel keeps changes
- [x] Contrast guard with **Fix** for colours you pick (nearest passing shade, same hue and saturation); generated colours always pass; your selection colour is capped so selected text stays readable
- [x] Export / Import (64 KB cap, unknown keys ignored, a bad known value rejects the file and names the key)
- [x] 8 languages like the other extensions; `i18n.test.ts` keeps them complete. Machine-quality until reviewed
- [x] Tests: 1049 unit (incl. 864 preset × contrast × effect-extreme combos × Night/Day, every accent on every preset, High Ink at 7:1, your colours kept exactly, Fix), 3 integration in VS Code 1.105 (no startup activation, activation 13.6 ms, both themes load, opening the panel writes nothing)
- [x] 2026-11-30: six more presets (Iridescent, Midnight Gold, Graphite, Matcha, Velvet, Dune) + **From your colour** (tonal palette from one seed, per Night/Day); 25 in total, picked from a demo
- [x] 2026-11-30: **Text & fonts** (`src/lib/text.ts`): font (installed check in the panel via canvas measurement), size, line height, letter spacing, weight, ligatures, tab size + fixed tabs, cursor style/width, terminal font; 4 profiles; only changed keys are written, originals remembered for Reset; Cancel snapshot covers them
- [x] 2026-11-30: everything moved into an activity bar side view (`devstack.theme.view`); the Customize command focuses it; activation still only on use (activation 15.7 ms)
- [x] Tests now: 1420 unit (adds 12 seed colours × contrast × effects × Night/Day for From your colour, text settings write/restore/Cancel, new validation, font catalog pins and install plans), 3 integration; VSIX 85.6 KB
- [x] 2026-11-30: one-click install of the six OFL fonts (`fontCatalog.ts` pinned: google/fonts @ 5026800, githubnext/monaspace @ v1.400; `fontInstall.ts` plan + checks; `vscode/fontInstaller.ts`): ask → download all → verify size + SHA-256 → write → register (reg.exe HKCU / fc-cache) → select the font; 22 unit tests
- [x] 2026-11-30: release prep for **0.1.0** (pre-release): version bump, 128×128 icon (`media/stackfizz-theme-icon.png`, original artwork), CHANGELOG heading, `pnpm audit --prod` clean, licences OK, `vsce ls` shows only runtime files, `vsce package --pre-release` (28 files, 89.9 KB), clean-profile install, 4 integration tests (adds: activity bar view opens)
- [x] 2026-11-30, from the user's test: (1) panel too long → presets in category tabs (keyboard arrows work), every other section collapsible with its current value in the header, open state remembered; (2) category names hard to see → they're now tab buttons; (3) an installed font still said "not installed" → the panel now also checks the user font folder (`onDisk`), shows "installed, restart VS Code", and the message says a full restart is needed (verified: JetBrains Mono's files + HKCU entries were correct; a freshly started Chromium detects it)
- [x] 2026-12-01: 0.1.1 listing: README screenshots generated from the real palette and panel script (`media/readme/`, kept out of the VSIX), pre-release note, preset count 25 in all 8 descriptions, publish kit in `docs/PUBLISH.md`; CI green on Windows, macOS, Linux (PR #3)
- [x] 2026-12-02, from the user's review ("not modern, weak colour combinations, poor separation, want deeper control, simple panel"): presets rebuilt as 13 hand-designed Night+Day palettes in four families (Neon, Clean, Pastel, Contrast) + From your colour, picked from a demo after two rejected rounds; **Make it yours** (every syntax colour with bold/italic, every window colour, per Night/Day, live mini preview that lights up what a row changes, readability check + Fix); **Save as my theme** (Yours tab, delete with confirmation); **Night | Day** switch at the top of the panel; removed effect sliders, contrast levels, accent presets and the old "Your colours" section; stored choices migrate field by field (text & fonts survive). 283 unit tests (fewer combinations, same checks); README rewritten with new images
- [x] 2026-12-02: first **release** is 0.2.0, not a pre-release (user's call): even minor per the suite rule; title "Stackfizz Theme: Neon, Pastel & Custom Colors", new short description in 8 languages, README opening rewritten, images load from the `stackfizz-theme@v0.2.0` tag. 0.1.x was never published
- [x] 2026-12-10: **0.2.1 published on Open VSX** (tag `stackfizz-theme@v0.2.1`, run 48524646614): README links devstash.me/extensions/theme. The Marketplace job failed (OIDC 401), so the Marketplace keeps 0.2.0 until Trusted Publishing is set up and the job is re-run. The `openvsx`/`marketplace` environments had no required reviewers, so both jobs ran without approval
- [ ] Before publishing: manual test on a second machine (user doing it), README screenshots, test in Cursor/Open VSX editor, Marketplace publisher + Trusted Publishing set up, commit + tag `stackfizz-theme@v0.1.0`
- [ ] **Manual check of font install** on Windows (then macOS, Linux): install a font, restart VS Code, confirm it's used; confirm the HKCU entry and the licence file
- [x] Panel UI exercised in a browser harness with the real panel script (2026-11-30): preset switch applies its effects, colour picker → warning → Fix, ↺ back to preset, colours kept across presets, slider messages
- [x] VSIX builds (62.5 KB, 26 files) and installs (`code --install-extension` into a clean VS Code 1.105 profile)
- [ ] **Manual check** (F5 or the VSIX) in a PHP, TS, CSS and Markdown file, each preset in Night and Day (especially Bento, Neo-brutal and High Ink); your colours and the sliders; then Cancel, Reset, Export/Import, Follow the OS. Write what you saw below
- [ ] README screenshots
- [ ] Integration tests on macOS and Linux (CI runs them on the next push)
- [ ] Native-speaker review of the 7 translations

### Manual check log
_Not done yet._

## Decision log
| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-25 | Scaffold created | Start of project |
| 2026-11-29 | Restored from `05b372f^` as `stackfizz-theme`; display name **Stackfizz Theme**, ID `devstash.stackfizz-theme`; themes **Stackfizz Night** / **Stackfizz Day** | Folder naming rule; command IDs stay `devstack.theme.*` (suite decision log, 2026-11-27) |
| 2026-11-29 | No `extensionDependencies`; `extensionKind ["ui"]`; activates only on its commands | Works alone; themes belong on the UI side in remote windows |
| 2026-11-29 | Looks are **Glass, Soft, Clay, Paper**, chosen from a demo of all four | User picked all four. Real glass (blur), gradients and rounded panels need CSS injection, which is ruled out; the looks use see-through colours, borders and widget shadows only |
| 2026-11-29 | One palette module makes both the theme files and the customizations | They can't drift; Reset knows every key we might write |
| 2026-11-29 | Write only differences from the shipped theme | Default choices write nothing; user settings stay small |
| 2026-11-29 | Generated colours are moved until they pass 4.5:1 on the editor, side bar, title bar and current-line backgrounds (and the editor text on the selection) | Every look × contrast × tone combination passes without hand-tuning each one |
| 2026-11-29 | Line numbers, disabled text and the cursor are checked at 3:1 (WCAG 1.4.11), all other text at 4.5:1 | They are decoration or UI components, not body text |
| 2026-11-29 | Custom accent and cursor colours are set per Night/Day | One colour can't read well on both a dark and a light background |
| 2026-11-29 | Follow the OS off removes `window.autoDetectColorScheme` and leaves the preferred themes | They do nothing while switching is off; Cancel still restores all three |
| 2026-11-29 | An empty `{}` left after Reset is removed | VS Code treats a missing setting and `{}` the same; we can't tell whose `{}` it was |
| 2026-11-30 | 18 presets in 5 groups, chosen from a demo | User asked for presets that cover almost all developers: trends (glass, aurora, bento, brutal), calm, warm/low-blue, retro, colour-blind safe, high contrast. All palettes original |
| 2026-11-30 | One effect engine (Depth, Glow, Tint, See-through) for every preset | Any preset can be tuned with four sliders instead of per-preset options |
| 2026-11-30 | Removed tone, selection strength, borders on/off and the separate custom accent/cursor | Replaced by presets (tone), See-through (selection), Glow 0 (borders off) and Your colours (accent, cursor); fewer overlapping controls |
| 2026-11-30 | Your colours are used exactly as picked; only the contrast check warns (with Fix) | Respect the user's choice; the generated colours around them are still moved to pass |
| 2026-11-30 | High Ink holds every generated text colour to 7:1 (`minText`) | It promises maximum contrast; its error red was 5.7:1 before |
| 2026-11-30 | Bento in VS Code is 1px frames in the window's darkest colour, not gaps | Themes can't add space between parts; the demo's 6px gaps overstated it (README says so) |
| 2026-11-30 | Text & fonts write ordinary editor settings, only the ones you change, and remember the previous value | User asked for font, spacing and tab control; Reset must put back exactly what was there, including "not set" |
| 2026-11-30 | Side view in the activity bar instead of an editor panel | User wanted one-click access; a contributed view is visible without activating the extension, so the "no activation at startup" rule still holds |
| 2026-11-30 | One-click font install, user chose it over "link to the download page" | Nobody should have to hunt for free fonts; done under SECURITY-PLAN T2/T3 |
| 2026-11-30 | Fonts come as individual TTF files from google/fonts (and githubnext/monaspace) at a pinned commit, not release zips | One host, small files (≤ 1.6 MB each, ≤ 2.4 MB per font), variable fonts cover every weight, no zip extraction (removes T4); the release zips were up to 150 MB |
| 2026-11-30 | Exception: Stackfizz Theme may run `System32\reg.exe` (HKCU) and `/usr/bin/fc-cache` | A per-user font on Windows only loads once registered in HKCU; the user approved this, tightly limited (absolute paths, shell: false, fixed args) |
| 2026-11-30 | New fonts need a full VS Code restart, not Reload Window | Chromium reads the system font list when the app starts; confirmed on Windows 11 |
| 2026-12-02 | 13 hand-designed palettes instead of 25 generated ones | User found the generated presets not modern and the areas poorly separated; hand-picked colours per preset, one surface rule for dark presets, contrast-checked |
| 2026-12-02 | Make it yours replaces effect sliders, contrast levels and accent presets | User wanted deeper control but a simpler panel: one editor for every role is both; the old controls overlapped it |
| 2026-12-02 | Saved themes live in `globalState`, not settings; Reset keeps them | They're the user's creations, not settings we changed |
| 2026-11-29 | Cursor style, line height and the "dim code outside the selection" idea stay out of v0.1 | Not theme colours (editor settings or decorations); writing them would go beyond our scoped keys |

## Release history
| Version | Date | Channel | Notes |
| --- | --- | --- | --- |

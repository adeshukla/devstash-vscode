# DevStack Theme + Fonts: plan

**One line:** Calm, high-contrast dark and light themes for VS Code, plus one-click setup of open-license coding fonts.

## Who it's for
Everyone who wants a comfortable, readable editor.

## The problem
Many themes look good in screenshots but fail contrast checks; installing coding fonts takes several manual steps.

## What we promise the user
Two themes that pass WCAG AA contrast, and a font picker that downloads, installs and sets a coding font with your OK.

## Needs
Nothing (works on its own). Suite phase: 5 (demand-driven).

## Features
| Feature | What the user gets | Version |
| --- | --- | --- |
| **Night theme** | Dark, low-glare, AA contrast for every token colour | 0.1 |
| **Day theme** | Light, warm background, AA contrast | 0.1 |
| **Contrast test in CI** | Fails the build if a colour drops below 4.5:1 | 0.1 |
| **Font picker** | JetBrains Mono, Fira Code, Geist Mono from official releases | 0.2 |
| **Undo** | Restores previous font settings | 0.2 |
| **High-contrast variants** | For low-vision users | 0.3 |
| **Devanagari-friendly fallback** | Noto Sans Devanagari for Hindi comments | 0.3 |

## Not in scope
- Icon packs with third-party logos
- Copying other themes' palettes

## How we'll know it works
- Installs
- Theme ratings

## UX notes
- Follow `../docs/UX-GUIDELINES.md`: one primary action per section, plain-language errors with a fix button, theme colours only.
- Every command is in the Command Palette under the **DevStack** category.
- Every OS-level change is explained, asked for and undoable.

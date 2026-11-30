import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { AA, UI, alpha, contrastRatio, nearestPassing, over, textOn } from "./contrast";
import { ACCENT_IDS, CONTRASTS, LOOK_IDS, VARIANTS, buildTheme, lookDefaults, type Choices } from "./palette";

const themesDir = join(__dirname, "..", "..", "themes");

describe("contrastRatio", () => {
  it("matches known values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });

  it("paints a see-through colour on the background first", () => {
    expect(over("#ffffff80", "#000000")).toBe("#808080");
    expect(contrastRatio(alpha("#ffffff", 0), "#123456")).toBeCloseTo(1, 5);
  });

  it("textOn always reaches 4.5:1", () => {
    for (const c of ["#777777", "#ff0000", "#00ff00", "#0000ff", "#7aa8ff", "#f0c419"]) expect(contrastRatio(textOn(c), c)).toBeGreaterThanOrEqual(AA);
  });
});

describe("nearestPassing (the Fix button)", () => {
  it("leaves a passing colour alone", () => {
    expect(nearestPassing("#ffffff", ["#000000"], AA)).toBe("#ffffff");
  });

  it("moves a failing colour just far enough", () => {
    const fixed = nearestPassing("#3a3a8a", ["#121826"], AA);
    expect(contrastRatio(fixed, "#121826")).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(fixed, "#121826")).toBeLessThan(AA + 0.3);
  });

  it("works against several backgrounds at once", () => {
    const fixed = nearestPassing("#888888", ["#121826", "#0d121e"], AA);
    for (const bg of ["#121826", "#0d121e"]) expect(contrastRatio(fixed, bg)).toBeGreaterThanOrEqual(AA);
  });
});

/** Text colour → the backgrounds it is drawn on. */
function checks(colors: Record<string, string>): Array<[string, string, string, number]> {
  const B = colors["editor.background"]!;
  const S = colors["sideBar.background"]!;
  const D = colors["activityBar.background"]!;
  const pairs: Array<[string, string, string, number]> = [];
  const add = (fgKey: string, bgs: string[], min = AA) => {
    for (const bg of bgs) pairs.push([fgKey, colors[fgKey]!, bg, min]);
  };
  add("editor.foreground", [B, over(colors["editor.selectionBackground"]!, B), over(colors["editor.lineHighlightBackground"]!, B), over(colors["editor.inactiveSelectionBackground"]!, B)]);
  add("foreground", [B, S, D]);
  add("descriptionForeground", [B, S, D]);
  add("sideBar.foreground", [S]);
  add("tab.activeForeground", [colors["tab.activeBackground"]!]);
  add("tab.inactiveForeground", [colors["tab.inactiveBackground"]!]);
  add("textLink.foreground", [B, S]);
  add("list.highlightForeground", [S]);
  add("errorForeground", [B, S]);
  add("editorLineNumber.activeForeground", [B]);
  add("editorLineNumber.foreground", [B], UI);
  add("editorCursor.foreground", [B], UI);
  add("button.foreground", [colors["button.background"]!]);
  add("badge.foreground", [colors["badge.background"]!]);
  add("statusBar.foreground", [colors["statusBar.background"]!]);
  add("titleBar.activeForeground", [colors["titleBar.activeBackground"]!]);
  add("input.foreground", [colors["input.background"]!]);
  add("input.placeholderForeground", [colors["input.background"]!]);
  add("editorWidget.foreground", [colors["editorWidget.background"]!]);
  add("menu.foreground", [colors["menu.background"]!]);
  add("terminal.foreground", [colors["terminal.background"]!]);
  for (const c of ["Red", "Green", "Yellow", "Blue", "Magenta", "Cyan", "BrightWhite"]) add(`terminal.ansi${c}`, [colors["terminal.background"]!]);
  return pairs;
}

function tokenChecks(theme: { colors: Record<string, string>; rules: Array<{ name: string; settings: { foreground?: string } }> }) {
  const B = theme.colors["editor.background"]!;
  const lh = over(theme.colors["editor.lineHighlightBackground"]!, B);
  return theme.rules.filter((r) => r.settings.foreground).flatMap((r) => [[r.name, r.settings.foreground!, B] as const, [`${r.name} on current line`, r.settings.foreground!, lh] as const]);
}

describe("shipped theme files meet WCAG AA", () => {
  for (const file of readdirSync(themesDir).filter((f) => f.endsWith(".json"))) {
    const theme = JSON.parse(readFileSync(join(themesDir, file), "utf8"));
    it.each(checks(theme.colors))(`${file}: %s on %s`, (_k, fg, bg, min) => {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(min);
    });
    it.each(tokenChecks({ colors: theme.colors, rules: theme.tokenColors }))(`${file}: %s`, (_n, fg, bg) => {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(AA);
    });
  }
});

describe("every preset × contrast × effect extremes × Night/Day meets WCAG AA", () => {
  const combos: Array<[string, Choices]> = [];
  const ends = [0, 100];
  for (const look of LOOK_IDS)
    for (const contrast of CONTRASTS)
      for (const depth of ends)
        for (const glow of ends)
          for (const tint of ends)
            for (const clear of ends)
              combos.push([`${look}/${contrast}/d${depth}g${glow}t${tint}c${clear}`, { ...lookDefaults(look), contrast, lineHighlight: "both", effects: { depth, glow, tint, clear } }]);

  it.each(combos)("%s", (_name, choices) => {
    const failures: string[] = [];
    for (const variant of VARIANTS) {
      const theme = buildTheme(choices, variant);
      for (const [k, fg, bg, min] of checks(theme.colors)) {
        const r = contrastRatio(fg, bg);
        if (r < min) failures.push(`${variant} ${k} ${fg} on ${bg}: ${r.toFixed(2)}`);
      }
      for (const [n, fg, bg] of tokenChecks(theme)) {
        const r = contrastRatio(fg, bg);
        if (r < AA) failures.push(`${variant} ${n} ${fg} on ${bg}: ${r.toFixed(2)}`);
      }
    }
    expect(failures).toEqual([]);
  });

  const SEEDS = ["#4f8cff", "#ff3b3b", "#22c55e", "#eab308", "#a855f7", "#ec4899", "#14b8a6", "#f97316", "#64748b", "#000000", "#ffffff", "#7a5c3a"];
  it.each(SEEDS)("'From your colour' with %s passes at every contrast and effect extreme", (seed) => {
    const failures: string[] = [];
    for (const contrast of CONTRASTS)
      for (const depth of [0, 100])
        for (const clear of [0, 100])
          for (const variant of VARIANTS) {
            const choices: Choices = { ...lookDefaults("tonal"), seed: { night: seed, day: seed }, contrast, lineHighlight: "both", effects: { depth, glow: 50, tint: 100, clear } };
            const theme = buildTheme(choices, variant);
            for (const [k, fg, bg, min] of checks(theme.colors)) if (contrastRatio(fg, bg) < min) failures.push(`${contrast} ${variant} ${k}`);
            for (const [n, fg, bg] of tokenChecks(theme)) if (contrastRatio(fg, bg) < AA) failures.push(`${contrast} ${variant} ${n}`);
          }
    expect(failures).toEqual([]);
  });

  it.each(ACCENT_IDS)("accent %s reads on every preset", (accent) => {
    for (const look of LOOK_IDS)
      for (const variant of VARIANTS) {
        const { colors } = buildTheme({ ...lookDefaults(look), accent }, variant);
        expect(contrastRatio(colors["textLink.foreground"]!, colors["sideBar.background"]!)).toBeGreaterThanOrEqual(AA);
        expect(contrastRatio(colors["textLink.foreground"]!, colors["editor.background"]!)).toBeGreaterThanOrEqual(AA);
      }
  });

  it.each(VARIANTS)("High Ink keeps every text colour at 7:1 or more (%s)", (variant) => {
    const theme = buildTheme(lookDefaults("ink"), variant);
    const bg = theme.colors["editor.background"]!;
    for (const k of ["editor.foreground", "descriptionForeground", "textLink.foreground"]) expect(contrastRatio(theme.colors[k]!, bg), k).toBeGreaterThanOrEqual(7);
    for (const r of theme.rules) if (r.settings.foreground) expect(contrastRatio(r.settings.foreground, bg), r.name).toBeGreaterThanOrEqual(7);
  });
});

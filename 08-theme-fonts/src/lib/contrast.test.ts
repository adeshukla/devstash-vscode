import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { contrastRatio } from "./contrast";

const themesDir = join(__dirname, "..", "..", "themes");

describe("contrastRatio", () => {
  it("matches known values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });
});

describe("themes meet WCAG AA (4.5:1)", () => {
  for (const file of readdirSync(themesDir).filter((f) => f.endsWith(".json"))) {
    const theme = JSON.parse(readFileSync(join(themesDir, file), "utf8"));
    const bg: string = theme.colors["editor.background"];
    const colours: Array<[string, string]> = [["editor.foreground", theme.colors["editor.foreground"]]];
    for (const rule of theme.tokenColors) {
      if (rule.settings?.foreground) colours.push([String(rule.name ?? rule.scope), rule.settings.foreground]);
    }
    it.each(colours)(`${file}: %s`, (_name, colour) => {
      expect(contrastRatio(colour, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }
});

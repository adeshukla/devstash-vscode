import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contrastRatio } from "./contrast";
import { CONTRASTS, DEFAULTS, GROUPS, LOOK_IDS, LOOKS, VARIANTS, applyPreset, buildTheme, check, lookDefaults, themeFile, type Choices } from "./palette";

const withColours = (night: Choices["colours"]["night"], day: Choices["colours"]["day"] = {}): Choices => ({ ...DEFAULTS, colours: { night, day } });

describe("theme files", () => {
  it.each(VARIANTS)("themes/stackfizz-%s is what palette.ts makes (run pnpm build:themes)", (variant) => {
    const onDisk = JSON.parse(readFileSync(join(__dirname, "../../themes", `stackfizz-${variant}-color-theme.json`), "utf8"));
    expect(onDisk).toEqual(themeFile(variant));
  });
});

describe("presets", () => {
  it("has 25 presets, each in exactly one group", () => {
    expect(LOOK_IDS).toHaveLength(25);
    expect(new Set(LOOK_IDS).size).toBe(25);
    expect(Object.keys(LOOKS).sort()).toEqual([...LOOK_IDS].sort());
    expect(GROUPS.map(([g]) => g)).toEqual(["modern", "calm", "warm", "focused", "accessible", "yours"]);
  });

  it("are all different", () => {
    const backgrounds = LOOK_IDS.map((id) => `${LOOKS[id].night.bg}/${LOOKS[id].day.bg}`);
    expect(new Set(backgrounds).size).toBe(25);
  });

  it("'From your colour' follows the seed, per Night/Day", () => {
    const a = buildTheme({ ...lookDefaults("tonal"), seed: { night: "#e0453a", day: "#22c55e" } }, "night").colors["editor.background"]!;
    const b = buildTheme({ ...lookDefaults("tonal"), seed: { night: "#3a6be0", day: "#22c55e" } }, "night").colors["editor.background"]!;
    expect(a).not.toBe(b);
    const [r, , bl] = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)) as [number, number, number];
    expect(r).toBeGreaterThan(bl); // a red seed gives a reddish background
  });

  it("switching preset keeps your colours, contrast and italics, and takes its effects", () => {
    const mine: Choices = { ...withColours({ kw: "#ff00ff" }), contrast: "high", italicKeywords: true, effects: { depth: 5, glow: 5, tint: 5, clear: 5 } };
    const next = applyPreset(mine, "aurora");
    expect(next.look).toBe("aurora");
    expect(next.colours.night.kw).toBe("#ff00ff");
    expect(next.contrast).toBe("high");
    expect(next.italicKeywords).toBe(true);
    expect(next.effects).toEqual(LOOKS.aurora.effects);
  });
});

describe("buildTheme", () => {
  const keys = Object.keys(buildTheme(DEFAULTS, "night").colors).sort();

  it("always produces the same colour keys, so Reset knows every key we may write", () => {
    for (const look of LOOK_IDS)
      for (const contrast of CONTRASTS)
        for (const v of VARIANTS) expect(Object.keys(buildTheme({ ...lookDefaults(look), contrast }, v).colors).sort()).toEqual(keys);
  });

  it("only outputs #rrggbb or #rrggbbaa", () => {
    for (const look of LOOK_IDS)
      for (const v of VARIANTS) for (const c of Object.values(buildTheme(lookDefaults(look), v).colors)) expect(c).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
  });

  it("uses your colours exactly as you picked them, per Night/Day", () => {
    const choices = withColours({ bg: "#202020", fg: "#fafafa", kw: "#ff79c6", cursor: "#00ff88", accent: "#ffaa00" }, { comment: "#555555" });
    const night = buildTheme(choices, "night");
    expect(night.colors["editor.background"]).toBe("#202020");
    expect(night.colors["editor.foreground"]).toBe("#fafafa");
    expect(night.colors["editorCursor.foreground"]).toBe("#00ff88");
    expect(night.colors["textLink.foreground"]).toBe("#ffaa00");
    expect(night.rules.find((r) => r.name === "Stackfizz Keyword")!.settings.foreground).toBe("#ff79c6");
    expect(buildTheme(choices, "day").rules.find((r) => r.name === "Stackfizz Comment")!.settings.foreground).toBe("#555555");
    expect(night.roles.kw).toBe("#ff79c6");
  });

  it("keeps generated text readable on your background", () => {
    const { colors, rules } = buildTheme(withColours({ bg: "#3a2a50" }), "night");
    for (const r of rules) if (r.settings.foreground) expect(contrastRatio(r.settings.foreground, "#3a2a50"), r.name).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors["editor.foreground"]!, "#3a2a50")).toBeGreaterThanOrEqual(4.5);
  });

  it("caps your selection colour so selected text stays readable", () => {
    const { colors } = buildTheme({ ...withColours({ sel: "#ffffff" }), effects: { ...DEFAULTS.effects, clear: 100 } }, "night");
    const sel = colors["editor.selectionBackground"]!;
    const a = parseInt(sel.slice(7, 9), 16) / 255;
    const shown = "#" + [1, 3, 5].map((i) => Math.round(255 * a + parseInt(colors["editor.background"]!.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, "0")).join("");
    expect(contrastRatio(colors["editor.foreground"]!, shown)).toBeGreaterThanOrEqual(4.5);
  });

  it("Glow 0 hides the hairline borders; Depth 0 removes widget shadows' extra weight", () => {
    const flat = buildTheme({ ...DEFAULTS, effects: { depth: 0, glow: 0, tint: 0, clear: 50 } }, "night").colors;
    const deep = buildTheme({ ...DEFAULTS, effects: { depth: 100, glow: 100, tint: 0, clear: 50 } }, "night").colors;
    expect(flat["sideBar.border"]).toBe("#00000000");
    expect(deep["sideBar.border"]).not.toBe("#00000000");
    expect(parseInt(deep["widget.shadow"]!.slice(7), 16)).toBeGreaterThan(parseInt(flat["widget.shadow"]!.slice(7), 16));
  });

  it("turns the current-line highlight off with see-through colours", () => {
    const { colors } = buildTheme({ ...DEFAULTS, lineHighlight: "off" }, "night");
    expect(colors["editor.lineHighlightBackground"]).toBe("#00000000");
    expect(colors["editor.lineHighlightBorder"]).toBe("#00000000");
  });

  it("applies the text-style toggles", () => {
    const { rules } = buildTheme({ ...DEFAULTS, italicComments: false, italicKeywords: true, boldKeywords: true }, "night");
    expect(rules.find((r) => r.name === "Stackfizz Comment")!.settings.fontStyle).toBe("");
    expect(rules.find((r) => r.name === "Stackfizz Keyword")!.settings.fontStyle).toBe("italic bold");
  });
});

describe("check (contrast guard for your colours)", () => {
  it("is quiet for presets", () => {
    for (const look of LOOK_IDS) expect(check(lookDefaults(look))).toEqual([]);
  });

  it("flags a colour below 4.5:1 and offers a passing shade", () => {
    const w = check(withColours({ comment: "#303848" }));
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ role: "comment", variant: "night", min: 4.5 });
    expect(w[0]!.ratio).toBeLessThan(4.5);
    expect(check(withColours({ comment: w[0]!.fix }))).toEqual([]);
  });

  it("checks the cursor at 3:1 and in the right variant", () => {
    const w = check(withColours({}, { cursor: "#eeeeee" }));
    expect(w.map((x) => [x.role, x.variant, x.min])).toEqual([["cursor", "day", 3]]);
  });

  it("flags your text on your background", () => {
    expect(check(withColours({ bg: "#808080", fg: "#909090" })).map((x) => x.role)).toEqual(["fg"]);
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contrastRatio } from "./contrast";
import { DEFAULTS, GROUPS, LOOK_IDS, LOOKS, MAX_SAVED, ROLES, SYNTAX, VARIANTS, applyPreset, applySaved, buildTheme, check, lookDefaults, saveTheme, themeFile, type Choices } from "./palette";

const withColours = (night: Choices["colours"]["night"], day: Choices["colours"]["day"] = {}): Choices => ({ ...DEFAULTS, colours: { night, day } });

describe("theme files", () => {
  it.each(VARIANTS)("themes/stackfizz-%s is what palette.ts makes (run pnpm build:themes)", (variant) => {
    const onDisk = JSON.parse(readFileSync(join(__dirname, "../../themes", `stackfizz-${variant}-color-theme.json`), "utf8"));
    expect(onDisk).toEqual(themeFile(variant));
  });
});

describe("presets", () => {
  it("has 13 presets in four families, plus From your colour", () => {
    expect(GROUPS.map(([g]) => g)).toEqual(["neon", "clean", "pastel", "contrast", "yours"]);
    expect(LOOK_IDS).toHaveLength(14);
    expect(new Set(LOOK_IDS).size).toBe(14);
    expect(Object.keys(LOOKS).sort()).toEqual([...LOOK_IDS].sort());
  });

  it("every preset has a distinct Night and Day", () => {
    const night = LOOK_IDS.map((id) => buildTheme(lookDefaults(id), "night").colors["editor.background"]);
    const day = LOOK_IDS.map((id) => buildTheme(lookDefaults(id), "day").colors["editor.background"]);
    expect(new Set(night).size).toBe(14);
    expect(new Set(day).size).toBeGreaterThanOrEqual(10); // several clean Day presets share a pure white editor
    for (const id of LOOK_IDS) expect(buildTheme(lookDefaults(id), "night").colors["editor.background"]).not.toBe(buildTheme(lookDefaults(id), "day").colors["editor.background"]);
  });

  it("picking a preset clears your colour and style edits but keeps text & fonts", () => {
    const mine: Choices = { ...withColours({ kw: "#ff00ff" }), styles: { fn: { b: true, i: false } }, text: { size: 16 } };
    const next = applyPreset(mine, "volt");
    expect(next).toMatchObject({ look: "volt", colours: { night: {}, day: {} }, styles: {}, text: { size: 16 } });
  });
});

describe("buildTheme", () => {
  const keys = Object.keys(buildTheme(DEFAULTS, "night").colors).sort();

  it("always produces the same colour keys, so Reset knows every key we may write", () => {
    for (const look of LOOK_IDS) for (const v of VARIANTS) expect(Object.keys(buildTheme(lookDefaults(look), v).colors).sort()).toEqual(keys);
  });

  it("only outputs #rrggbb or #rrggbbaa", () => {
    for (const look of LOOK_IDS) for (const v of VARIANTS) for (const c of Object.values(buildTheme(lookDefaults(look), v).colors)) expect(c).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
  });

  it("every role you can edit lands where it should, exactly as picked", () => {
    const pick = { editor: "#202020", side: "#181818", frame: "#101010", panel: "#191919", status: "#5a2d82", border: "#333333", accent: "#ffaa00", sel: "#3a3a6a", cursor: "#00ff88", lineHL: "#262626", fg: "#fafafa", kw: "#ff79c6", fn: "#8be9fd", str: "#50fa7b", num: "#bd93f9", type: "#f1fa8c", prop: "#ffb86c", var: "#f8f8f2", cmt: "#9aa5ce", pun: "#c0c0c0" };
    const t = buildTheme(withColours(pick), "night");
    const c = t.colors;
    expect([c["editor.background"], c["sideBar.background"], c["activityBar.background"], c["titleBar.activeBackground"], c["panel.background"], c["statusBar.background"]]).toEqual(["#202020", "#181818", "#101010", "#101010", "#191919", "#5a2d82"]);
    expect([c["sideBar.border"], c["tab.activeBorderTop"], c["editor.selectionBackground"], c["editorCursor.foreground"], c["editor.lineHighlightBackground"], c["editor.foreground"]]).toEqual(["#333333", "#ffaa00", "#3a3a6a", "#00ff88", "#262626", "#fafafa"]);
    const rule = (n: string) => t.rules.find((r) => r.name === `Stackfizz ${n}`)!.settings.foreground;
    expect([rule("Keyword"), rule("Function"), rule("String"), rule("Number"), rule("Type"), rule("Property"), rule("Variable"), rule("Comment"), rule("Operator")]).toEqual(["#ff79c6", "#8be9fd", "#50fa7b", "#bd93f9", "#f1fa8c", "#ffb86c", "#f8f8f2", "#9aa5ce", "#c0c0c0"]);
    for (const role of ROLES) expect(t.roles[role].slice(0, 7)).toBe((pick as Record<string, string>)[role]);
  });

  it("your colours apply to the mode you set them in only", () => {
    const choices = withColours({}, { kw: "#123456" });
    expect(buildTheme(choices, "day").rules.find((r) => r.name === "Stackfizz Keyword")!.settings.foreground).toBe("#123456");
    expect(buildTheme(choices, "night").rules.find((r) => r.name === "Stackfizz Keyword")!.settings.foreground).not.toBe("#123456");
  });

  it("bold and italic per syntax role, with each preset's own defaults", () => {
    const style = (c: Choices, n: string) => buildTheme(c, "night").rules.find((r) => r.name === `Stackfizz ${n}`)!.settings.fontStyle;
    expect(style(DEFAULTS, "Comment")).toBe("italic");
    expect(style(lookDefaults("mono"), "Keyword")).toBe("bold");
    const mine: Choices = { ...DEFAULTS, styles: { cmt: { b: false, i: false }, fn: { b: true, i: true }, str: { b: false, i: true } } };
    expect([style(mine, "Comment"), style(mine, "Function"), style(mine, "String")]).toEqual(["", "italic bold", "italic"]);
    for (const k of SYNTAX) expect(typeof buildTheme(mine, "day").roles[k]).toBe("string");
  });

  it("keeps the preset's text readable on a background you picked", () => {
    const { colors, rules } = buildTheme(withColours({ editor: "#3a2a50" }), "night");
    for (const r of rules) if (r.settings.foreground && r.name !== "Stackfizz Operator") expect(contrastRatio(r.settings.foreground, "#3a2a50"), r.name).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors["editor.foreground"]!, "#3a2a50")).toBeGreaterThanOrEqual(4.5);
  });

  it("turns the current-line highlight off with see-through colours", () => {
    const { colors } = buildTheme({ ...DEFAULTS, lineHighlight: "off" }, "night");
    expect(colors["editor.lineHighlightBackground"]).toBe("#00000000");
    expect(colors["editor.lineHighlightBorder"]).toBe("#00000000");
  });
});

describe("saved themes", () => {
  const edited: Choices = { ...applyPreset(DEFAULTS, "dusk"), colours: { night: { kw: "#ff2e88" }, day: {} }, styles: { kw: { b: true, i: false } } };

  it("save a preset plus your edits under a name, and bring it back", () => {
    const list = saveTheme(edited, "  My Dusk  ", []);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "My Dusk", look: "dusk", colours: edited.colours, styles: edited.styles });
    expect(list[0]!.id).toMatch(/^mine-[a-z0-9]+$/);
    const back = applySaved({ ...DEFAULTS, text: { size: 18 } }, list[0]!);
    expect(back).toMatchObject({ look: "dusk", colours: edited.colours, styles: edited.styles, text: { size: 18 } });
  });

  it("gives an unnamed theme a name, trims long names and keeps at most 50", () => {
    expect(saveTheme(edited, "", [])[0]!.name).toBe("My theme");
    expect(saveTheme(edited, "x".repeat(99), [])[0]!.name).toHaveLength(40);
    let list = saveTheme(edited, "a", []);
    for (let i = 0; i < 60; i++) list = saveTheme(edited, `t${i}`, list);
    expect(list).toHaveLength(MAX_SAVED);
  });
});

describe("check (readability of colours you pick)", () => {
  it("is quiet for presets", () => {
    for (const look of LOOK_IDS) expect(check(lookDefaults(look))).toEqual([]);
  });

  it("flags a syntax colour below 4.5:1 and offers a passing shade", () => {
    const w = check(withColours({ cmt: "#303848" }));
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ role: "cmt", variant: "night", min: 4.5 });
    expect(check(withColours({ cmt: w[0]!.fix }))).toEqual([]);
  });

  it("checks the cursor and punctuation at 3:1, in the right mode", () => {
    expect(check(withColours({}, { cursor: "#eeeeee" })).map((x) => [x.role, x.variant, x.min])).toEqual([["cursor", "day", 3]]);
    expect(check(withColours({ pun: "#2a2a3a" })).map((x) => x.min)).toEqual([3]);
  });

  it("flags your text on your background, and High Ink needs 7:1", () => {
    expect(check(withColours({ editor: "#808080", fg: "#909090" })).map((x) => x.role)).toEqual(["fg"]);
    expect(check({ ...lookDefaults("ink"), colours: { night: { kw: "#9a9a00" }, day: {} } })[0]?.min).toBe(7);
  });
});

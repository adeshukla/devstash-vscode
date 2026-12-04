import { describe, expect, it } from "vitest";
import { DEFAULTS, buildTheme, lookDefaults } from "./palette";
import { AUTO, COLORS, DARK, LIGHT, THEME, TOKENS, applyChoices, followsOs, reset, restore, setFollowOs, takeSnapshot, type Store } from "./settings";

/** User settings in memory. `writes` lists every key written, to prove we leave the others alone. */
function memoryStore(initial: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(structuredClone(initial)));
  const writes: string[] = [];
  const store: Store = {
    get: (k) => data.get(k),
    update: async (k, v) => {
      writes.push(k);
      if (v === undefined) data.delete(k);
      else data.set(k, structuredClone(v));
    },
  };
  return { store, data, writes };
}

/** Things the user set by hand that we must never touch. */
const USER = {
  [COLORS]: {
    "editor.background": "#101010", // unscoped
    "[Other Theme]": { "editorCursor.foreground": "#ff0000" },
    "[Stackfizz Night]": { "myExtension.someColor": "#123456" }, // not a key our theme defines
  },
  [TOKENS]: {
    comments: "#00ff00",
    "[Stackfizz Day]": { textMateRules: [{ name: "My rule", scope: "string", settings: { foreground: "#000000" } }] },
  },
  [THEME]: "Other Theme",
  "editor.fontSize": 15,
};

describe("scoped settings write", () => {
  it("writes nothing for the default look", async () => {
    const { store, writes } = memoryStore();
    await applyChoices(store, DEFAULTS);
    expect(writes).toEqual([]);
  });

  it("puts our colours and rules only under [Stackfizz Night] / [Stackfizz Day]", async () => {
    const { store, data, writes } = memoryStore(USER);
    await applyChoices(store, { ...lookDefaults("neon"), styles: { kw: { b: false, i: true } } });
    expect(writes.sort()).toEqual([COLORS, TOKENS].sort());

    const colors = data.get(COLORS) as Record<string, Record<string, string>>;
    expect(Object.keys(colors).sort()).toEqual(["[Other Theme]", "[Stackfizz Day]", "[Stackfizz Night]", "editor.background"]);
    expect(colors["editor.background"]).toBe("#101010");
    expect(colors["[Other Theme]"]).toEqual(USER[COLORS]["[Other Theme]"]);
    expect(colors["[Stackfizz Night]"]!["myExtension.someColor"]).toBe("#123456");
    expect(colors["[Stackfizz Night]"]!["editor.background"]).toBe(buildTheme(lookDefaults("neon"), "night").colors["editor.background"]);

    const tokens = data.get(TOKENS) as Record<string, { textMateRules: Array<{ name: string }> }>;
    expect(tokens.comments).toBe("#00ff00");
    const dayRules = tokens["[Stackfizz Day]"]!.textMateRules.map((r) => r.name);
    expect(dayRules[0]).toBe("My rule");
    expect(dayRules).toContain("Stackfizz Keyword");
    expect(data.get("editor.fontSize")).toBe(15);
  });

  it("replaces our previous values instead of piling them up", async () => {
    const { store, data } = memoryStore();
    await applyChoices(store, lookDefaults("neon"));
    await applyChoices(store, lookDefaults("carbon"));
    const rules = (data.get(TOKENS) as Record<string, { textMateRules: Array<{ name: string }> }>)["[Stackfizz Night]"]!.textMateRules.map((r) => r.name);
    expect(new Set(rules).size).toBe(rules.length);
    expect((data.get(COLORS) as Record<string, Record<string, string>>)["[Stackfizz Night]"]!["editor.background"]).toBe(buildTheme(lookDefaults("carbon"), "night").colors["editor.background"]);
  });
});

describe("Reset", () => {
  it("removes only our keys and leaves the user's own settings exactly as they were", async () => {
    const { store, data } = memoryStore(USER);
    await applyChoices(store, lookDefaults("mallow"));
    await reset(store);
    expect(data.get(COLORS)).toEqual(USER[COLORS]);
    expect(data.get(TOKENS)).toEqual(USER[TOKENS]);
    expect(data.get(THEME)).toBe("Other Theme");
    expect(data.get("editor.fontSize")).toBe(15);
  });

  it("removes the settings it created when nothing else is left", async () => {
    const { store, data } = memoryStore();
    await applyChoices(store, lookDefaults("neon"));
    await reset(store);
    expect(data.has(COLORS)).toBe(false);
    expect(data.has(TOKENS)).toBe(false);
  });

});

describe("Cancel", () => {
  it("restores the snapshot: customizations, theme and OS switching", async () => {
    const { store, data } = memoryStore(USER);
    const snap = takeSnapshot(store);
    await applyChoices(store, lookDefaults("carbon"));
    await store.update(THEME, "Stackfizz Night");
    await setFollowOs(store, true);
    expect(followsOs(store)).toBe(true);

    await restore(store, snap);
    expect(data.get(COLORS)).toEqual(USER[COLORS]);
    expect(data.get(TOKENS)).toEqual(USER[TOKENS]);
    expect(data.get(THEME)).toBe("Other Theme");
    expect(data.has(AUTO) || data.has(DARK) || data.has(LIGHT)).toBe(false);
    expect(data.get("editor.fontSize")).toBe(15);
  });

  it("is not affected by later changes to the live objects", async () => {
    const { store, data } = memoryStore(USER);
    const snap = takeSnapshot(store);
    (data.get(COLORS) as Record<string, unknown>)["editor.background"] = "#ffffff";
    await restore(store, snap);
    expect((data.get(COLORS) as Record<string, unknown>)["editor.background"]).toBe("#101010");
  });

  it("writes nothing when nothing changed", async () => {
    const { store, writes } = memoryStore(USER);
    await restore(store, takeSnapshot(store));
    expect(writes).toEqual([]);
  });
});

describe("Follow the OS", () => {
  it("sets and clears automatic switching", async () => {
    const { store, data } = memoryStore();
    await setFollowOs(store, true);
    expect([data.get(AUTO), data.get(DARK), data.get(LIGHT)]).toEqual([true, "Stackfizz Night", "Stackfizz Day"]);
    await setFollowOs(store, false);
    expect(data.has(AUTO)).toBe(false);
    expect(followsOs(store)).toBe(false);
  });
});

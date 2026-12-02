import { describe, expect, it } from "vitest";
import { restore, takeSnapshot, type Store } from "./settings";
import { PROFILES, TEXT_KEYS, applyText, fontStack, restoreText, textSettings } from "./text";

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

describe("textSettings", () => {
  it("leaves every setting alone when nothing is chosen", () => {
    expect(Object.values(textSettings({})).every((v) => v === undefined)).toBe(true);
  });

  it("maps choices to VS Code settings", () => {
    const s = textSettings({ font: "jetbrains", size: 15, lineHeight: 1.6, letterSpacing: 0.3, weight: 500, ligatures: true, tabSize: 2, fixedTabs: true, cursorStyle: "line", cursorWidth: 3, terminal: true });
    expect(s["editor.fontFamily"]).toBe("'JetBrains Mono', Consolas, 'Courier New', monospace");
    expect(s["editor.fontWeight"]).toBe("500");
    expect(s["editor.lineHeight"]).toBe(1.6);
    expect(s["editor.detectIndentation"]).toBe(false);
    expect(s["editor.cursorWidth"]).toBe(3);
    expect(s["terminal.integrated.fontFamily"]).toBe(s["editor.fontFamily"]);
    expect(s["terminal.integrated.fontSize"]).toBe(15);
  });

  it("only sets cursor width for the line cursor", () => {
    expect(textSettings({ cursorStyle: "block", cursorWidth: 3 })["editor.cursorWidth"]).toBeUndefined();
  });

  it("keeps a monospace fallback after every font", () => {
    expect(fontStack("monaspace")).toMatch(/monospace$/);
  });

  it("profiles only touch size, spacing and weight", () => {
    for (const p of Object.values(PROFILES)) expect(Object.keys(p).sort()).toEqual(["letterSpacing", "lineHeight", "size", "weight"]);
  });
});

describe("applyText / restoreText", () => {
  const USER = { "editor.fontSize": 13, "editor.fontFamily": "Hack", "editor.wordWrap": "on" };

  it("writes nothing when nothing is chosen", async () => {
    const { store, writes } = memoryStore(USER);
    expect(await applyText(store, {}, {})).toEqual({});
    expect(writes).toEqual([]);
  });

  it("remembers what you had before, including 'not set'", async () => {
    const { store, data } = memoryStore(USER);
    const originals = await applyText(store, { size: 16, tabSize: 2 }, {});
    expect(originals).toEqual({ "editor.fontSize": 13, "editor.tabSize": null });
    expect(data.get("editor.fontSize")).toBe(16);
    expect(data.get("editor.tabSize")).toBe(2);
  });

  it("keeps the first original when you change a value again", async () => {
    const { store } = memoryStore(USER);
    const o1 = await applyText(store, { size: 16 }, {});
    const o2 = await applyText(store, { size: 20 }, o1);
    expect(o2["editor.fontSize"]).toBe(13);
  });

  it("clearing a choice puts your own value back", async () => {
    const { store, data } = memoryStore(USER);
    const o1 = await applyText(store, { size: 16, font: "fira" }, {});
    const o2 = await applyText(store, { size: 16 }, o1);
    expect(data.get("editor.fontFamily")).toBe("Hack");
    expect(o2).toEqual({ "editor.fontSize": 13 });
  });

  it("Reset restores every key exactly and touches nothing else", async () => {
    const { store, data } = memoryStore(USER);
    const originals = await applyText(store, { size: 20, font: "geist", tabSize: 8, fixedTabs: true, cursorStyle: "block", terminal: true }, {});
    await restoreText(store, originals);
    expect(Object.fromEntries(data)).toEqual(USER);
  });

  it("Cancel's snapshot covers every text key", async () => {
    const { store, data } = memoryStore(USER);
    const snap = takeSnapshot(store);
    await applyText(store, { size: 22, font: "plex", ligatures: true, terminal: true }, {});
    await restore(store, snap);
    expect(Object.fromEntries(data)).toEqual(USER);
    for (const k of TEXT_KEYS) expect(k in snap).toBe(true);
  });
});

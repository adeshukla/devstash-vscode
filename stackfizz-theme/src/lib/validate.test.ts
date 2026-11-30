import { describe, expect, it } from "vitest";
import { DEFAULTS, lookDefaults } from "./palette";
import { exportLook, importLook, parseMessage, withChoices } from "./validate";

describe("import a look", () => {
  it("round-trips an export", () => {
    const choices = { ...lookDefaults("aurora"), text: { font: "fira" as const, size: 15, lineHeight: 1.6, tabSize: 2 as const, cursorStyle: "block" as const }, accent: "rose" as const, colours: { night: { kw: "#abcdef", bg: "#101010" }, day: { cursor: "#123456" } }, effects: { depth: 10, glow: 20, tint: 30, clear: 40 } };
    const r = importLook(exportLook(choices));
    expect(r).toEqual({ ok: true, choices });
  });

  it("ignores unknown keys", () => {
    const r = importLook(JSON.stringify({ format: "stackfizz-look", version: 9, look: "paper", fontFamily: "Comic", __proto__x: 1 }));
    expect(r).toEqual({ ok: true, choices: { look: "paper" } });
  });

  it("rejects a known key with a bad value and names it", () => {
    expect(importLook(JSON.stringify({ format: "stackfizz-look", accent: "neon" }))).toEqual({ ok: false, error: "badValue", field: "accent" });
    expect(importLook(JSON.stringify({ format: "stackfizz-look", colours: { night: { kw: "red" }, day: {} } }))).toMatchObject({ ok: false, field: "colours" });
    expect(importLook(JSON.stringify({ format: "stackfizz-look", effects: { depth: 150, glow: 0, tint: 0, clear: 0 } }))).toMatchObject({ ok: false, field: "effects" });
    expect(importLook(JSON.stringify({ format: "stackfizz-look", look: "dracula" }))).toMatchObject({ ok: false, field: "look" });
    expect(importLook(JSON.stringify({ format: "stackfizz-look", text: { font: "Comic Sans" } }))).toMatchObject({ ok: false, field: "text" });
    expect(importLook(JSON.stringify({ format: "stackfizz-look", text: { size: 200 } }))).toMatchObject({ ok: false, field: "text" });
    expect(importLook(JSON.stringify({ format: "stackfizz-look", text: { tabSize: 3 } }))).toMatchObject({ ok: false, field: "text" });
    expect(importLook(JSON.stringify({ format: "stackfizz-look", seed: { night: "blue", day: "#000000" } }))).toMatchObject({ ok: false, field: "seed" });
    expect(importLook(JSON.stringify({ format: "stackfizz-look", bracketPairs: "yes" }))).toMatchObject({ ok: false, field: "bracketPairs" });
  });

  it("rejects files that aren't looks", () => {
    expect(importLook("not json")).toEqual({ ok: false, error: "notJson" });
    expect(importLook("[]")).toEqual({ ok: false, error: "notLook" });
    expect(importLook(JSON.stringify({ look: "clay" }))).toEqual({ ok: false, error: "notLook" });
    expect(importLook(" ".repeat(70_000))).toEqual({ ok: false, error: "tooBig" });
  });

  it("a partial file only changes what it names", () => {
    const r = importLook(JSON.stringify({ format: "stackfizz-look", contrast: "high" }));
    if (!r.ok) throw new Error("expected ok");
    expect(withChoices(DEFAULTS, r.choices)).toEqual({ ...DEFAULTS, contrast: "high" });
  });
});

describe("panel messages", () => {
  it("accepts the known messages", () => {
    expect(parseMessage({ type: "ready" })).toEqual({ type: "ready" });
    expect(parseMessage({ type: "set", choices: { contrast: "high" } })).toEqual({ type: "set", choices: { contrast: "high" } });
    expect(parseMessage({ type: "fix", role: "comment", variant: "day" })).toBeDefined();
    expect(parseMessage({ type: "look", look: "phosphor" })).toEqual({ type: "look", look: "phosphor" });
    expect(parseMessage({ type: "presetEffects" })).toEqual({ type: "presetEffects" });
    expect(parseMessage({ type: "profile", profile: "comfortable" })).toEqual({ type: "profile", profile: "comfortable" });
    expect(parseMessage({ type: "set", choices: { text: { font: "geist", size: 14 } } })).toBeDefined();
    expect(parseMessage({ type: "cancel" })).toEqual({ type: "cancel" });
  });

  it("drops anything else", () => {
    expect(parseMessage({ type: "ready", extra: 1 })).toBeUndefined();
    expect(parseMessage({ type: "set", choices: { accent: "#ff0000" } })).toBeUndefined();
    expect(parseMessage({ type: "fix", role: "background", variant: "day" })).toBeUndefined();
    expect(parseMessage({ type: "set", choices: { colours: { night: { bg: "javascript:alert(1)" }, day: {} } } })).toBeUndefined();
    expect(parseMessage({ type: "runCommand", command: "x" })).toBeUndefined();
    expect(parseMessage({ type: "profile", profile: "huge" })).toBeUndefined();
    expect(parseMessage({ type: "set", choices: { text: { font: "'; rm -rf /" } } })).toBeUndefined();
    expect(parseMessage("ready")).toBeUndefined();
    expect(parseMessage(null)).toBeUndefined();
  });
});

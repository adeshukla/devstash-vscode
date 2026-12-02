import { describe, expect, it } from "vitest";
import { DEFAULTS, lookDefaults } from "./palette";
import { exportLook, importLook, parseMessage, parseSavedThemes, parseStoredChoices, withChoices } from "./validate";

describe("import a look", () => {
  it("round-trips an export", () => {
    const choices = { ...lookDefaults("dusk"), text: { font: "fira" as const, size: 15, lineHeight: 1.6, tabSize: 2 as const, cursorStyle: "block" as const }, colours: { night: { kw: "#abcdef", editor: "#101010" }, day: { cursor: "#123456" } }, styles: { fn: { b: true, i: false } }, lineHighlight: "border" as const };
    const r = importLook(exportLook(choices));
    expect(r).toEqual({ ok: true, choices });
  });

  it("ignores unknown keys", () => {
    const r = importLook(JSON.stringify({ format: "stackfizz-look", version: 9, look: "carbon", fontFamily: "Comic", __proto__x: 1 }));
    expect(r).toEqual({ ok: true, choices: { look: "carbon" } });
  });

  it("rejects a known key with a bad value and names it", () => {
    expect(importLook(JSON.stringify({ format: "stackfizz-look", lineHighlight: "neon" }))).toEqual({ ok: false, error: "badValue", field: "lineHighlight" });
    expect(importLook(JSON.stringify({ format: "stackfizz-look", colours: { night: { kw: "red" }, day: {} } }))).toMatchObject({ ok: false, field: "colours" });
    expect(importLook(JSON.stringify({ format: "stackfizz-look", styles: { kw: { b: "yes", i: false } } }))).toMatchObject({ ok: false, field: "styles" });
    expect(importLook(JSON.stringify({ format: "stackfizz-look", look: "aurora" }))).toMatchObject({ ok: false, field: "look" }); // an old preset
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
    const r = importLook(JSON.stringify({ format: "stackfizz-look", lineHighlight: "off" }));
    if (!r.ok) throw new Error("expected ok");
    expect(withChoices(DEFAULTS, r.choices)).toEqual({ ...DEFAULTS, lineHighlight: "off" });
  });
});

describe("panel messages", () => {
  it("accepts the known messages", () => {
    expect(parseMessage({ type: "ready" })).toEqual({ type: "ready" });
    expect(parseMessage({ type: "set", choices: { bracketPairs: false } })).toEqual({ type: "set", choices: { bracketPairs: false } });
    expect(parseMessage({ type: "fix", role: "cmt", variant: "day" })).toBeDefined();
    expect(parseMessage({ type: "look", look: "volt" })).toEqual({ type: "look", look: "volt" });
    expect(parseMessage({ type: "saveTheme", name: "My Dusk" })).toEqual({ type: "saveTheme", name: "My Dusk" });
    expect(parseMessage({ type: "applySaved", id: "mine-abc123" })).toBeDefined();
    expect(parseMessage({ type: "deleteSaved", id: "mine-abc123" })).toBeDefined();
    expect(parseMessage({ type: "profile", profile: "comfortable" })).toEqual({ type: "profile", profile: "comfortable" });
    expect(parseMessage({ type: "set", choices: { text: { font: "geist", size: 14 } } })).toBeDefined();
    expect(parseMessage({ type: "cancel" })).toEqual({ type: "cancel" });
  });

  it("drops anything else", () => {
    expect(parseMessage({ type: "ready", extra: 1 })).toBeUndefined();
    expect(parseMessage({ type: "set", choices: { lineHighlight: "#ff0000" } })).toBeUndefined();
    expect(parseMessage({ type: "fix", role: "background", variant: "day" })).toBeUndefined();
    expect(parseMessage({ type: "set", choices: { colours: { night: { editor: "javascript:alert(1)" }, day: {} } } })).toBeUndefined();
    expect(parseMessage({ type: "applySaved", id: "../../etc" })).toBeUndefined();
    expect(parseMessage({ type: "saveTheme", name: "x".repeat(200) })).toBeUndefined();
    expect(parseMessage({ type: "runCommand", command: "x" })).toBeUndefined();
    expect(parseMessage({ type: "profile", profile: "huge" })).toBeUndefined();
    expect(parseMessage({ type: "set", choices: { text: { font: "'; rm -rf /" } } })).toBeUndefined();
    expect(parseMessage("ready")).toBeUndefined();
    expect(parseMessage(null)).toBeUndefined();
  });
});

describe("stored data", () => {
  it("keeps every valid field from an older version and drops only the outdated ones", () => {
    const old = { look: "aurora", effects: { depth: 1 }, contrast: "high", text: { font: "fira", size: 15 }, lineHighlight: "both", colours: { night: { bg: "#000000" }, day: {} } };
    expect(parseStoredChoices(old)).toEqual({ text: { font: "fira", size: 15 }, lineHighlight: "both" });
  });

  it("reads saved themes defensively", () => {
    const good = { id: "mine-abc", name: "Mine", look: "dusk", seed: { night: "#4f8cff", day: "#4f8cff" }, colours: { night: { kw: "#ff00ff" }, day: {} }, styles: {} };
    expect(parseSavedThemes([good, { ...good, id: "evil" }, { ...good, look: "nope" }, "junk"])).toEqual([good]);
    expect(parseSavedThemes("not a list")).toEqual([]);
  });
});

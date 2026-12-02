import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { CATALOG, FONT_HOSTS } from "./fontCatalog";
import { REG_KEY, allowedUrl, fontDir, matches, onDisk, planInstall, totalSize } from "./fontInstall";
import { FONTS, fontStack, type FontId } from "./text";

const WIN = { platform: "win32" as const, home: "C:\\Users\\dev", localAppData: "C:\\Users\\dev\\AppData\\Local", systemRoot: "C:\\Windows" };
const MAC = { platform: "darwin" as const, home: "/Users/dev" };
const LINUX = { platform: "linux" as const, home: "/home/dev" };
const ids = Object.keys(CATALOG) as FontId[];

describe("font catalog", () => {
  it("offers the six open-licence fonts and nothing bundled with an OS", () => {
    expect(ids.sort()).toEqual(["cascadia", "fira", "geist", "jetbrains", "monaspace", "plex"]);
    for (const f of FONTS) if ("bundled" in f) expect(CATALOG[f.id]).toBeUndefined();
  });

  it("pins every file: allowlisted HTTPS host, fixed commit or tag, size and SHA-256", () => {
    for (const id of ids) {
      const font = CATALOG[id]!;
      for (const f of [...font.files, font.licence]) {
        expect(allowedUrl(f.url), f.url).toBe(true);
        expect(f.url).toMatch(/\/(google\/fonts\/[0-9a-f]{40}|githubnext\/monaspace\/[0-9a-f]{40})\//);
        expect(f.sha256).toMatch(/^[0-9a-f]{64}$/);
        expect(f.size).toBeGreaterThan(1000);
      }
      expect(font.licence.file).toMatch(/-LICENSE\.txt$/);
    }
  });

  it("installs fonts whose names match what the font setting asks for", () => {
    for (const id of ids) expect(fontStack(id)).toContain(`'${CATALOG[id]!.family}'`);
    expect(fontStack("monaspace")).toContain("'Monaspace Neon Var'");
  });

  it("every download is small", () => {
    for (const id of ids) expect(totalSize(id)).toBeLessThan(3_000_000);
  });
});

describe("allowedUrl", () => {
  it("accepts only HTTPS on the allowlisted host", () => {
    expect(FONT_HOSTS).toEqual(["raw.githubusercontent.com"]);
    expect(allowedUrl("https://raw.githubusercontent.com/a/b")).toBe(true);
    expect(allowedUrl("http://raw.githubusercontent.com/a/b")).toBe(false);
    expect(allowedUrl("https://raw.githubusercontent.com.evil.example/a")).toBe(false);
    expect(allowedUrl("https://user:pw@raw.githubusercontent.com/a")).toBe(false);
    expect(allowedUrl("https://raw.githubusercontent.com:8443/a")).toBe(false);
    expect(allowedUrl("file:///C:/Windows/Fonts/x.ttf")).toBe(false);
    expect(allowedUrl("not a url")).toBe(false);
  });
});

describe("matches (checksum)", () => {
  const bytes = new TextEncoder().encode("font bytes");
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  it("needs both the size and the SHA-256 to match", () => {
    expect(matches(bytes, { size: bytes.length, sha256 })).toBe(true);
    expect(matches(bytes, { size: bytes.length + 1, sha256 })).toBe(false);
    expect(matches(new TextEncoder().encode("font bytez"), { size: bytes.length, sha256 })).toBe(false);
  });
});

describe("planInstall", () => {
  it("Windows: per-user font folder, one HKCU entry per font file via System32 reg.exe, no shell", () => {
    const plan = planInstall("jetbrains", WIN);
    expect(plan.dir).toBe("C:\\Users\\dev\\AppData\\Local\\Microsoft\\Windows\\Fonts");
    expect(plan.downloads.map((d) => d.dest)).toEqual([
      "C:\\Users\\dev\\AppData\\Local\\Microsoft\\Windows\\Fonts\\JetBrainsMono-Variable.ttf",
      "C:\\Users\\dev\\AppData\\Local\\Microsoft\\Windows\\Fonts\\JetBrainsMono-Italic-Variable.ttf",
      "C:\\Users\\dev\\AppData\\Local\\Microsoft\\Windows\\Fonts\\JetBrainsMono-LICENSE.txt",
    ]);
    expect(plan.commands).toEqual([
      { file: "C:\\Windows\\System32\\reg.exe", args: ["add", REG_KEY, "/v", "JetBrains Mono (TrueType)", "/t", "REG_SZ", "/d", "C:\\Users\\dev\\AppData\\Local\\Microsoft\\Windows\\Fonts\\JetBrainsMono-Variable.ttf", "/f"] },
      { file: "C:\\Windows\\System32\\reg.exe", args: ["add", REG_KEY, "/v", "JetBrains Mono Italic (TrueType)", "/t", "REG_SZ", "/d", "C:\\Users\\dev\\AppData\\Local\\Microsoft\\Windows\\Fonts\\JetBrainsMono-Italic-Variable.ttf", "/f"] },
    ]);
    expect(REG_KEY.startsWith("HKCU\\")).toBe(true);
  });

  it("macOS: ~/Library/Fonts and nothing to run", () => {
    const plan = planInstall("fira", MAC);
    expect(plan.dir).toBe("/Users/dev/Library/Fonts");
    expect(plan.commands).toEqual([]);
  });

  it("Linux: its own folder under ~/.local/share/fonts, then fc-cache by absolute path", () => {
    const plan = planInstall("plex", LINUX);
    expect(plan.dir).toBe("/home/dev/.local/share/fonts/stackfizz");
    expect(plan.downloads).toHaveLength(5);
    expect(plan.commands).toEqual([{ file: "/usr/bin/fc-cache", args: ["-f", "/home/dev/.local/share/fonts/stackfizz"] }]);
  });

  it("every catalog font plans cleanly on every OS", () => {
    for (const id of ids) for (const env of [WIN, MAC, LINUX]) expect(() => planInstall(id, env)).not.toThrow();
  });

  it("onDisk: true only when every font file is in the user font folder, so the panel remembers across restarts", () => {
    const dir = "C:\\Users\\dev\\AppData\\Local\\Microsoft\\Windows\\Fonts\\";
    const both = new Set([`${dir}JetBrainsMono-Variable.ttf`, `${dir}JetBrainsMono-Italic-Variable.ttf`]);
    expect(onDisk("jetbrains", WIN, (p) => both.has(p))).toBe(true);
    expect(onDisk("jetbrains", WIN, (p) => p === `${dir}JetBrainsMono-Variable.ttf`)).toBe(false); // one file missing
    expect(onDisk("fira", WIN, (p) => both.has(p))).toBe(false);
    expect(onDisk("consolas", WIN, () => true)).toBe(false); // OS fonts are never "ours"
    expect(onDisk("fira", { platform: "win32", home: "C:\\x" }, () => true)).toBe(false); // no LOCALAPPDATA: don't throw
  });

  it("refuses fonts that come with an OS, and a missing Windows environment", () => {
    expect(() => planInstall("consolas", WIN)).toThrow(/catalog/);
    expect(() => fontDir({ platform: "win32", home: "C:\\x" })).toThrow(/LOCALAPPDATA/);
    expect(() => planInstall("fira", { ...WIN, systemRoot: undefined })).toThrow(/SystemRoot/);
  });
});

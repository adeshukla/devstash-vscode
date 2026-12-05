// Same checks as stackfizz/src/lib/i18n.test.ts: every language is complete, with matching placeholders.
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "../..");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const json = (p: string) => JSON.parse(read(p)) as Record<string, string>;
const placeholders = (s: string) => [...s.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort();
const LANGS = ["de", "es", "fr", "hi", "ja", "pt-br", "zh-cn"];

/** Files that show text to users. */
const SOURCES = ["src/extension.ts", ...readdirSync(join(root, "src/vscode")).filter((n) => n.endsWith(".ts")).map((n) => `src/vscode/${n}`)];
const source = SOURCES.map(read).join("\n");
/** Every message passed to vscode.l10n.t() (or its alias t()) as a string literal. */
const strings = new Set([...source.matchAll(/(?:l10n\.t|\bt)\(\s*("(?:[^"\\]|\\.)*")/g)].map((m) => JSON.parse(m[1]!) as string));
/** Every %key% used in package.json. */
const nlsKeys = new Set([...read("package.json").matchAll(/"%([^%"]+)%"/g)].map((m) => m[1]!));

describe("i18n", () => {
  it("uses only string literals with l10n.t", () => {
    expect(source.match(/(?:l10n\.t|\bt)\(\s*(?!")/g)).toBeNull();
  });

  it("has English text for every package.json key", () => {
    expect(new Set(Object.keys(json("package.nls.json")))).toEqual(nlsKeys);
  });

  it.each(LANGS)("%s translates every string, with the same placeholders", (lang) => {
    const bundle = json(`l10n/bundle.l10n.${lang}.json`);
    expect(new Set(Object.keys(bundle))).toEqual(strings);
    expect(new Set(Object.keys(json(`package.nls.${lang}.json`)))).toEqual(nlsKeys);
    for (const [en, text] of Object.entries(bundle)) {
      expect(placeholders(text), en).toEqual(placeholders(en));
      expect(text.trim(), en).not.toBe("");
    }
  });

  it("ships exactly these languages", () => {
    const langs = (dir: string, re: RegExp) => readdirSync(join(root, dir)).flatMap((n) => re.exec(n)?.[1] ?? []).sort();
    expect(langs("l10n", /^bundle\.l10n\.([a-z-]+)\.json$/)).toEqual(LANGS);
    expect(langs(".", /^package\.nls\.([a-z-]+)\.json$/)).toEqual(LANGS);
  });
});

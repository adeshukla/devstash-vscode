import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bundleTranslator, isLanguage, LANGUAGES, setTranslator, t } from "./i18n";

const root = join(__dirname, "../..");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const json = (p: string) => JSON.parse(read(p)) as Record<string, string>;
const placeholders = (s: string) => [...s.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort();

function sourceFiles(dir = "src"): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sourceFiles(`${dir}/${e.name}`) : e.name.endsWith(".ts") && !e.name.endsWith(".test.ts") ? [`${dir}/${e.name}`] : [],
  );
}

/** Every message passed to vscode.l10n.t() or lib's t() as a string literal. */
function sourceStrings(): Set<string> {
  const found = new Set<string>();
  for (const f of sourceFiles()) {
    for (const m of read(f).matchAll(/(?:l10n\.t|\bt)\(\s*("(?:[^"\\]|\\.)*")/g)) found.add(JSON.parse(m[1]!) as string);
  }
  return found;
}

describe("i18n", () => {
  it("formats placeholders in English by default and can be swapped", () => {
    expect(t("Port {0} ({1})", 80, "web")).toBe("Port 80 (web)");
    expect(t("{0} and {2}", "a")).toBe("a and {2}");
    setTranslator((m) => `[${m}]`);
    expect(t("x")).toBe("[x]");
    setTranslator(undefined);
    expect(t("x")).toBe("x");
  });

  it("translates from a shipped bundle and falls back to English", () => {
    const hi = bundleTranslator(json("l10n/bundle.l10n.hi.json"));
    expect(hi("Start")).toBe("शुरू करें");
    expect(hi("Port {0} was busy, so Live Server is using {1}.", 5510, 5511)).toBe("पोर्ट 5510 व्यस्त था, इसलिए Live Server 5511 इस्तेमाल कर रहा है।");
    expect(hi("Not in the bundle {0}", 1)).toBe("Not in the bundle 1");
    expect(bundleTranslator({ Start: "" })("Start")).toBe("Start");
    expect(isLanguage("hi")).toBe(true);
    expect(isLanguage("xx")).toBe(false);
    expect(isLanguage("__proto__")).toBe(false);
  });

  it("offers every shipped language in the setting", () => {
    const setting = (JSON.parse(read("package.json")) as { contributes: { configuration: { properties: Record<string, { enum?: string[] }> } } })
      .contributes.configuration.properties["stackfizz.language"];
    expect(setting?.enum).toEqual(["auto", ...LANGUAGES]);
  });

  const bundles = readdirSync(join(root, "l10n")).filter((n) => /^bundle\.l10n\.[a-z-]+\.json$/.test(n));
  const nlsFiles = readdirSync(root).filter((n) => /^package\.nls\.[a-z-]+\.json$/.test(n));

  it("ships every language in both places", () => {
    const langs = (names: string[]) => names.map((n) => n.split(".").at(-2)).sort();
    expect(langs(bundles)).toEqual(["de", "es", "fr", "hi", "ja", "pt-br", "zh-cn"]);
    expect(langs(nlsFiles)).toEqual(langs(bundles));
  });

  it.each(bundles)("%s translates every string, with the same placeholders", (file) => {
    const tr = json(`l10n/${file}`);
    const strings = sourceStrings();
    expect([...strings].filter((s) => !(s in tr))).toEqual([]);
    expect(Object.keys(tr).filter((k) => !strings.has(k))).toEqual([]); // no stale entries
    for (const [en, text] of Object.entries(tr)) {
      expect(placeholders(text), en).toEqual(placeholders(en));
      expect(text.trim(), en).not.toBe("");
    }
  });

  it("uses only string literals with l10n.t, so every string can be found", () => {
    const dynamic = sourceFiles()
      .filter((f) => !f.endsWith("i18n.ts"))
      .flatMap((f) => [...read(f).matchAll(/(?:l10n\.t|\bt)\(\s*(?!["\s])/g)].map(() => f));
    // The one allowed dynamic call: extension.ts hands vscode.l10n.t to lib's translator.
    expect(dynamic).toEqual(["src/extension.ts"]);
  });

  it("localizes package.json in every language, keeping command links", () => {
    const en = json("package.nls.json");
    const keys = [...read("package.json").matchAll(/"%([^%"]+)%"/g)].map((m) => m[1]!);
    expect(keys.length).toBeGreaterThan(20);
    expect(keys.filter((k) => !(k in en))).toEqual([]);
    const links = (s: string) => [...s.matchAll(/\(command:[^)]+\)/g)].map((m) => m[0]);
    for (const file of nlsFiles) {
      const tr = json(file);
      expect(Object.keys(tr).sort(), file).toEqual(Object.keys(en).sort());
      for (const key of Object.keys(en)) expect(links(tr[key]!), `${file} ${key}`).toEqual(links(en[key]!));
    }
  });

  it("has a walkthrough page for every language", () => {
    for (const file of ["package.nls.json", ...nlsFiles]) {
      const tr = json(file);
      const pages = Object.entries(tr).filter(([k]) => k.endsWith(".media"));
      expect(pages, file).toHaveLength(3);
      for (const [, path] of pages) expect(existsSync(join(root, path)), `${file}: ${path}`).toBe(true);
    }
  });
});

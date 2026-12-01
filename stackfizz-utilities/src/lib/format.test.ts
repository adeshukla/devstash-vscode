import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { formatText, FormatSyntaxError, PARSERS, setWasmReader, type FormatOptions } from "./format";
import { languageFromName, minifiedName, minifierFor } from "./languages";
import { minimalEdit } from "./text";

const opts: FormatOptions = { tabWidth: 2, useTabs: false, printWidth: 80, singleQuote: false, semi: true, trailingComma: "all", maxBlankLines: 1 };

describe("formatText", () => {
  it.each([
    ["javascript", "const a={b:1}\nfunction f( x ){return x+1}", 'const a = { b: 1 };\nfunction f(x) {\n  return x + 1;\n}\n'],
    ["typescript", "let a:number=1", "let a: number = 1;\n"],
    ["typescriptreact", "const A=()=><div className='x'>hi</div>", 'const A = () => <div className="x">hi</div>;\n'],
    ["json", '{"a":1,"b":[1,2]}', '{ "a": 1, "b": [1, 2] }\n'],
    ["jsonc", '{// c\n"a":1}', '{\n  // c\n  "a": 1,\n}\n'],
    ["css", "a{color:red;margin:0}", "a {\n  color: red;\n  margin: 0;\n}\n"],
    ["scss", ".b{.c{margin:1px}}", ".b {\n  .c {\n    margin: 1px;\n  }\n}\n"],
    ["less", ".b{.c{margin:1px}}", ".b {\n  .c {\n    margin: 1px;\n  }\n}\n"],
    ["html", "<ul><li>a</li></ul>", "<ul>\n  <li>a</li>\n</ul>\n"],
    ["markdown", "#  Title\n* a", "# Title\n\n- a\n"],
    ["yaml", "a:   1\nb:\n    - x", "a: 1\nb:\n  - x\n"],
    ["graphql", "query{a{b}}", "query {\n  a {\n    b\n  }\n}\n"],
    ["php", "<?php $a=array(1,2);", "<?php $a = [1, 2];\n"],
  ])("formats %s", async (lang, input, expected) => {
    expect(await formatText(input, lang, opts)).toBe(expected);
  });

  it("follows the indent, quote, semicolon and width settings", async () => {
    const code = 'const veryLongName = { alpha: "a", beta: "b", gamma: "c" };';
    expect(await formatText(code, "javascript", { ...opts, useTabs: true, singleQuote: true, semi: false, printWidth: 40, trailingComma: "none" })).toBe(
      "const veryLongName = {\n\talpha: 'a',\n\tbeta: 'b',\n\tgamma: 'c'\n}\n",
    );
    expect(await formatText("a{color:red}", "css", { ...opts, tabWidth: 4 })).toBe("a {\n    color: red;\n}\n");
  });

  it("keeps CRLF files as CRLF", async () => {
    expect(await formatText("a{color:red}\r\n", "css", opts)).toBe("a {\r\n  color: red;\r\n}\r\n");
  });

  it("formats only the selected statement", async () => {
    const text = "const a={b:1}\nconst c={d:2}\n";
    expect(await formatText(text, "javascript", opts, { start: 14, end: 27 })).toBe("const a={b:1}\nconst c = { d: 2 };\n");
  });

  it("cleans up whitespace in languages no formatter knows", async () => {
    expect(await formatText("a  \n\n\n\nb", "rust", opts)).toBe("a\n\nb\n");
    expect(await formatText("x  \n\n\ny  \n", "plaintext", opts, { start: 0, end: 3 })).toBe("x\n\n\ny  \n");
  });

  it("reports syntax errors with the line", async () => {
    const error = await formatText("let a = 1;\nlet = ;", "javascript", opts).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FormatSyntaxError);
    expect((error as FormatSyntaxError).line).toBe(2);
    expect((error as FormatSyntaxError).reason).not.toContain("\n");
  });

  it("maps every language to a parser it has a plugin for", async () => {
    for (const lang of Object.keys(PARSERS).filter((l) => l !== "mdx" && l !== "vue")) await formatText("", lang, opts);
  });
});

describe("minimalEdit", () => {
  it("replaces only what changed", () => {
    expect(minimalEdit("abcXdef", "abcYYdef")).toEqual({ start: 3, end: 4, text: "YY" });
    expect(minimalEdit("same", "same")).toEqual({ start: 4, end: 4, text: "" });
    expect(minimalEdit("aaa", "aa")).toEqual({ start: 2, end: 3, text: "" });
    expect(minimalEdit("", "new")).toEqual({ start: 0, end: 0, text: "new" });
  });
});

describe("more languages", () => {
  const nm = createRequire(import.meta.url);
  const wasm: Record<string, string> = { "ruff_fmt_bg.wasm": "@wasm-fmt/ruff_fmt/ruff_fmt_bg.wasm", "gofmt.wasm": "@wasm-fmt/gofmt/gofmt.wasm", "sql_fmt_bg.wasm": "@wasm-fmt/sql_fmt/sql_fmt_bg.wasm" };
  setWasmReader((file) => readFileSync(nm.resolve(wasm[file]!)));

  it.each([
    ["php", "", "<p><?=$a?></p>", "<p><?= $a ?></p>\n"],
    ["php", "view.blade.php", "<div>@if($a)<p>{{$a}}</p>@endif</div>", "<div>\n  @if($a)\n  <p>{{ $a }}</p>\n  @endif\n</div>\n"],
    ["html", "app.component.html", "@if (a) {<p>{{a|uppercase}}</p>}", "@if (a) {\n  <p>{{ a | uppercase }}</p>\n}\n"],
    ["plaintext", "App.svelte", "<script>let a=1</script>", "<script>\n  let a = 1;\n</script>\n"],
    ["handlebars", "", "{{#if a}}\n<p>{{b}}</p>\n{{/if}}", "{{#if a}}\n  <p>{{b}}</p>\n{{/if}}\n"],
    ["xml", "", "<a><b x='1'>1</b><c/></a>", "<a>\n  <b x='1'>1</b>\n  <c />\n</a>\n"],
    ["xml", "icon.svg", "<svg><g><path d='M0 0'/></g></svg>", "<svg>\n  <g>\n    <path d='M0 0' />\n  </g>\n</svg>\n"],
    ["python", "", "def f( x ):\n  return {'a':1}\n", 'def f(x):\n  return {"a": 1}\n'],
    ["go", "", "package main\nfunc main(){\nx:=1\n_ = x}\n", "package main\n\nfunc main() {\n\tx := 1\n\t_ = x\n}\n"],
    ["sql", "", "select a,b from t where x=1", "select\n  a,\n  b\nfrom\n  t\nwhere\n  x = 1\n"],
  ])("formats %s %s", async (lang, file, input, expected) => {
    expect(await formatText(input, lang, opts, undefined, file)).toBe(expected);
  });

  it("keeps CRLF in the WASM and template formatters", async () => {
    expect(await formatText("def f( x ):\r\n  return x\r\n", "python", opts)).toBe("def f(x):\r\n  return x\r\n");
  });

  it("reports Python and Go syntax errors with the line", async () => {
    for (const [lang, code, line] of [["python", "x = 1\ndef f(:\n  pass\n", 2], ["go", "package main\nfunc {", 2]] as const) {
      const error = await formatText(code, lang, opts).catch((e: unknown) => e);
      expect(error, lang).toBeInstanceOf(FormatSyntaxError);
      expect((error as FormatSyntaxError).line, lang).toBe(line);
    }
  });

  it("falls back to PHP-only formatting when the HTML can't be formatted around the PHP", async () => {
    expect(await formatText("<?php $a=1; ?>\n<<?= $tag ?>>x</<?= $tag ?>>\n", "php", opts)).toContain("$a = 1;");
  });
});

describe("file names", () => {
  it("names minified copies and finds what can be minified", () => {
    expect(minifiedName("src/app.ts")).toBe("src/app.min.js");
    expect(minifiedName("a/style.css")).toBe("a/style.min.css");
    expect(minifiedName("x.v2/icon.svg")).toBe("x.v2/icon.min.svg");
    expect(minifierFor("", "lib/app.min.js")).toBeUndefined();
    expect(minifierFor("", "types.d.ts")).toBeUndefined();
    expect(minifierFor("", "logo.svg")).toBe("svg");
    expect(minifierFor("", "index.htm")).toBe("html");
    expect(minifierFor("", "a.tsx")).toBe("esbuild");
    expect(languageFromName("a.tsx")).toBe("typescriptreact");
  });
});

describe("minify routing for templates and stylesheets", () => {
  it("routes PHP, Blade, SCSS and Less", () => {
    expect(minifierFor("php", "index.php")).toBe("php");
    expect(minifierFor("", "view.phtml")).toBe("php");
    expect(minifierFor("php", "home.blade.php")).toBe("blade");
    expect(minifierFor("scss", "a.scss")).toBe("scss");
    expect(minifierFor("", "a.less")).toBe("less");
    expect(minifierFor("", "home.min.blade.php")).toBeUndefined();
    expect(minifiedName("views/home.blade.php")).toBe("views/home.min.blade.php");
    expect(minifiedName("theme/index.php")).toBe("theme/index.min.php");
    expect(languageFromName("home.blade.php")).toBe("blade");
  });
});

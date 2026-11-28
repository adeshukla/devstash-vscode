import { describe, expect, it } from "vitest";
import { formatText, FormatSyntaxError, PARSERS, type FormatOptions } from "./format";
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

  it("cleans up whitespace in languages Prettier doesn't know", async () => {
    expect(await formatText("a  \n\n\n\nb", "python", opts)).toBe("a\n\nb\n");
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

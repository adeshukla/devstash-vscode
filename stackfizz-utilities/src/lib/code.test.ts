import { afterAll, describe, expect, it } from "vitest";
import * as esbuild from "esbuild"; // same version and API as the esbuild-wasm the extension ships
import { CodeSyntaxError, convert, UnsupportedLanguageError, type EsbuildTransform } from "./code";

const transform: EsbuildTransform = (code, options) => esbuild.transform(code, options);
afterAll(() => esbuild.stop());

describe("convert", () => {
  it("minifies JavaScript and keeps non-ASCII text readable", async () => {
    expect(await convert('const greeting = "héllo";\nconsole.log( greeting );\n', "javascript", "minify", transform)).toBe(
      'const greeting="héllo";console.log(greeting);\n',
    );
  });

  it("keeps JSX as JSX", async () => {
    expect(await convert("const a = <div className=\"x\">hi</div>;", "javascriptreact", "minify", transform)).toBe(
      'const a=<div className="x">hi</div>;',
    );
  });

  it("minifies and unminifies CSS without changing media queries", async () => {
    const css = ".a { color: #ff0000; margin: 0px }\n@media (min-width: 600px) { .b { display: flex } }";
    const min = await convert(css, "css", "minify", transform);
    expect(min).toBe(".a{color:red;margin:0}@media(min-width:600px){.b{display:flex}}");
    expect(await convert(min, "css", "unminify", transform)).toContain("  color: red;\n");
  });

  it("unminifies JavaScript", async () => {
    expect(await convert("function f(a){return a+1}", "javascript", "unminify", transform)).toBe("function f(a) {\n  return a + 1;\n}");
  });

  it("uses the editor's indent for JSON", async () => {
    expect(await convert('{"a":1}', "json", "unminify", transform, "\t")).toBe('{\n\t"a": 1\n}');
    expect(await convert('{ "a": 1 }\n', "jsonc", "minify", transform)).toBe('{"a":1}\n');
  });

  it("treats valid JSON in other files as JSON, and rejects anything else", async () => {
    expect(await convert('{ "a": [1, 2] }', "plaintext", "minify", transform)).toBe('{"a":[1,2]}');
    await expect(convert("hello", "plaintext", "minify", transform)).rejects.toBeInstanceOf(UnsupportedLanguageError);
    await expect(convert("{ nope", "json", "minify", transform)).rejects.toThrow(SyntaxError);
  });

  it("reports syntax errors on the editor's line", async () => {
    const error = await convert("let a = 1;\nlet = ;", "javascript", "minify", transform, 2, 10).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CodeSyntaxError);
    expect((error as CodeSyntaxError).line).toBe(11);
  });
});

describe("TypeScript", () => {
  it("minifies TypeScript and TSX to JavaScript", async () => {
    expect(await convert("const a: number = 1;\nexport function f(x: string): string { return x }", "typescript", "minify", transform)).toBe(
      "const r=1;export function f(n){return n}", // a module, so local names are shortened too
    );
    expect(await convert("const A = (p: {n: string}) => <b>{p.n}</b>;", "typescriptreact", "minify", transform)).toBe("const A=n=><b>{n.n}</b>;");
  });
});

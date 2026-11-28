import { describe, expect, it } from "vitest";
import { cleanWhitespace, collapseBlankLines, minifyJson, normalizeEol, prettyJson, removeBom, trimTrailingWhitespace } from "./text";

describe("whitespace", () => {
  it("trims trailing spaces and tabs", () => {
    expect(trimTrailingWhitespace("a  \nb\t\nc ")).toBe("a\nb\nc");
  });
  it("collapses blank lines", () => {
    expect(collapseBlankLines("a\n\n\n\nb", 1)).toBe("a\n\nb");
    expect(collapseBlankLines("a\n\n\nb", 0)).toBe("a\nb");
  });
  it("keeps CRLF files as CRLF", () => {
    expect(collapseBlankLines("a\r\n\r\n\r\nb", 1)).toBe("a\r\n\r\nb");
  });
  it("removes a BOM", () => {
    expect(removeBom("\uFEFFhello")).toBe("hello");
  });
  it("does everything at once", () => {
    expect(cleanWhitespace("\uFEFFa  \n\n\n\nb ")).toBe("a\n\nb");
  });
  it("normalizes line endings", () => {
    expect(normalizeEol("a\r\nb\rc\nd", "\n")).toBe("a\nb\nc\nd");
    expect(normalizeEol("a\nb", "\r\n")).toBe("a\r\nb");
  });
});

describe("JSON", () => {
  it("minifies and prettifies", () => {
    expect(minifyJson('{ "a": 1, "b": [1, 2] }')).toBe('{"a":1,"b":[1,2]}');
    expect(prettyJson('{"a":1}')).toBe('{\n  "a": 1\n}');
  });
  it("handles JSONC comments but not inside strings", () => {
    expect(minifyJson('{ // note\n "url": "http://x.com", /* block */ "n": 1 }')).toBe('{"url":"http://x.com","n":1}');
  });
  it("throws on invalid JSON", () => {
    expect(() => minifyJson("{ nope")).toThrow();
  });
});

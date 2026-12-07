import { describe, expect, it } from "vitest";
import { generatePassword } from "./secrets";

describe("generatePassword", () => {
  it("is long, random and URL-safe", () => {
    const a = generatePassword();
    const b = generatePassword();
    expect(a).toHaveLength(24);
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9]+$/);
  });
  it("refuses short passwords", () => {
    expect(() => generatePassword(8)).toThrow();
  });
});

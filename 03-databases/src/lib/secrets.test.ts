import { describe, expect, it } from "vitest";
import { generatePassword, planEnvChanges } from "./secrets";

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

describe("planEnvChanges", () => {
  const env = "APP_NAME=Demo\nDB_HOST=localhost\nDB_PORT=3306";
  it("adds missing keys and keeps existing ones by default", () => {
    const { changes, text } = planEnvChanges(env, { DB_HOST: "127.0.0.1", DB_DATABASE: "myapp" });
    expect(changes).toEqual([{ key: "DB_DATABASE", before: undefined, after: "myapp" }]);
    expect(text).toContain("DB_HOST=localhost");
    expect(text).toContain("DB_DATABASE=myapp");
  });
  it("changes existing keys only when asked", () => {
    const { changes, text } = planEnvChanges(env, { DB_PORT: "3307" }, true);
    expect(changes).toEqual([{ key: "DB_PORT", before: "3306", after: "3307" }]);
    expect(text).toContain("DB_PORT=3307");
  });
});

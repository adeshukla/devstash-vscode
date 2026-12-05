import { describe, expect, it } from "vitest";
import { resolvePhp, shortPhp } from "./versions";

describe("resolvePhp", () => {
  it("runs PHP 8.5.13, also for projects that ask for an older PHP 7 or 8", () => {
    for (const v of ["8.5", "8.5.13", "8.4", "8.3.37", "8.2", "7.4", "8"]) expect(resolvePhp(v)).toBe("8.5.13");
  });
  it("rejects anything that isn't a PHP version", () => {
    for (const v of ["", "latest", "9.0", "8.5;calc", "../8.5", "8.5.13.1"]) expect(resolvePhp(v)).toBeUndefined();
  });
  it("shows the short version", () => expect(shortPhp("8.5.13")).toBe("8.5"));
});

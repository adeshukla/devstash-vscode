import { describe, expect, it } from "vitest";
import { composerShim } from "./composer";

describe("composerShim", () => {
  it("quotes both paths and passes the arguments through", () => {
    expect(composerShim("C:\\a b\\php.exe", "C:\\c (d)\\composer.phar")).toBe('@echo off\r\n"C:\\a b\\php.exe" "C:\\c (d)\\composer.phar" %*\r\n');
  });
  it.each(["C:\\100%\\php.exe", 'C:\\a"b\\php.exe', "C:\\a\r\ncalc.exe"])("refuses %j", (p) => {
    expect(() => composerShim(p, "C:\\composer.phar")).toThrow();
    expect(() => composerShim("C:\\php.exe", p)).toThrow();
  });
});

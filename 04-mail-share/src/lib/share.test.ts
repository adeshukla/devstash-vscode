import { describe, expect, it } from "vitest";
import { autoStopAt, isShareableUrl } from "./share";

describe("isShareableUrl", () => {
  it.each(["http://localhost:8080", "http://127.0.0.1:5510/x", "http://myapp.localhost:8080", "https://myapp.localhost"])("allows %s", (u) => {
    expect(isShareableUrl(u)).toBe(true);
  });
  it.each([
    "http://192.168.1.10:8080",
    "http://example.com",
    "mysql://127.0.0.1:3307",
    "ssh://localhost",
    "http://user:pass@localhost:8080",
    "http://localhost.evil.com",
    "not a url",
  ])("blocks %s", (u) => {
    expect(isShareableUrl(u)).toBe(false);
  });
});

describe("autoStopAt", () => {
  const t0 = new Date("2026-01-01T10:00:00Z");
  it("adds minutes", () => {
    expect(autoStopAt(t0, 60)?.toISOString()).toBe("2026-01-01T11:00:00.000Z");
  });
  it("caps at 24 hours", () => {
    expect(autoStopAt(t0, 100000)?.toISOString()).toBe("2026-01-02T10:00:00.000Z");
  });
  it("supports 'never' and rejects negatives", () => {
    expect(autoStopAt(t0, 0)).toBeUndefined();
    expect(() => autoStopAt(t0, -1)).toThrow();
  });
});

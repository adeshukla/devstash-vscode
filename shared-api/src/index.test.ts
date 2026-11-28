import { describe, expect, it } from "vitest";
import {
  API_VERSION,
  CoreMissingError,
  CoreTooOldError,
  EXTENSION_IDS,
  getCoreApi,
  getOptionalApi,
  isSafeName,
  isValidServiceId,
  type DevStackApi,
  type ExtensionsLike,
} from "./index";

function fakeExtensions(map: Record<string, unknown>): ExtensionsLike {
  return {
    getExtension<T>(id: string) {
      if (!(id in map)) return undefined;
      return { isActive: true, exports: map[id] as T, activate: async () => map[id] as T };
    },
  };
}

describe("getCoreApi", () => {
  it("returns the API when Core is new enough", async () => {
    const api = { apiVersion: API_VERSION } as DevStackApi;
    await expect(getCoreApi(fakeExtensions({ [EXTENSION_IDS.core]: api }))).resolves.toBe(api);
  });

  it("throws CoreMissingError when Core isn't installed", async () => {
    await expect(getCoreApi(fakeExtensions({}))).rejects.toBeInstanceOf(CoreMissingError);
  });

  it("throws CoreTooOldError when the API version is too low", async () => {
    const api = { apiVersion: 1 } as DevStackApi;
    await expect(getCoreApi(fakeExtensions({ [EXTENSION_IDS.core]: api }), { minApiVersion: 2 })).rejects.toBeInstanceOf(
      CoreTooOldError,
    );
  });
});

describe("getOptionalApi", () => {
  it("returns undefined for a missing extension", async () => {
    await expect(getOptionalApi(fakeExtensions({}), "databases")).resolves.toBeUndefined();
  });
});

describe("validators", () => {
  it.each(["web-server.php", "databases.mariadb", "core.live-server"])("accepts service id %s", (id) => {
    expect(isValidServiceId(id)).toBe(true);
  });

  it.each(["", "Web.Server", "a..b", "a b", "../x", "x;rm -rf"])("rejects service id %s", (id) => {
    expect(isValidServiceId(id)).toBe(false);
  });

  it.each(["myapp", "my-app-2", "a"])("accepts name %s", (name) => {
    expect(isSafeName(name)).toBe(true);
  });

  it.each(["MyApp", "-app", "app_db", "app;drop", "a".repeat(64), "../etc"])("rejects name %s", (name) => {
    expect(isSafeName(name)).toBe(false);
  });
});

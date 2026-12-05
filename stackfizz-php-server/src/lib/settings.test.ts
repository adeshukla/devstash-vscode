import { describe, expect, it } from "vitest";
import { applyForm, settingsMessage, type FormValues } from "./settings";

const messages = { php: "php", root: "root", domain: "domain", port: "port", memoryLimit: "mem", uploadMaxFilesize: "up", postMaxSize: "post", maxExecutionTime: "time" };
const empty: FormValues = { php: "", root: "", domain: "", port: "", memoryLimit: "", uploadMaxFilesize: "", postMaxSize: "", maxExecutionTime: "" };

describe("applyForm", () => {
  it("writes only what the user set and keeps other keys", () => {
    const r = applyForm({ databases: [{ engine: "mariadb", name: "shop" }], web: { server: "caddy" } }, { ...empty, php: "8.5", domain: "Shop.localhost", port: "8081" }, messages);
    expect(r).toEqual({
      ok: true,
      config: { databases: [{ engine: "mariadb", name: "shop" }], web: { server: "caddy", domain: "shop.localhost", port: 8081 }, php: "8.5" },
      limits: {},
    });
  });

  it("removes keys when fields are emptied", () => {
    const r = applyForm({ php: "8.5", web: { root: "public", domain: "a.localhost" } }, empty, messages);
    expect(r).toEqual({ ok: true, config: {}, limits: {} });
  });

  it("stores only limits that differ from the defaults", () => {
    const r = applyForm({}, { ...empty, memoryLimit: "512m", maxExecutionTime: "120" }, messages);
    expect(r).toMatchObject({ ok: true, limits: { memoryLimit: "512M" } });
  });

  it.each<[Partial<FormValues>, string]>([
    [{ php: "7.4" }, "php"],
    [{ domain: "evil.com" }, "domain"],
    [{ domain: "a.localhost\nevil" }, "domain"],
    [{ root: "../outside" }, "root"],
    [{ root: "C:/Windows" }, "root"],
    [{ root: "/etc" }, "root"],
    [{ port: "80" }, "port"],
    [{ port: "8080; rm" }, "port"],
    [{ memoryLimit: "lots" }, "memoryLimit"],
    [{ maxExecutionTime: "1.5" }, "maxExecutionTime"],
  ])("rejects %o (P9)", (patch, field) => {
    const r = applyForm({}, { ...empty, ...patch }, messages);
    expect(r.ok).toBe(false);
    expect(r.ok === false && Object.keys(r.errors)).toEqual([field]);
  });
});

describe("settingsMessage", () => {
  it("accepts save and ready", () => {
    expect(settingsMessage.safeParse({ type: "save", values: empty }).success).toBe(true);
    expect(settingsMessage.safeParse({ type: "ready" }).success).toBe(true);
  });
  it.each([{ type: "exec", cmd: "x" }, { type: "save", values: { ...empty, extra: "x" } }, { type: "save", values: { ...empty, php: 8 } }, { type: "save", values: { ...empty, root: "x".repeat(201) } }])(
    "rejects %o",
    (m) => expect(settingsMessage.safeParse(m).success).toBe(false),
  );
});

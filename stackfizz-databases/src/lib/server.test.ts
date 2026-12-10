import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { createServer, type AddressInfo } from "node:net";
import { join } from "node:path";
import { databaseNames, freeName, parseJsonObject, withDatabase, withoutDatabase } from "./projectConfig";
import { answers, blockedOr, BlockedError, minimalEnv, rootInitSql } from "./server";

describe("rootInitSql", () => {
  it("sets root's password, keeps root local and removes anonymous users and the test database", () => {
    const sql = rootInitSql("Abcdefgh12345678");
    expect(sql).toContain("ALTER USER 'root'@'localhost' IDENTIFIED BY 'Abcdefgh12345678';");
    expect(sql).toContain("DROP USER IF EXISTS ''@'localhost', ''@'%', 'root'@'%';");
    expect(sql).toContain("DROP DATABASE IF EXISTS test;");
    expect(sql).not.toMatch(/'root'@'%' IDENTIFIED/);
  });
  it("refuses passwords that could break out of the SQL string", () => {
    expect(() => rootInitSql("x'; DROP DATABASE a; --aaaaaaaa")).toThrow();
    expect(() => rootInitSql("short")).toThrow();
  });
});

describe("answers", () => {
  const listen = async (greeting?: string) => {
    const s = createServer((c) => void (c.on("error", () => undefined), greeting && c.write(greeting)));
    await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
    return { port: (s.address() as AddressInfo).port, close: () => s.close() };
  };
  it("waits for the greeting: an open port alone isn't a ready server", async () => {
    const silent = await listen();
    const ready = await listen("J");
    expect(await answers(silent.port, 100)).toBe(false);
    expect(await answers(ready.port)).toBe(true);
    silent.close();
    ready.close();
    expect(await answers(ready.port)).toBe(false);
  });
});

describe("process safety", () => {
  it("passes no secrets from VS Code's environment to MySQL", () => {
    process.env.GITHUB_TOKEN = "ghp_secret";
    expect(Object.keys(minimalEnv()).sort()).toEqual(["PATH", "SystemRoot", "TEMP", "TMP", "windir"]);
    expect(JSON.stringify(minimalEnv())).not.toContain("ghp_secret");
  });
  it("names a program Windows refused to start", () => {
    expect(blockedOr(Object.assign(new Error("x"), { code: "EACCES" }), "mysqld.exe")).toBeInstanceOf(BlockedError);
    expect(blockedOr(Object.assign(new Error("x"), { code: "ENOENT" }), "mysqld.exe")).not.toBeInstanceOf(BlockedError);
  });
});

describe("projectConfig", () => {
  it("adds, lists and removes our databases, leaving everything else alone", () => {
    const start = { php: "8.4", databases: [{ engine: "postgresql", name: "other" }] };
    const added = withDatabase(withDatabase(start, "shop"), "shop-test");
    expect(databaseNames(added)).toEqual(["shop", "shop-test"]);
    expect(added.php).toBe("8.4");
    expect(withDatabase(added, "shop")).toBe(added);
    const removed = withoutDatabase(withoutDatabase(added, "shop"), "shop-test");
    expect(removed).toEqual(start);
    expect(withoutDatabase({ databases: [{ engine: "mysql", name: "a" }] }, "a")).toEqual({});
  });
  it("rejects unsafe names and more than ten databases", () => {
    expect(() => withDatabase({}, "Bad Name")).toThrow();
    let c: Record<string, unknown> = {};
    for (let i = 0; i < 10; i++) c = withDatabase(c, `db-${i}`);
    expect(() => withDatabase(c, "db-10")).toThrow();
  });
  it("ignores malformed entries and files", () => {
    expect(databaseNames({ databases: [{ engine: "mysql", name: "../x" }, null, "x", { engine: "mysql", name: "ok" }] })).toEqual(["ok"]);
    expect(parseJsonObject("[1]")).toBeUndefined();
    expect(parseJsonObject("{oops")).toBeUndefined();
    expect(parseJsonObject(undefined)).toEqual({});
  });
  it("suggests the next free name", () => {
    expect(freeName("shop", [])).toBe("shop");
    expect(freeName("shop", ["shop", "shop-2"])).toBe("shop-3");
    expect(freeName("a".repeat(63), ["a".repeat(63)])).toHaveLength(63);
  });
});

describe("iconv stand-in", () => {
  const iconv = createRequire(__filename)(join(__dirname, "../stubs/iconv.cjs")) as { getDecoder(e: string): { write(b: Buffer): string; end(): string | undefined } };
  it("decodes legacy charsets through TextDecoder", () => {
    const d = iconv.getDecoder("cp1252");
    expect(d.write(Buffer.from([0x80, 0x41])) + (d.end() ?? "")).toBe("€A");
  });
  it("falls back to UTF-8 for unknown labels", () => {
    expect(iconv.getDecoder("no-such-charset").write(Buffer.from("héllo"))).toBe("héllo");
  });
});

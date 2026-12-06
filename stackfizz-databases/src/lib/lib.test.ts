import { describe, expect, it } from "vitest";
import { isSafeName } from "@devstack/api";
import { clientOptions, DEFAULT_SETTINGS, invalidSettings, myIni } from "./myIni";
import { dbNameFor, ident, userFor } from "./names";
import { connectionUrl, isReadOnly, redact } from "./sql";

describe("names", () => {
  it("turns folder names into safe database names", () => {
    expect(dbNameFor("My Shop!")).toBe("my-shop");
    expect(dbNameFor("___")).toBe("app");
    expect(dbNameFor("a".repeat(80))).toHaveLength(63);
    for (const n of ["Ünïcödé", "x y z", "--a--", "123"]) expect(isSafeName(dbNameFor(n))).toBe(true);
  });
  it("keeps user names within 32 characters and distinct", () => {
    const a = userFor("a-very-long-project-name-number-one");
    const b = userFor("a-very-long-project-name-number-two");
    expect(a.length).toBeLessThanOrEqual(32);
    expect(a).not.toBe(b);
    expect(userFor("shop")).toBe("shop");
  });
  it("refuses unsafe identifiers", () => {
    expect(ident("shop")).toBe("`shop`");
    expect(() => ident("x`; drop database y; --")).toThrow();
    expect(() => userFor("Bad Name")).toThrow();
  });
});

describe("myIni", () => {
  const paths = { basedir: "C:\\rt\\mariadb", datadir: "C:\\data", tmpdir: "C:\\tmp", filesDir: "C:\\files", errorLog: "C:\\logs\\err.log" };
  it("binds to this computer only and locks file access", () => {
    const ini = myIni(DEFAULT_SETTINGS, paths);
    for (const line of ["bind-address=127.0.0.1", "local-infile=0", 'secure-file-priv="C:/files"', "performance_schema=OFF", "mysqlx=OFF", "skip-log-bin", "port=3306", "innodb_buffer_pool_size=128M", 'datadir="C:/data"']) {
      expect(ini.split("\n")).toContain(line);
    }
  });
  it("scales the redo log with memory, within limits", () => {
    expect(myIni({ ...DEFAULT_SETTINGS, memoryMB: 8192 }, paths)).toContain("innodb_redo_log_capacity=2048M");
    expect(myIni({ ...DEFAULT_SETTINGS, memoryMB: 64 }, paths)).toContain("innodb_redo_log_capacity=48M");
  });
  it("refuses paths that could break the file", () => {
    expect(() => myIni(DEFAULT_SETTINGS, { ...paths, datadir: 'C:\\a"\nport=1' })).toThrow();
  });
  it("validates settings", () => {
    expect(invalidSettings(DEFAULT_SETTINGS)).toEqual([]);
    expect(invalidSettings({ ...DEFAULT_SETTINGS, port: 80, memoryMB: 1.5, maxConnections: 5000 })).toEqual(["port", "memoryMB", "maxConnections"]);
  });
  it("quotes client option values", () => {
    expect(clientOptions("u", 'p"w', 3306)).toContain('password="p\\"w"');
  });
});

describe("isReadOnly", () => {
  it.each(["SELECT * FROM users", "select 1;", "SHOW TABLES", "describe users", "EXPLAIN SELECT 1", "-- hi\nSELECT ';'", "SELECT 'delete; drop'"])("reads: %s", (q) => expect(isReadOnly(q)).toBe(true));
  it.each([
    "DELETE FROM users",
    "SELECT 1; DROP TABLE users",
    "SELECT * INTO OUTFILE 'x' FROM users",
    "SELECT * FROM users FOR UPDATE",
    "EXPLAIN ANALYZE DELETE FROM users",
    "/*!50000 DROP TABLE users */ SELECT 1",
    "WITH x AS (SELECT 1) DELETE FROM users",
    "",
  ])("asks first: %s", (q) => expect(isReadOnly(q)).toBe(false));
});

describe("connectionUrl and redact", () => {
  it("encodes every part", () => {
    expect(connectionUrl({ user: "shop", password: "a@b:c", host: "127.0.0.1", port: 3307, database: "shop" })).toBe("mysql://shop:a%40b%3Ac@127.0.0.1:3307/shop");
    expect(connectionUrl({ user: "shop", host: "127.0.0.1", port: 3306, database: "shop" })).toBe("mysql://shop@127.0.0.1:3306/shop");
  });
  it("hides passwords in log lines", () => {
    const pw = "Zx9Qw8Er7Ty6Ui5O";
    const line = `ALTER USER 'root'@'localhost' IDENTIFIED BY 'other'; secret ${pw}; password=hunter2; mysql://u:p4ss@h/db`;
    const out = redact(line, [pw]);
    expect(out).not.toContain(pw);
    expect(out).not.toContain("other");
    expect(out).not.toContain("hunter2");
    expect(out).not.toContain("p4ss");
  });
});

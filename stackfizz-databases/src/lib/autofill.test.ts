import { describe, expect, it } from "vitest";
import { envValues, laravelDriver, planEnv, planWpConfig, wpValues, type Connection } from "./autofill";

const c: Connection = { host: "127.0.0.1", port: 3307, database: "shop", user: "shop", password: "Abc123def456ghi789" };

describe("planEnv", () => {
  it("changes only DB lines and keeps comments, CRLF and quotes", () => {
    const env = ["APP_NAME=\"My App\"", "# keep me", "DB_CONNECTION=mysql", "DB_HOST=localhost # local", "DB_PORT=3306", "DB_DATABASE='old'", "DB_USERNAME=root", 'DB_PASSWORD=""', "MAIL_HOST=mailpit", ""].join("\r\n");
    const { text, changes } = planEnv(env, envValues(c, "mysql"));
    const lines = text.split("\r\n");
    expect(text.includes("\n") && !/[^\r]\n/.test(text)).toBe(true);
    expect(lines[0]).toBe('APP_NAME="My App"');
    expect(lines[1]).toBe("# keep me");
    expect(lines[2]).toBe("DB_CONNECTION=mysql");
    expect(lines[3]).toBe("DB_HOST=127.0.0.1 # local");
    expect(lines[4]).toBe("DB_PORT=3307");
    expect(lines[5]).toBe("DB_DATABASE='shop'");
    expect(lines[6]).toBe("DB_USERNAME=shop");
    expect(lines[7]).toBe(`DB_PASSWORD="${c.password}"`);
    expect(lines[8]).toBe("MAIL_HOST=mailpit");
    expect(lines).toHaveLength(10);
    expect(changes.map((x) => x.key)).toEqual(["DB_HOST", "DB_PORT", "DB_DATABASE", "DB_USERNAME", "DB_PASSWORD"]);
  });

  it("uncomments Laravel's SQLite-default lines in place", () => {
    const env = "DB_CONNECTION=sqlite\n# DB_HOST=127.0.0.1\n# DB_PORT=3306\n# DB_DATABASE=laravel\n# DB_USERNAME=root\n# DB_PASSWORD=\n\nSESSION_DRIVER=database\n";
    const { text } = planEnv(env, envValues(c, "mariadb"));
    expect(text).toBe(`DB_CONNECTION=mariadb\nDB_HOST=127.0.0.1\nDB_PORT=3307\nDB_DATABASE=shop\nDB_USERNAME=shop\nDB_PASSWORD=${c.password}\n\nSESSION_DRIVER=database\n`);
  });

  it("adds missing keys to an empty or DB-less file", () => {
    expect(planEnv("", { DB_HOST: "127.0.0.1" }).text).toBe("DB_HOST=127.0.0.1\n");
    expect(planEnv("APP_ENV=local\n", { DB_HOST: "127.0.0.1" }).text).toBe("APP_ENV=local\nDB_HOST=127.0.0.1\n");
  });

  it("updates DATABASE_URL only when it exists", () => {
    expect(planEnv("DATABASE_URL=x\n", {}, "mysql://a@b/c").text).toBe("DATABASE_URL=mysql://a@b/c\n");
    expect(planEnv("A=1\n", {}, "mysql://a@b/c").text).toBe("A=1\n");
  });

  it("reports nothing when the file already matches", () => {
    const first = planEnv("", envValues(c, "mysql")).text;
    expect(planEnv(first, envValues(c, "mysql")).changes).toEqual([]);
  });
});

describe("planWpConfig", () => {
  const wp = [
    "<?php",
    "/** The name of the database for WordPress */",
    "define( 'DB_NAME', 'database_name_here' );",
    'define("DB_USER", "username_here");',
    "define( 'DB_PASSWORD', 'password_here' );",
    "define( 'DB_HOST', 'localhost' );",
    "define( 'DB_CHARSET', 'utf8' );",
    "$table_prefix = 'wp_';",
  ].join("\r\n");

  it("changes only the four values, keeping quote style and CRLF", () => {
    const { text, changes, missing } = planWpConfig(wp, wpValues(c));
    expect(missing).toEqual([]);
    expect(changes.map((x) => x.key)).toEqual(["DB_NAME", "DB_USER", "DB_PASSWORD", "DB_HOST"]);
    expect(text).toBe(
      wp
        .replace("'database_name_here'", "'shop'")
        .replace('"username_here"', '"shop"')
        .replace("'password_here'", `'${c.password}'`)
        .replace("'localhost'", "'127.0.0.1:3307'"),
    );
  });

  it("escapes quotes in values and reports missing defines", () => {
    const r = planWpConfig("define('DB_NAME', 'a');", { DB_NAME: "it's", DB_HOST: "x" });
    expect(r.text).toBe("define('DB_NAME', 'it\\'s');");
    expect(r.missing).toEqual(["DB_HOST"]);
  });
});

describe("laravelDriver", () => {
  it("uses mariadb only when the app defines it", () => {
    expect(laravelDriver("'mariadb' => [", "mariadb")).toBe("mariadb");
    expect(laravelDriver("'mysql' => [", "mariadb")).toBe("mysql");
    expect(laravelDriver(undefined, "mariadb")).toBe("mysql");
    expect(laravelDriver("'mariadb' => [", "mysql")).toBe("mysql");
  });
});

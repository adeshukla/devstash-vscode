/// <reference types="mocha" />
// Runs the real MySQL server: start, create databases, query as the project user, stop.
// Opt-in, because it needs the unpacked MySQL zip (about 420 MB) that Core's runtime manager downloads:
//   $env:STACKFIZZ_MYSQL_DIR = "<folder with bin\mysqld.exe>"; corepack pnpm test:integration
import * as assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isAlive } from "../../../stackfizz/src/lib/pidFiles";
import { createDatabase, dropDatabase, listTables, page, runRead, runWrite, shutdown, useServerKey, withConnection } from "../../src/lib/db";
import { exportSql, importSql } from "../../src/lib/dump";
import { DEFAULT_SETTINGS } from "../../src/lib/myIni";
import { generatePassword } from "../../src/lib/secrets";
import { MySqlServer } from "../../src/lib/server";

const basedir = process.env.STACKFIZZ_MYSQL_DIR;
const PORT = 33061;

/** Working set of a process in MB, from tasklist (CSV: "name","pid","session","#","12,345 K"). */
function ramMB(pid: number): number {
  const out = spawnSync("tasklist.exe", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], { shell: false, encoding: "utf8" }).stdout;
  return Math.round(Number(out.split('","').at(-1)!.replace(/[^\d]/g, "")) / 1024);
}

(basedir ? suite : suite.skip)("MySQL server (STACKFIZZ_MYSQL_DIR)", function () {
  this.timeout(240_000);
  const rootPw = generatePassword(32);
  const settings = { ...DEFAULT_SETTINGS, port: PORT };
  let root: string;
  let server: MySqlServer;

  suiteSetup(() => {
    root = mkdtempSync(join(tmpdir(), "stackfizz-db-"));
    server = new MySqlServer({ root, basedir: basedir!, log: (l) => console.log(`    ${l}`), shutdown });
    useServerKey(join(server.dataDir, "public_key.pem"));
  });

  suiteTeardown(async () => {
    await server.stop(rootPw).catch(() => undefined);
    rmSync(root, { recursive: true, force: true });
  });

  test("first start creates the data folder; a restart takes < 5 s", async () => {
    const first = performance.now();
    await server.start(settings, rootPw);
    console.log(`    first start (with init): ${((performance.now() - first) / 1000).toFixed(1)} s`);
    await server.stop(rootPw);
    const t0 = performance.now();
    const lock = await server.start(settings, rootPw);
    const s = (performance.now() - t0) / 1000;
    console.log(`    start after init: ${s.toFixed(2)} s`);
    assert.ok(s < 5, `start took ${s.toFixed(1)} s`);
    console.log(`    idle RAM: ${ramMB(lock.pid)} MB`);
  });

  test("hardened: root works only with its password, no anonymous login, no test database", async () => {
    const dbs = await withConnection({ port: PORT, user: "root", password: rootPw }, async (c) => (await c.query("SHOW DATABASES"))[0] as Array<{ Database: string }>);
    assert.ok(!dbs.some((d) => d.Database === "test"));
    await assert.rejects(withConnection({ port: PORT, user: "root", password: "wrong" }, async () => undefined));
    await assert.rejects(withConnection({ port: PORT, user: "", password: "" }, async () => undefined));
    const vars = await withConnection({ port: PORT, user: "root", password: rootPw }, async (c) => (await c.query("SELECT @@bind_address b, @@local_infile l, @@performance_schema p"))[0] as Array<{ b: string; l: string; p: string }>);
    assert.deepEqual(vars[0], { b: "127.0.0.1", l: "0", p: "0" }); // strings: bigNumberStrings
  });

  test("each project user sees only its own database", async () => {
    const pwA = generatePassword();
    await createDatabase(PORT, rootPw, "app-a", "app-a", pwA);
    await createDatabase(PORT, rootPw, "app-b", "app-b", generatePassword());
    const a = { port: PORT, user: "app-a", password: pwA, database: "app-a" };
    await runWrite(a, "CREATE TABLE t (id INT PRIMARY KEY, name VARCHAR(20))");
    await runWrite(a, "INSERT INTO t VALUES (1, 'one'), (2, 'two')");
    const r = await runRead(a, "SELECT name FROM t ORDER BY id");
    assert.deepEqual(r.rows, [["one"], ["two"]]);
    const seen = await runRead(a, "SHOW DATABASES");
    assert.ok(!seen.rows.some(([d]) => d === "app-b"), "app-a can't see app-b");
    await assert.rejects(runRead({ ...a, database: "app-b" }, "SELECT 1"));
  });

  test("stays up after every start (init-file race in 0.0.1)", async () => {
    for (let i = 0; i < 10; i++) {
      await server.stop(rootPw);
      await server.start(settings, rootPw);
      await new Promise((r) => setTimeout(r, 1000));
      assert.ok(await server.live(), `server died after start ${i + 1}`);
    }
  });

  test("export and import keep the data (.sql and .sql.gz); the viewer reads it; remove drops it", async () => {
    const pw = generatePassword();
    await createDatabase(PORT, rootPw, "dump", "dump", pw);
    const login = { port: PORT, user: "dump", password: pw, database: "dump" };
    await runWrite(login, "CREATE TABLE notes (id INT PRIMARY KEY, text VARCHAR(50))");
    await runWrite(login, "INSERT INTO notes VALUES (1, 'Héllo नमस्ते 🎉'), (2, NULL)");
    for (const name of ["dump.sql", "dump.sql.gz"]) {
      const o = { ...login, binDir: server.binDir, tmpDir: join(root, "tmp"), file: join(root, name), signal: new AbortController().signal, onProgress: () => undefined };
      await exportSql(o);
      if (name === "dump.sql") assert.match(readFileSync(o.file, "utf8"), /CREATE TABLE `notes`/);
      await runWrite(login, "DELETE FROM notes");
      await importSql(o);
      const r = await runRead(login, "SELECT text FROM notes ORDER BY id");
      assert.deepEqual(r.rows, [["Héllo नमस्ते 🎉"], [null]]);
    }
    assert.deepEqual((await listTables(login)).map((t) => t.name), ["notes"]);
    assert.equal((await page(login, "notes", 0)).rows.length, 2);
    await dropDatabase(PORT, rootPw, "dump", "dump");
    await assert.rejects(runRead(login, "SELECT 1"));
  });

  test("stop leaves no mysqld running", async () => {
    const lock = await server.live();
    assert.ok(lock);
    await server.stop(rootPw);
    assert.equal(isAlive(lock.pid), false);
  });
});

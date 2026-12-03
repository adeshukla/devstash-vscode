/// <reference types="mocha" />
// End to end: a real PHP + Caddy site in VS Code (Windows x64 only).
// PHP and Caddy are copied from STACKFIZZ_TEST_RUNTIMES (<dir>/php/8.4.28, <dir>/caddy/2.11.9) into the
// test profile, so no download or consent prompt runs. Without it the suite is skipped.
import * as assert from "node:assert/strict";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import * as vscode from "vscode";
import WebSocket from "ws";

const RUNTIMES = [["php", "8.4.28"], ["caddy", "2.11.9"], ["composer", "2.11.3"]] as const;

interface Status {
  state: string;
  url?: string;
  message?: string;
}

function get(url: string, path: string, headers: Record<string, string> = {}): Promise<{ status: number; body: string; headers: Record<string, unknown> }> {
  const u = new URL(url);
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port: u.port, path, headers: { Host: u.host, ...headers } }, (res) => {
      let body = "";
      res.setEncoding("utf8").on("data", (c: string) => (body += c)).on("end", () => resolve({ status: res.statusCode ?? 0, body, headers: res.headers }));
    });
    req.on("error", reject).end();
  });
}

suite("PHP site end to end", function () {
  this.timeout(60000);
  // Two folders (sites.code-workspace), so site ids are web-server.php.<folder>.
  const folder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  const SITE = "web-server.php.site";
  const SITE2 = "web-server.php.site2";
  let url = "";

  suiteSetup(async function () {
    const source = process.env.STACKFIZZ_TEST_RUNTIMES;
    if (process.platform !== "win32" || !folder || !source) return this.skip();
    const ext = vscode.extensions.getExtension("devstash.stackfizz-php")!;
    const root = join(ext.extensionPath, ".vscode-test/user-data/User/globalStorage/devstash.stackfizz/runtimes");
    for (const [name, version] of RUNTIMES) {
      const dest = join(root, name, version);
      if (existsSync(join(dest, ".stackfizz-ready"))) continue;
      await mkdir(dest, { recursive: true });
      await cp(join(source, name, version), dest, { recursive: true });
      await writeFile(join(dest, ".stackfizz-ready"), "");
    }
    await ext.activate();
  });

  // No teardown on purpose: the first site is still running when VS Code closes, and
  // scripts/check-leftovers.mjs then checks that deactivate() stopped PHP and Caddy.

  test("starts within budget and serves PHP", async () => {
    const started = performance.now();
    const status = await vscode.commands.executeCommand<Status>("devstack.web.start", SITE);
    const ms = performance.now() - started;
    console.log(`    site start (warm runtimes): ${ms.toFixed(0)} ms`);
    assert.equal(status?.state, "running", status?.message);
    url = status.url!;
    assert.match(url, /^http:\/\/fixture\.localhost:\d+\/?$/);
    assert.ok(ms < 3000, `start took ${ms.toFixed(0)} ms`);

    const page = await get(url, "/");
    assert.equal(page.status, 200);
    assert.match(page.body, /PHP 8\.4\.28 says hello/);
    assert.match(page.body, /<script src="\/__stackfizz\/client\.js"><\/script>/, "live reload client injected");
    assert.equal(page.headers["cache-control"], "no-store");
    assert.equal(page.headers["x-powered-by"], undefined, "expose_php off");
  });

  test("puts composer.bat next to PHP for a project with composer.json", async () => {
    const ext = vscode.extensions.getExtension("devstash.stackfizz-php")!;
    const shim = join(ext.extensionPath, ".vscode-test/user-data/User/globalStorage/devstash.stackfizz-php/bin/8.4.28/composer.bat");
    for (let i = 0; i < 50 && !existsSync(shim); i++) await new Promise((r) => setTimeout(r, 100));
    assert.match(await readFile(shim, "utf8"), /php\.exe" ".*composer\.phar" %\*/);
  });

  test("shows the error bar with an Open log link on a fatal error", async () => {
    const page = await get(url, "/fatal.php");
    assert.match(page.body, /Open log<\/a>/);
    assert.match(page.body, /:\/\/devstash\.stackfizz-php\/log\?site=web-server\.php\.site"/);
  });

  test("runs a second site on the same shared web server; stopping one leaves the other", async () => {
    const second = await vscode.commands.executeCommand<Status>("devstack.web.start", SITE2);
    assert.equal(second?.state, "running", second?.message);
    assert.match(second.url!, /^http:\/\/site2\.localhost:\d+\/?$/);
    assert.equal(new URL(second.url!).port, new URL(url).port, "one Caddy, one port");
    assert.match((await get(second.url!, "/")).body, /second site on PHP 8\.4\.28/);
    assert.match((await get(url, "/")).body, /says hello/);

    await vscode.commands.executeCommand("devstack.web.stop", SITE2);
    assert.equal((await get(second.url!, "/")).status, 421, "stopped site's host is gone");
    assert.equal((await get(url, "/")).status, 200, "first site still serves");
  });

  test("blocks hidden files and foreign hosts", async () => {
    assert.equal((await get(url, "/.private.txt")).status, 404);
    assert.equal((await get(url, "/.stackfizz.json")).status, 404);
    assert.equal((await get(url, "/%2eprivate.txt")).status, 404);
    assert.equal((await get(url, "/", { Host: "evil.example" })).status, 421);
  });

  test("saving a PHP file reloads the page within budget", async () => {
    const u = new URL(url);
    const ws = new WebSocket(`ws://127.0.0.1:${u.port}/__stackfizz/reload`, { headers: { Host: u.host, Origin: `http://${u.host}` } });
    await new Promise((resolve, reject) => ws.once("open", resolve).once("error", reject));
    const file = join(folder!, "index.php");
    const text = await readFile(file, "utf8");
    const got = new Promise<string>((resolve) => ws.once("message", (m: Buffer) => resolve(m.toString())));
    const saved = performance.now();
    await writeFile(file, text.replace("hello", "hello again"));
    try {
      const message = await got;
      const ms = performance.now() - saved;
      console.log(`    save -> reload message: ${ms.toFixed(0)} ms`);
      assert.deepEqual(JSON.parse(message), { type: "reload" });
      assert.ok(ms < 300, `reload took ${ms.toFixed(0)} ms`);
      assert.match((await get(url, "/")).body, /hello again/, "no stale page");
    } finally {
      ws.close();
      await writeFile(file, text);
    }
  });
});

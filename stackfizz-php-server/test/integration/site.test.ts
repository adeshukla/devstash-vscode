/// <reference types="mocha" />
// End to end: a real PHP + Caddy site in VS Code (Windows x64 only).
// PHP and Caddy are copied from STACKFIZZ_TEST_RUNTIMES (<dir>/php/8.5.13, <dir>/caddy/2.11.9) into the
// test profile, so no download or consent prompt runs. Without it the suite is skipped.
import * as assert from "node:assert/strict";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as vscode from "vscode";
import WebSocket from "ws";

const RUNTIMES = [["php", "8.5.13"], ["caddy", "2.11.9"], ["composer", "2.11.3"]] as const;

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
    // Core counts a runtime as installed when its ready marker holds the manifest's sha256.
    const core = vscode.extensions.getExtension("devstash.stackfizz")!;
    const manifest = JSON.parse(await readFile(join(core.extensionPath, "runtimes/manifest.json"), "utf8")) as { runtimes: { name: string; version: string; platform: string; sha256: string }[] };
    for (const [name, version] of RUNTIMES) {
      const sha = manifest.runtimes.find((r) => r.name === name && r.version === version && r.platform === "win32-x64")?.sha256;
      assert.ok(sha, `${name} ${version} is not in Core's manifest`);
      const dest = join(root, name, version);
      if (existsSync(join(dest, ".stackfizz-ready")) && (await readFile(join(dest, ".stackfizz-ready"), "utf8")).trim() === sha) continue;
      await mkdir(dest, { recursive: true });
      await cp(join(source, name, version), dest, { recursive: true });
      await writeFile(join(dest, ".stackfizz-ready"), sha);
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
    assert.match(page.body, /PHP 8\.5\.13 says hello/);
    assert.match(page.body, /<script src="\/__stackfizz\/client\.js"><\/script>/, "live reload client injected");
    assert.doesNotMatch(page.body, /Deprecated/, "deprecation notices go to the log, not the page");
    assert.equal(page.headers["cache-control"], "no-store");
    assert.equal(page.headers["x-powered-by"], undefined, "expose_php off");
  });

  test("puts composer.bat next to PHP for a project with composer.json", async () => {
    const ext = vscode.extensions.getExtension("devstash.stackfizz-php")!;
    const shim = join(ext.extensionPath, ".vscode-test/user-data/User/globalStorage/devstash.stackfizz-php/bin/8.5.13/composer.bat");
    for (let i = 0; i < 50 && !existsSync(shim); i++) await new Promise((r) => setTimeout(r, 100));
    assert.match(await readFile(shim, "utf8"), /php\.exe" ".*composer\.phar" %\*/);
  });

  test("a new terminal in the site's folder gets its php and composer, also with a second site running", async () => {
    const second = await vscode.commands.executeCommand<Status>("devstack.web.start", SITE2); // has no composer.json
    assert.equal(second?.state, "running", second?.message);
    const out = join(tmpdir(), `stackfizz-php-terminal-${process.pid}.txt`);
    const script = join(tmpdir(), `stackfizz-php-terminal-${process.pid}.ps1`);
    await rm(out, { force: true });
    await writeFile(script, [
      `$o = '${out}'`,
      `try { (php -v)[0] | Out-File -Encoding utf8 $o } catch { "php missing" | Out-File -Encoding utf8 $o }`,
      `try { (composer -V 2>&1 | Select-Object -First 1) | Out-File -Append -Encoding utf8 $o } catch { "composer missing" | Out-File -Append -Encoding utf8 $o }`,
      `"END" | Out-File -Append -Encoding utf8 $o`,
    ].join("\r\n"));
    const term = vscode.window.createTerminal({ name: "php check", cwd: vscode.workspace.workspaceFolders![0]!.uri, shellPath: "powershell.exe", shellArgs: ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script] });
    term.show(); // the shell starts once the terminal has a size
    try {
      for (let i = 0; i < 150 && !(existsSync(out) && (await readFile(out, "utf8")).includes("END")); i++) await new Promise((r) => setTimeout(r, 200));
      const text = await readFile(out, "utf8");
      assert.match(text, /PHP 8\.5\.13 \(cli\)/);
      assert.match(text, /Composer version 2\.11\.3/);
    } finally {
      term.dispose();
      await vscode.commands.executeCommand("devstack.web.stop", SITE2);
      await rm(out, { force: true });
      await rm(script, { force: true });
    }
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
    assert.match((await get(second.url!, "/")).body, /second site on PHP 8\.5\.13/);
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

  test("routes like a PHP host (pretty URLs, PATH_INFO, static files) and never serves PHP source", async () => {
    for (const path of ["/blog/hello-world?x=1", "/wp-json/wp/v2/posts", "/index.php/foo/bar", "/INDEX.PHP"]) {
      const r = await get(url, path);
      assert.equal(r.status, 200, path);
      assert.match(r.body, /says hello/, `${path} runs index.php`);
    }
    const css = await get(url, "/style.css");
    assert.equal(css.status, 200);
    assert.doesNotMatch(css.body, /__stackfizz/, "static files are sent as they are");
    // Windows opens index.php for these names: they must never return the file as text.
    for (const path of ["/index.php.", "/index.php%2e", "/index.php::$DATA", "/index.php%3a%3a$DATA", "/fatal.php%20", "/Index.Php%2e%2e"]) {
      const r = await get(url, path);
      assert.doesNotMatch(r.body, /<\?(php|=)/, `${path} leaked PHP source`);
      assert.notEqual(r.status, 200, path);
    }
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

  test("when another program has the port, both sites still share one port", async () => {
    await vscode.commands.executeCommand("devstack.web.stop", SITE);
    const port = Number(new URL(url).port);
    const other = createServer().listen(port, "127.0.0.1");
    await new Promise((resolve, reject) => other.once("listening", resolve).once("error", reject));
    try {
      const first = await vscode.commands.executeCommand<Status>("devstack.web.start", SITE);
      const second = await vscode.commands.executeCommand<Status>("devstack.web.start", SITE2);
      assert.equal(first?.state, "running", first?.message);
      assert.equal(second?.state, "running", second?.message);
      const p1 = new URL(first.url!).port;
      assert.notEqual(Number(p1), port, "busy port not used");
      assert.equal(new URL(second.url!).port, p1, "second site joins the shared port");
      assert.equal((await get(second.url!, "/")).status, 200);
      url = first.url!;
      await vscode.commands.executeCommand("devstack.web.stop", SITE2);
    } finally {
      other.close();
    }
  });
});

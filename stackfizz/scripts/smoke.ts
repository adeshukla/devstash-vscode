/**
 * Cross-platform smoke test for the Live Server and port tools, without VS Code.
 * Build + run:  node scripts/build-smoke.mjs && node .tmp/smoke.cjs
 * Prints one line per check and exits with code 1 if any check fails.
 */
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket from "ws";
import { CLIENT_PATH, LiveServer, RELOAD_PATH } from "../src/lib/liveServer";
import { findFree, isFree } from "../src/lib/ports";
import { whoUses } from "../src/lib/portOwner";

let failed = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}

function get(port: number, path: string, host = `localhost:${port}`): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, path, headers: { Host: host } }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (body += c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

async function main(): Promise<void> {
  console.log(`DevStack smoke test on ${process.platform} ${process.arch}, Node ${process.version}`);
  const dir = await mkdtemp(join(tmpdir(), "stackfizz-smoke-"));
  await writeFile(join(dir, "index.html"), "<html><body><h1>Hi</h1></body></html>");
  await writeFile(join(dir, "style.css"), "h1{color:red}");
  await writeFile(join(dir, ".env"), "DB_PASSWORD=secret");
  await mkdir(join(dir, "sub"));
  await writeFile(join(dir, "sub", "index.html"), "<p>sub</p>");

  const preferred = await findFree(5510);
  const server = new LiveServer({ root: dir, port: preferred, host: "127.0.0.1" });
  const port = await server.start();
  check("server starts on a free port", port === preferred, `port ${port}`);
  check("port now reported busy", !(await isFree(port)));

  const home = await get(port, "/");
  check("serves index.html with reload client", home.status === 200 && home.body.includes(CLIENT_PATH));
  check("serves CSS", (await get(port, "/style.css")).body === "h1{color:red}");
  check("folder redirect", (await get(port, "/sub")).status === 301);
  check("folder index", (await get(port, "/sub/")).body.includes("<p>sub</p>"));
  check("blocks .env", (await get(port, "/.env")).status === 404);
  for (const attack of [
    "/..%5C..%5CWindows%5Cwin.ini",
    "/%2e%2e%5c%2e%2e%5cWindows%5cwin.ini",
    "/C:%5CWindows%5Cwin.ini",
    "/..%2F..%2Fetc%2Fpasswd",
    "/%5C%5C127.0.0.1%5Cc$%5Cwindows%5Cwin.ini",
  ]) {
    const r = await get(port, attack);
    check(`blocks traversal ${attack}`, r.status === 404 || r.status === 400, `status ${r.status}`);
  }
  check("blocks foreign Host header", (await get(port, "/", "evil.com")).status === 403);

  const ws = new WebSocket(`ws://127.0.0.1:${port}${RELOAD_PATH}`, { headers: { Host: `localhost:${port}` } });
  await new Promise((r, j) => {
    ws.once("open", r);
    ws.once("error", j);
  });
  const messages: string[] = [];
  ws.on("message", (m) => messages.push(String(m)));
  server.notify(join(dir, "style.css"));
  await new Promise((r) => setTimeout(r, 300));
  server.notify(join(dir, "index.html"));
  await new Promise((r) => setTimeout(r, 300));
  check("live reload messages", messages.join(",") === '{"type":"css"},{"type":"reload"}', messages.join(","));
  ws.close();

  const owner = await whoUses(port);
  // Some Windows builds leave fresh listeners out of the OS port table (netstat and Get-NetTCPConnection
  // alike). Then there's nothing to name; the UI already says "in use". A wrong answer still fails.
  if (owner === undefined && process.platform === "win32") console.log("SKIP  whoUses finds this process  (Windows did not list the port)");
  else check("whoUses finds this process", owner?.pid === process.pid, JSON.stringify(owner));

  await server.stop();
  check("port free after stop", await isFree(port));
  await rm(dir, { recursive: true, force: true });

  console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error("FAIL  smoke test crashed:", error);
  process.exit(1);
});

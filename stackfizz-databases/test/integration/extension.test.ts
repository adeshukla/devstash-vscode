/// <reference types="mocha" />
import * as assert from "node:assert/strict";
import * as vscode from "vscode";

const ID = "devstash.stackfizz-databases";

suite("Stackfizz Databases in VS Code", () => {
  suiteSetup(async () => {
    const ext = vscode.extensions.getExtension(ID);
    assert.ok(ext, `extension ${ID} is installed`);
    const start = performance.now();
    await ext.activate();
    const ms = performance.now() - start;
    console.log(`    activation: ${ms.toFixed(1)} ms`);
    assert.ok(ms < (process.env.CI ? 500 : 100), `activation took ${ms.toFixed(0)} ms`);
  });

  test("registers every contributed command", async () => {
    const ext = vscode.extensions.getExtension(ID)!;
    const contributed = (ext.packageJSON as { contributes: { commands: Array<{ command: string }> } }).contributes.commands.map((c) => c.command);
    const registered = new Set(await vscode.commands.getCommands(true));
    for (const id of contributed) assert.ok(registered.has(id), id);
  });

  test("exports the Databases API", () => {
    const api = vscode.extensions.getExtension(ID)!.exports as Record<string, unknown>;
    for (const fn of ["listDatabases", "getConnection", "getPassword"]) assert.equal(typeof api[fn], "function", fn);
  });

  // The MySQL download is Windows x64 only until v0.2; everywhere else Start must say so.
  (process.platform === "win32" && process.arch === "x64" ? test.skip : test)("Start explains that the server is Windows only", async () => {
    const s = await vscode.commands.executeCommand<{ state: string; message?: string }>("devstack.db.start");
    assert.equal(s.state, "error");
    assert.match(s.message ?? "", /runs on Windows \(x64\) for now/);
  });
});

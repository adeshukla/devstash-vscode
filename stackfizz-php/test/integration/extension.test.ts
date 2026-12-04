/// <reference types="mocha" />
import * as assert from "node:assert/strict";
import * as vscode from "vscode";

const ID = "devstash.stackfizz-php";

suite("Stackfizz PHP Server in VS Code", () => {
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
});

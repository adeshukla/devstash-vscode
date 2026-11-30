/// <reference types="mocha" />
import * as assert from "node:assert/strict";
import * as vscode from "vscode";

const ID = "devstash.stackfizz-theme";
const config = () => vscode.workspace.getConfiguration();
const user = (key: string) => config().inspect(key)?.globalValue;

suite("Stackfizz Theme in VS Code", () => {
  suiteSetup(async () => {
    const ext = vscode.extensions.getExtension(ID);
    assert.ok(ext, `extension ${ID} is installed`);
    assert.equal(ext.isActive, false, "does not activate at startup");
    const t = performance.now();
    await ext.activate();
    const ms = performance.now() - t;
    console.log(`    activation: ${ms.toFixed(1)} ms`);
    assert.ok(ms < (process.env.CI ? 500 : 100), `activation took ${ms.toFixed(0)} ms`);
  });

  test("registers every contributed command", async () => {
    const ext = vscode.extensions.getExtension(ID)!;
    const contributed = (ext.packageJSON as { contributes: { commands: Array<{ command: string }> } }).contributes.commands.map((c) => c.command);
    const registered = new Set(await vscode.commands.getCommands(true));
    assert.deepEqual(contributed.filter((id) => !registered.has(id)), []);
  });

  test("both themes load and can be selected", async () => {
    for (const name of ["Stackfizz Night", "Stackfizz Day"]) {
      await config().update("workbench.colorTheme", name, vscode.ConfigurationTarget.Global);
      assert.equal(config().get("workbench.colorTheme"), name);
    }
    await config().update("workbench.colorTheme", undefined, vscode.ConfigurationTarget.Global);
  });

  test("the activity bar view is contributed and opens", async () => {
    const pkg = vscode.extensions.getExtension(ID)!.packageJSON as { contributes: { viewsContainers: { activitybar: Array<{ id: string; icon: string }> } } };
    assert.equal(pkg.contributes.viewsContainers.activitybar[0]?.id, "stackfizz-theme");
    const registered = new Set(await vscode.commands.getCommands(true));
    assert.ok(registered.has("devstack.theme.view.focus"), "view focus command exists");
    await vscode.commands.executeCommand("devstack.theme.view.focus");
  });

  test("the Customize panel opens and writes nothing until you change something", async () => {
    const before = [user("workbench.colorCustomizations"), user("editor.tokenColorCustomizations")];
    await vscode.commands.executeCommand("devstack.theme.customize");
    await new Promise((r) => setTimeout(r, 500));
    assert.deepEqual([user("workbench.colorCustomizations"), user("editor.tokenColorCustomizations")], before);
    await vscode.commands.executeCommand("workbench.action.closeActiveEditor");
  });
});

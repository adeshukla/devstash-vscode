// Restricted Mode (docs/SECURITY.md P10): the fixture folder opens untrusted; nothing may start or download.
// Run by scripts/test-restricted.mjs (test-cli always passes --disable-workspace-trust, so it can't run this).
import * as assert from "node:assert/strict";
import * as vscode from "vscode";

interface Status {
  state: string;
  url?: string;
  message?: string;
}

export async function run(): Promise<void> {
  assert.equal(vscode.workspace.isTrusted, false, "the folder must open untrusted");
  await vscode.extensions.getExtension("devstash.stackfizz-php")!.activate();
  const status = await vscode.commands.executeCommand<Status>("devstack.web.start");
  assert.notEqual(status?.state, "running");
  assert.equal(status?.url, undefined);
  assert.match(status?.message ?? "", /Restricted Mode/);
  console.log("    ✔ Restricted Mode: start refused, nothing spawned or downloaded");
}

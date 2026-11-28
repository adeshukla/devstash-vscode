/// <reference types="mocha" />
import * as assert from "node:assert/strict";
import * as vscode from "vscode";
import { API_VERSION, EXTENSION_IDS, type DevStackApi } from "@devstack/api";

suite("Stackfizz in VS Code", () => {
  let api: DevStackApi;
  let activationMs: number;

  suiteSetup(async () => {
    const ext = vscode.extensions.getExtension<DevStackApi>(EXTENSION_IDS.core);
    assert.ok(ext, `extension ${EXTENSION_IDS.core} is installed`);
    const t = performance.now();
    api = await ext.activate();
    activationMs = performance.now() - t;
    console.log(`    activation: ${activationMs.toFixed(1)} ms`);
  });

  test("returns the Core API", () => {
    assert.equal(api.apiVersion, API_VERSION);
  });

  test("registers every contributed command", async () => {
    const ext = vscode.extensions.getExtension(EXTENSION_IDS.core)!;
    const contributed = (ext.packageJSON as { contributes: { commands: Array<{ command: string }> } }).contributes.commands.map((c) => c.command);
    const registered = new Set(await vscode.commands.getCommands(true));
    assert.deepEqual(contributed.filter((id) => !registered.has(id)), []);
  });

  test("registers the Live Server provider", () => {
    const live = api.getServices().find((s) => s.id === "core.live-server");
    assert.ok(live, "core.live-server is registered");
    assert.equal(live.status.state, "stopped");
  });

  test("Start All serves the fixture and Stop All stops it", async () => {
    await vscode.commands.executeCommand("stackfizz.startAll");
    const live = api.getServices().find((s) => s.id === "core.live-server")!;
    assert.equal(live.status.state, "running", live.status.message ?? "Live Server did not start");
    const res = await fetch(live.status.url!);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /Integration test page/);
    await vscode.commands.executeCommand("stackfizz.stopAll");
    assert.equal(api.getServices().find((s) => s.id === "core.live-server")!.status.state, "stopped");
  });

  test("Doctor runs", async () => {
    await vscode.commands.executeCommand("stackfizz.doctor");
  });

  test("runtimes API only accepts manifest entries", async () => {
    assert.deepEqual(await api.runtimes.installed(), []);
    await assert.rejects(() => api.runtimes.ensure({ name: "not-in-manifest", version: "1.0.0" }), /isn't in/);
  });

  test("Stackfizz: Language switches Core's text at once, without a reload", async () => {
    const config = vscode.workspace.getConfiguration("stackfizz");
    const spec = { name: "not-in-manifest", version: "1.0.0" };
    try {
      await config.update("language", "hi", vscode.ConfigurationTarget.Global);
      await assert.rejects(() => api.runtimes.ensure(spec), /रनटाइम सूची/);
      await config.update("language", "es", vscode.ConfigurationTarget.Global);
      await assert.rejects(() => api.runtimes.ensure(spec), /lista de entornos/);
    } finally {
      await config.update("language", undefined, vscode.ConfigurationTarget.Global);
    }
    await assert.rejects(() => api.runtimes.ensure(spec), /isn't in Stackfizz's runtime list/);
  });

  // Shared CI runners are several times slower than a dev machine; 500 ms there still catches a real regression.
  const budgetMs = process.env.CI ? 500 : 100;
  test(`activates in under ${budgetMs} ms`, () => {
    assert.ok(activationMs < budgetMs, `activation took ${activationMs.toFixed(1)} ms`);
  });
});

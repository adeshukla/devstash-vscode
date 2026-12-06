// Bundles test/integration/*.test.ts into .tmp/integration/ for @vscode/test-cli (see .vscode-test.mjs).
import * as esbuild from "esbuild";
import { copyFileSync } from "node:fs";

await esbuild.build({
  entryPoints: ["test/integration/extension.test.ts", "test/integration/runtime.test.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  outdir: ".tmp/integration",
  outExtension: { ".js": ".cjs" },
  external: ["vscode"],
  logLevel: "info",
});

// lib/db.ts loads the driver from its own folder (dist/mysql.js in the VSIX).
copyFileSync("dist/mysql.js", ".tmp/integration/mysql.js");

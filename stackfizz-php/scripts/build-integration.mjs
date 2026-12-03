// Bundles test/integration/*.test.ts into .tmp/integration/ for @vscode/test-cli (see .vscode-test.mjs).
import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["test/integration/extension.test.ts", "test/integration/site.test.ts", "test/integration/restricted.test.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  outdir: ".tmp/integration",
  outExtension: { ".js": ".cjs" },
  external: ["vscode"],
  logLevel: "info",
});

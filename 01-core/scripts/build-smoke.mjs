// Bundles scripts/smoke.ts into .tmp/smoke.cjs (one file, runs with plain `node`, no install needed).
import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["scripts/smoke.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  outfile: ".tmp/smoke.cjs",
  external: ["bufferutil", "utf-8-validate"],
  logLevel: "info",
});

// Writes themes/*.json from src/lib/palette.ts (the panel uses the same code). palette.test.ts fails if they drift.
import * as esbuild from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

mkdirSync(".tmp", { recursive: true });
await esbuild.build({ entryPoints: ["src/lib/palette.ts"], bundle: true, platform: "node", format: "cjs", outfile: ".tmp/palette.cjs", logLevel: "warning" });
const { themeFile } = createRequire(import.meta.url)("../.tmp/palette.cjs");
for (const variant of ["night", "day"]) {
  const file = `themes/stackfizz-${variant}-color-theme.json`;
  writeFileSync(file, JSON.stringify(themeFile(variant), null, 2) + "\n");
  console.log(`Wrote ${file}`);
}

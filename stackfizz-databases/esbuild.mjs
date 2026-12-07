// Bundles the extension into dist/extension.js and the mysql2 driver into dist/mysql.js (loaded on first use). Usage: node esbuild.mjs [--production] [--watch]
import * as esbuild from "esbuild";

const production = process.argv.includes("--production");
const watch = process.argv.includes("--watch");

const ctx = await esbuild.context({
  entryPoints: { extension: "src/extension.ts", mysql: "src/mysql.ts" },
  bundle: true,
  format: "cjs",
  platform: "node",
  target: "node22",
  outdir: "dist",
  external: ["vscode"],
  // Not needed for a local utf8mb4 server; see the files for why (docs/TECH.md bundle budget).
  alias: { "iconv-lite": "./src/stubs/iconv.cjs", "aws-ssl-profiles": "./src/stubs/aws-ssl-profiles.cjs" },
  minify: production,
  sourcemap: !production,
  sourcesContent: false,
  legalComments: production ? "linked" : "none",
  logLevel: "info",
});

if (watch) {
  await ctx.watch();
} else {
  await ctx.rebuild();
  await ctx.dispose();
}

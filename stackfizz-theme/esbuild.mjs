// Bundles the extension (dist/extension.js) and the Customize panel script (dist/webview/customize.js).
// Usage: node esbuild.mjs [--production] [--watch]
import * as esbuild from "esbuild";
import { readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";

const production = process.argv.includes("--production");
const watch = process.argv.includes("--watch");
const common = { bundle: true, minify: production, sourcemap: !production, sourcesContent: false, logLevel: "info" };

const ext = await esbuild.context({
  ...common,
  entryPoints: ["src/extension.ts"],
  format: "cjs",
  platform: "node",
  target: "node22",
  outfile: "dist/extension.js",
  external: ["vscode"],
  legalComments: production ? "linked" : "none",
  metafile: production,
});
const web = await esbuild.context({
  ...common,
  entryPoints: ["src/webview/customize.ts"],
  format: "iife",
  platform: "browser",
  target: "es2022",
  outfile: "dist/webview/customize.js",
});

if (watch) {
  await Promise.all([ext.watch(), web.watch()]);
} else {
  const [result] = await Promise.all([ext.rebuild(), web.rebuild()]);
  await Promise.all([ext.dispose(), web.dispose()]);
  if (production) writeNotices(result.metafile);
}

/** Same as stackfizz/esbuild.mjs: the licence text of every package bundled into dist/extension.js. */
function writeNotices(metafile) {
  const dirs = new Set();
  for (const input of Object.keys(metafile.inputs)) {
    const m = /^(.*node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?(?:@[^\\/]+[\\/])?[^\\/]+)/.exec(input);
    if (m) dirs.add(realpathSync(m[1]));
  }
  const parts = ["Third-party software bundled into Stackfizz Theme (dist/extension.js).\n"];
  for (const dir of [...dirs].sort()) {
    const pkg = JSON.parse(readFileSync(`${dir}/package.json`, "utf8"));
    const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
    if (!file) throw new Error(`No license file in ${pkg.name}; add its notice by hand before publishing.`);
    parts.push(`${"=".repeat(72)}\n${pkg.name} ${pkg.version} (${pkg.license})\n${"=".repeat(72)}\n${readFileSync(`${dir}/${file}`, "utf8").trim()}\n`);
  }
  writeFileSync("dist/THIRD-PARTY-NOTICES.txt", parts.join("\n"));
  console.log(`Wrote dist/THIRD-PARTY-NOTICES.txt (${dirs.size} packages).`);
}

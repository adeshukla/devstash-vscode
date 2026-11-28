// Bundles the extension into dist/extension.js. Usage: node esbuild.mjs [--production] [--watch]
import * as esbuild from "esbuild";
import { readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";

const production = process.argv.includes("--production");
const watch = process.argv.includes("--watch");

const ctx = await esbuild.context({
  entryPoints: ["src/extension.ts"],
  bundle: true,
  format: "cjs",
  platform: "node",
  target: "node22",
  outfile: "dist/extension.js",
  // bufferutil/utf-8-validate are optional speed-ups for ws; it works without them.
  external: ["vscode", "bufferutil", "utf-8-validate"],
  minify: production,
  sourcemap: !production,
  sourcesContent: false,
  legalComments: production ? "linked" : "none",
  metafile: production,
  logLevel: "info",
});

if (watch) {
  await ctx.watch();
} else {
  const result = await ctx.rebuild();
  await ctx.dispose();
  if (production) writeNotices(result.metafile);
}

/**
 * MIT/ISC require the copyright and license text to travel with the code. The bundle inlines
 * third-party packages, so list exactly the ones that ended up in it, with their full license text.
 */
function writeNotices(metafile) {
  const dirs = new Set();
  for (const input of Object.keys(metafile.inputs)) {
    const m = /^(.*node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?(?:@[^\\/]+[\\/])?[^\\/]+)/.exec(input);
    if (m) dirs.add(realpathSync(m[1]));
  }
  const parts = ["Third-party software bundled into Stackfizz (dist/extension.js).\n"];
  for (const dir of [...dirs].sort()) {
    const pkg = JSON.parse(readFileSync(`${dir}/package.json`, "utf8"));
    const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
    if (!file) throw new Error(`No license file in ${pkg.name}; add its notice by hand before publishing.`);
    parts.push(`${"=".repeat(72)}\n${pkg.name} ${pkg.version} (${pkg.license})\n${"=".repeat(72)}\n${readFileSync(`${dir}/${file}`, "utf8").trim()}\n`);
  }
  writeFileSync("dist/THIRD-PARTY-NOTICES.txt", parts.join("\n"));
  console.log(`Wrote dist/THIRD-PARTY-NOTICES.txt (${dirs.size} packages).`);
}

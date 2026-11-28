// Bundles the extension into dist/extension.js and dist/format.js. Usage: node esbuild.mjs [--production] [--watch]
import * as esbuild from "esbuild";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const production = process.argv.includes("--production");
const watch = process.argv.includes("--watch");

// esbuild-wasm runs in-process from its browser entry (docs/PROGRESS.md, spike). That entry reads
// `self`; point it at a module-local alias so no global is created in the shared extension host.
mkdirSync("dist", { recursive: true });
copyFileSync(createRequire(import.meta.url).resolve("esbuild-wasm/esbuild.wasm"), "dist/esbuild.wasm");

const ctx = await esbuild.context({
  // format.js holds Prettier and is loaded on the first format, so startup only parses extension.js.
  entryPoints: { extension: "src/extension.ts", format: "src/lib/format.ts" },
  bundle: true,
  format: "cjs",
  platform: "node",
  target: "node22",
  outdir: "dist",
  external: ["vscode"],
  define: { self: "__stackfizzGlobal" },
  banner: { js: "var __stackfizzGlobal = globalThis;" },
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

/** Same as stackfizz/esbuild.mjs, plus the Go runtime that is compiled into esbuild.wasm. */
function writeNotices(metafile) {
  const dirs = new Set();
  for (const input of Object.keys(metafile.inputs)) {
    const m = /^(.*node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?(?:@[^\\/]+[\\/])?[^\\/]+)/.exec(input);
    if (m) dirs.add(realpathSync(m[1]));
  }
  const parts = ["Third-party software bundled into Stackfizz Minify & Format (dist/extension.js, dist/format.js, dist/esbuild.wasm).\n"];
  for (const dir of [...dirs].sort()) {
    const pkg = JSON.parse(readFileSync(`${dir}/package.json`, "utf8"));
    const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
    if (!file) throw new Error(`No license file in ${pkg.name}; add its notice by hand before publishing.`);
    parts.push(`${"=".repeat(72)}\n${pkg.name} ${pkg.version} (${pkg.license})\n${"=".repeat(72)}\n${readFileSync(`${dir}/${file}`, "utf8").trim()}\n`);
  }
  parts.push(`${"=".repeat(72)}\nGo runtime and wasm_exec.js, compiled into esbuild.wasm (BSD-3-Clause)\n${"=".repeat(72)}\n${goLicense()}\n`);
  writeFileSync("dist/THIRD-PARTY-NOTICES.txt", parts.join("\n"));
  console.log(`Wrote dist/THIRD-PARTY-NOTICES.txt (${dirs.size} packages + Go runtime).`);
}

// A function declaration, so it is hoisted above the top-level await.
function goLicense() {
  return `Copyright 2009 The Go Authors.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

   * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
   * Neither the name of Google LLC nor the names of its
contributors may be used to endorse or promote products derived from
this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`;
}

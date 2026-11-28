// Fails if any production dependency of a workspace package uses a license outside the allowlist.
// Also writes THIRD-PARTY-NOTICES.md with the license of every production dependency.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const ALLOWED = new Set([
  "MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "0BSD", "BlueOak-1.0.0", "Unlicense", "CC0-1.0",
]);

// Prefer pnpm's own JS entry (set when run through `pnpm run licenses`), so no shell is needed.
// Fallback: Windows needs a shell to run pnpm.cmd; the arguments are constants, so this is safe.
const ARGS = ["licenses", "list", "--prod", "--json", "-r"];
const pnpmPath = process.env.npm_execpath;
let raw;
if (pnpmPath && /pnpm/i.test(pnpmPath)) {
  raw = /\.[cm]?js$/.test(pnpmPath)
    ? execFileSync(process.execPath, [pnpmPath, ...ARGS], { encoding: "utf8" }) // pnpm installed as JS
    : execFileSync(pnpmPath, ARGS, { encoding: "utf8" }); // pnpm installed as a native binary
} else {
  raw = execFileSync("pnpm", ARGS, { encoding: "utf8", shell: process.platform === "win32" });
}

let data = {};
try {
  data = JSON.parse(raw || "{}");
} catch {
  console.error("Couldn't parse `pnpm licenses list` output.");
  process.exit(1);
}

const problems = [];
const lines = ["# Third-party notices", "", "Production dependencies bundled into the extensions:", ""];
for (const [license, packages] of Object.entries(data)) {
  for (const pkg of packages) {
    lines.push(`- ${pkg.name} (${(pkg.versions ?? [pkg.version]).join(", ")}): ${license}`);
    const ok = license.split(/\s+OR\s+|[()]/).some((l) => ALLOWED.has(l.trim()));
    if (!ok) problems.push(`${pkg.name}: ${license}`);
  }
}

writeFileSync("THIRD-PARTY-NOTICES.md", lines.join("\n") + "\n");

if (problems.length) {
  console.error("Licenses not on the allowlist:\n" + problems.join("\n"));
  process.exit(1);
}
console.log("Licenses OK. THIRD-PARTY-NOTICES.md updated.");

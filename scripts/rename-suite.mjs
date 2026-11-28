// Renames the working name "devstack" / "DevStack" across the repo.
// Usage: node scripts/rename-suite.mjs --to nimbus --display "Nimbus" [--dry-run]
// Run BEFORE the first Marketplace publish: extension IDs can't change afterwards.
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const args = process.argv.slice(2);
const get = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const to = get("--to");
const display = get("--display");
const dryRun = args.includes("--dry-run");

if (!to || !display || !/^[a-z][a-z0-9-]{1,30}$/.test(to)) {
  console.error('Usage: node scripts/rename-suite.mjs --to <lowercase-id> --display "<Display Name>" [--dry-run]');
  process.exit(2);
}

const SKIP_DIRS = new Set(["node_modules", "dist", "out", ".git", ".vscode-test", "coverage"]);
const TEXT_EXT = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md", ".yml", ".yaml", ".ps1", ".html", ".css", ".svg", ".txt"]);
const SELF = "rename-suite.mjs";

let changed = 0;
function walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry) || entry === SELF) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full);
      continue;
    }
    if (!TEXT_EXT.has(extname(entry)) && entry !== "LICENSE") continue;
    const before = readFileSync(full, "utf8");
    const after = before
      .replaceAll("DevStack", display)
      .replaceAll("DEVSTACK", to.toUpperCase().replaceAll("-", "_"))
      .replaceAll("devstack", to);
    if (after !== before) {
      changed++;
      console.log((dryRun ? "[dry-run] " : "") + full);
      if (!dryRun) writeFileSync(full, after);
    }
  }
}

walk(".");
console.log(`${dryRun ? "Would change" : "Changed"} ${changed} files. Now run: pnpm install && pnpm check`);

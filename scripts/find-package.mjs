// Prints the folder of the workspace package with the given name.
// Usage: node scripts/find-package.mjs stackfizz
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const wanted = process.argv[2];
if (!wanted) {
  console.error("Usage: node scripts/find-package.mjs <package-name>");
  process.exit(2);
}

for (const dir of readdirSync(".", { withFileTypes: true })) {
  if (!dir.isDirectory() || dir.name.startsWith(".") || dir.name === "node_modules") continue;
  const file = join(dir.name, "package.json");
  if (!existsSync(file)) continue;
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  if (pkg.name === wanted) {
    console.log(dir.name);
    process.exit(0);
  }
}
console.error(`No package named "${wanted}"`);
process.exit(1);

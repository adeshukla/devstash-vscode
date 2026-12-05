// Restricted Mode integration test (docs/SECURITY.md P10). @vscode/test-cli always passes
// --disable-workspace-trust, so this starts VS Code itself: own profile, trust prompt off, and the
// fixture copied outside the repo (folders inside an extension under development are trusted).
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { downloadAndUnzipVSCode } from "@vscode/test-electron";

const profile = resolve(".vscode-test/user-data-restricted");
rmSync(profile, { recursive: true, force: true });
mkdirSync(resolve(profile, "User"), { recursive: true });
writeFileSync(resolve(profile, "User/settings.json"), JSON.stringify({ "security.workspace.trust.startupPrompt": "never" }));
const site = resolve(tmpdir(), "stackfizz-php-untrusted-site");
rmSync(site, { recursive: true, force: true });
cpSync("test/fixtures/site", site, { recursive: true });

const code = await downloadAndUnzipVSCode("1.105.0");
const args = [
  site,
  "--no-sandbox",
  "--disable-gpu-sandbox",
  "--disable-updates",
  "--skip-welcome",
  "--skip-release-notes",
  "--disable-extensions",
  `--user-data-dir=${profile}`,
  `--extensions-dir=${resolve(".vscode-test/extensions")}`,
  `--extensionDevelopmentPath=${resolve(".")}`,
  `--extensionDevelopmentPath=${resolve("../stackfizz")}`,
  `--extensionTestsPath=${resolve(".tmp/integration/restricted.test.cjs")}`,
];
const child = spawn(code, args, { shell: false, stdio: "inherit" });
child.on("exit", (status) => {
  console.log(status === 0 ? "Restricted Mode test passed." : "Restricted Mode test failed.");
  process.exit(status ?? 1);
});

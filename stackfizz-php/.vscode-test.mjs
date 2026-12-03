// Integration test config for @vscode/test-cli. Run: pnpm --filter stackfizz-php test:integration
// Core (../stackfizz) is loaded too: this extension lists it in extensionDependencies. Build Core first.
import { defineConfig } from "@vscode/test-cli";

export default defineConfig({
  files: ".tmp/integration/**/*.test.cjs",
  version: "1.105.0", // matches engines.vscode
  extensionDevelopmentPath: [".", "../stackfizz"],
  workspaceFolder: "./test/fixtures/site",
  launchArgs: ["--disable-extensions", "--disable-workspace-trust"],
  mocha: { ui: "tdd", timeout: 20000 },
});

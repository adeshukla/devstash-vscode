// Integration test config for @vscode/test-cli. Run: pnpm --filter stackfizz-databases test:integration
// Core (../stackfizz) is loaded too: this extension lists it in extensionDependencies. Build Core first.
import { defineConfig } from "@vscode/test-cli";

export default defineConfig({
  label: "activation",
  version: "1.105.0", // matches engines.vscode
  extensionDevelopmentPath: [".", "../stackfizz"],
  skipExtensionDependencies: true, // Core comes from ../stackfizz above, not the Marketplace
  launchArgs: ["--disable-extensions", "--disable-workspace-trust"],
  files: ".tmp/integration/*.test.cjs",
  mocha: { ui: "tdd", timeout: 20000 },
});

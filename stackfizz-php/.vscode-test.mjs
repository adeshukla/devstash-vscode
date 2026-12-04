// Integration test config for @vscode/test-cli. Run: pnpm --filter stackfizz-php test:integration
// Core (../stackfizz) is loaded too: this extension lists it in extensionDependencies. Build Core first.
import { defineConfig } from "@vscode/test-cli";

const common = {
  version: "1.105.0", // matches engines.vscode
  extensionDevelopmentPath: [".", "../stackfizz"],
  launchArgs: ["--disable-extensions", "--disable-workspace-trust"],
  mocha: { ui: "tdd", timeout: 20000 },
};

// Restricted Mode runs separately: scripts/test-restricted.mjs.
export default defineConfig([
  // No folder open: nothing activates us at startup, so activation time is measured for real.
  { ...common, label: "activation", files: ".tmp/integration/extension.test.cjs" },
  // Two PHP fixture sites, started and fetched over HTTP (site.test.ts; needs STACKFIZZ_TEST_RUNTIMES).
  { ...common, label: "site", files: ".tmp/integration/site.test.cjs", workspaceFolder: "./test/fixtures/sites.code-workspace" },
]);

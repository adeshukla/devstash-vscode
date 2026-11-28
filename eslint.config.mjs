// @ts-check
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["**/dist/**", "**/node_modules/**", "**/out/**", "**/.tmp/**", "**/*.vsix", "**/.vscode-test/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts"],
    rules: {
      // Security: never build shell commands from strings.
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "child_process",
              importNames: ["exec", "execSync"],
              message: "Use spawn/execFile with an args array and shell: false (docs/SECURITY-PLAN.md T2).",
            },
            {
              name: "node:child_process",
              importNames: ["exec", "execSync"],
              message: "Use spawn/execFile with an args array and shell: false (docs/SECURITY-PLAN.md T2).",
            },
          ],
        },
      ],
      "no-eval": "error",
      "no-new-func": "error",
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["**/*.mjs"],
    languageOptions: { globals: { process: "readonly", console: "readonly" } },
  },
);

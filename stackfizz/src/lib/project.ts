import type { ExtensionKey, ProjectType } from "@devstack/api";

/**
 * Guesses the project type from the file and folder names at the project root.
 * Pure function: the VS Code layer passes in the names, so this is easy to unit-test.
 */
export function detectFromFiles(names: readonly string[]): { type: ProjectType; suggested: ExtensionKey[] } {
  const has = (n: string) => names.includes(n);

  if (has("artisan") && has("composer.json")) {
    return { type: "laravel", suggested: ["webServer", "databases", "mailShare"] };
  }
  if (has("wp-config.php") || has("wp-config-sample.php") || has("wp-content")) {
    return { type: "cms", suggested: ["webServer", "databases", "mailShare"] };
  }
  if (has("composer.json") || names.some((n) => n.endsWith(".php"))) {
    return { type: "php", suggested: ["webServer", "databases"] };
  }
  if (has("package.json")) {
    return { type: "node", suggested: ["databases", "utilities"] };
  }
  if (has("pyproject.toml") || has("requirements.txt")) {
    return { type: "python", suggested: ["databases"] };
  }
  if (has("index.html")) {
    return { type: "static", suggested: ["utilities"] };
  }
  return { type: "unknown", suggested: [] };
}

/** Whether to show the one-time "Install PHP Server" hint for a workspace. */
export function shouldSuggestPhpServer(type: ProjectType, s: { published: boolean; installed: boolean; shownBefore: boolean }): boolean {
  return (type === "php" || type === "laravel" || type === "cms") && s.published && !s.installed && !s.shownBefore;
}

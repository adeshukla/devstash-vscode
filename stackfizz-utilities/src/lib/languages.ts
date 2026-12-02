/**
 * Which formatter handles a file. Kept apart from format.ts so the extension can read it without
 * loading any formatter.
 */

/** VS Code language ID → Prettier parser. */
export const PARSERS: Record<string, string> = {
  javascript: "babel",
  javascriptreact: "babel",
  typescript: "typescript",
  typescriptreact: "typescript",
  json: "json",
  jsonc: "jsonc",
  json5: "json5",
  css: "css",
  scss: "scss",
  less: "less",
  html: "html",
  vue: "vue",
  markdown: "markdown",
  mdx: "mdx",
  yaml: "yaml",
  graphql: "graphql",
  svelte: "svelte",
  handlebars: "glimmer",
  xml: "xml",
  xsl: "xml",
  svg: "xml",
};

/** Formatters that aren't a plain Prettier parser. */
export type Special = "php" | "blade" | "python" | "go" | "sql";
const SPECIAL: Record<string, Special> = {
  php: "php",
  blade: "blade",
  python: "python",
  go: "go",
  sql: "sql",
  mysql: "sql",
  pgsql: "sql",
  postgres: "sql",
};

/** By file name, for files VS Code opens as plain text when the language's own extension isn't installed. */
const BY_EXTENSION: Array<[RegExp, string]> = [
  [/\.blade\.php$/i, "blade"],
  [/\.(component|ng)\.html$/i, "angular"],
  [/\.svelte$/i, "svelte"],
  [/\.(hbs|handlebars)$/i, "handlebars"],
  [/\.(xml|svg|xsd|xsl|xslt|xaml|plist|csproj|vbproj|fsproj|props|targets|resx|rss|atom|wsdl|kml|gpx)$/i, "xml"],
  [/\.sql$/i, "sql"],
  [/\.py$/i, "python"],
  [/\.go$/i, "go"],
];

export type Formatter = { parser: string } | { special: Special };

export function formatterFor(languageId: string, fileName = ""): Formatter | undefined {
  const byName = BY_EXTENSION.find(([re]) => re.test(fileName))?.[1];
  // A file name wins for templates VS Code only knows as html/php (Angular, Blade).
  if (byName === "angular" && languageId === "html") return { parser: "angular" };
  if (byName === "blade" && (languageId === "php" || languageId === "html" || languageId === "plaintext")) return { special: "blade" };
  for (const id of [languageId, byName]) {
    if (!id) continue;
    if (id in SPECIAL) return { special: SPECIAL[id]! };
    if (id in PARSERS) return { parser: PARSERS[id]! };
  }
  return undefined;
}

/** Language IDs to register the VS Code formatter for (Format Document, Format Selection, format on save). */
export const FORMAT_LANGUAGES = [...Object.keys(PARSERS), ...Object.keys(SPECIAL)];

/** What Minify does with a file: esbuild (JS/TS/CSS), JSON, HTML, SVG, PHP/Blade templates, or SCSS/Less. */
export type Minifier = "esbuild" | "json" | "html" | "svg" | "php" | "blade" | "scss" | "less";
export function minifierFor(languageId: string, fileName = ""): Minifier | undefined {
  if (/\.min\./i.test(fileName)) return undefined; // already minified
  if (/\.svg$/i.test(fileName) || languageId === "svg") return "svg";
  if (languageId === "blade" || /\.blade\.php$/i.test(fileName)) return "blade";
  if (languageId === "php" || /\.(php|phtml)$/i.test(fileName)) return "php";
  if (languageId === "scss" || /\.scss$/i.test(fileName)) return "scss";
  if (languageId === "less" || /\.less$/i.test(fileName)) return "less";
  if (languageId === "html" || /\.html?$/i.test(fileName)) return "html";
  if (languageId === "json" || languageId === "jsonc" || /\.jsonc?$/i.test(fileName)) return "json";
  if (["javascript", "javascriptreact", "typescript", "typescriptreact", "css"].includes(languageId) || /\.(m?js|cjs|jsx|tsx?|mts|cts|css)$/i.test(fileName)) {
    return /\.d\.[cm]?ts$/i.test(fileName) ? undefined : "esbuild";
  }
  return undefined;
}

/** `app.ts` → `app.min.js`, `style.css` → `style.min.css`, `page.blade.php` → `page.min.blade.php` (Laravel needs the .blade.php ending). */
export function minifiedName(fileName: string): string {
  if (/\.blade\.php$/i.test(fileName)) return fileName.replace(/\.blade\.php$/i, ".min.blade.php");
  const m = /^(.*?)(\.[^./\\]+)?$/.exec(fileName)!;
  const ext = (m[2] ?? "").toLowerCase();
  const out = /^\.(tsx?|jsx|mts|cts)$/.test(ext) ? ".js" : m[2] ?? "";
  return `${m[1]}.min${out}`;
}

/** Language ID for a file on disk (Explorer commands work on files that aren't open). */
export function languageFromName(fileName: string): string {
  if (/\.blade\.php$/i.test(fileName)) return "blade";
  const ext = /\.([^./\\]+)$/.exec(fileName)?.[1]?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    ts: "typescript", mts: "typescript", cts: "typescript", tsx: "typescriptreact", jsx: "javascriptreact",
    js: "javascript", mjs: "javascript", cjs: "javascript", css: "css", json: "json", html: "html", htm: "html", svg: "xml",
    php: "php", phtml: "php", scss: "scss", less: "less",
  };
  return map[ext] ?? "plaintext";
}

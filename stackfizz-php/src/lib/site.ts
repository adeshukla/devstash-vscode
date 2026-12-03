import type { DevStackConfig, ProjectType } from "@devstack/api";
import { classifyChanges } from "../../../stackfizz/src/lib/liveServer";

/** Zero-config defaults for a project folder (docs/PLAN.md feature 1). */

/** "My Shop_v2" → "my-shop-v2", so http://my-shop-v2.localhost works. */
export function slug(folderName: string): string {
  const s = folderName
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63)
    .replace(/-+$/, "");
  return s || "site";
}

export interface SiteDefaults {
  domain: string;
  /** Relative to the project, "." for the project root. */
  root: string;
}

/**
 * Laravel (and any project with public/index.php but no index.php at the root) serves public/;
 * CMS and plain PHP serve the project root. A root or domain in .stackfizz.json always wins.
 */
export function siteDefaults(folderName: string, type: ProjectType, rootNames: readonly string[], hasPublicIndex: boolean, config?: DevStackConfig): SiteDefaults {
  const publicRoot = type === "laravel" || (hasPublicIndex && !rootNames.includes("index.php") && type !== "cms");
  return {
    domain: config?.web?.domain ?? `${slug(folderName)}.localhost`,
    root: config?.web?.root ?? (publicRoot ? "public" : "."),
  };
}

/** Folders the app or tools write to on their own: watching them would reload in a loop. */
const IGNORED = new Set(["vendor", "node_modules", ".git", ".vscode", ".idea", ".stackfizz"]);
const IGNORED_PAIRS = [
  ["storage"], // Laravel: compiled views, logs, cache
  ["bootstrap", "cache"],
  ["wp-content", "cache"],
  ["wp-content", "uploads"],
];
const RELOAD = /\.(php|js|mjs|html?|twig)$/i;

/** One file change relative to the project → what the browser should do. */
export function changeKind(relativePath: string): "css" | "reload" | "ignore" {
  const parts = relativePath.split(/[\\/]/).filter(Boolean);
  if (parts.some((p) => IGNORED.has(p.toLowerCase()))) return "ignore";
  if (IGNORED_PAIRS.some((pair) => pair.every((p, i) => parts[i]?.toLowerCase() === p))) return "ignore";
  if (/\.css$/i.test(relativePath)) return "css";
  return RELOAD.test(relativePath) ? "reload" : "ignore"; // .blade.php ends in .php
}

/** A debounced batch (git pull, save all) → one message, or nothing. CSS-only batches hot-swap. */
export function batchKind(relativePaths: readonly string[]): "css" | "reload" | undefined {
  const relevant = relativePaths.filter((p) => changeKind(p) !== "ignore");
  return relevant.length ? classifyChanges(relevant) : undefined;
}

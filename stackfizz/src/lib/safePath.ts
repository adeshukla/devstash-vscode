import { isAbsolute, relative, resolve, sep } from "node:path";

/**
 * Resolves `requested` inside `root` and returns the absolute path, or undefined if it would
 * escape the root (path traversal, absolute paths, other drives). Used by the Live Server and
 * by archive extraction (zip-slip protection). See docs/SECURITY-PLAN.md T4.
 */
export function resolveInside(root: string, requested: string): string | undefined {
  if (requested.includes("\0")) return undefined;
  let decoded: string;
  try {
    decoded = decodeURIComponent(requested);
  } catch {
    return undefined;
  }
  const cleaned = decoded.replace(/^[/\\]+/, "");
  if (isAbsolute(cleaned) || /^[a-zA-Z]:/.test(cleaned)) return undefined;
  const absRoot = resolve(root);
  const target = resolve(absRoot, cleaned);
  const rel = relative(absRoot, target);
  if (rel === "") return target;
  if (rel.startsWith("..") || isAbsolute(rel) || rel.split(sep).includes("..")) return undefined;
  return target;
}

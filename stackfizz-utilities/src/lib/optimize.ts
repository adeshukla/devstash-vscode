/**
 * HTML minify and SVG optimize. Bundled into dist/optimize.js and loaded on first use.
 * Both are pure JavaScript and run inside the extension host.
 */
import { minify } from "html-minifier-terser";
import { optimize } from "svgo/browser";

/** A syntax error with the line it was found on, in the same shape the extension shows for other tools. */
export class OptimizeError extends Error {
  constructor(
    readonly reason: string,
    readonly line: number,
  ) {
    super(`${reason} (line ${line})`);
  }
}

/**
 * Minifies HTML, including inline CSS and JS. Keeps one space where whitespace was (safe for inline
 * text), and leaves template code (`<?php ?>`, `<% %>`, `{{ }}`) untouched.
 */
export async function minifyHtml(text: string): Promise<string> {
  const out = await minify(text, {
    collapseWhitespace: true,
    conservativeCollapse: true,
    removeComments: true,
    minifyCSS: true,
    minifyJS: true,
    collapseBooleanAttributes: true,
    removeRedundantAttributes: true,
    removeScriptTypeAttributes: true,
    removeStyleLinkTypeAttributes: true,
    useShortDoctype: true,
    ignoreCustomFragments: [/<%[\s\S]*?%>/, /<\?[\s\S]*?\?>/, /\{\{[\s\S]*?\}\}/, /\{!![\s\S]*?!!\}/],
  });
  return keepFinalNewline(text, out);
}

/** Optimizes an SVG with SVGO's default preset (keeps the viewBox), in several passes. */
export function optimizeSvg(text: string): string {
  try {
    return keepFinalNewline(text, optimize(text, { multipass: true }).data);
  } catch (error) {
    const e = error as { reason?: string; line?: number; message?: string };
    if (typeof e.line === "number") throw new OptimizeError(e.reason ?? String(e.message), e.line);
    throw error;
  }
}

/** Like the other minifiers: no trailing whitespace, and the original final newline (or lack of one) is kept. */
function keepFinalNewline(original: string, out: string): string {
  const trimmed = out.trimEnd();
  return original.endsWith("\n") ? `${trimmed}\n` : trimmed;
}

/**
 * HTML, PHP/Blade template and SCSS/Less minify, and SVG optimize. Bundled into dist/optimize.js
 * and loaded on first use. All pure JavaScript, running inside the extension host.
 */
import { minify } from "html-minifier-terser";
import { optimize } from "svgo/browser";
import type { AnyNode, Root } from "postcss";
import less from "postcss-less";
import scss from "postcss-scss";
import { minifyPhpBlock } from "./phpmin";
import { onlyRegions, phpRegions } from "./templates";

export { minifyPhpCode } from "./phpmin";

/** A syntax error with the line it was found on, in the same shape the extension shows for other tools. */
export class OptimizeError extends Error {
  constructor(
    readonly reason: string,
    readonly line: number,
  ) {
    super(`${reason} (line ${line})`);
  }
}

/** Template code the HTML minifier must leave exactly as written. */
const TEMPLATE_FRAGMENTS = [/<%[\s\S]*?%>/, /<\?[\s\S]*?\?>/, /\{\{[\s\S]*?\}\}/, /\{!![\s\S]*?!!\}/];
const BLADE_FRAGMENTS = [/@php\b[\s\S]*?@endphp\b/, /@verbatim\b[\s\S]*?@endverbatim\b/];

/**
 * Minifies HTML, including inline CSS and JS. Keeps one space where whitespace was (safe for inline
 * text), and leaves template code (`<?php ?>`, `<% %>`, `{{ }}`) untouched.
 */
export async function minifyHtml(text: string, extraFragments: RegExp[] = []): Promise<string> {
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
    ignoreCustomFragments: [...TEMPLATE_FRAGMENTS, ...extraFragments],
  });
  return keepFinalNewline(text, out);
}

/**
 * Minifies a PHP or Blade template: every PHP block is minified (comments and whitespace out,
 * strings kept), then the HTML, CSS and JS around them. Blade comments are removed; `@php` and
 * `@verbatim` blocks are left as written.
 */
export async function minifyTemplate(text: string, kind: "php" | "blade"): Promise<string> {
  let src = kind === "blade" ? text.replace(/\{\{--[\s\S]*?--\}\}/g, "") : text;
  const regions = phpRegions(src);
  // A block with no ?> runs to the end of the file. It is pure PHP, so keep it away from the HTML minifier.
  let tail = "";
  const last = regions.at(-1);
  if (last && last.end === src.length && !src.trimEnd().endsWith("?>")) {
    tail = minifyPhpBlock(src.slice(last.start));
    src = src.slice(0, last.start);
    regions.pop();
  }
  for (const r of [...regions].reverse()) src = src.slice(0, r.start) + minifyPhpBlock(src.slice(r.start, r.end)) + src.slice(r.end);
  if (!src.trim()) return keepFinalNewline(text, tail);
  // Nothing but PHP blocks: no HTML to minify, just drop the whitespace between them.
  if (onlyRegions(src, phpRegions(src))) return keepFinalNewline(text, src.replace(/\?>\s+<\?/g, "?><?").trim() + tail);
  const html = await minifyHtml(src, kind === "blade" ? BLADE_FRAGMENTS : []);
  return keepFinalNewline(text, html.trim() + tail);
}

/**
 * Minifies SCSS or Less without compiling it: the real SCSS/Less parser reads the file, then
 * comments (except `/*! … *\/`) and whitespace are dropped. Variables, mixins and nesting stay.
 */
export function minifyStyles(text: string, lang: "scss" | "less"): string {
  const syntax = lang === "scss" ? scss : less;
  let root: Root;
  try {
    root = syntax.parse(text);
  } catch (error) {
    const e = error as { reason?: string; line?: number };
    if (typeof e.line === "number") throw new OptimizeError(e.reason ?? String(error), e.line);
    throw error;
  }
  root.walk((node: AnyNode) => {
    if (node.type === "comment") {
      if (!node.text.startsWith("!")) node.remove();
      return;
    }
    const raws = node.raws as Record<string, unknown>;
    raws.before = "";
    raws.after = "";
    raws.semicolon = false;
    if (node.type === "decl") {
      raws.between = ":";
      delete raws.value;
      node.value = squeeze(node.value);
      if (node.important) raws.important = "!important";
    } else if (node.type === "rule") {
      raws.between = "";
      delete raws.selector;
      node.selector = squeeze(node.selector).replace(/\s*([>+~])\s*/g, "$1");
    } else if (node.type === "atrule") {
      raws.between = "";
      delete raws.params;
      node.params = squeeze(node.params);
      // Less mixin calls (.m();) and variables (@a: 1;) carry their own spacing.
      const lessNode = node as { mixin?: boolean; variable?: boolean };
      if (!lessNode.mixin && !lessNode.variable) raws.afterName = node.params ? " " : "";
    }
  });
  root.raws.after = "";
  root.raws.semicolon = false;
  return keepFinalNewline(text, root.toString(syntax));
}

/** Collapses whitespace outside quotes and drops it after commas and colons (`(min-width: 1px)`, `$v: 8px`). */
function squeeze(value: string): string {
  return value
    .split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/)
    .map((part, i) => (i % 2 ? part : part.replace(/\s+/g, " ").replace(/\s*,\s*/g, ",").replace(/:\s+/g, ":")))
    .join("")
    .trim();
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

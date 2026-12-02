/**
 * Formatting for every supported language. Bundled into its own file (dist/format.js) and loaded on
 * the first format; Svelte (dist/svelte.js) and the WASM formatters load on first use of their language.
 * Everything runs inside the extension host: no program is started.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "prettier";
import * as prettier from "prettier/standalone";
import * as angular from "prettier/plugins/angular";
import * as babel from "prettier/plugins/babel";
import * as estree from "prettier/plugins/estree";
import * as glimmer from "prettier/plugins/glimmer";
import * as graphql from "prettier/plugins/graphql";
import * as html from "prettier/plugins/html";
import * as markdown from "prettier/plugins/markdown";
import * as postcss from "prettier/plugins/postcss";
import * as typescript from "prettier/plugins/typescript";
import * as yaml from "prettier/plugins/yaml";
import php from "@prettier/plugin-php/standalone";
import xml from "@prettier/plugin-xml";
import * as ruff from "@wasm-fmt/ruff_fmt/web";
import * as gofmt from "@wasm-fmt/gofmt/web";
import * as sqlfmt from "@wasm-fmt/sql_fmt/web";
import { formatterFor, PARSERS, type Special } from "./languages";
import { formatTemplate, onlyRegions, phpRegions } from "./templates";
import { cleanWhitespace } from "./text";

export { PARSERS };

const plugins: Plugin[] = [angular, babel, estree, glimmer, graphql, html, markdown, postcss, typescript, yaml, php, xml];

export interface FormatOptions {
  /** Spaces per indent level; `useTabs` wins when true. From the editor. */
  tabWidth: number;
  useTabs: boolean;
  printWidth: number;
  singleQuote: boolean;
  semi: boolean;
  trailingComma: "all" | "es5" | "none";
  /** Blank lines kept in a row by the whitespace cleanup used for other languages. */
  maxBlankLines: number;
}

/** A syntax error, with the line counted in the whole file. */
export class FormatSyntaxError extends Error {
  constructor(
    readonly reason: string,
    readonly line: number,
  ) {
    super(`${reason} (line ${line})`);
  }
}

/** Reads a .wasm file shipped next to this bundle. Tests point it at node_modules. */
export let readWasm = (file: string): Uint8Array => readFileSync(join(__dirname, file));
export function setWasmReader(reader: (file: string) => Uint8Array): void {
  readWasm = reader;
}
const ready = new Set<string>();
function initOnce(file: string, init: (bytes: Uint8Array) => unknown): void {
  if (ready.has(file)) return;
  init(readWasm(file));
  ready.add(file);
}

/** prettier-plugin-svelte bundles the Svelte compiler (1.3 MB), so it has its own file. */
let svelte: Promise<Plugin> | undefined;
const sveltePlugin = () => (svelte ??= import("./svelte").then((m) => m.plugin));

/**
 * Formats a whole document, or only `range` (offsets) of it. Languages no formatter knows get a
 * whitespace cleanup instead, so one click always does something useful.
 */
export async function formatText(
  text: string,
  languageId: string,
  options: FormatOptions,
  range?: { start: number; end: number },
  fileName = "",
): Promise<string> {
  const formatter = formatterFor(languageId, fileName);
  if (!formatter) {
    if (!range) return ensureFinalNewline(cleanWhitespace(text, options.maxBlankLines));
    return text.slice(0, range.start) + cleanWhitespace(text.slice(range.start, range.end), options.maxBlankLines) + text.slice(range.end);
  }
  if ("parser" in formatter) {
    const out = await withPrettier(text, formatter.parser, options, range);
    return range ? out : ensureFinalNewline(out); // the Handlebars printer leaves it off
  }
  // Special formatters work on LF text and format the whole file; CRLF is put back afterwards.
  const crlf = text.includes("\r\n");
  const out = await special(text.replace(/\r\n/g, "\n"), formatter.special, options);
  return crlf ? out.replace(/\n/g, "\r\n") : out;
}

async function withPrettier(text: string, parser: string, options: FormatOptions, range?: { start: number; end: number }): Promise<string> {
  const { maxBlankLines: _unused, ...prettierOptions } = options;
  try {
    return await prettier.format(text, {
      ...prettierOptions,
      parser,
      plugins: parser === "svelte" ? [...plugins, await sveltePlugin()] : plugins,
      endOfLine: "auto",
      ...(parser === "xml" ? { xmlWhitespaceSensitivity: "ignore" } : {}),
      ...(range ? { rangeStart: range.start, rangeEnd: range.end } : {}),
    });
  } catch (error) {
    const loc = (error as { loc?: { start?: { line?: number } } }).loc?.start?.line;
    if (loc === undefined) throw error;
    // Prettier's message repeats the code frame after the first line; keep only the reason.
    const reason = (error as Error).message.split("\n")[0]!.replace(/\s*\(\d+:\d+\)$/, "");
    throw new FormatSyntaxError(reason, loc);
  }
}

async function special(text: string, kind: Special, options: FormatOptions): Promise<string> {
  const indent = { indent_style: options.useTabs ? ("tab" as const) : ("space" as const), indent_width: options.tabWidth };
  switch (kind) {
    case "php":
    case "blade": {
      const asPhp = () => withPrettier(text, "php", options);
      // A plain PHP file (or one that is only PHP blocks): the PHP formatter does it all.
      if (kind === "php" && onlyRegions(text, phpRegions(text))) return asPhp();
      const fmt = { html: (t: string) => withPrettier(t, "html", options), php: (t: string) => withPrettier(t, "php", options) };
      try {
        return await formatTemplate(text, kind, fmt);
      } catch (error) {
        // HTML that the template code splits in odd ways: format the PHP and leave the HTML as written.
        if (kind === "php") return asPhp();
        throw error;
      }
    }
    case "python":
      initOnce("ruff_fmt_bg.wasm", (b) => ruff.initSync(b));
      try {
        return ruff.format(text, null, { ...indent, line_width: options.printWidth });
      } catch (error) {
        // "… at byte range 6..7": turn the byte offset into a line number.
        const msg = String(error);
        const at = /byte range (\d+)/.exec(msg);
        if (!at) throw new Error(msg, { cause: error });
        const line = new TextDecoder().decode(new TextEncoder().encode(text).slice(0, Number(at[1]))).split("\n").length;
        throw new FormatSyntaxError(msg.replace(/\s*at byte range [\d.]+$/, ""), line);
      }
    case "go":
      initOnce("gofmt.wasm", (b) => gofmt.initSync(b));
      try {
        return gofmt.format(text);
      } catch (error) {
        const m = /^(\d+):\d+: (.*)$/.exec((error as Error).message ?? String(error));
        if (!m) throw error;
        throw new FormatSyntaxError(m[2]!, Number(m[1]));
      }
    case "sql":
      initOnce("sql_fmt_bg.wasm", (b) => sqlfmt.initSync(b));
      return ensureFinalNewline(sqlfmt.format(text, indent));
  }
}

function ensureFinalNewline(text: string): string {
  return text === "" || text.endsWith("\n") ? text : `${text}\n`;
}

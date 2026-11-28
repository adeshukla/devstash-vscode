/**
 * Prettier-based formatting. Bundled into its own file (dist/format.js) and loaded on the first
 * format, so it costs nothing at activation.
 */
import * as prettier from "prettier/standalone";
import * as babel from "prettier/plugins/babel";
import * as estree from "prettier/plugins/estree";
import * as graphql from "prettier/plugins/graphql";
import * as html from "prettier/plugins/html";
import * as markdown from "prettier/plugins/markdown";
import * as postcss from "prettier/plugins/postcss";
import * as typescript from "prettier/plugins/typescript";
import * as yaml from "prettier/plugins/yaml";
import php from "@prettier/plugin-php/standalone";
import { PARSERS } from "./languages";
import { cleanWhitespace } from "./text";

export { PARSERS };

const plugins = [babel, estree, graphql, html, markdown, postcss, typescript, yaml, php];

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

/**
 * Formats a whole document, or only `range` (offsets) of it. Languages Prettier doesn't know get
 * a whitespace cleanup instead, so one click always does something useful.
 */
export async function formatText(
  text: string,
  languageId: string,
  options: FormatOptions,
  range?: { start: number; end: number },
): Promise<string> {
  const parser = PARSERS[languageId];
  if (!parser) {
    if (!range) return ensureFinalNewline(cleanWhitespace(text, options.maxBlankLines));
    return text.slice(0, range.start) + cleanWhitespace(text.slice(range.start, range.end), options.maxBlankLines) + text.slice(range.end);
  }
  const { maxBlankLines: _unused, ...prettierOptions } = options;
  try {
    return await prettier.format(text, {
      ...prettierOptions,
      parser,
      plugins,
      endOfLine: "auto",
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

function ensureFinalNewline(text: string): string {
  return text === "" || text.endsWith("\n") ? text : `${text}\n`;
}

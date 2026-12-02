/** Minify / unminify by language. esbuild is passed in, so tests use the native build and the extension the WASM one. */
import { minifyJson, prettyJson } from "./text";

export type Mode = "minify" | "unminify";

export interface EsbuildOptions {
  loader: "js" | "jsx" | "ts" | "tsx" | "css";
  minify: boolean;
  charset: "utf8";
  jsx?: "preserve";
}
export type EsbuildTransform = (code: string, options: EsbuildOptions) => Promise<{ code: string }>;

const LOADERS: Record<string, EsbuildOptions["loader"]> = { javascript: "js", javascriptreact: "jsx", typescript: "ts", typescriptreact: "tsx", css: "css" };

/** The language isn't JSON, JavaScript, TypeScript or CSS, and the text isn't JSON either. */
export class UnsupportedLanguageError extends Error {}

/** A syntax error, with the line counted in the whole file. */
export class CodeSyntaxError extends Error {
  constructor(
    readonly reason: string,
    readonly line: number,
  ) {
    super(`${reason} (line ${line})`);
  }
}

/**
 * @param indent  unminify indent for JSON (the editor's tab size, or "\t")
 * @param firstLine  1-based line where `text` starts, so error lines match the editor
 */
export async function convert(
  text: string,
  languageId: string,
  mode: Mode,
  esbuild: EsbuildTransform,
  indent: number | string = 2,
  firstLine = 1,
): Promise<string> {
  const loader = LOADERS[languageId];
  let out: string;
  if (loader) {
    try {
      const opts: EsbuildOptions = { loader, minify: mode === "minify", charset: "utf8" };
      if (loader === "jsx" || loader === "tsx") opts.jsx = "preserve";
      out = (await esbuild(text, opts)).code.replace(/\n$/, "");
    } catch (error) {
      const first = (error as { errors?: Array<{ text: string; location: { line: number } | null }> }).errors?.[0];
      if (!first) throw error;
      throw new CodeSyntaxError(first.text, firstLine + (first.location?.line ?? 1) - 1);
    }
  } else {
    // JSON files, and any other text that parses as JSON (pasted into an untitled file, say).
    const isJson = languageId === "json" || languageId === "jsonc";
    try {
      out = mode === "minify" ? minifyJson(text) : prettyJson(text, indent);
    } catch (error) {
      if (!isJson) throw new UnsupportedLanguageError(languageId);
      throw error;
    }
  }
  // Keep the original's final newline (or lack of one).
  return text.endsWith("\n") ? `${out}\n` : out;
}

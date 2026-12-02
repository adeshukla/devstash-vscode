/** Pure text tools. No VS Code import, so they're unit-tested directly. */

export function removeBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function trimTrailingWhitespace(text: string): string {
  return text.replace(/[ \t]+(?=\r?\n|$)/g, "");
}

/** Keeps at most `max` consecutive blank lines. */
export function collapseBlankLines(text: string, max = 1): string {
  if (max < 0) throw new Error("max must be 0 or more");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  let blanks = 0;
  for (const line of lines) {
    if (line.trim() === "") {
      blanks++;
      if (blanks > max) continue;
    } else {
      blanks = 0;
    }
    out.push(line);
  }
  return out.join(eol);
}

export function cleanWhitespace(text: string, maxBlankLines = 1): string {
  return collapseBlankLines(trimTrailingWhitespace(removeBom(text)), maxBlankLines);
}

export function normalizeEol(text: string, eol: "\n" | "\r\n"): string {
  return text.replace(/\r\n|\r|\n/g, eol);
}

export function minifyJson(text: string): string {
  return JSON.stringify(JSON.parse(stripJsonComments(text)));
}

export function prettyJson(text: string, indent: number | string = 2): string {
  return JSON.stringify(JSON.parse(stripJsonComments(text)), null, indent);
}

/** Removes line (//) and block comments outside strings (for .jsonc files). */
export function stripJsonComments(text: string): string {
  let out = "";
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    const next = text[i + 1];
    if (inString) {
      out += c;
      if (c === "\\") {
        out += next ?? "";
        i++;
      } else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') {
      inString = true;
      out += c;
    } else if (c === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else if (c === "/" && next === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i++;
    } else {
      out += c;
    }
  }
  return out;
}

/** The smallest single replacement that turns `before` into `after` (keeps the cursor and scroll position when applied). */
export function minimalEdit(before: string, after: string): { start: number; end: number; text: string } {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let end = 0;
  while (end < before.length - start && end < after.length - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
  return { start, end: before.length - end, text: after.slice(start, after.length - end) };
}

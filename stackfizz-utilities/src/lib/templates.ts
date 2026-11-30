/**
 * Formats HTML with PHP or Blade mixed in. Template code is swapped for placeholders that the HTML
 * formatter can't damage, the HTML is formatted, then the code is put back (and formatted itself
 * when it is a complete PHP statement). No formatter handles both languages at once, so this is
 * how one-click Format covers WordPress-style templates and Laravel Blade views.
 */

export interface Region {
  start: number;
  end: number;
}

/** `<?php … ?>`, `<?= … ?>` and `<? … ?>` blocks (never `<?xml`). A block with no `?>` runs to the end. */
export function phpRegions(text: string): Region[] {
  const out: Region[] = [];
  let i = 0;
  for (;;) {
    const s = text.indexOf("<?", i);
    if (s < 0) return out;
    const next = text.slice(s + 2, s + 5);
    if (!/^php/i.test(next) && next[0] !== "=" && !/^\s/.test(next)) {
      i = s + 2;
      continue;
    }
    const end = phpBlockEnd(text, s + 2);
    out.push({ start: s, end });
    i = end;
  }
}

/** Index just past the `?>` that closes a PHP block, skipping strings and comments. */
function phpBlockEnd(text: string, from: number): number {
  let j = from;
  while (j < text.length) {
    const c = text[j]!;
    const n = text[j + 1];
    if (c === "?" && n === ">") return j + 2;
    if (c === "'" || c === '"' || c === "`") {
      j++;
      while (j < text.length && text[j] !== c) j += text[j] === "\\" ? 2 : 1;
      j++;
    } else if (c === "/" && n === "*") {
      const e = text.indexOf("*/", j + 2);
      j = e < 0 ? text.length : e + 2;
    } else if ((c === "/" && n === "/") || (c === "#" && n !== "[")) {
      // A line comment ends at the newline, or at ?> (PHP closes the block there).
      while (j < text.length && text[j] !== "\n" && !(text[j] === "?" && text[j + 1] === ">")) j++;
    } else {
      j++;
    }
  }
  return text.length;
}

/** Blade echoes, comments, `@php … @endphp` and `@directive(…)`, plus any plain PHP blocks. */
export function bladeRegions(text: string): Region[] {
  const out: Region[] = [...phpRegions(text)];
  const inPhp = (at: number) => out.some((r) => at >= r.start && at < r.end);
  const re = /\{\{--[\s\S]*?--\}\}|\{!![\s\S]*?!!\}|\{\{[\s\S]*?\}\}|@php\b[\s\S]*?@endphp\b|@[A-Za-z_][\w:]*/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const start = m.index;
    let end = start + m[0].length;
    if (inPhp(start)) continue;
    const before = text[start - 1];
    if (m[0].startsWith("{{") && before === "@") continue; // @{{ }} is printed literally
    if (m[0].startsWith("@") && !m[0].startsWith("@php")) {
      if (before === "@" || (before && /[\w.]/.test(before))) continue; // @@escape, emails
      if (text[end] === "=" || text[end] === ".") continue; // Alpine/Vue attributes: @click="…", @click.prevent
      // Arguments: optional spaces, then balanced parentheses.
      const open = /^[ \t]*\(/.exec(text.slice(end));
      if (open) {
        const close = matchParen(text, end + open[0].length - 1);
        if (close < 0) continue;
        end = close + 1;
      }
    }
    out.push({ start, end });
    re.lastIndex = end;
  }
  return out.sort((a, b) => a.start - b.start);
}

function matchParen(text: string, open: number): number {
  let depth = 0;
  for (let j = open; j < text.length; j++) {
    const c = text[j]!;
    if (c === "'" || c === '"') {
      j++;
      while (j < text.length && text[j] !== c) j += text[j] === "\\" ? 2 : 1;
    } else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return j;
  }
  return -1;
}

/** True when everything outside the regions is whitespace (a plain PHP file). */
export function onlyRegions(text: string, regions: Region[]): boolean {
  let at = 0;
  for (const r of regions) {
    if (text.slice(at, r.start).trim()) return false;
    at = r.end;
  }
  return !text.slice(at).trim();
}

type Context = "html" | "tag" | "script" | "style";

/** Where each region sits in the surrounding HTML: in text, inside a tag, or in a script/style block. */
function contexts(text: string, regions: Region[]): Context[] {
  const out: Context[] = [];
  let state: Context = "html";
  let raw: "script" | "style" | undefined;
  let quote: string | undefined;
  let at = 0;
  const scan = (to: number) => {
    for (; at < to; at++) {
      const c = text[at]!;
      if (raw) {
        if (text.startsWith(`</${raw}`, at)) {
          raw = undefined;
          state = "tag";
        }
        continue;
      }
      if (state === "tag") {
        if (quote) {
          if (c === quote) quote = undefined;
        } else if (c === '"' || c === "'") quote = c;
        else if (c === ">") state = "html";
      } else if (c === "<" && /[A-Za-z/!]/.test(text[at + 1] ?? "")) {
        state = "tag";
        const name = /^<(script|style)\b/i.exec(text.slice(at, at + 8))?.[1]?.toLowerCase();
        if (name) {
          // Raw text starts after this tag's ">" (skip over the tag first).
          const close = text.indexOf(">", at);
          if (close >= 0 && close < to) {
            at = close;
            raw = name as "script" | "style";
            state = "html";
          }
        }
      }
    }
  };
  for (const r of regions) {
    scan(r.start);
    out.push(raw ?? state);
    at = r.end; // template code doesn't change the HTML state
  }
  return out;
}

function standalone(text: string, r: Region): boolean {
  const lineStart = text.lastIndexOf("\n", r.start - 1) + 1;
  const lineEnd = text.indexOf("\n", r.end);
  return !text.slice(lineStart, r.start).trim() && !text.slice(r.end, lineEnd < 0 ? text.length : lineEnd).trim();
}

export interface TemplateFormatters {
  /** Prettier's HTML formatter. */
  html(text: string): Promise<string>;
  /** Prettier's PHP formatter, for a complete `<?php …` file. */
  php(text: string): Promise<string>;
}

/**
 * Formats a PHP or Blade template. `kind` picks which template code is protected.
 * Throws when the placeholders don't survive (the caller then falls back to PHP-only formatting).
 */
export async function formatTemplate(text: string, kind: "php" | "blade", fmt: TemplateFormatters): Promise<string> {
  const regions = kind === "php" ? phpRegions(text) : bladeRegions(text);
  const ctx = contexts(text, regions);
  // A marker that can't already be in the file.
  let tag = "sfz";
  while (text.includes(tag)) tag += "z";
  const placeholders = regions.map((r, i) => {
    const alone = standalone(text, r);
    if (ctx[i] === "html" && alone) return `<!--${tag}${i}-->`;
    if ((ctx[i] === "script" || ctx[i] === "style") && alone) return `/*${tag}${i}*/`;
    return `${tag}${i}x`; // an identifier: valid as text, attribute name or value, JS or CSS value
  });

  let masked = "";
  let at = 0;
  regions.forEach((r, i) => {
    masked += text.slice(at, r.start) + placeholders[i];
    at = r.end;
  });
  masked += text.slice(at);

  let out = await fmt.html(masked);
  for (let i = 0; i < regions.length; i++) {
    const p = placeholders[i]!;
    const first = out.indexOf(p);
    if (first < 0 || out.indexOf(p, first + 1) >= 0) throw new Error("template code moved while formatting");
    const indent = /[ \t]*$/.exec(out.slice(out.lastIndexOf("\n", first - 1) + 1, first))![0];
    const code = await tidy(text.slice(regions[i]!.start, regions[i]!.end), indent, fmt);
    out = out.slice(0, first) + code + out.slice(first + p.length);
  }
  return out;
}

/** Light clean-up of one piece of template code; complete multi-line PHP blocks get the PHP formatter. */
async function tidy(code: string, indent: string, fmt: TemplateFormatters): Promise<string> {
  const php = /^<\?(php\b|=)?([\s\S]*?)(\?>)?$/i.exec(code);
  if (php) {
    const open = php[1] === "=" ? "<?=" : "<?php";
    const body = php[2]!;
    const close = php[3] ?? "";
    if (!body.includes("\n")) return `${open} ${body.trim()}${close ? ` ${close}` : ""}`.replace(/ +$/, "");
    if (open === "<?php") {
      try {
        const formatted = (await fmt.php(`<?php\n${body}\n`)).replace(/^<\?php\s*/, "").trimEnd();
        const lines = formatted.split("\n").map((l) => (l ? indent + l : l));
        return `<?php\n${lines.join("\n")}${close ? `\n${indent}${close}` : "\n"}`;
      } catch {
        return code; // a fragment such as "if ($x):" can't be formatted on its own
      }
    }
    return code;
  }
  // Blade echo: {{$x}} → {{ $x }}
  const echo = /^(\{\{|\{!!)\s*([\s\S]*?)\s*(\}\}|!!\})$/.exec(code);
  if (echo && !code.startsWith("{{--") && !echo[2]!.includes("\n")) return `${echo[1]} ${echo[2]} ${echo[3]}`;
  return code;
}

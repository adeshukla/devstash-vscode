/**
 * PHP minify: removes comments and extra whitespace. Strings, backtick strings, heredocs and
 * nowdocs are copied exactly. Spaces are dropped only next to `; , ( ) { } [ ] =`, where no two
 * tokens can merge, so `1 . 2`, `$a - -$b` and `else if` keep the spaces they need.
 */

const TIGHT = new Set([";", ",", "(", ")", "{", "}", "[", "]", "="]);

/** Minifies PHP code with no open/close tags (the inside of one `<?php … ?>` block, or a selection of it). */
export function minifyPhpCode(code: string): string {
  let out = "";
  let space = false;
  const emit = (s: string) => {
    if (space && out && !TIGHT.has(out[out.length - 1]!) && !TIGHT.has(s[0]!)) out += " ";
    space = false;
    out += s;
  };
  let i = 0;
  while (i < code.length) {
    const c = code[i]!;
    const n = code[i + 1];
    if (/\s/.test(c)) {
      space = true;
      i++;
    } else if (c === "/" && n === "*") {
      const e = code.indexOf("*/", i + 2);
      i = e < 0 ? code.length : e + 2;
      space = true;
    } else if ((c === "/" && n === "/") || (c === "#" && n !== "[")) {
      while (i < code.length && code[i] !== "\n") i++;
      space = true;
    } else if (c === "'" || c === '"' || c === "`") {
      let j = i + 1;
      while (j < code.length && code[j] !== c) j += code[j] === "\\" ? 2 : 1;
      emit(code.slice(i, j + 1));
      i = j + 1;
    } else if (code.startsWith("<<<", i)) {
      // Heredoc / nowdoc: copy through the closing label, which must stay on its own line.
      const head = /^<<<[ \t]*(["']?)([A-Za-z_]\w*)\1\r?\n/.exec(code.slice(i));
      if (!head) {
        emit(c);
        i++;
        continue;
      }
      const close = new RegExp(`\\n[ \\t]*${head[2]}\\b`, "g");
      close.lastIndex = i + head[0].length - 1;
      const m = close.exec(code);
      const end = m ? m.index + m[0].length : code.length;
      emit(code.slice(i, end));
      i = end;
      // The label can't share a line with what follows unless that is ; , or )
      if (!/^[ \t]*[;,)\]]/.test(code.slice(i))) out += "\n";
    } else {
      let j = i + 1;
      // Words and numbers are copied whole; everything else one character at a time.
      if (/[\w$\\]/.test(c)) while (j < code.length && /[\w$\\]/.test(code[j]!)) j++;
      emit(code.slice(i, j));
      i = j;
    }
  }
  return out;
}

/** Minifies one PHP block, keeping its tags: `<?php … ?>`, `<?= … ?>`, `<? … ?>` (or unclosed). */
export function minifyPhpBlock(block: string): string {
  const m = /^<\?(php\b|=)?([\s\S]*?)(\?>)?$/i.exec(block);
  if (!m) return block;
  const code = minifyPhpCode(m[2]!);
  const open = m[1] === "=" ? "<?=" : m[1] ? "<?php " : "<? ";
  if (!code) return `${open.trimEnd()} ?>`;
  return m[3] ? `${open}${code}?>` : open + code; // no ?>: the block runs to the end of the file
}

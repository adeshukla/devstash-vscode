import { describe, expect, it } from "vitest";
import { Engine } from "php-parser";
import { minifyPhpBlock, minifyPhpCode } from "./phpmin";

const parser = new Engine({ parser: { php8: true, suppressErrors: false, extractDoc: false }, ast: { withPositions: false, withSource: false } });
/** The program's syntax tree without comments, so "same tree" means "same program". */
function tree(code: string): string {
  return JSON.stringify(parser.parseCode(code, "x.php"), (k, v) => (k === "leadingComments" || k === "trailingComments" || k === "comments" || k === "raw" ? undefined : v));
}
/** Minifies the code inside `<?php`, checks it got smaller and still parses to the same program. */
function same(code: string): string {
  const min = minifyPhpCode(code);
  expect(tree(`<?php ${min}`)).toBe(tree(`<?php ${code}`));
  expect(min.length).toBeLessThan(code.length);
  return min;
}

describe("minifyPhpCode", () => {
  it("minifies the logic block of a template", () => {
    const code = `
$name = "";
$submitted = false;

if ($_SERVER["REQUEST_METHOD"] === "POST") {
    $submitted = true; // remember it
    $rawName = trim($_POST["username"] ?? "");
    $name = htmlspecialchars($rawName, ENT_QUOTES, "UTF-8");
}
/* today */
$today = date("l, F j, Y");
`;
    expect(same(code)).toBe(
      '$name="";$submitted=false;if($_SERVER["REQUEST_METHOD"]==="POST"){$submitted=true;$rawName=trim($_POST["username"]?? "");$name=htmlspecialchars($rawName,ENT_QUOTES,"UTF-8");}$today=date("l, F j, Y");',
    );
  });

  it("keeps strings, comment-like text in strings, and needed spaces", () => {
    same(`$a = "x // not a comment # nor /* this */ ?>";
$b = 'it\\'s';
$c = \`ls -la\`;
$d = 1 . 2;
$e = $x - -$y;
if ($a) { echo 1; } else if ($b) { echo 2; }
$f = (int) $g;
$h = $obj?->prop;
$i = fn ($x) => $x * 2;
$j = match ($k) { 1, 2 => 'low', default => 'high' };
\\App\\Models\\User::find(1);
$k = function () use ($a) { return $a; };`);
  });

  it("keeps heredocs and nowdocs exactly, including where they end", () => {
    const code = `$html = <<<HTML
  <p class="x">  $name  </p>
  HTML;
$raw = <<<'TXT'
keep   // this
TXT;
echo strlen($raw);`;
    const min = same(code);
    expect(min).toContain('<p class="x">  $name  </p>\n  HTML;');
    expect(min).toContain("keep   // this\nTXT;");
  });

  it("keeps PHP 8 attributes (#[...]) but drops # comments", () => {
    expect(same("#[Route('/x')]\nfunction f() {} # done\n")).toBe("#[Route('/x')]function f(){}");
  });
});

describe("minifyPhpBlock", () => {
  it("keeps the tags", () => {
    expect(minifyPhpBlock("<?php echo $today; ?>")).toBe("<?php echo $today;?>");
    expect(minifyPhpBlock("<?= $name ?>")).toBe("<?=$name?>");
    expect(minifyPhpBlock("<?php if ($a): ?>")).toBe("<?php if($a):?>");
    expect(minifyPhpBlock("<?php\n  // only a comment\n?>")).toBe("<?php ?>");
    expect(minifyPhpBlock("<?php\n$a = 1;\n")).toBe("<?php $a=1;");
  });
});

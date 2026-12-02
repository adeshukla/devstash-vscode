import { describe, expect, it } from "vitest";
import * as sass from "sass";
import less from "less";
import { minifyHtml, minifyStyles, minifyTemplate, OptimizeError, optimizeSvg } from "./optimize";

describe("minifyHtml", () => {
  it("minifies markup, inline CSS and JS, and keeps template code", async () => {
    const html = `<!DOCTYPE html PUBLIC "-//W3C//DTD HTML 4.01//EN">
<html> <head><style> a { color : red } </style></head>
<body> <!-- note --> <p  class='x' > hi <?php echo $a; ?> {{ $b }} </p>
<script type="text/javascript"> const a = 1 ; console.log( a ) </script></body></html>`;
    expect(await minifyHtml(html)).toBe(
      '<!doctype html> <html> <head><style>a{color:red}</style></head> <body> <p class="x"> hi <?php echo $a; ?> {{ $b }} </p> <script>const a=1;console.log(1)</script></body></html>',
    );
  });
});

describe("optimizeSvg", () => {
  it("removes editor junk and shortens paths, keeping the viewBox", () => {
    const svg = `<?xml version="1.0"?><!-- Generator: Editor --><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><metadata>x</metadata><g><path d="M 0.000 0.000 L 10.000 10.000" fill="#ff0000"/></g></svg>`;
    expect(optimizeSvg(svg)).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path fill="red" d="m0 0 10 10"/></svg>');
  });
  it("reports broken SVG with its line", () => {
    expect(() => optimizeSvg("<svg>\n<g></svg>")).toThrow(OptimizeError);
  });
});

describe("minifyTemplate", () => {
  it("minifies a PHP page: the PHP blocks, and the HTML/CSS around them", async () => {
    const page = `<?php
$name = "";
if ($_SERVER["REQUEST_METHOD"] === "POST") {
    $name = htmlspecialchars(trim($_POST["username"] ?? ""), ENT_QUOTES, "UTF-8"); // safe
}
?>
<!DOCTYPE html>
<html lang="en">
    <head>
        <style>
            body {
                margin: 40px auto;
            }
        </style>
    </head>
    <body>
        <!-- greeting -->
        <?php if ($name !== ""): ?>
        <p>Hello, <strong><?php echo $name; ?></strong>!</p>
        <?php endif; ?>
    </body>
</html>
`;
    expect(await minifyTemplate(page, "php")).toBe(
      '<?php $name="";if($_SERVER["REQUEST_METHOD"]==="POST"){$name=htmlspecialchars(trim($_POST["username"]?? ""),ENT_QUOTES,"UTF-8");}?> <!doctype html> <html lang="en"> <head> <style>body{margin:40px auto}</style> </head> <body> <?php if($name !==""):?> <p>Hello, <strong><?php echo $name;?></strong>!</p> <?php endif;?> </body> </html>\n',
    );
  });

  it("handles a plain PHP file and a file ending in an unclosed block", async () => {
    expect(await minifyTemplate("<?php\n// c\n$a = 1;\n", "php")).toBe("<?php $a=1;\n");
    expect(await minifyTemplate("<p> x </p>\n<?php\necho 1; // done\n", "php")).toBe("<p> x </p><?php echo 1;\n");
  });

  it("minifies Blade, dropping Blade comments and keeping @php blocks", async () => {
    const view = `{{-- header --}}
<div>
    @if ($user)
        <p>{{ $user->name }}</p>
    @endif
    @php
        $x = 1; // keep me
    @endphp
</div>
`;
    expect(await minifyTemplate(view, "blade")).toBe("<div> @if ($user) <p>{{ $user->name }}</p> @endif @php\n        $x = 1; // keep me\n    @endphp </div>\n");
  });
});

describe("minifyStyles", () => {
  const scssSrc = `@use "sass:math";
// line comment
/*! license kept */
$base: 16px !default;
$colors: (primary: #2563eb, danger: #dc2626);
%card { border: 1px solid #ddd; }
@mixin pad($v: 8px) { padding: $v math.div($v, 2); }
.card {
  @extend %card;
  @include pad(12px);
  font: #{$base}/1.5 "Helvetica Neue", Arial, sans-serif;
  &:hover > .title + .sub ~ span { color: darken(#2563eb, 10%) !important; }
  @each $name, $c in $colors {
    .btn-#{$name} { background: $c; }
  }
  @media (min-width: 600px) and (max-width: 900px) { margin: 0 auto; }
}
`;
  it("keeps SCSS compiling to exactly the same CSS", () => {
    const min = minifyStyles(scssSrc, "scss");
    expect(min.length).toBeLessThan(scssSrc.length * 0.9);
    expect(min).toContain("/*! license kept */");
    expect(sass.compileString(min, { style: "compressed" }).css).toBe(sass.compileString(scssSrc, { style: "compressed" }).css);
  });

  const lessSrc = `// line comment
@base: 16px;
@primary: #2563eb;
.mixin(@v: 8px) { padding: @v (@v / 2); }
.bordered() { border: 1px solid #ddd; }
.card {
  .mixin(12px);
  .bordered();
  font-size: @base;
  &:hover > .title { color: darken(@primary, 10%); }
  .guard(@a) when (@a > 1) { width: @a; }
  @media (min-width: 600px) { margin: 0 auto; }
}
@plugin-free: ~"calc(100% - 10px)";
.wide { width: @plugin-free; }
`;
  it("keeps Less compiling to exactly the same CSS", async () => {
    const min = minifyStyles(lessSrc, "less");
    expect(min.length).toBeLessThan(lessSrc.length * 0.9);
    expect((await less.render(min, { compress: true })).css).toBe((await less.render(lessSrc, { compress: true })).css);
  });

  it("reports a syntax error with its line", () => {
    expect(() => minifyStyles(".a {\n  color: red;\n", "scss")).toThrow(OptimizeError);
  });
});

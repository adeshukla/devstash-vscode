import { describe, expect, it } from "vitest";
import { minifyHtml, OptimizeError, optimizeSvg } from "./optimize";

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

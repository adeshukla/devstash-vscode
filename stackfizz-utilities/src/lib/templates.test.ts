import { describe, expect, it } from "vitest";
import * as prettier from "prettier/standalone";
import * as babel from "prettier/plugins/babel";
import * as estree from "prettier/plugins/estree";
import * as html from "prettier/plugins/html";
import * as postcss from "prettier/plugins/postcss";
import php from "@prettier/plugin-php/standalone";
import { bladeRegions, formatTemplate, onlyRegions, phpRegions } from "./templates";

const plugins = [html, babel, estree, postcss, php];
const fmt = {
  html: (t: string) => prettier.format(t, { parser: "html", plugins, tabWidth: 4 }),
  php: (t: string) => prettier.format(t, { parser: "php", plugins, tabWidth: 4 }),
};
const texts = (text: string, regions: Array<{ start: number; end: number }>) => regions.map((r) => text.slice(r.start, r.end));

describe("phpRegions", () => {
  it("finds every kind of PHP block and skips <?xml", () => {
    const text = `<?xml version="1.0"?><a><?php echo "?>"; ?><?= $x ?><? if ($a): ?>// tail<?php // note ?> after`;
    expect(texts(text, phpRegions(text))).toEqual(['<?php echo "?>"; ?>', "<?= $x ?>", "<? if ($a): ?>", "<?php // note ?>"]);
  });
  it("runs an unclosed block to the end, and knows a plain PHP file", () => {
    const text = "<?php\n$a = 1;\n";
    expect(texts(text, phpRegions(text))).toEqual([text]);
    expect(onlyRegions(text, phpRegions(text))).toBe(true);
    expect(onlyRegions("<p><?= 1 ?></p>", phpRegions("<p><?= 1 ?></p>"))).toBe(false);
  });
});

describe("bladeRegions", () => {
  it("finds echoes, comments and directives but not Alpine attributes, emails or escapes", () => {
    const text = `@if (count($a) > 0){{ $x }}{!! $y !!}{{-- c --}}@{{ raw }}<b @click="go">a@b.com @@x</b>@endif`;
    expect(texts(text, bladeRegions(text))).toEqual(["@if (count($a) > 0)", "{{ $x }}", "{!! $y !!}", "{{-- c --}}", "@endif"]);
  });
});

describe("formatTemplate", () => {
  it("formats a WordPress-style template and keeps every PHP block", async () => {
    const text = `<?php get_header(); ?>
<div class="wrap"><?php if ( have_posts() ) : ?>
<ul><?php while ( have_posts() ) : the_post(); ?><li><a href="<?php the_permalink(); ?>"><?php the_title(); ?></a></li><?php endwhile; ?></ul>
<?php endif; ?></div>
<?php get_footer(); ?>`;
    expect(await formatTemplate(text, "php", fmt)).toBe(`<?php get_header(); ?>
<div class="wrap">
    <?php if ( have_posts() ) : ?>
    <ul>
        <?php while ( have_posts() ) : the_post(); ?>
        <li><a href="<?php the_permalink(); ?>"><?php the_title(); ?></a></li>
        <?php endwhile; ?>
    </ul>
    <?php endif; ?>
</div>
<?php get_footer(); ?>
`);
  });

  it("formats PHP logic blocks, and PHP inside style, script and tags", async () => {
    const text = `<?php
$items=array(1,2);
?>
<html><head><style>.a{color:<?= $c ?>}</style><script>var data = <?= json_encode($d) ?>;</script></head><body><p><?=$title?></p>
<input type="checkbox" <?php if($c) echo 'checked'; ?>></body></html>`;
    expect(await formatTemplate(text, "php", fmt)).toBe(`<?php
$items = [1, 2];
?>
<html>
    <head>
        <style>
            .a {
                color: <?= $c ?>;
            }
        </style>
        <script>
            var data = <?= json_encode($d) ?>;
        </script>
    </head>
    <body>
        <p><?= $title ?></p>
        <input type="checkbox" <?php if($c) echo 'checked'; ?> />
    </body>
</html>
`);
  });

  it("formats a Blade view", async () => {
    const text = `@section('content')
<div class="container"><h1>{{$title}}</h1>
@if(count($items) > 0)
<ul>@foreach($items as $item)<li>{{ $item->name }}</li>@endforeach</ul>
@endif
</div>
@endsection`;
    expect(await formatTemplate(text, "blade", fmt)).toBe(`@section('content')
<div class="container">
    <h1>{{ $title }}</h1>
    @if(count($items) > 0)
    <ul>
        @foreach($items as $item)
        <li>{{ $item->name }}</li>
        @endforeach
    </ul>
    @endif
</div>
@endsection
`);
  });

  it("refuses rather than lose template code", async () => {
    const dropAll = { ...fmt, html: async () => "<p></p>\n" };
    await expect(formatTemplate("<p><?= $a ?></p>", "php", dropAll)).rejects.toThrow(/moved/);
  });
});

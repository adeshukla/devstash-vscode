import { describe, expect, it } from "vitest";
import { batchKind, changeKind, siteDefaults, slug } from "./site";

describe("slug", () => {
  it.each([
    ["myapp", "myapp"],
    ["My Shop_v2", "my-shop-v2"],
    ["--Café--", "cafe"],
    ["日本", "site"],
    ["a".repeat(80), "a".repeat(63)],
  ])("%s → %s", (input, out) => {
    expect(slug(input)).toBe(out);
    expect(out).toMatch(/^[a-z0-9][a-z0-9-]{0,62}$/);
  });
});

describe("siteDefaults", () => {
  it("serves public/ for Laravel", () => {
    expect(siteDefaults("Blog", "laravel", ["artisan", "composer.json"], true)).toEqual({ domain: "blog.localhost", root: "public" });
  });
  it("serves the project root for a CMS and plain PHP", () => {
    expect(siteDefaults("wp", "cms", ["wp-config.php", "index.php"], false).root).toBe(".");
    expect(siteDefaults("x", "php", ["index.php"], false).root).toBe(".");
  });
  it("serves public/ when only public/index.php exists (other front-controller frameworks)", () => {
    expect(siteDefaults("x", "php", ["composer.json", "public"], true).root).toBe("public");
  });
  it("lets .stackfizz.json win", () => {
    expect(siteDefaults("x", "laravel", [], true, { web: { root: "web", domain: "shop.localhost" } })).toEqual({ domain: "shop.localhost", root: "web" });
  });
});

describe("changeKind", () => {
  it.each([
    ["public/css/app.css", "css"],
    ["index.php", "reload"],
    ["resources/views/home.blade.php", "reload"],
    ["templates/base.html.twig", "reload"],
    ["public/js/app.js", "reload"],
    ["about.html", "reload"],
    ["vendor/laravel/framework/src/x.php", "ignore"],
    ["node_modules/x/y.css", "ignore"],
    [".git/index", "ignore"],
    ["storage/framework/views/abc.php", "ignore"],
    ["bootstrap/cache/config.php", "ignore"],
    ["wp-content/uploads/2026/12/a.php", "ignore"],
    ["wp-content/themes/x/style.css", "css"],
    ["logo.png", "ignore"],
    [".env", "ignore"],
  ])("%s → %s", (path, kind) => expect(changeKind(path)).toBe(kind));
});

describe("batchKind", () => {
  it("hot-swaps a CSS-only batch", () => expect(batchKind(["a.css", "b/c.css", "vendor/x.php"])).toBe("css"));
  it("reloads once for a mixed batch (git pull)", () => expect(batchKind(["a.css", "routes/web.php", "README.md"])).toBe("reload"));
  it("does nothing for ignored files", () => expect(batchKind(["vendor/a.php", "storage/logs/laravel.log"])).toBeUndefined());
});

import { describe, expect, it } from "vitest";
import { generateCaddyfile, validateSite, type SiteConfig } from "./caddyfile";

const ok: SiteConfig = { domain: "myapp.localhost", port: 8080, root: "/home/me/myapp/public", fastcgi: { host: "127.0.0.1", port: 9000 } };

describe("generateCaddyfile", () => {
  it("produces a localhost-only config", () => {
    const text = generateCaddyfile(ok);
    expect(text).toContain("http://myapp.localhost:8080 {");
    expect(text).toContain("bind 127.0.0.1");
    expect(text).toContain("php_fastcgi 127.0.0.1:9000");
    expect(text).toContain("admin off");
  });

  it("accepts Windows paths", () => {
    expect(validateSite({ ...ok, root: "C:\\dev\\myapp\\public" })).toEqual([]);
  });

  it.each([
    ["public domain", { domain: "evil.com" }],
    ["directive injection in domain", { domain: "a.localhost {\n reverse_proxy evil.com" }],
    ["relative root", { root: "public" }],
    ["root with a brace", { root: "/srv/x}\nreverse_proxy evil" }],
    ["root with a space", { root: "/srv/my app" }],
    ["privileged port", { port: 80 }],
  ])("rejects %s", (_label, patch) => {
    expect(() => generateCaddyfile({ ...ok, ...patch } as SiteConfig)).toThrow(/Unsafe site config/);
  });
});

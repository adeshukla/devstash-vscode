import { describe, expect, it } from "vitest";
import { DEFAULT_LIMITS, EXTENSIONS, phpIni, siteArgs, validateLimits } from "./phpIni";

const paths = { extDir: "C:\\rt\\php\\8.4.28\\ext", tmpDir: "C:\\Users\\me\\AppData\\sf tmp", opcacheDir: "C:\\Users\\me\\AppData\\sf opcache", opcacheBuiltIn: false };
const ini = phpIni(paths);

describe("phpIni", () => {
  it("loads the OPcache DLL only when PHP doesn't have it built in (8.5+ warns on every run otherwise)", () => {
    expect(ini).toContain("zend_extension = opcache\r\n");
    expect(phpIni({ ...paths, opcacheBuiltIn: true })).not.toContain("zend_extension");
  });
  it("enables every extension CMS sites and Laravel need", () => {
    for (const e of ["mysqli", "pdo_mysql", "mbstring", "intl", "curl", "zip", "openssl", "fileinfo", "exif"]) {
      expect(EXTENSIONS).toContain(e);
      expect(ini).toContain(`extension = ${e}\r\n`);
    }
  });
  it("leaves out gd: Smart App Control blocks php_gd.dll and PHP would warn on every run", () => {
    expect(EXTENSIONS).not.toContain("gd");
    expect(ini).not.toContain("extension = gd");
  });
  it("never serves stale code (OPcache checks every request)", () => {
    expect(ini).toContain("opcache.enable = 1");
    expect(ini).toContain("opcache.validate_timestamps = 1");
    expect(ini).toContain("opcache.revalidate_freq = 0");
  });
  it("gives each PHP folder its own OPcache and falls back to a file cache (no ASLR crash)", () => {
    const id = /opcache\.cache_id = ([0-9a-f]{16})\r\n/.exec(ini)?.[1];
    expect(id).toBeDefined();
    expect(phpIni({ ...paths, extDir: "C:\\RT\\PHP\\8.4.28\\EXT" })).toContain(`opcache.cache_id = ${id}`);
    expect(phpIni({ ...paths, extDir: "D:\\other\\php\\8.4.28\\ext" })).not.toContain(`opcache.cache_id = ${id}`);
    expect(ini).toContain('opcache.file_cache = "C:\\Users\\me\\AppData\\sf opcache"');
    expect(ini).toContain("opcache.file_cache_fallback = 1");
  });
  it("uses safe dev defaults (P17)", () => {
    expect(ini).toContain("display_errors = On");
    expect(ini).toContain("allow_url_include = Off");
    expect(ini).toContain("expose_php = Off");
  });
  it("quotes paths with spaces", () => expect(ini).toContain('session.save_path = "C:\\Users\\me\\AppData\\sf tmp"'));
  it("rejects paths that would break out of the value", () => {
    expect(() => phpIni({ ...paths, extDir: 'C:\\x"\r\nauto_prepend_file=evil' })).toThrow();
    expect(() => phpIni({ ...paths, tmpDir: "C:\\t\nx" })).toThrow();
    expect(() => phpIni({ ...paths, opcacheDir: 'C:\\o"\r\nauto_prepend_file=evil' })).toThrow();
  });
});

describe("limits", () => {
  it("accepts PHP size syntax", () => {
    expect(validateLimits(DEFAULT_LIMITS)).toEqual([]);
    expect(validateLimits({ memoryLimit: "-1", uploadMaxFilesize: "2G", postMaxSize: "512K", maxExecutionTime: 0 })).toEqual([]);
  });
  it.each([
    [{ memoryLimit: "lots" }, "memoryLimit"],
    [{ memoryLimit: "256M\nauto_prepend_file=x" }, "memoryLimit"],
    [{ uploadMaxFilesize: "-1" }, "uploadMaxFilesize"],
    [{ postMaxSize: "1T" }, "postMaxSize"],
    [{ maxExecutionTime: -5 }, "maxExecutionTime"],
    [{ maxExecutionTime: 1.5 }, "maxExecutionTime"],
  ])("rejects %o", (patch, field) => expect(validateLimits({ ...DEFAULT_LIMITS, ...patch })).toEqual([field]));

  it("builds -d arguments as separate array items", () => {
    const args = siteArgs(DEFAULT_LIMITS, "C:\\logs\\site.log", ["C:\\dev\\app", "C:\\tmp"]);
    expect(args).toEqual([
      "-d", "memory_limit=256M", "-d", "upload_max_filesize=64M", "-d", "post_max_size=64M", "-d", "max_execution_time=120",
      "-d", 'error_log="C:\\logs\\site.log"', "-d", 'open_basedir="C:\\dev\\app;C:\\tmp"',
    ]);
  });
  it("quotes paths, since ; starts an INI comment and ( & | ! are INI operators", () => {
    expect(siteArgs(DEFAULT_LIMITS, "C:\\a (b)\\l.log", ["C:\\x & y!"])).toContain('open_basedir="C:\\x & y!"');
  });
  it.each(["C:\\dev\\app;C:\\Windows", 'C:\\a"b', "C:\\${PATH}", "C:\\a\nb"])("refuses %j", (p) => {
    expect(() => siteArgs(DEFAULT_LIMITS, "C:\\l.log", [p])).toThrow();
    expect(() => siteArgs(DEFAULT_LIMITS, p, ["C:\\ok"])).toThrow();
  });
});

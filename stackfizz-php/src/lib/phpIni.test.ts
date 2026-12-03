import { describe, expect, it } from "vitest";
import { DEFAULT_LIMITS, EXTENSIONS, phpIni, siteArgs, validateLimits } from "./phpIni";

const ini = phpIni({ extDir: "C:\\rt\\php\\8.4.28\\ext", tmpDir: "C:\\Users\\me\\AppData\\sf tmp" });

describe("phpIni", () => {
  it("enables every extension CMS sites and Laravel need", () => {
    for (const e of ["mysqli", "pdo_mysql", "mbstring", "intl", "gd", "curl", "zip", "openssl", "fileinfo", "exif"]) {
      expect(EXTENSIONS).toContain(e);
      expect(ini).toContain(`extension = ${e}\r\n`);
    }
  });
  it("never serves stale code (OPcache checks every request)", () => {
    expect(ini).toContain("opcache.enable = 1");
    expect(ini).toContain("opcache.validate_timestamps = 1");
    expect(ini).toContain("opcache.revalidate_freq = 0");
  });
  it("uses safe dev defaults (P17)", () => {
    expect(ini).toContain("display_errors = On");
    expect(ini).toContain("allow_url_include = Off");
    expect(ini).toContain("expose_php = Off");
  });
  it("quotes paths with spaces", () => expect(ini).toContain('session.save_path = "C:\\Users\\me\\AppData\\sf tmp"'));
  it("rejects paths that would break out of the value", () => {
    expect(() => phpIni({ extDir: 'C:\\x"\r\nauto_prepend_file=evil', tmpDir: "C:\\t" })).toThrow();
    expect(() => phpIni({ extDir: "C:\\x", tmpDir: "C:\\t\nx" })).toThrow();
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

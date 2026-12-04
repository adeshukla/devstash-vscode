// CI helper: downloads the runtimes the site integration test needs, from Core's manifest only
// (HTTPS, allowlisted hosts also after redirects, exact size, SHA-256), into <out>/<name>/<version>.
// Then: STACKFIZZ_TEST_RUNTIMES=<out> pnpm --filter stackfizz-php test:integration
// Usage: node scripts/fetch-test-runtimes.mjs <out>
/* global fetch -- Node 22 built-in; node:https would need hand-written redirect handling */
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { URL } from "node:url";

const WANTED = [["php", "8.4.28"], ["caddy", "2.11.9"], ["composer", "2.11.3"]];
const out = resolve(process.argv[2] ?? "");
if (!process.argv[2]) throw new Error("Usage: node scripts/fetch-test-runtimes.mjs <out>");
const manifest = JSON.parse(readFileSync(new URL("../../stackfizz/runtimes/manifest.json", import.meta.url), "utf8"));
const allowed = (url) => {
  const u = new URL(url);
  return u.protocol === "https:" && manifest.allowedHosts.includes(u.hostname);
};

for (const [name, version] of WANTED) {
  const entry = manifest.runtimes.find((r) => r.name === name && r.version === version && r.platform === "win32-x64");
  if (!entry || !allowed(entry.url)) throw new Error(`${name} ${version}: not in the manifest or host not allowed`);
  const res = await fetch(entry.url, { redirect: "follow" });
  if (!res.ok || !allowed(res.url)) throw new Error(`${name} ${version}: HTTP ${res.status} from ${new URL(res.url).hostname}`);
  const data = Buffer.from(await res.arrayBuffer());
  const sha = createHash("sha256").update(data).digest("hex");
  if (data.length !== entry.sizeBytes || sha !== entry.sha256) throw new Error(`${name} ${version}: size or SHA-256 doesn't match the manifest`);

  const dest = join(out, name, version);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  if (entry.archive === "file") {
    writeFileSync(join(dest, new URL(entry.url).pathname.split("/").pop()), data);
  } else {
    const archive = join(out, `${name}-${version}.${entry.archive}`);
    writeFileSync(archive, data);
    // bsdtar (Windows 10+) reads zip too; verified bytes only, into a fresh folder.
    // Full path: Git for Windows puts GNU tar (no zip, "C:" = remote host) first on PATH.
    const tar = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe");
    const r = spawnSync(tar, ["-xf", archive, "-C", dest], { shell: false, stdio: "inherit" });
    rmSync(archive);
    if (r.status !== 0) throw new Error(`${name} ${version}: extraction failed`);
  }
  console.log(`${name} ${version}: ${data.length} bytes, SHA-256 ok`);
}

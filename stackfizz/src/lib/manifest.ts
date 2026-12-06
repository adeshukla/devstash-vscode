import * as z from "zod/mini";
import type { Platform, RuntimeSpec } from "@devstack/api";
import { t } from "./i18n";

/**
 * The runtime manifest (runtimes/manifest.json) is the only list of things Core may download.
 * See docs/SECURITY-PLAN.md T3: HTTPS only, host allowlist, pinned SHA-256, size limit.
 */
const PLATFORMS = ["win32-x64", "win32-arm64", "darwin-x64", "darwin-arm64", "linux-x64", "linux-arm64"] as const;
const SAFE = /^[a-z0-9][a-z0-9.-]{0,62}$/;

const entrySchema = z.strictObject({
  name: z.string().check(z.regex(SAFE)),
  version: z.string().check(z.regex(SAFE)),
  platform: z.enum(PLATFORMS),
  url: z.string(),
  sha256: z.string(),
  sizeBytes: z.int().check(z.gte(0)),
  archive: z.enum(["zip", "tar.gz", "file"]),
  license: z.string().check(z.minLength(1), z.maxLength(100)),
  licenseUrl: z.string(),
  disabled: z.optional(z.boolean()),
  /** Files in the archive that are never written (debug symbols): globs, see skipMatcher in extract.ts. */
  skip: z.optional(z.array(z.string().check(z.minLength(1), z.maxLength(200)))),
});

const manifestSchema = z.strictObject({
  manifestVersion: z.literal(1),
  notes: z.optional(z.string()),
  allowedHosts: z.array(z.string().check(z.regex(/^[a-z0-9.-]+$/))),
  runtimes: z.array(entrySchema),
});

export type ManifestEntry = z.infer<typeof entrySchema>;
export type Manifest = z.infer<typeof manifestSchema>;

/** Largest download we accept, whatever the manifest says (1 GB). */
export const MAX_DOWNLOAD_BYTES = 1024 * 1024 * 1024;

export function parseManifest(json: unknown): Manifest {
  const result = manifestSchema.safeParse(json);
  if (!result.success) {
    throw new Error(t("Runtime manifest is invalid: {0}", result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")));
  }
  return result.data;
}

/** True when `url` is HTTPS on one of the allowed hosts (exact match, no ports, no credentials). */
export function isAllowedUrl(url: string, allowedHosts: readonly string[]): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  return u.protocol === "https:" && u.port === "" && u.username === "" && u.password === "" && allowedHosts.includes(u.hostname);
}

export function currentPlatform(platform: NodeJS.Platform = process.platform, arch: string = process.arch): Platform | undefined {
  const p = `${platform}-${arch}`;
  return (PLATFORMS as readonly string[]).includes(p) ? (p as Platform) : undefined;
}

/**
 * Finds the usable entry for `spec` on `platform`. Throws a plain-language error when there is none,
 * or when the entry isn't safe to download (not HTTPS, host not allowed, placeholder checksum).
 */
export function findEntry(manifest: Manifest, spec: RuntimeSpec, platform: Platform | undefined): ManifestEntry {
  const label = `${spec.name} ${spec.version}`;
  if (!platform) throw new Error(t("{0} isn't available for this computer ({1}).", label, `${process.platform}-${process.arch}`));
  const entry = manifest.runtimes.find((r) => r.name === spec.name && r.version === spec.version && r.platform === platform);
  if (!entry || entry.disabled) throw new Error(t("{0} isn't in Stackfizz's runtime list for {1}.", label, platform));
  if (!isAllowedUrl(entry.url, manifest.allowedHosts)) throw new Error(t("{0}: download host isn't allowed.", label));
  if (!/^[0-9a-f]{64}$/.test(entry.sha256)) throw new Error(t("{0}: the manifest has no valid SHA-256.", label));
  if (entry.sizeBytes <= 0 || entry.sizeBytes > MAX_DOWNLOAD_BYTES) throw new Error(t("{0}: the manifest has no valid size.", label));
  if (entry.archive === "file" && !fileNameOf(entry.url)) throw new Error(t("{0}: download host isn't allowed.", label));
  return entry;
}

/** For archive "file": the last URL segment, only if it is a plain file name (composer.phar). */
export function fileNameOf(url: string): string | undefined {
  const name = new URL(url).pathname.split("/").pop() ?? "";
  return /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}$/.test(name) ? name : undefined;
}

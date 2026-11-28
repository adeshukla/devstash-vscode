import { randomBytes } from "node:crypto";

/** Random password using URL-safe characters (no quotes or shell-special characters). */
export function generatePassword(length = 24): string {
  if (length < 16) throw new Error("Passwords must be at least 16 characters.");
  let out = "";
  while (out.length < length) out += randomBytes(length).toString("base64url").replace(/[-_]/g, "");
  return out.slice(0, length);
}

export interface EnvChange {
  key: string;
  before: string | undefined;
  after: string;
}

/**
 * Plans changes to a .env file without touching it. Existing keys are only changed when
 * `overwrite` is true, so the user can review a diff first (docs/SECURITY.md).
 */
export function planEnvChanges(envText: string, values: Record<string, string>, overwrite = false): { changes: EnvChange[]; text: string } {
  const lines = envText.split(/\r?\n/);
  const changes: EnvChange[] = [];
  const seen = new Set<string>();

  const updated = lines.map((line) => {
    const m = /^\s*([A-Z0-9_]+)\s*=(.*)$/.exec(line);
    if (!m) return line;
    const key = m[1]!;
    if (!(key in values)) return line;
    seen.add(key);
    const before = m[2]!.trim();
    const after = values[key]!;
    if (before === after || !overwrite) return line;
    changes.push({ key, before, after });
    return `${key}=${after}`;
  });

  for (const [key, after] of Object.entries(values)) {
    if (seen.has(key)) continue;
    changes.push({ key, before: undefined, after });
    updated.push(`${key}=${after}`);
  }
  return { changes, text: updated.join("\n") };
}

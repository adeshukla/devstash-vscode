import { randomBytes } from "node:crypto";

/** Random password using URL-safe characters (no quotes or shell-special characters). */
export function generatePassword(length = 24): string {
  if (length < 16) throw new Error("Passwords must be at least 16 characters.");
  let out = "";
  while (out.length < length) out += randomBytes(length).toString("base64url").replace(/[-_]/g, "");
  return out.slice(0, length);
}

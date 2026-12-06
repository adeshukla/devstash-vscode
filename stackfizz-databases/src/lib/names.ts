import { createHash } from "node:crypto";
import { isSafeName } from "@devstack/api";

/** Database name suggested for a project folder: "My Shop!" -> "my-shop". Always passes isSafeName. */
export function dbNameFor(folderName: string): string {
  const name = folderName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63)
    .replace(/-+$/, "");
  return isSafeName(name) ? name : "app";
}

/**
 * The project user for a database. MySQL user names stop at 32 characters, so longer database names
 * get a short hash instead of a cut that two databases could share.
 */
export function userFor(db: string): string {
  if (!isSafeName(db)) throw new Error(`Unsafe database name: ${db}`);
  if (db.length <= 32) return db;
  const hash = createHash("sha256").update(db).digest("hex").slice(0, 8);
  return `${db.slice(0, 23).replace(/-+$/, "")}-${hash}`;
}

/** A table or column name from the server (any characters MySQL allows), quoted for SQL. */
export function quoteId(name: string): string {
  if (!name || name.length > 64 || name.includes("\0")) throw new Error(`Unusable name: ${name}`);
  return "`" + name.replaceAll("`", "``") + "`";
}

/** `name` for SQL. Only ever called with names that passed isSafeName; the escaping is a second fence. */
export function ident(name: string): string {
  if (!isSafeName(name)) throw new Error(`Unsafe name: ${name}`);
  return "`" + name.replaceAll("`", "``") + "`";
}

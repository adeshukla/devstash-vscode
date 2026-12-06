import * as z from "zod/mini";
import type { DevStackConfig } from "@devstack/api";

// zod/mini keeps the bundle small (full zod alone was ~450 KB).
export const CONFIG_FILE = ".stackfizz.json";

const version = z.string().check(z.regex(/^\d+(\.\d+){0,2}$/, "Use a version like 8.4 or 11.4"));
const name = z.string().check(z.regex(/^[a-z0-9][a-z0-9-]{0,62}$/, "Use lowercase letters, digits and dashes"));
const port = z.int().check(z.gte(1024, "Use a port from 1024 to 65535"), z.lte(65535, "Use a port from 1024 to 65535"));
// Domains are limited to local-only suffixes so a config can't point traffic elsewhere.
const localDomain = z
  .string()
  .check(z.regex(/^([a-z0-9-]+\.)*[a-z0-9-]+\.(localhost|test)$/, "Use a local domain like myapp.localhost"));
// Relative path inside the project only: no absolute paths, no "..".
const relativePath = z.string().check(
  z.maxLength(200),
  z.refine((p) => !p.startsWith("/") && !/^[a-zA-Z]:/.test(p) && !p.split(/[\\/]/).includes(".."), {
    message: "Use a folder inside the project, like public",
  }),
);

export const configSchema = z.strictObject({
  $schema: z.optional(z.string()),
  php: z.optional(version),
  web: z.optional(
    z.strictObject({
      server: z.optional(z.enum(["caddy", "nginx", "apache"])),
      root: z.optional(relativePath),
      domain: z.optional(localDomain),
      port: z.optional(port),
    }),
  ),
  databases: z.optional(
    z
      .array(z.strictObject({ engine: z.enum(["mariadb", "mysql", "postgresql"]), version: z.optional(version), name }))
      .check(z.maxLength(10)),
  ),
  cache: z.optional(z.strictObject({ engine: z.enum(["valkey", "garnet"]) })),
  mail: z.optional(z.boolean()),
  liveServer: z.optional(z.strictObject({ root: z.optional(relativePath), port: z.optional(port) })),
});

export type ParseResult = { ok: true; config: DevStackConfig } | { ok: false; errors: string[] };

/** Parses and validates the text of a .stackfizz.json file. Unknown keys are rejected on purpose. */
export function parseConfig(text: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [`Not valid JSON: ${(e as Error).message}`] };
  }
  const result = configSchema.safeParse(json);
  if (!result.success) {
    return {
      ok: false,
      errors: result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`),
    };
  }
  const { $schema: _ignored, ...config } = result.data;
  return { ok: true, config: config as DevStackConfig };
}

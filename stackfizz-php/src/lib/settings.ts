import * as z from "zod/mini";
import { parseConfig } from "../../../stackfizz/src/lib/config";
import { DEFAULT_LIMITS, validateLimits, type Limits } from "./phpIni";
import { PHP_VERSIONS } from "./versions";

/**
 * Site Settings form (docs/PLAN.md feature 2). Project values go to .stackfizz.json, PHP limits to
 * workspace settings (decision Q3). Empty text = use the default (the key is removed).
 */
export interface FormValues {
  php: string;
  root: string;
  domain: string;
  port: string;
  memoryLimit: string;
  uploadMaxFilesize: string;
  postMaxSize: string;
  maxExecutionTime: string;
}

const text = z.string().check(z.maxLength(200));
/** Every message the settings webview may send (docs/SECURITY.md P15). */
export const settingsMessage = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("ready") }),
  z.strictObject({
    type: z.literal("save"),
    values: z.strictObject({ php: text, root: text, domain: text, port: text, memoryLimit: text, uploadMaxFilesize: text, postMaxSize: text, maxExecutionTime: text }),
  }),
]);

export type SaveResult =
  | { ok: true; config: Record<string, unknown>; limits: Partial<Limits> }
  | { ok: false; errors: Partial<Record<keyof FormValues, string>> };

/**
 * Merges the form into the existing .stackfizz.json (other keys such as databases are kept) and checks
 * the result with Core's own parser, so we never write a file Core would reject.
 * `messages` are the translated error texts (this file doesn't import vscode).
 */
export function applyForm(existing: Record<string, unknown>, v: FormValues, messages: Record<keyof FormValues, string>): SaveResult {
  const errors: Partial<Record<keyof FormValues, string>> = {};
  const trim = (s: string) => s.trim();
  const php = trim(v.php), root = trim(v.root).replaceAll("\\", "/"), domain = trim(v.domain).toLowerCase(), port = trim(v.port);

  if (php && !(php in PHP_VERSIONS)) errors.php = messages.php;
  if (port && !/^\d{1,5}$/.test(port)) errors.port = messages.port;

  const web: Record<string, unknown> = { ...(isObject(existing.web) ? existing.web : {}) };
  setOrDelete(web, "root", root && root !== "." ? root : undefined);
  setOrDelete(web, "domain", domain || undefined);
  setOrDelete(web, "port", port ? Number(port) : undefined);
  const config: Record<string, unknown> = { ...existing };
  setOrDelete(config, "php", php || undefined);
  setOrDelete(config, "web", Object.keys(web).length ? web : undefined);

  const parsed = parseConfig(JSON.stringify(config));
  if (!parsed.ok) {
    for (const e of parsed.errors) {
      if (e.startsWith("web.root")) errors.root ??= messages.root;
      else if (e.startsWith("web.domain")) errors.domain ??= messages.domain;
      else if (e.startsWith("web.port")) errors.port ??= messages.port;
      else if (e.startsWith("php")) errors.php ??= messages.php;
    }
  }

  const limits: Limits = {
    memoryLimit: trim(v.memoryLimit).toUpperCase() || DEFAULT_LIMITS.memoryLimit,
    uploadMaxFilesize: trim(v.uploadMaxFilesize).toUpperCase() || DEFAULT_LIMITS.uploadMaxFilesize,
    postMaxSize: trim(v.postMaxSize).toUpperCase() || DEFAULT_LIMITS.postMaxSize,
    maxExecutionTime: trim(v.maxExecutionTime) === "" ? DEFAULT_LIMITS.maxExecutionTime : /^\d+$/.test(trim(v.maxExecutionTime)) ? Number(trim(v.maxExecutionTime)) : -1,
  };
  for (const field of validateLimits(limits) as Array<keyof Limits>) errors[field] = messages[field];

  if (Object.keys(errors).length) return { ok: false, errors };
  // Only values that differ from the defaults are stored, so defaults can improve later.
  const changed: Partial<Limits> = {};
  for (const key of Object.keys(limits) as Array<keyof Limits>) if (limits[key] !== DEFAULT_LIMITS[key]) Object.assign(changed, { [key]: limits[key] });
  return { ok: true, config, limits: changed };
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function setOrDelete(target: Record<string, unknown>, key: string, value: unknown): void {
  if (value === undefined) delete target[key];
  else target[key] = value;
}

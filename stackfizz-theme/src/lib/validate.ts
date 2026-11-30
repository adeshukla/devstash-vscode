/** zod checks for everything that comes from outside: webview messages, imported looks, stored choices. */
import * as z from "zod/mini";
import { ACCENT_IDS, CONTRASTS, LINE_HIGHLIGHTS, LOOK_IDS, ROLES, VARIANTS, type Choices, type LookId } from "./palette";
import { CURSOR_STYLES, FONT_IDS, PROFILES, type ProfileId } from "./text";

const hex = z.string().check(z.regex(/^#[0-9a-fA-F]{6}$/));
const looks = z.enum(LOOK_IDS as [LookId, ...LookId[]]);
const colours = z.partialRecord(z.enum(ROLES), hex);
const effect = z.int().check(z.gte(0), z.lte(100));
const num = (min: number, max: number) => z.number().check(z.gte(min), z.lte(max));
const text = z.object({
  font: z.optional(z.enum(FONT_IDS)),
  size: z.optional(z.int().check(z.gte(8), z.lte(40))),
  lineHeight: z.optional(num(1, 3)),
  letterSpacing: z.optional(num(-2, 4)),
  weight: z.optional(z.int().check(z.gte(100), z.lte(900))),
  ligatures: z.optional(z.boolean()),
  tabSize: z.optional(z.union([z.literal(2), z.literal(4), z.literal(8)])),
  fixedTabs: z.optional(z.boolean()),
  cursorStyle: z.optional(z.enum(CURSOR_STYLES)),
  cursorWidth: z.optional(z.int().check(z.gte(1), z.lte(5))),
  terminal: z.optional(z.boolean()),
});

/** Every field optional; unknown keys are dropped (z.object strips them). */
const partialChoices = z.object({
  look: z.optional(looks),
  seed: z.optional(z.object({ night: hex, day: hex })),
  accent: z.optional(z.enum([...ACCENT_IDS, "look"])),
  colours: z.optional(z.object({ night: colours, day: colours })),
  effects: z.optional(z.object({ depth: effect, glow: effect, tint: effect, clear: effect })),
  contrast: z.optional(z.enum(CONTRASTS)),
  lineHighlight: z.optional(z.enum(LINE_HIGHLIGHTS)),
  italicComments: z.optional(z.boolean()),
  italicKeywords: z.optional(z.boolean()),
  boldKeywords: z.optional(z.boolean()),
  bracketPairs: z.optional(z.boolean()),
  text: z.optional(text),
});
export type PartialChoices = z.infer<typeof partialChoices>;

export const LOOK_FORMAT = "stackfizz-look";
export const MAX_LOOK_BYTES = 64 * 1024;

export function exportLook(choices: Choices): string {
  return JSON.stringify({ format: LOOK_FORMAT, version: 2, ...choices }, null, 2) + "\n";
}

export type ImportResult = { ok: true; choices: PartialChoices } | { ok: false; error: "tooBig" | "notJson" | "notLook" | "badValue"; field?: string };

/** Accepts a look file. Unknown keys are ignored; a known key with a wrong value rejects the file. */
export function importLook(text: string): ImportResult {
  if (text.length > MAX_LOOK_BYTES) return { ok: false, error: "tooBig" };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "notJson" };
  }
  if (typeof data !== "object" || data === null || (data as { format?: unknown }).format !== LOOK_FORMAT) return { ok: false, error: "notLook" };
  const result = partialChoices.safeParse(data);
  if (!result.success) return { ok: false, error: "badValue", field: String(result.error.issues[0]?.path[0] ?? "") };
  return { ok: true, choices: result.data };
}

/** Messages the Customize panel may send. Anything else, including extra keys, is dropped. */
const message = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("ready") }),
  z.strictObject({ type: z.literal("set"), choices: partialChoices }),
  z.strictObject({ type: z.literal("look"), look: looks }),
  z.strictObject({ type: z.literal("profile"), profile: z.enum(Object.keys(PROFILES) as [ProfileId, ...ProfileId[]]) }),
  z.strictObject({ type: z.literal("installFont"), font: z.enum(FONT_IDS) }),
  z.strictObject({ type: z.literal("fix"), role: z.enum(ROLES), variant: z.enum(VARIANTS) }),
  z.strictObject({ type: z.literal("followOs"), on: z.boolean() }),
  z.strictObject({ type: z.literal("useTheme"), variant: z.enum(VARIANTS) }),
  z.strictObject({ type: z.enum(["save", "cancel", "reset", "export", "import", "presetEffects"]) }),
]);
export type PanelMessage = z.infer<typeof message>;

export function parseMessage(msg: unknown): PanelMessage | undefined {
  const r = message.safeParse(msg);
  return r.success ? r.data : undefined;
}

/** Choices saved in extension storage, read back defensively. */
export function parseStoredChoices(value: unknown): PartialChoices {
  const r = partialChoices.safeParse(value);
  return r.success ? r.data : {};
}

/** Applies a validated patch. */
export function withChoices(current: Choices, patch: PartialChoices): Choices {
  const next = { ...current };
  for (const [k, v] of Object.entries(patch)) if (v !== undefined) (next as Record<string, unknown>)[k] = v;
  return next;
}

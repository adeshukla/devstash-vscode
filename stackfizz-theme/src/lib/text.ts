/**
 * Text & fonts: ordinary editor settings (not theme colours), so they apply with any theme.
 * We only write a key after the user changes it, and remember the value it had before, so Reset can
 * put back exactly what was there (including "not set").
 */
import type { Store } from "./settings";

/** Fonts we offer. `bundled` ones come with the OS; the others are free (SIL Open Font License). */
export const FONTS = [
  { id: "cascadia", family: "Cascadia Code" },
  { id: "jetbrains", family: "JetBrains Mono" },
  { id: "fira", family: "Fira Code" },
  { id: "geist", family: "Geist Mono" },
  { id: "plex", family: "IBM Plex Mono" },
  // The variable font (what Stackfizz installs) names itself "Monaspace Neon Var".
  { id: "monaspace", family: "Monaspace Neon", also: "Monaspace Neon Var" },
  { id: "consolas", family: "Consolas", bundled: "Windows" },
  { id: "menlo", family: "Menlo", bundled: "macOS" },
  { id: "sfmono", family: "SF Mono", bundled: "macOS" },
] as const;
export type FontId = (typeof FONTS)[number]["id"];
export const FONT_IDS = FONTS.map((f) => f.id) as [FontId, ...FontId[]];

export const CURSOR_STYLES = ["line", "block", "underline"] as const;
export const TAB_SIZES = [2, 4, 8] as const;

/** Every field optional: unset means "leave your setting alone". */
export interface TextChoices {
  font?: FontId;
  size?: number;
  /** Multiple of the font size (VS Code treats values under 8 as a multiplier). */
  lineHeight?: number;
  letterSpacing?: number;
  weight?: number;
  ligatures?: boolean;
  tabSize?: (typeof TAB_SIZES)[number];
  /** true = use tabSize in every file (turns off VS Code's guess from the file's own indentation). */
  fixedTabs?: boolean;
  cursorStyle?: (typeof CURSOR_STYLES)[number];
  cursorWidth?: number;
  /** Use the same font and size in the terminal. */
  terminal?: boolean;
}

/** One click sets size, spacing and weight. */
export const PROFILES = {
  compact: { size: 12, lineHeight: 1.3, letterSpacing: 0, weight: 400 },
  balanced: { size: 14, lineHeight: 1.5, letterSpacing: 0, weight: 400 },
  comfortable: { size: 15, lineHeight: 1.75, letterSpacing: 0.3, weight: 400 },
  presentation: { size: 20, lineHeight: 1.6, letterSpacing: 0.2, weight: 500 },
} as const satisfies Record<string, Partial<TextChoices>>;
export type ProfileId = keyof typeof PROFILES;

export const TEXT_KEYS = [
  "editor.fontFamily",
  "editor.fontSize",
  "editor.lineHeight",
  "editor.letterSpacing",
  "editor.fontWeight",
  "editor.fontLigatures",
  "editor.tabSize",
  "editor.detectIndentation",
  "editor.cursorStyle",
  "editor.cursorWidth",
  "terminal.integrated.fontFamily",
  "terminal.integrated.fontSize",
] as const;
export type TextKey = (typeof TEXT_KEYS)[number];

/** Fallbacks after the chosen font, so a missing font still gives a monospace one. */
const FALLBACK = "Consolas, 'Courier New', monospace";

export function fontStack(id: FontId): string {
  const f = FONTS.find((x) => x.id === id)!;
  const names = "also" in f ? [f.family, f.also] : [f.family];
  return [...names.map((n) => `'${n}'`), FALLBACK].join(", ");
}

/** The setting values for these choices; `undefined` = we don't set that key. */
export function textSettings(t: TextChoices): Record<TextKey, unknown> {
  const family = t.font ? fontStack(t.font) : undefined;
  return {
    "editor.fontFamily": family,
    "editor.fontSize": t.size,
    "editor.lineHeight": t.lineHeight,
    "editor.letterSpacing": t.letterSpacing,
    "editor.fontWeight": t.weight === undefined ? undefined : String(t.weight),
    "editor.fontLigatures": t.ligatures,
    "editor.tabSize": t.tabSize,
    "editor.detectIndentation": t.fixedTabs === undefined ? undefined : !t.fixedTabs,
    "editor.cursorStyle": t.cursorStyle,
    "editor.cursorWidth": t.cursorStyle === "line" ? t.cursorWidth : undefined,
    "terminal.integrated.fontFamily": t.terminal ? family : undefined,
    "terminal.integrated.fontSize": t.terminal ? t.size : undefined,
  };
}

/** Values the user had before we first changed each key ("not set" is kept as `null`). */
export type Originals = Partial<Record<TextKey, unknown>>;

/**
 * Writes the text settings. A key we set for the first time has its old value saved in the returned
 * originals; a key the user cleared in the panel gets its old value back.
 */
export async function applyText(store: Store, t: TextChoices, originals: Originals): Promise<Originals> {
  const next: Originals = { ...originals };
  const wanted = textSettings(t);
  for (const key of TEXT_KEYS) {
    const value = wanted[key];
    if (value !== undefined) {
      if (!(key in next)) next[key] = store.get(key) ?? null;
      if (JSON.stringify(store.get(key)) !== JSON.stringify(value)) await store.update(key, value);
    } else if (key in next) {
      await putBack(store, key, next[key]);
      delete next[key];
    }
  }
  return next;
}

/** Reset: every key we changed goes back to what the user had. */
export async function restoreText(store: Store, originals: Originals): Promise<void> {
  for (const key of TEXT_KEYS) if (key in originals) await putBack(store, key, originals[key]);
}

async function putBack(store: Store, key: TextKey, original: unknown): Promise<void> {
  const value = original === null ? undefined : original;
  if (JSON.stringify(store.get(key)) !== JSON.stringify(value)) await store.update(key, value);
}

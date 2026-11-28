/**
 * Translation for every user-facing runtime string in Core.
 * - src/lib and src/vscode call t with a string literal and {0}, {1} placeholders, like vscode.l10n.t.
 * - On activation the extension picks the translator: VS Code's own (setting "auto"), or one of our
 *   bundles (setting "stackfizz.language"), so Hindi works even though VS Code has no Hindi language pack.
 * Tests use the English default.
 */
export type Translate = (message: string, ...args: Array<string | number | boolean>) => string;

/** Languages Core ships a bundle for (l10n/bundle.l10n.<code>.json). "en" needs no bundle. */
export const LANGUAGES = ["en", "es", "pt-br", "zh-cn", "ja", "de", "fr", "hi"] as const;
export type Language = (typeof LANGUAGES)[number];

function format(message: string, args: ReadonlyArray<string | number | boolean>): string {
  return message.replace(/\{(\d+)\}/g, (m, i: string) => (i in args ? String(args[Number(i)]) : m));
}

const english: Translate = (message, ...args) => format(message, args);

/** Translator over a bundle (English text → translation). Missing entries fall back to English. */
export function bundleTranslator(bundle: Readonly<Record<string, unknown>>): Translate {
  return (message, ...args) => {
    const text = bundle[message];
    return format(typeof text === "string" && text ? text : message, args);
  };
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

let current: Translate = english;

export const t: Translate = (message, ...args) => current(message, ...args);

export function setTranslator(fn: Translate | undefined): void {
  current = fn ?? english;
}

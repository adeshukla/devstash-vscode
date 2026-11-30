/**
 * Everything the extension writes, in one place. We only ever touch the user (global) value of the
 * keys below, and inside the two customization settings only our own entries under "[Stackfizz Night]"
 * and "[Stackfizz Day]": colour keys the theme defines, and TextMate rules named "Stackfizz …".
 */
import { DEFAULTS, THEME_LABEL, VARIANTS, buildTheme, type Choices, type TokenRule } from "./palette";
import { TEXT_KEYS } from "./text";

export const COLORS = "workbench.colorCustomizations";
export const TOKENS = "editor.tokenColorCustomizations";
export const THEME = "workbench.colorTheme";
export const AUTO = "window.autoDetectColorScheme";
export const DARK = "workbench.preferredDarkColorTheme";
export const LIGHT = "workbench.preferredLightColorTheme";
/** Everything Cancel puts back: theme colours, theme choice, OS switching, and text & font settings. */
export const SNAPSHOT_KEYS = [COLORS, TOKENS, THEME, AUTO, DARK, LIGHT, ...TEXT_KEYS] as const;

/** User-level settings. The VS Code version reads `inspect(key).globalValue` and writes to Global. */
export interface Store {
  get(key: string): unknown;
  update(key: string, value: unknown): Promise<void>;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const scopeOf = (label: string) => `[${label}]`;
const OUR_RULE = /^Stackfizz /;

/** Colour keys we manage: every key the theme files define. */
export const MANAGED_COLORS: ReadonlySet<string> = new Set(Object.keys(buildTheme(DEFAULTS, "night").colors));

/** Only what differs from the shipped theme, so default choices write nothing. */
export function overrides(choices: Choices, variant: (typeof VARIANTS)[number]): { colors: Record<string, string>; rules: TokenRule[] } {
  const base = buildTheme(DEFAULTS, variant);
  const mine = buildTheme(choices, variant);
  const colors = Object.fromEntries(Object.entries(mine.colors).filter(([k, v]) => base.colors[k] !== v));
  const baseRules = new Map(base.rules.map((r) => [r.name, JSON.stringify(r)]));
  const rules = mine.rules.filter((r) => baseRules.get(r.name) !== JSON.stringify(r));
  return { colors, rules };
}

/** Replaces our colour keys in one theme scope, keeping everything else. */
/** An empty result removes the setting (VS Code treats a missing setting and `{}` the same). */
export function mergeColors(current: unknown, label: string, ours: Record<string, string>): Obj | undefined {
  const next: Obj = isObj(current) ? { ...current } : {};
  const key = scopeOf(label);
  const scoped: Obj = isObj(next[key]) ? { ...(next[key] as Obj) } : {};
  for (const k of MANAGED_COLORS) delete scoped[k];
  Object.assign(scoped, ours);
  if (Object.keys(scoped).length) next[key] = scoped;
  else delete next[key];
  return Object.keys(next).length ? next : undefined;
}

/** Replaces our "Stackfizz …" TextMate rules in one theme scope, keeping everything else. */
export function mergeTokens(current: unknown, label: string, ours: TokenRule[]): Obj | undefined {
  const next: Obj = isObj(current) ? { ...current } : {};
  const key = scopeOf(label);
  const scoped: Obj = isObj(next[key]) ? { ...(next[key] as Obj) } : {};
  const kept = Array.isArray(scoped.textMateRules)
    ? scoped.textMateRules.filter((r: unknown) => !(isObj(r) && typeof r.name === "string" && OUR_RULE.test(r.name)))
    : [];
  const rules = [...kept, ...ours];
  if (rules.length) scoped.textMateRules = rules;
  else delete scoped.textMateRules;
  if (Object.keys(scoped).length) next[key] = scoped;
  else delete next[key];
  return Object.keys(next).length ? next : undefined;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

async function write(store: Store, key: string, value: unknown): Promise<void> {
  if (!same(store.get(key), value)) await store.update(key, value);
}

/** Writes the choices for both themes. */
export async function applyChoices(store: Store, choices: Choices): Promise<void> {
  let colors: unknown = store.get(COLORS);
  let tokens: unknown = store.get(TOKENS);
  for (const v of VARIANTS) {
    const o = overrides(choices, v);
    colors = mergeColors(colors, THEME_LABEL[v], o.colors);
    tokens = mergeTokens(tokens, THEME_LABEL[v], o.rules);
  }
  await write(store, COLORS, colors);
  await write(store, TOKENS, tokens);
}

/** Removes only our keys and rules. */
export async function reset(store: Store): Promise<void> {
  let colors: unknown = store.get(COLORS);
  let tokens: unknown = store.get(TOKENS);
  for (const v of VARIANTS) {
    colors = mergeColors(colors, THEME_LABEL[v], {});
    tokens = mergeTokens(tokens, THEME_LABEL[v], []);
  }
  await write(store, COLORS, colors);
  await write(store, TOKENS, tokens);
}

export type Snapshot = Record<(typeof SNAPSHOT_KEYS)[number], unknown>;

export function takeSnapshot(store: Store): Snapshot {
  return Object.fromEntries(SNAPSHOT_KEYS.map((k) => [k, structuredClone(store.get(k))])) as Snapshot;
}

/** Puts every key back as it was; keys that didn't change aren't written. */
export async function restore(store: Store, snap: Snapshot): Promise<void> {
  for (const k of SNAPSHOT_KEYS) await write(store, k, snap[k]);
}

export function followsOs(store: Store): boolean {
  return store.get(AUTO) === true && store.get(DARK) === THEME_LABEL.night && store.get(LIGHT) === THEME_LABEL.day;
}

/** On: switch between our two themes with the OS. Off: stop switching (the preferred themes stay, unused). */
export async function setFollowOs(store: Store, on: boolean): Promise<void> {
  if (on) {
    await write(store, DARK, THEME_LABEL.night);
    await write(store, LIGHT, THEME_LABEL.day);
    await write(store, AUTO, true);
  } else {
    await write(store, AUTO, undefined);
  }
}

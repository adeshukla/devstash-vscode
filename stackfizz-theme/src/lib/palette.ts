/**
 * The one source of every Stackfizz colour. The theme files in themes/ are this module's output for
 * DEFAULTS (scripts/build-themes.mjs, checked by palette.test.ts), and the panel writes the difference
 * between buildTheme(choices) and those files. Only colours a theme can render natively: flat or
 * see-through colours, 1px borders, shadows under floating widgets. No blur, gradients or CSS.
 *
 * Each preset is a hand-designed Night and Day palette of a few roles (surfaces, text, accent, syntax).
 * Every role can be changed in "Make it yours"; the rest of the ~200 workbench colours follow from them.
 */
import type { TextChoices } from "./text";
import { AA, UI, alpha, contrastRatio, hsl, hueOf, isDark, mix, nearestPassing, over, textOn } from "./contrast";

export type Variant = "night" | "day";
export const VARIANTS: readonly Variant[] = ["night", "day"];
export const THEME_LABEL: Record<Variant, string> = { night: "Stackfizz Night", day: "Stackfizz Day" };

export const GROUPS = [
  ["neon", ["neon", "dusk", "volt"]],
  ["clean", ["carbon", "mono", "polar"]],
  ["pastel", ["mallow", "meadow", "peach"]],
  ["contrast", ["vivid", "punch", "clearsight", "ink"]],
  ["yours", ["tonal"]],
] as const;
export type GroupId = (typeof GROUPS)[number][0];
export const LOOK_IDS = GROUPS.flatMap(([, ids]) => ids);
export type LookId = (typeof GROUPS)[number][1][number];

/** Syntax roles, each with its own colour and bold/italic. */
export const SYNTAX = ["kw", "fn", "str", "num", "type", "prop", "var", "cmt", "pun"] as const;
export type SyntaxRole = (typeof SYNTAX)[number];
/** Window roles. `status`, `cursor` and `lineHL` follow the others unless you set them. */
export const WINDOW = ["editor", "side", "frame", "panel", "status", "border", "accent", "sel", "cursor", "lineHL", "fg"] as const;
export type WindowRole = (typeof WINDOW)[number];
export const ROLES = [...SYNTAX, ...WINDOW] as const;
export type Role = SyntaxRole | WindowRole;

export const LINE_HIGHLIGHTS = ["fill", "border", "both", "off"] as const;

export type Hex = string;
export type PerVariant = Record<Variant, Hex>;
export type Colours = Partial<Record<Role, Hex>>;
export type Styles = Partial<Record<SyntaxRole, { b: boolean; i: boolean }>>;

export interface Choices {
  look: LookId;
  /** The colour "From your colour" builds its theme from. */
  seed: PerVariant;
  /** Your colours, on top of the preset, per Night/Day. */
  colours: Record<Variant, Colours>;
  /** Your bold/italic per syntax role; unset roles use the preset's. */
  styles: Styles;
  lineHighlight: (typeof LINE_HIGHLIGHTS)[number];
  bracketPairs: boolean;
  /** Text & fonts (editor settings, not colours). Empty = leave your settings alone. */
  text: TextChoices;
}

/** The roles a palette defines. `sel` may be see-through (#rrggbbaa). */
interface Palette {
  frame: Hex; side: Hex; editor: Hex; panel: Hex; border: Hex;
  fg: Hex; muted: Hex; accent: Hex; sel: Hex;
  kw: Hex; fn: Hex; str: Hex; num: Hex; type: Hex; prop: Hex; var: Hex; cmt: Hex; pun: Hex;
}
interface Look {
  /** How strongly floating widgets cast a shadow (0–1). */
  shadow: number;
  /** Syntax roles shown in bold by default. */
  bold?: SyntaxRole[];
  /** Minimum contrast for text (High Ink: 7). */
  minText?: number;
  /** Built from Choices.seed instead of the palettes below (those are its default-seed preview). */
  tonal?: boolean;
  /** Keeps its exact surfaces (no separation rule). */
  exact?: boolean;
  night: Palette;
  day: Palette;
}

const P = (p: Palette): Palette => p;

export const LOOKS: Record<LookId, Look> = {
  neon: {
    shadow: 0.7,
    night: P({ frame: "#07071a", side: "#0b0b22", editor: "#10102b", panel: "#0b0b22", border: "#22224a", fg: "#e9e9ff", muted: "#9a9cc9", accent: "#ff4fd8", sel: "#ff4fd840", kw: "#ff5ad9", fn: "#3df0ff", str: "#b6ff5c", num: "#ffb13d", type: "#b18cff", prop: "#7eb0ff", var: "#e9e9ff", cmt: "#9093c4", pun: "#b9bbe6" }),
    day: P({ frame: "#ebe8fa", side: "#f4f2fd", editor: "#fdfcff", panel: "#f4f2fd", border: "#dcd7f2", fg: "#1b1933", muted: "#5d5a80", accent: "#c0129a", sel: "#c0129a2b", kw: "#c0129a", fn: "#00788a", str: "#3a7300", num: "#b05200", type: "#6a32d6", prop: "#2a58d0", var: "#1b1933", cmt: "#6b6890", pun: "#4a4766" }),
  },
  dusk: {
    shadow: 0.7,
    night: P({ frame: "#140a26", side: "#1a0f31", editor: "#21143c", panel: "#1a0f31", border: "#36255c", fg: "#f6ecff", muted: "#b7a3d6", accent: "#ff6ac1", sel: "#ff6ac138", kw: "#ff6ac1", fn: "#ffd166", str: "#72f1b8", num: "#ff9a5c", type: "#4ff5f2", prop: "#c9a3ff", var: "#f6ecff", cmt: "#aa97ce", pun: "#cdbbe8" }),
    day: P({ frame: "#f6e9f6", side: "#fbf1fa", editor: "#fffaff", panel: "#fbf1fa", border: "#ead6ea", fg: "#2a1636", muted: "#6c5378", accent: "#c2187a", sel: "#c2187a26", kw: "#c2187a", fn: "#8a5a00", str: "#05775a", num: "#b0440e", type: "#00808c", prop: "#7a3ac2", var: "#2a1636", cmt: "#7a6386", pun: "#5a4466" }),
  },
  volt: {
    shadow: 0.8,
    night: P({ frame: "#050706", side: "#0a0d0c", editor: "#0f1312", panel: "#0a0d0c", border: "#202826", fg: "#eaf2ee", muted: "#97a6a0", accent: "#a6ff00", sel: "#a6ff0030", kw: "#a6ff00", fn: "#2ee6ff", str: "#ffd84d", num: "#ff6b8a", type: "#9d8bff", prop: "#7fe0c8", var: "#eaf2ee", cmt: "#8c9c95", pun: "#b4c2bc" }),
    day: P({ frame: "#e9eee8", side: "#f3f6f2", editor: "#fcfdfb", panel: "#f3f6f2", border: "#d8e0d6", fg: "#141c18", muted: "#56635c", accent: "#4c7a00", sel: "#4c7a0026", kw: "#4c7a00", fn: "#00738f", str: "#8a6500", num: "#c0244f", type: "#5a46cc", prop: "#13705e", var: "#141c18", cmt: "#5f6b65", pun: "#4a5650" }),
  },
  carbon: {
    shadow: 0.6,
    night: P({ frame: "#09090b", side: "#0e0e11", editor: "#131316", panel: "#0e0e11", border: "#232328", fg: "#ececf0", muted: "#9b9ba6", accent: "#5b8cff", sel: "#5b8cff38", kw: "#a8b6ff", fn: "#f2f2f5", str: "#8fdcb0", num: "#f2b483", type: "#93bcff", prop: "#d0d0d8", var: "#ececf0", cmt: "#9696a1", pun: "#9b9ba6" }),
    day: P({ frame: "#f1f1f3", side: "#f8f8f9", editor: "#ffffff", panel: "#f8f8f9", border: "#e4e4e8", fg: "#17171a", muted: "#5f5f6a", accent: "#2f5bea", sel: "#2f5bea24", kw: "#3d3fc4", fn: "#17171a", str: "#147a3d", num: "#b8420b", type: "#1f52c6", prop: "#44444e", var: "#17171a", cmt: "#6b6b75", pun: "#5f5f6a" }),
  },
  mono: {
    shadow: 0.5,
    bold: ["kw"],
    night: P({ frame: "#0b0b0b", side: "#101010", editor: "#151515", panel: "#101010", border: "#272727", fg: "#d9d9d9", muted: "#9a9a9a", accent: "#ff6a3d", sel: "#ff6a3d33", kw: "#ffffff", fn: "#ffffff", str: "#b0b0b0", num: "#ff7a4d", type: "#e6e6e6", prop: "#c4c4c4", var: "#d9d9d9", cmt: "#8c8c8c", pun: "#8f8f8f" }),
    day: P({ frame: "#efefef", side: "#f7f7f7", editor: "#ffffff", panel: "#f7f7f7", border: "#e2e2e2", fg: "#262626", muted: "#5c5c5c", accent: "#d9480f", sel: "#d9480f24", kw: "#000000", fn: "#000000", str: "#555555", num: "#c2410c", type: "#1a1a1a", prop: "#3d3d3d", var: "#262626", cmt: "#6b6b6b", pun: "#666666" }),
  },
  polar: {
    shadow: 0.6,
    night: P({ frame: "#080c12", side: "#0c1118", editor: "#10161f", panel: "#0c1118", border: "#1f2834", fg: "#e2e9f2", muted: "#94a2b4", accent: "#3fb8ff", sel: "#3fb8ff33", kw: "#c39bff", fn: "#7cc7ff", str: "#97e3b5", num: "#ffb07a", type: "#ffd479", prop: "#8fb0d9", var: "#e2e9f2", cmt: "#8a98ab", pun: "#9fadbf" }),
    day: P({ frame: "#e9eef4", side: "#f3f6fa", editor: "#fcfdfe", panel: "#f3f6fa", border: "#d9e1eb", fg: "#162030", muted: "#566377", accent: "#0a6fc2", sel: "#0a6fc224", kw: "#7034c9", fn: "#0b62ad", str: "#1a7344", num: "#ad4c12", type: "#865c00", prop: "#2f5683", var: "#162030", cmt: "#606c7e", pun: "#4b5668" }),
  },
  mallow: {
    shadow: 0.45,
    night: P({ frame: "#15141e", side: "#1a1925", editor: "#1f1e2c", panel: "#1a1925", border: "#2e2c40", fg: "#e6e3f4", muted: "#a8a4c4", accent: "#d4a6ff", sel: "#d4a6ff33", kw: "#d4a6ff", fn: "#8fcdf7", str: "#b4e3a8", num: "#f7b99a", type: "#f5d98e", prop: "#f2a7c3", var: "#e6e3f4", cmt: "#9a96b5", pun: "#b4b0cc" }),
    day: P({ frame: "#ece6db", side: "#f4efe6", editor: "#fbf8f2", panel: "#f4efe6", border: "#e2dacb", fg: "#3a3447", muted: "#6b6478", accent: "#8a4fc7", sel: "#8a4fc724", kw: "#8346bf", fn: "#2b6c9e", str: "#3b7631", num: "#a9542a", type: "#7f6211", prop: "#a83c74", var: "#3a3447", cmt: "#6a6375", pun: "#5c5668" }),
  },
  meadow: {
    shadow: 0.45,
    night: P({ frame: "#151a17", side: "#1a201c", editor: "#1f2622", panel: "#1a201c", border: "#2c3631", fg: "#e3ece6", muted: "#a2b2a8", accent: "#9fd3c7", sel: "#9fd3c733", kw: "#f0a6c8", fn: "#9fd3c7", str: "#c8e0a0", num: "#f5c08a", type: "#e8d49a", prop: "#a9c8ee", var: "#e3ece6", cmt: "#98a89e", pun: "#afbdb4" }),
    day: P({ frame: "#e6ece4", side: "#f0f4ee", editor: "#f9fbf7", panel: "#f0f4ee", border: "#d8e1d5", fg: "#22302a", muted: "#58665e", accent: "#1f7a68", sel: "#1f7a6824", kw: "#a33a6c", fn: "#17705f", str: "#4a6b14", num: "#a3501a", type: "#7a6010", prop: "#335f99", var: "#22302a", cmt: "#636f68", pun: "#4f5c55" }),
  },
  peach: {
    shadow: 0.45,
    night: P({ frame: "#1a1416", side: "#201a1c", editor: "#262022", panel: "#201a1c", border: "#3a2f32", fg: "#f4e8e6", muted: "#bca7a6", accent: "#ffaf8f", sel: "#ffaf8f33", kw: "#ff9fb3", fn: "#ffcf9e", str: "#b8e0b0", num: "#f9a88b", type: "#ffe0a3", prop: "#c6b5f5", var: "#f4e8e6", cmt: "#ad9999", pun: "#c9b6b4" }),
    day: P({ frame: "#f6e9e2", side: "#fbf2ed", editor: "#fffaf7", panel: "#fbf2ed", border: "#ecdcd3", fg: "#3a2826", muted: "#755d58", accent: "#c2552d", sel: "#c2552d24", kw: "#b42a52", fn: "#9a5a00", str: "#3c7033", num: "#b0441e", type: "#806000", prop: "#6a4cc0", var: "#3a2826", cmt: "#7e6964", pun: "#64504c" }),
  },
  vivid: {
    shadow: 0.7,
    night: P({ frame: "#07090c", side: "#0c0f14", editor: "#11151b", panel: "#0c0f14", border: "#262c36", fg: "#f2f4f8", muted: "#a6aebb", accent: "#4fc1ff", sel: "#4fc1ff38", kw: "#ff5f87", fn: "#4fc1ff", str: "#9ae66e", num: "#ffa94d", type: "#ffd43b", prop: "#66d9e8", var: "#f2f4f8", cmt: "#8d96a4", pun: "#c8ccd4" }),
    day: P({ frame: "#eceef2", side: "#f5f6f8", editor: "#ffffff", panel: "#f5f6f8", border: "#dcdfe5", fg: "#11151b", muted: "#545c69", accent: "#0062c2", sel: "#0062c226", kw: "#cc0f48", fn: "#005fbd", str: "#2b7200", num: "#b04700", type: "#7a5900", prop: "#00727f", var: "#11151b", cmt: "#5d6572", pun: "#454c58" }),
  },
  punch: {
    shadow: 0.7,
    night: P({ frame: "#0d0907", side: "#130e0b", editor: "#18120f", panel: "#130e0b", border: "#33271f", fg: "#fbefe6", muted: "#c0aa9b", accent: "#ff7a45", sel: "#ff7a4538", kw: "#ff7a45", fn: "#ffd166", str: "#5fe0b7", num: "#ff9ec4", type: "#8ec7ff", prop: "#f2c09c", var: "#fbefe6", cmt: "#a39082", pun: "#cdb9ab" }),
    day: P({ frame: "#f3e9e1", side: "#f9f2ec", editor: "#fffbf8", panel: "#f9f2ec", border: "#eadcd1", fg: "#2b1c14", muted: "#6c5648", accent: "#c2410c", sel: "#c2410c24", kw: "#c2410c", fn: "#8a5a00", str: "#0a7356", num: "#b0246a", type: "#1e60ad", prop: "#7a4a2a", var: "#2b1c14", cmt: "#756255", pun: "#5a4a40" }),
  },
  clearsight: {
    shadow: 0.6,
    bold: ["kw"],
    night: P({ frame: "#0b0c10", side: "#101116", editor: "#15171d", panel: "#101116", border: "#2a2d36", fg: "#f0f0f2", muted: "#a8a9b2", accent: "#56b4e9", sel: "#56b4e938", kw: "#56b4e9", fn: "#f0e442", str: "#e69f00", num: "#cc79a7", type: "#f0f0f2", prop: "#a8d4f0", var: "#f0f0f2", cmt: "#9192a0", pun: "#b8b9c2" }),
    day: P({ frame: "#eeeef0", side: "#f6f6f7", editor: "#ffffff", panel: "#f6f6f7", border: "#dededf", fg: "#111114", muted: "#55555e", accent: "#0063a0", sel: "#0063a024", kw: "#0063a0", fn: "#7a5c00", str: "#a35000", num: "#9e3a75", type: "#111114", prop: "#2f5f8f", var: "#111114", cmt: "#5c5c66", pun: "#44444c" }),
  },
  ink: {
    shadow: 0,
    bold: ["kw"],
    minText: 7,
    exact: true,
    night: P({ frame: "#1c1c1c", side: "#0d0d0d", editor: "#000000", panel: "#0d0d0d", border: "#6a6a6a", fg: "#ffffff", muted: "#d4d4d4", accent: "#ffd700", sel: "#ffd70040", kw: "#ffd700", fn: "#7ad7ff", str: "#9cff9c", num: "#ffb07a", type: "#ffffff", prop: "#c8d8ff", var: "#ffffff", cmt: "#c8c8c8", pun: "#e0e0e0" }),
    day: P({ frame: "#e6e6e6", side: "#f2f2f2", editor: "#ffffff", panel: "#f2f2f2", border: "#5a5a5a", fg: "#000000", muted: "#2e2e2e", accent: "#0040c0", sel: "#0040c030", kw: "#0030a0", fn: "#5a2a00", str: "#0a5a0a", num: "#7a1a00", type: "#000000", prop: "#2a2a7a", var: "#000000", cmt: "#3a3a3a", pun: "#1a1a1a" }),
  },
  tonal: { shadow: 0.55, tonal: true, exact: true, night: tonalBase("#4f8cff", "night"), day: tonalBase("#4f8cff", "day") },
};

export const DEFAULT_SEED = "#4f8cff";

/**
 * "From your colour": a whole palette from one seed. Surfaces share its hue at low saturation, syntax
 * colours are hues spaced around it at one lightness. buildTheme() then makes every text colour pass.
 */
export function tonalBase(seed: Hex, variant: Variant): Palette {
  const [h, s0] = hueOf(seed);
  const s = Math.max(0.45, s0);
  const night = variant === "night";
  const bs = Math.min(s, 0.45) * (night ? 0.5 : 0.4);
  const L = night
    ? { frame: 0.055, side: 0.08, editor: 0.11, border: 0.2, fg: 0.93, muted: 0.7, syn: 0.76, cmt: 0.64, pun: 0.74 }
    : { frame: 0.91, side: 0.955, editor: 0.99, border: 0.86, fg: 0.13, muted: 0.38, syn: 0.36, cmt: 0.42, pun: 0.32 };
  const sy = (dh: number, sat = 0.8) => hsl(h + dh, sat, L.syn);
  const accent = hsl(h, s, night ? 0.68 : 0.42);
  return {
    frame: hsl(h, bs, L.frame), side: hsl(h, bs, L.side), editor: hsl(h, bs, L.editor), panel: hsl(h, bs, L.side), border: hsl(h, bs, L.border),
    fg: hsl(h, 0.2, L.fg), muted: hsl(h, 0.14, L.muted), accent, sel: alpha(accent, night ? 0.28 : 0.18),
    kw: sy(0), fn: sy(150, 0.65), str: sy(100, 0.55), num: sy(30), type: sy(60, 0.7), prop: sy(190, 0.55), var: hsl(h, 0.2, L.fg), cmt: hsl(h, 0.12, L.cmt), pun: hsl(h, 0.12, L.pun),
  };
}

export function lookDefaults(look: LookId): Choices {
  return {
    look,
    seed: { night: DEFAULT_SEED, day: DEFAULT_SEED },
    colours: { night: {}, day: {} },
    styles: {},
    lineHighlight: "fill",
    bracketPairs: true,
    text: {},
  };
}

/** Picking a preset starts fresh from it: your colour and style edits are cleared, text & fonts stay. */
export function applyPreset(current: Choices, look: LookId): Choices {
  return { ...current, look, colours: { night: {}, day: {} }, styles: {} };
}

/** What the shipped theme files are made from. */
export const DEFAULTS: Choices = lookDefaults("polar");

/** A theme you saved: a preset plus your edits, under your name. */
export interface SavedTheme {
  id: string;
  name: string;
  look: LookId;
  seed: PerVariant;
  colours: Record<Variant, Colours>;
  styles: Styles;
}

export const MAX_SAVED = 50;

export function saveTheme(current: Choices, name: string, list: SavedTheme[]): SavedTheme[] {
  const id = `mine-${Date.now().toString(36)}`;
  const entry: SavedTheme = { id, name: name.trim().slice(0, 40) || "My theme", look: current.look, seed: current.seed, colours: current.colours, styles: current.styles };
  return [...list, entry].slice(-MAX_SAVED);
}

export function applySaved(current: Choices, saved: SavedTheme): Choices {
  return { ...current, look: saved.look, seed: saved.seed, colours: saved.colours, styles: saved.styles };
}

export interface TokenRule {
  name: string;
  scope: string[];
  settings: { foreground?: Hex; fontStyle?: string };
}
export interface Theme {
  colors: Record<string, Hex>;
  rules: TokenRule[];
  /** The colour each editable role ended up as (for the panel's pickers and preview). */
  roles: Record<Role, Hex>;
}

const STATUS: Record<"dark" | "light", { error: Hex; warning: Hex; info: Hex; added: Hex; modified: Hex; deleted: Hex }> = {
  dark: { error: "#ff7b7b", warning: "#f0c069", info: "#7cc7ff", added: "#7fd49b", modified: "#7aa8ff", deleted: "#ff7b7b" },
  light: { error: "#c4272a", warning: "#8a5a00", info: "#1d68b0", added: "#2f7d3f", modified: "#2f6fe0", deleted: "#c4272a" },
};
const NONE = "#00000000";

/** The preset's palette for a variant: tonal from the seed, and one separation rule for dark presets. */
export function paletteFor(choices: Pick<Choices, "look" | "seed">, variant: Variant): Palette {
  const look = LOOKS[choices.look];
  const p = { ...(look.tonal ? tonalBase(choices.seed[variant], variant) : look[variant]) };
  if (!look.exact && isDark(p.editor)) {
    p.editor = mix(p.editor, p.fg, 0.045);
    p.frame = mix(p.frame, "#000000", 0.45);
    p.side = mix(p.side, p.frame, 0.1);
    p.panel = p.side;
  }
  return p;
}

export function buildTheme(choices: Choices, variant: Variant): Theme {
  const look = LOOKS[choices.look];
  const mine = choices.colours[variant];
  const b = paletteFor(choices, variant);
  const pick = <K extends keyof Palette>(k: K): Hex => (mine[k as Role] ?? b[k]) as Hex;
  const B = pick("editor");
  const dark = isDark(B);
  const S = pick("side");
  const D = pick("frame");
  const PANEL = pick("panel");
  const BR = pick("border");
  const min = look.minText ?? AA;
  const lineFill = mine.lineHL ?? mix(B, b.fg, dark ? 0.05 : 0.035);
  // Text the preset makes must read on every surface it sits on; colours you pick are used as given.
  const backs = [B, S, D, over(lineFill, B)];
  const tx = (role: Role, colour: Hex, m = min) => (mine[role] ? mine[role]! : nearestPassing(colour, backs, m));
  const F = tx("fg", b.fg);
  const M = nearestPassing(b.muted, [B, S, D, PANEL], AA);
  const L = nearestPassing(mix(B, b.muted, 0.75), [B], UI);
  const A = mine.accent ?? nearestPassing(b.accent.slice(0, 7), [B], UI);
  const AF = textOn(A);
  const cursor = mine.cursor ?? nearestPassing(A, [B], UI);
  const syn = Object.fromEntries(SYNTAX.map((k) => [k, tx(k, b[k], k === "pun" ? UI : min)])) as Record<SyntaxRole, Hex>;
  // Selected text keeps its colour, so a selection may only be as strong as the text allows.
  let sel = mine.sel ?? b.sel;
  if (!mine.sel) {
    let a = sel.length > 7 ? parseInt(sel.slice(7, 9), 16) / 255 : 0.3;
    while (a > 0.06 && contrastRatio(F, over(alpha(sel, a), B)) < AA) a -= 0.02;
    sel = alpha(sel, a);
  }
  const sa = sel.length > 7 ? parseInt(sel.slice(7, 9), 16) / 255 : 0.3;
  const st = Object.fromEntries(Object.entries(STATUS[dark ? "dark" : "light"]).map(([k, v]) => [k, nearestPassing(v, [B, S], min)])) as (typeof STATUS)["dark"];
  const W = dark ? mix(B, F, 0.06) : mix(B, "#ffffff", 1);
  const I = dark ? mix(D, "#000000", 0.2) : "#ffffff";
  const shadow = look.shadow > 0 ? alpha("#000000", look.shadow * (dark ? 0.85 : 0.3)) : NONE;
  const statusBg = mine.status ?? D;
  const statusFg = mine.status ? textOn(statusBg) : nearestPassing(M, [statusBg], AA);
  const listSel = mix(S, A, dark ? 0.22 : 0.14);
  const hover = alpha(A, 0.08);
  const lh = choices.lineHighlight;
  const brackets = choices.bracketPairs ? [syn.kw, syn.fn, syn.type] : [F, F, F];

  const colors: Record<string, Hex> = {
    focusBorder: A,
    foreground: F,
    descriptionForeground: M,
    disabledForeground: L,
    errorForeground: st.error,
    "icon.foreground": M,
    "selection.background": sel,
    "widget.shadow": shadow,
    "widget.border": BR,
    "sash.hoverBorder": A,
    "textLink.foreground": nearestPassing(A, [B, S], AA),
    "textLink.activeForeground": nearestPassing(A, [B, S], AA),
    "textPreformat.foreground": syn.str,
    "textBlockQuote.background": S,
    "textBlockQuote.border": BR,
    "textCodeBlock.background": S,
    "button.background": A,
    "button.foreground": AF,
    "button.hoverBackground": mix(A, AF, 0.12),
    "button.secondaryBackground": W,
    "button.secondaryForeground": F,
    "badge.background": A,
    "badge.foreground": AF,
    "progressBar.background": A,
    "input.background": I,
    "input.foreground": F,
    "input.border": BR,
    "input.placeholderForeground": M,
    "inputOption.activeBorder": A,
    "inputOption.activeBackground": alpha(A, 0.2),
    "dropdown.background": W,
    "dropdown.foreground": F,
    "dropdown.border": BR,
    "checkbox.background": I,
    "checkbox.foreground": F,
    "checkbox.border": BR,
    "scrollbar.shadow": shadow,
    "scrollbarSlider.background": alpha(F, 0.12),
    "scrollbarSlider.hoverBackground": alpha(F, 0.2),
    "scrollbarSlider.activeBackground": alpha(F, 0.3),
    "activityBar.background": D,
    "activityBar.foreground": F,
    "activityBar.inactiveForeground": M,
    "activityBar.border": BR,
    "activityBar.activeBorder": A,
    "activityBarBadge.background": A,
    "activityBarBadge.foreground": AF,
    "sideBar.background": S,
    "sideBar.foreground": F,
    "sideBar.border": BR,
    "sideBarTitle.foreground": M,
    "sideBarSectionHeader.background": S,
    "sideBarSectionHeader.foreground": F,
    "sideBarSectionHeader.border": BR,
    "list.activeSelectionBackground": listSel,
    "list.activeSelectionForeground": F,
    "list.inactiveSelectionBackground": mix(S, A, dark ? 0.12 : 0.08),
    "list.inactiveSelectionForeground": F,
    "list.hoverBackground": hover,
    "list.focusOutline": A,
    "list.highlightForeground": nearestPassing(A, [S, listSel], AA),
    "list.errorForeground": st.error,
    "list.warningForeground": st.warning,
    "tree.indentGuidesStroke": L,
    "editorGroup.border": BR,
    "editorGroupHeader.tabsBackground": S,
    "editorGroupHeader.tabsBorder": BR,
    "tab.activeBackground": B,
    "tab.activeForeground": F,
    "tab.inactiveBackground": S,
    "tab.inactiveForeground": M,
    "tab.unfocusedActiveForeground": M,
    "tab.border": BR,
    "tab.activeBorderTop": A,
    "tab.unfocusedActiveBorderTop": L,
    "tab.hoverBackground": hover,
    "breadcrumb.foreground": M,
    "breadcrumb.focusForeground": F,
    "breadcrumb.activeSelectionForeground": F,
    "editor.background": B,
    "editor.foreground": F,
    "editorLineNumber.foreground": L,
    "editorLineNumber.activeForeground": F,
    "editorCursor.foreground": cursor,
    "editorCursor.background": B,
    "editor.selectionBackground": sel,
    "editor.inactiveSelectionBackground": alpha(sel, sa / 2),
    "editor.selectionHighlightBackground": alpha(sel, sa / 2.5),
    "editor.wordHighlightBackground": alpha(sel, sa / 2.5),
    "editor.wordHighlightStrongBackground": alpha(sel, sa / 1.8),
    "editor.findMatchBackground": alpha(syn.type, 0.35),
    "editor.findMatchBorder": syn.type,
    "editor.findMatchHighlightBackground": alpha(syn.type, 0.18),
    "editor.findRangeHighlightBackground": alpha(A, 0.08),
    "editor.rangeHighlightBackground": alpha(A, 0.08),
    "editor.lineHighlightBackground": lh === "fill" || lh === "both" ? lineFill : NONE,
    "editor.lineHighlightBorder": lh === "border" || lh === "both" ? alpha(A, 0.35) : NONE,
    "editorWhitespace.foreground": alpha(L, 0.6),
    "editorIndentGuide.background1": alpha(F, 0.08),
    "editorIndentGuide.activeBackground1": alpha(F, 0.28),
    "editorRuler.foreground": alpha(F, 0.1),
    "editorBracketMatch.background": alpha(A, 0.18),
    "editorBracketMatch.border": alpha(A, 0.6),
    "editorBracketHighlight.foreground1": brackets[0]!,
    "editorBracketHighlight.foreground2": brackets[1]!,
    "editorBracketHighlight.foreground3": brackets[2]!,
    "editorBracketHighlight.unexpectedBracket.foreground": st.error,
    "editorError.foreground": st.error,
    "editorWarning.foreground": st.warning,
    "editorInfo.foreground": st.info,
    "editorGutter.background": B,
    "editorGutter.addedBackground": st.added,
    "editorGutter.modifiedBackground": st.modified,
    "editorGutter.deletedBackground": st.deleted,
    "editorOverviewRuler.border": NONE,
    "editorInlayHint.foreground": M,
    "editorInlayHint.background": alpha(F, 0.06),
    "editorCodeLens.foreground": M,
    "editorStickyScroll.background": B,
    "editorStickyScrollHover.background": over(hover, B),
    "editorWidget.background": W,
    "editorWidget.foreground": F,
    "editorWidget.border": BR,
    "editorSuggestWidget.background": W,
    "editorSuggestWidget.border": BR,
    "editorSuggestWidget.foreground": F,
    "editorSuggestWidget.selectedBackground": listSel,
    "editorSuggestWidget.highlightForeground": nearestPassing(A, [W, listSel], AA),
    "editorHoverWidget.background": W,
    "editorHoverWidget.border": BR,
    "peekView.border": A,
    "peekViewEditor.background": PANEL,
    "peekViewResult.background": PANEL,
    "peekViewTitle.background": PANEL,
    "diffEditor.insertedTextBackground": alpha(st.added, 0.18),
    "diffEditor.removedTextBackground": alpha(st.deleted, 0.18),
    "diffEditor.insertedLineBackground": alpha(st.added, 0.08),
    "diffEditor.removedLineBackground": alpha(st.deleted, 0.08),
    "panel.background": PANEL,
    "panel.border": BR,
    "panelTitle.activeForeground": F,
    "panelTitle.inactiveForeground": M,
    "panelTitle.activeBorder": A,
    "statusBar.background": statusBg,
    "statusBar.foreground": statusFg,
    "statusBar.border": BR,
    "statusBar.noFolderBackground": statusBg,
    "statusBar.debuggingBackground": A,
    "statusBar.debuggingForeground": AF,
    "statusBarItem.hoverBackground": alpha(statusFg, 0.12),
    "statusBarItem.remoteBackground": A,
    "statusBarItem.remoteForeground": AF,
    "titleBar.activeBackground": D,
    "titleBar.activeForeground": F,
    "titleBar.inactiveBackground": D,
    "titleBar.inactiveForeground": M,
    "titleBar.border": BR,
    "menu.background": W,
    "menu.foreground": F,
    "menu.selectionBackground": listSel,
    "menu.selectionForeground": F,
    "menu.border": BR,
    "menu.separatorBackground": BR,
    "quickInput.background": W,
    "quickInput.foreground": F,
    "quickInputList.focusBackground": listSel,
    "pickerGroup.foreground": nearestPassing(A, [W], AA),
    "pickerGroup.border": BR,
    "notifications.background": W,
    "notifications.foreground": F,
    "notifications.border": BR,
    "notificationCenterHeader.background": S,
    "keybindingLabel.background": alpha(F, 0.08),
    "keybindingLabel.foreground": F,
    "keybindingLabel.border": BR,
    "settings.headerForeground": F,
    "terminal.background": PANEL,
    "terminal.foreground": F,
    "terminalCursor.foreground": cursor,
    "terminal.selectionBackground": sel,
    "terminal.ansiBlack": dark ? D : M,
    "terminal.ansiRed": st.error,
    "terminal.ansiGreen": syn.str,
    "terminal.ansiYellow": syn.type,
    "terminal.ansiBlue": syn.fn,
    "terminal.ansiMagenta": syn.kw,
    "terminal.ansiCyan": syn.prop,
    "terminal.ansiWhite": dark ? M : D,
    "terminal.ansiBrightBlack": L,
    "terminal.ansiBrightRed": st.error,
    "terminal.ansiBrightGreen": syn.str,
    "terminal.ansiBrightYellow": syn.num,
    "terminal.ansiBrightBlue": syn.prop,
    "terminal.ansiBrightMagenta": syn.kw,
    "terminal.ansiBrightCyan": syn.fn,
    "terminal.ansiBrightWhite": F,
    "gitDecoration.addedResourceForeground": st.added,
    "gitDecoration.modifiedResourceForeground": st.modified,
    "gitDecoration.deletedResourceForeground": st.deleted,
    "gitDecoration.untrackedResourceForeground": st.added,
    "gitDecoration.ignoredResourceForeground": L,
    "gitDecoration.conflictingResourceForeground": st.warning,
  };

  const styleOf = (k: SyntaxRole) => {
    const s = choices.styles[k] ?? { b: (look.bold ?? []).includes(k), i: k === "cmt" };
    return [s.i && "italic", s.b && "bold"].filter(Boolean).join(" ");
  };
  const r = (name: string, scope: string[], foreground: Hex | undefined, fontStyle?: string): TokenRule => ({
    name: `Stackfizz ${name}`,
    scope,
    settings: { ...(foreground ? { foreground } : {}), ...(fontStyle !== undefined ? { fontStyle } : {}) },
  });
  const rules: TokenRule[] = [
    r("Comment", ["comment", "punctuation.definition.comment"], syn.cmt, styleOf("cmt")),
    r("Keyword", ["keyword", "storage.type", "storage.modifier", "keyword.control", "variable.language.this", "variable.language.self", "variable.parameter.function.language.special.self.python"], syn.kw, styleOf("kw")),
    r("Operator", ["keyword.operator", "punctuation", "meta.brace", "punctuation.separator", "punctuation.terminator"], syn.pun, styleOf("pun")),
    r("String", ["string", "punctuation.definition.string", "markup.inline.raw", "markup.fenced_code.block"], syn.str, styleOf("str")),
    r("Escape", ["constant.character.escape", "string.regexp", "constant.other.placeholder", "constant.character.format.placeholder"], syn.num),
    r("Number", ["constant.numeric", "constant.language", "support.constant", "constant.other.color", "keyword.other.unit", "constant.other.php"], syn.num, styleOf("num")),
    r("Function", ["entity.name.function", "support.function", "meta.function-call.generic", "string.other.link", "markup.underline.link"], syn.fn, styleOf("fn")),
    r("Type", ["entity.name.type", "entity.name.class", "entity.name.namespace", "support.class", "support.type", "entity.other.inherited-class", "entity.other.attribute-name.class.css", "entity.other.attribute-name.id.css", "entity.name.function.decorator", "meta.decorator punctuation.decorator"], syn.type, styleOf("type")),
    r("Variable", ["variable", "variable.other", "variable.parameter", "punctuation.definition.variable.php", "meta.definition.variable"], syn.var, styleOf("var")),
    r("Property", ["variable.other.property", "variable.other.object.property", "meta.object-literal.key", "support.type.property-name", "support.type.property-name.json", "entity.name.tag.yaml", "meta.attribute.python"], syn.prop, styleOf("prop")),
    r("Tag", ["entity.name.tag", "punctuation.definition.tag", "markup.heading", "entity.name.section.markdown", "punctuation.definition.heading.markdown"], syn.kw, "bold"),
    r("Attribute", ["entity.other.attribute-name", "punctuation.definition.list.begin.markdown", "markup.quote"], syn.prop),
    r("Bold", ["markup.bold"], undefined, "bold"),
    r("Italic", ["markup.italic"], undefined, "italic"),
    r("Invalid", ["invalid", "invalid.illegal"], st.error),
    r("Deprecated", ["invalid.deprecated"], undefined, "strikethrough"),
  ];
  const roles: Record<Role, Hex> = {
    ...syn,
    editor: B, side: S, frame: D, panel: PANEL, status: statusBg, border: BR.slice(0, 7), accent: A, sel: sel.slice(0, 7), cursor, lineHL: lineFill.slice(0, 7), fg: F,
  };
  return { colors, rules, roles };
}

/** The theme JSON file for a variant (also what scripts/build-themes.mjs writes). */
export function themeFile(variant: Variant): object {
  const { colors, rules } = buildTheme(DEFAULTS, variant);
  return {
    $schema: "vscode://schemas/color-theme",
    name: THEME_LABEL[variant],
    type: variant === "night" ? "dark" : "light",
    semanticHighlighting: true,
    // Semantic tokens fall back to the TextMate scopes below, so every preset colours them too.
    semanticTokenColors: { "*.deprecated": { strikethrough: true } },
    colors,
    tokenColors: rules,
  };
}

/** A colour you picked that's hard to read. `fix` is the value the Fix button sets. */
export interface Warning {
  role: Role;
  variant: Variant;
  ratio: number;
  min: number;
  fix: Hex;
}

/** Text roles are checked against the editor (and the side bar for `fg`); cursor and punctuation at 3:1. */
export function check(choices: Choices): Warning[] {
  const out: Warning[] = [];
  const min = LOOKS[choices.look].minText ?? AA;
  for (const variant of VARIANTS) {
    const mine = choices.colours[variant];
    const roles = buildTheme(choices, variant).roles;
    const bg = roles.editor;
    for (const role of [...SYNTAX, "fg", "cursor"] as Role[]) {
      const colour = mine[role];
      if (!colour) continue;
      const need = role === "cursor" || role === "pun" ? UI : min;
      const ratio = contrastRatio(colour, bg);
      if (ratio < need) out.push({ role, variant, ratio, min: need, fix: nearestPassing(colour, [bg], need) });
    }
    // Your background (or side bar) can also make the preset's text hard to read.
    if ((mine.editor || mine.side) && !mine.fg && contrastRatio(roles.fg, bg) < min) out.push({ role: "fg", variant, ratio: contrastRatio(roles.fg, bg), min, fix: nearestPassing(roles.fg, [bg], min) });
  }
  return out;
}

/**
 * The one source of every Stackfizz colour. The theme files in themes/ are this module's output for
 * DEFAULTS (scripts/build-themes.mjs, checked by palette.test.ts), and the Customize panel writes the
 * difference between buildTheme(choices) and those files. Only colours a theme can render natively:
 * flat or see-through colours, 1px borders, shadows under floating widgets. No blur, gradients or CSS.
 */
import type { TextChoices } from "./text";
import { AA, UI, alpha, contrastRatio, hsl, hueOf, isDark, mix, nearestPassing, over, textOn } from "./contrast";

export type Variant = "night" | "day";
export const VARIANTS: readonly Variant[] = ["night", "day"];
export const THEME_LABEL: Record<Variant, string> = { night: "Stackfizz Night", day: "Stackfizz Day" };

export const GROUPS = [
  ["modern", ["glass", "liquid", "aurora", "bento", "iridescent", "midnight"]],
  ["calm", ["soft", "frost", "forest", "ocean", "graphite", "matcha"]],
  ["warm", ["clay", "ember", "espresso", "sepia", "sakura", "velvet", "dune"]],
  ["focused", ["paper", "brutal", "phosphor"]],
  ["accessible", ["clearsight", "ink"]],
  ["yours", ["tonal"]],
] as const;
export type GroupId = (typeof GROUPS)[number][0];
export const LOOK_IDS = GROUPS.flatMap(([, ids]) => ids);
export type LookId = (typeof GROUPS)[number][1][number];

export const ACCENT_IDS = ["sky", "sea", "moss", "gold", "amber", "coral", "rose", "iris"] as const;
export type AccentId = (typeof ACCENT_IDS)[number];
/** Colours you can pick yourself, per Night/Day. */
export const ROLES = ["bg", "fg", "accent", "cursor", "sel", "kw", "fn", "str", "comment"] as const;
export type Role = (typeof ROLES)[number];
/** Sliders, 0–100. */
export const EFFECTS = ["depth", "glow", "tint", "clear"] as const;
export type Effect = (typeof EFFECTS)[number];
export const CONTRASTS = ["soft", "standard", "high"] as const;
export const LINE_HIGHLIGHTS = ["fill", "border", "both", "off"] as const;

export type Hex = string;
export type PerVariant = Record<Variant, Hex>;
export type Colours = Partial<Record<Role, Hex>>;

export interface Choices {
  look: LookId;
  /** The one colour "From your colour" builds its theme from. */
  seed: PerVariant;
  /** "look" keeps the preset's own accent. */
  accent: AccentId | "look";
  /** Your own colours, on top of the preset. */
  colours: Record<Variant, Colours>;
  effects: Record<Effect, number>;
  contrast: (typeof CONTRASTS)[number];
  lineHighlight: (typeof LINE_HIGHLIGHTS)[number];
  italicComments: boolean;
  italicKeywords: boolean;
  boldKeywords: boolean;
  bracketPairs: boolean;
  /** Text & fonts (editor settings, not colours). Empty = leave your settings alone. */
  text: TextChoices;
}

interface Syntax {
  kw: Hex; fn: Hex; str: Hex; num: Hex; type: Hex; comment: Hex; prop: Hex; punct: Hex;
}
interface Base {
  bg: Hex; side: Hex; deep: Hex; fg: Hex; muted: Hex; lineNo: Hex;
  /** Hue of selection, current line and highlights; how strong comes from the See-through slider. */
  sel: Hex;
  accent: Hex;
  /** Second accent for the title and activity bar (Aurora). */
  accent2: Hex;
  /** Hairline border colour; how bright comes from the Glow slider. */
  hair: Hex;
  syntax: Syntax;
}
interface Look {
  effects: Record<Effect, number>;
  lineHighlight: Choices["lineHighlight"];
  /** Bold keywords by default. */
  bold?: boolean;
  /** Each part of the window framed by borders in the window's darkest colour. */
  cards?: boolean;
  /** Solid borders and selection, no shadows (Neo-brutal). */
  solid?: boolean;
  /** Status bar painted in the accent. */
  status?: boolean;
  /** Minimum contrast for generated text (default WCAG AA, 4.5). */
  minText?: number;
  /** Built from Choices.seed instead of the night/day colours below (those are its default-seed preview). */
  tonal?: boolean;
  night: Base;
  day: Base;
}

const S = (kw: Hex, fn: Hex, str: Hex, num: Hex, type: Hex, comment: Hex, prop: Hex, punct: Hex): Syntax => ({ kw, fn, str, num, type, comment, prop, punct });
const P = (bg: Hex, side: Hex, deep: Hex, fg: Hex, muted: Hex, lineNo: Hex, sel: Hex, accent: Hex, accent2: Hex, hair: Hex, syntax: Syntax): Base => ({
  bg, side, deep, fg, muted, lineNo, sel, accent, accent2, hair, syntax,
});
const fx = (depth: number, glow: number, tint: number, clear: number) => ({ depth, glow, tint, clear });

export const DEFAULT_SEED = "#4f8cff";

/**
 * "From your colour": a whole tonal palette from one seed colour. Backgrounds share its hue at low
 * saturation; syntax colours are hues spaced around it. buildTheme() then makes every text colour pass.
 */
export function tonalBase(seed: Hex, variant: Variant): Base {
  const [h, s0] = hueOf(seed);
  const s = Math.max(0.35, s0);
  const night = variant === "night";
  const L = night
    ? { bg: 0.1, side: 0.085, deep: 0.07, fg: 0.92, muted: 0.68, lineNo: 0.42, syn: 0.77, comment: 0.62, punct: 0.72 }
    : { bg: 0.975, side: 0.95, deep: 0.925, fg: 0.13, muted: 0.38, lineNo: 0.62, syn: 0.34, comment: 0.42, punct: 0.32 };
  const bs = Math.min(s, 0.4) * (night ? 0.55 : 0.45);
  return P(
    hsl(h, bs, L.bg), hsl(h, bs, L.side), hsl(h, bs, L.deep), hsl(h, 0.2, L.fg), hsl(h, 0.14, L.muted), hsl(h, 0.12, L.lineNo),
    seed, seed, hsl(h + 40, s, night ? 0.7 : 0.35), hsl(h, 0.4, night ? 0.7 : 0.4),
    S(hsl(h, 0.75, L.syn), hsl(h + 150, 0.6, L.syn), hsl(h + 100, 0.5, L.syn), hsl(h + 30, 0.75, L.syn), hsl(h + 60, 0.65, L.syn), hsl(h, 0.12, L.comment), hsl(h + 190, 0.55, L.syn + (night ? 0.03 : 0)), hsl(h, 0.12, L.punct)),
  );
}

export const LOOKS: Record<LookId, Look> = {
  glass: {
    effects: fx(50, 35, 15, 50), lineHighlight: "both",
    night: P("#121826", "#0f1522", "#0d121e", "#d9e2f2", "#8f9cb5", "#5b6883", "#6ea0ff", "#7aa8ff", "#7aa8ff", "#a0beff", S("#b9a1ff", "#7cc7ff", "#9fe0c0", "#ffb88a", "#ffd479", "#8794b0", "#9cc0ff", "#a3b0c8")),
    day: P("#f4f7fc", "#ebf0f8", "#e4ebf6", "#1d2638", "#56627a", "#8b96ac", "#3c6edc", "#2f6fe0", "#2f6fe0", "#28468c", S("#6c43d2", "#1b64a8", "#1a7049", "#a84d16", "#7d5800", "#5f6a82", "#2d5cb2", "#4d5870")),
  },
  liquid: {
    effects: fx(85, 70, 25, 80), lineHighlight: "both",
    night: P("#101521", "#131a28", "#0b0f18", "#e6ecf7", "#97a4bc", "#5f6c86", "#8ab4ff", "#9cc4ff", "#c7a8ff", "#ffffff", S("#c7a8ff", "#8fd0ff", "#a6ecd0", "#ffc29a", "#ffe08f", "#8c99b4", "#a9c8ff", "#a9b4ca")),
    day: P("#f7f9fd", "#eef3fb", "#e6edf8", "#172033", "#536079", "#8995ad", "#4a7ee6", "#2c66d6", "#7a4fd6", "#1d3a7a", S("#6a3fd0", "#1762a8", "#17704a", "#a84c14", "#7a5600", "#5c6781", "#2b5ab0", "#4a556d")),
  },
  aurora: {
    effects: fx(40, 45, 85, 55), lineHighlight: "fill",
    night: P("#141320", "#141320", "#100f1a", "#e8e4f4", "#a19bb8", "#665f80", "#7f6cff", "#5fe0c2", "#b48cff", "#8f7cff", S("#c9a2ff", "#5fe0c2", "#b5e88f", "#ffb3a1", "#ffd98a", "#948eaf", "#9ec8ff", "#aaa4c2")),
    day: P("#faf8ff", "#faf8ff", "#f1edfb", "#221d33", "#5e5778", "#9a92b3", "#7d5cf0", "#0b7a66", "#6d3fd6", "#6d3fd6", S("#6d3fd6", "#0b7364", "#3d6f16", "#a6452e", "#7a5700", "#655d7e", "#2b58a8", "#544c6c")),
  },
  bento: {
    effects: fx(60, 0, 10, 50), lineHighlight: "fill", cards: true,
    night: P("#1a1c21", "#1a1c21", "#08090b", "#e4e5e8", "#9a9ea8", "#5f636d", "#6aa0ff", "#8bd6a6", "#8bd6a6", "#08090b", S("#d6a3ff", "#7cc4ff", "#8bd6a6", "#ffb08a", "#f2d27a", "#8e929c", "#a7c3ff", "#a5a9b2")),
    day: P("#ffffff", "#ffffff", "#d9d6cf", "#1c1d21", "#5b5e66", "#9a9da5", "#3c74dc", "#1d7a45", "#1d7a45", "#d9d6cf", S("#7a3fc8", "#1a63a8", "#1d7a45", "#a64b14", "#7a5800", "#62656d", "#2c5aad", "#50535b")),
  },
  soft: {
    effects: fx(70, 0, 0, 45), lineHighlight: "fill",
    night: P("#23262d", "#23262d", "#23262d", "#dcd8d0", "#9d9990", "#6c6e75", "#a7b0c4", "#e8b86a", "#e8b86a", "#ffffff", S("#dba5c7", "#9fcbd9", "#b8d19c", "#e9b381", "#e2d293", "#98948c", "#b4c6e8", "#aaa69d")),
    day: P("#e9e6e1", "#e9e6e1", "#e9e6e1", "#2e2c29", "#5f5b54", "#908b82", "#6f8aa6", "#a15c0a", "#a15c0a", "#000000", S("#8a356a", "#1c5f77", "#436924", "#8f4912", "#665109", "#635f58", "#365485", "#55514a")),
  },
  frost: {
    effects: fx(35, 30, 20, 45), lineHighlight: "fill",
    night: P("#1b222c", "#18202a", "#151b24", "#d8e1ea", "#93a1b2", "#5d6979", "#7fb3d5", "#a8dcf0", "#a8dcf0", "#9fc7e0", S("#a7b8f0", "#8cd0e8", "#b5d8b0", "#e8b8a0", "#e8d8a8", "#8794a6", "#b8cce0", "#a3afbd")),
    day: P("#f3f6f9", "#eaeff4", "#e2e9f0", "#1f2933", "#56636f", "#8a96a3", "#4f8fbf", "#246a94", "#246a94", "#3b5f80", S("#4d50b8", "#1d6890", "#3d6b38", "#9c4d26", "#715a10", "#5d6976", "#2f5a86", "#4e5a66")),
  },
  forest: {
    effects: fx(40, 20, 30, 50), lineHighlight: "fill",
    night: P("#17201b", "#141c18", "#111814", "#dfe6da", "#9aa894", "#5f6d5f", "#8cc084", "#a8d88a", "#d9c27a", "#8cb88a", S("#e0a8c8", "#9bd0b8", "#c8dc8c", "#f0b48a", "#e8cf86", "#8d9a88", "#b0cfa8", "#a8b4a2")),
    day: P("#f4f6ef", "#ebefe4", "#e2e8d9", "#1f2a20", "#56634f", "#8c9884", "#5d9a55", "#2f6e2a", "#7a5f10", "#4f7a4a", S("#8a3570", "#1f6b5a", "#4b6b12", "#9c4a1a", "#6f5a0d", "#5f6b5a", "#3a6046", "#4d5a48")),
  },
  ocean: {
    effects: fx(50, 35, 35, 55), lineHighlight: "fill",
    night: P("#0f1d24", "#0d1a20", "#0a151b", "#d6e8ec", "#8fadb6", "#557680", "#4fb8c9", "#5fd6c8", "#ff9f8a", "#5fb8c8", S("#ff9fb2", "#6ad8e8", "#a8e0a0", "#ffb88a", "#ffd88a", "#7f9ea7", "#9cd0e0", "#9fb8bf")),
    day: P("#f2f8f9", "#e8f2f4", "#deecef", "#13262d", "#4c6670", "#86a0a8", "#3a9db0", "#0d6f7a", "#b8432a", "#2c7a88", S("#a8326a", "#0d6474", "#2f6b2a", "#a3401f", "#755700", "#566e76", "#1f5a85", "#45606a")),
  },
  clay: {
    effects: fx(45, 20, 100, 75), lineHighlight: "fill", status: true,
    night: P("#241b22", "#2b2028", "#1d161b", "#f2e6de", "#b29fa6", "#7a6570", "#d0507f", "#ff8a5c", "#ff8a5c", "#c58aa0", S("#ff92b4", "#ffc46b", "#abe282", "#92d2ff", "#ffdb94", "#a38f98", "#d6b8ff", "#c2b1b8")),
    day: P("#fbf1ea", "#f5e7dd", "#f2e2d6", "#3a2630", "#76585f", "#ad9592", "#e0703f", "#c2410c", "#c2410c", "#b0866f", S("#a8205a", "#8f4c00", "#386b12", "#1a5d9c", "#7a5100", "#7d6168", "#6c33ad", "#664b53")),
  },
  ember: {
    effects: fx(40, 15, 30, 50), lineHighlight: "fill",
    night: P("#1d1612", "#1a130f", "#16100c", "#f0dcc4", "#b89e86", "#7a6452", "#d08a4a", "#f0a050", "#f0a050", "#a8805c", S("#f09a7a", "#f0c060", "#c8c878", "#f0b090", "#e8d0a0", "#a89078", "#e0b890", "#c0a890")),
    day: P("#fbf3e6", "#f5ead8", "#efe0ca", "#3a2a1c", "#6e5844", "#a8927c", "#d08a4a", "#9a5208", "#9a5208", "#a8805c", S("#a83a20", "#8a5600", "#5e6a10", "#9a4818", "#7a5a10", "#7a6450", "#7a4a20", "#5e4a36")),
  },
  espresso: {
    effects: fx(45, 20, 40, 50), lineHighlight: "fill",
    night: P("#1f1a17", "#1b1614", "#171311", "#e8ddd2", "#ab9d90", "#6e6158", "#c49a6c", "#d9a066", "#9fc4a0", "#a08470", S("#e0a0c0", "#a8d0b0", "#d8d090", "#f0a890", "#e8c890", "#9a8c80", "#c8b8e0", "#b8aa9c")),
    day: P("#f8f2ec", "#f0e8df", "#e8ddd2", "#2e241e", "#685a4e", "#a0928a", "#b88a58", "#8a5a22", "#3d6e44", "#9a7e66", S("#9a2c5a", "#2f6a46", "#5e6212", "#a0401e", "#7a5410", "#6e6056", "#5a3aa0", "#56483e")),
  },
  sepia: {
    effects: fx(15, 30, 20, 40), lineHighlight: "border",
    night: P("#26211a", "#221d17", "#1e1a14", "#ece1cc", "#b0a48c", "#756b58", "#b8a070", "#e0b870", "#e0b870", "#8a7c60", S("#d8a08a", "#c8b878", "#b8c890", "#e8b080", "#e8d4a0", "#a0947c", "#d0c0a0", "#bcb09a")),
    day: P("#f4ecd8", "#ece3cc", "#e4d9be", "#3a2e1e", "#6a5a40", "#a49478", "#b89868", "#8a4e14", "#8a4e14", "#a08a64", S("#8a2e2e", "#6a4e10", "#4a6a1e", "#9a4416", "#5e4c10", "#6e6046", "#5a4230", "#56462e")),
  },
  sakura: {
    effects: fx(30, 30, 45, 50), lineHighlight: "fill",
    night: P("#221a20", "#1e171c", "#1a1418", "#f2e4ec", "#b8a0ae", "#7a6270", "#e07aa8", "#ff9cc4", "#b8a0ff", "#c890b0", S("#ff9cc4", "#8fd0e8", "#b8e0a0", "#ffb898", "#f0d898", "#a8909e", "#c8b0f0", "#bca8b4")),
    day: P("#fff7f9", "#fceef2", "#f8e4ea", "#3a2a33", "#6e5662", "#a8909c", "#e07aa8", "#b8306a", "#6a48c0", "#c890b0", S("#b8306a", "#1d6a86", "#3c6e24", "#a8461e", "#7a5a10", "#7a6270", "#6a48c0", "#5e4a56")),
  },
  paper: {
    effects: fx(0, 55, 0, 40), lineHighlight: "border", bold: true,
    night: P("#161616", "#161616", "#161616", "#e9e7e2", "#9e9b94", "#6a6864", "#5b8fc7", "#f0c419", "#f0c419", "#8a8a8a", S("#e9e7e2", "#f0c419", "#a3cba4", "#eba57e", "#e9e7e2", "#8f8c86", "#c9c6bf", "#a8a59e")),
    day: P("#fbfaf6", "#fbfaf6", "#fbfaf6", "#1a1a1a", "#5d5a54", "#a09c93", "#3f7fc9", "#8a6100", "#8a6100", "#6b665c", S("#1a1a1a", "#a01c1c", "#2d6838", "#944812", "#1a1a1a", "#67645e", "#3d3b37", "#4f4c47")),
  },
  brutal: {
    effects: fx(0, 100, 100, 100), lineHighlight: "border", bold: true, solid: true, status: true,
    night: P("#1b1b1b", "#1b1b1b", "#1b1b1b", "#f4f1e8", "#b5b1a6", "#8a867c", "#ffd43b", "#ffd43b", "#ffd43b", "#f4f1e8", S("#ff8fa3", "#ffd43b", "#9be37f", "#7fd4ff", "#f4f1e8", "#a8a499", "#c9b5ff", "#cfcbc0")),
    day: P("#fffdf3", "#fff6d6", "#fffdf3", "#111111", "#47443d", "#77736a", "#ffd43b", "#d63a1f", "#d63a1f", "#111111", S("#b3123d", "#1a4fd6", "#2b6b12", "#a33c00", "#111111", "#5e5a52", "#5a2fc2", "#33312c")),
  },
  phosphor: {
    effects: fx(20, 40, 25, 55), lineHighlight: "fill",
    night: P("#0b0f0b", "#090d09", "#070a07", "#b8f0b0", "#78b070", "#467a42", "#3fbf50", "#7dff8a", "#ffd166", "#3f8a44", S("#7dff8a", "#c8ff9a", "#e8f0a0", "#ffd166", "#a8f0d0", "#6fa86a", "#9ae8b0", "#88c080")),
    day: P("#f1f7ef", "#e8f0e5", "#dfe9db", "#132a14", "#3e5c3e", "#7c967a", "#3f9f4a", "#1d6e28", "#7a5a00", "#3f7a44", S("#1d6e28", "#4a5e00", "#5e5a00", "#8a4a00", "#0e5a40", "#4c6a4c", "#245a3c", "#3a503a")),
  },
  clearsight: {
    effects: fx(40, 40, 15, 55), lineHighlight: "both", bold: true,
    night: P("#17181c", "#141519", "#111216", "#ececec", "#a8a8ae", "#6c6c74", "#56b4e9", "#56b4e9", "#e69f00", "#8a8a94", S("#56b4e9", "#f0e442", "#e69f00", "#cc79a7", "#e8e8e8", "#9a9aa2", "#a8d4f0", "#b4b4ba")),
    day: P("#fbfbf8", "#f2f2ee", "#e9e9e4", "#111111", "#4a4a4e", "#8a8a8e", "#0072b2", "#0063a0", "#b06a00", "#6a6a70", S("#0063a0", "#7a5c00", "#a85000", "#a03c78", "#111111", "#5a5a60", "#2f5f8f", "#444448")),
  },
  ink: {
    effects: fx(0, 100, 0, 60), lineHighlight: "border", bold: true, minText: 7,
    night: P("#000000", "#000000", "#000000", "#ffffff", "#d8d8d8", "#a0a0a0", "#3a8dff", "#ffd700", "#ffd700", "#ffffff", S("#ffd700", "#7ad7ff", "#9cff9c", "#ffb07a", "#ffffff", "#c8c8c8", "#c8d8ff", "#e0e0e0")),
    day: P("#ffffff", "#ffffff", "#ffffff", "#000000", "#2a2a2a", "#5a5a5a", "#0050d0", "#0040c0", "#0040c0", "#000000", S("#0030a0", "#5a2a00", "#0a5a0a", "#7a1a00", "#000000", "#3a3a3a", "#2a2a7a", "#1a1a1a")),
  },
  iridescent: {
    effects: fx(55, 60, 60, 60), lineHighlight: "both",
    night: P("#13161f", "#151926", "#0e1119", "#e6e9f2", "#9aa1b8", "#5f6680", "#9d8cff", "#6ee7d8", "#ff8fd1", "#c8b8ff", S("#ff8fd1", "#6ee7d8", "#c6f08a", "#ffc38a", "#b9a6ff", "#8b93ab", "#8fc8ff", "#a9afc2")),
    day: P("#f8f8fc", "#f0f0f8", "#e8e7f3", "#1d1f2e", "#565b73", "#9296ab", "#8a6cf0", "#0b7c70", "#b0307a", "#7a5ad6", S("#b0307a", "#0b6f66", "#42701a", "#a3501a", "#6a46d0", "#5f647a", "#2a5cae", "#4b5068")),
  },
  midnight: {
    effects: fx(60, 30, 30, 50), lineHighlight: "fill",
    night: P("#0f1626", "#0d1321", "#0a101c", "#e4e8f0", "#97a1b5", "#5a6580", "#6f8fd0", "#e8c46a", "#e8c46a", "#c9a95a", S("#e8c46a", "#8fc1ff", "#a8d8a0", "#f0a88a", "#d8b8ff", "#8691a8", "#b8cdf0", "#a7b0c2")),
    day: P("#f7f6f1", "#efede5", "#e7e4d9", "#172033", "#525c70", "#8f96a5", "#4f6fb8", "#8a6400", "#8a6400", "#2b3f6a", S("#7a5800", "#1f5aa8", "#2f6a30", "#a3461e", "#6a3fc0", "#5c6476", "#2a4f86", "#485266")),
  },
  graphite: {
    effects: fx(40, 25, 0, 45), lineHighlight: "fill",
    night: P("#1c1c1e", "#19191b", "#151517", "#e5e5e7", "#9c9ca2", "#626268", "#7f9bc4", "#7fb0ff", "#7fb0ff", "#8c8c94", S("#c4b5fd", "#93c5fd", "#b6dcb0", "#f5b68a", "#e8d8a0", "#8e8e96", "#c8d4e6", "#aeaeb4")),
    day: P("#f7f7f8", "#efeff1", "#e6e6e9", "#1d1d20", "#5a5a61", "#96969c", "#4f73b0", "#1f5fc8", "#1f5fc8", "#5a5a61", S("#6431c4", "#1d5aa8", "#2d6a30", "#a14a12", "#765600", "#64646b", "#34507a", "#4c4c52")),
  },
  matcha: {
    effects: fx(30, 25, 35, 45), lineHighlight: "fill",
    night: P("#1b2119", "#181e17", "#141912", "#e6ecdd", "#a1ab95", "#66705c", "#9cc48a", "#b6d98a", "#e3c98f", "#9cb88a", S("#e3a9c4", "#a9d6c4", "#c9df8f", "#f0be92", "#e8d79a", "#929c88", "#bcd4b0", "#adb5a4")),
    day: P("#f6f7ef", "#edf0e3", "#e4e8d6", "#22291c", "#59634d", "#929b86", "#6f9a55", "#3f6e1c", "#7a5e14", "#5f7d4a", S("#8c3566", "#1f6a58", "#46661a", "#9a4c16", "#6c5a0e", "#626b56", "#3b5f44", "#4f5944")),
  },
  velvet: {
    effects: fx(55, 30, 55, 55), lineHighlight: "fill",
    night: P("#1f1219", "#1b1016", "#160c12", "#f2e2ea", "#b597a6", "#7a5a6a", "#c0507f", "#f0a3b8", "#d4a373", "#c27a96", S("#ff9cc0", "#f0c38a", "#c8de9a", "#a8c8ff", "#e8b8f0", "#a6899a", "#f0bcd0", "#c4a8b6")),
    day: P("#fcf5f7", "#f6eaee", "#efdfe5", "#33141f", "#6e4a5a", "#a98d99", "#c0507f", "#9a2a52", "#8a5520", "#9a5a72", S("#9a2a52", "#855010", "#3d6618", "#1f569a", "#7a2fa0", "#765a66", "#8a3460", "#5c3c4a")),
  },
  dune: {
    effects: fx(35, 25, 45, 50), lineHighlight: "fill",
    night: P("#221b15", "#1e1812", "#19140f", "#f0e4d4", "#b5a28c", "#7a6a58", "#d08a5a", "#e8a070", "#c8b070", "#b08a64", S("#f0a07a", "#e8c878", "#b8d090", "#f0b8a0", "#e0d0a0", "#a6947e", "#d8c0a0", "#c0ae98")),
    day: P("#faf3e8", "#f3e8d8", "#ecdec8", "#34241a", "#6c5440", "#a8927a", "#d08a5a", "#a0461a", "#7a6010", "#a07a54", S("#a3401c", "#7a5a00", "#4a6a1a", "#8a3a3a", "#6a4a10", "#7a6450", "#6a4228", "#5a4634")),
  },
  tonal: {
    effects: fx(45, 35, 45, 55), lineHighlight: "fill", tonal: true,
    night: tonalBase(DEFAULT_SEED, "night"),
    day: tonalBase(DEFAULT_SEED, "day"),
  },
};

/** Accent presets. The shade actually used is moved until it reads at 4.5:1 on the preset's backgrounds. */
export const ACCENTS: Record<AccentId, PerVariant> = {
  sky: { night: "#7aa8ff", day: "#2f6fe0" },
  sea: { night: "#5ec4b6", day: "#0f766e" },
  moss: { night: "#a3d977", day: "#4d7c0f" },
  gold: { night: "#f0c419", day: "#8a6100" },
  amber: { night: "#e8b86a", day: "#a15c0a" },
  coral: { night: "#ff8a5c", day: "#c2410c" },
  rose: { night: "#ff92b4", day: "#be185d" },
  iris: { night: "#b9a1ff", day: "#6d28d9" },
};

const STATUS: Record<"dark" | "light", { error: Hex; warning: Hex; info: Hex; added: Hex; modified: Hex; deleted: Hex }> = {
  dark: { error: "#ff7b7b", warning: "#f0c069", info: "#7cc7ff", added: "#7fd49b", modified: "#7aa8ff", deleted: "#ff7b7b" },
  light: { error: "#c4272a", warning: "#8a5a00", info: "#1d68b0", added: "#2f7d3f", modified: "#2f6fe0", deleted: "#c4272a" },
};
const NONE = "#00000000";

export function lookDefaults(look: LookId): Choices {
  const l = LOOKS[look];
  return {
    look,
    seed: { night: DEFAULT_SEED, day: DEFAULT_SEED },
    accent: "look",
    colours: { night: {}, day: {} },
    effects: { ...l.effects },
    contrast: "standard",
    lineHighlight: l.lineHighlight,
    italicComments: true,
    italicKeywords: false,
    boldKeywords: !!l.bold,
    bracketPairs: !l.solid,
    text: {},
  };
}

/** Picking a preset: its look, effects and line style; your colours, contrast and text options stay. */
export function applyPreset(current: Choices, look: LookId): Choices {
  const d = lookDefaults(look);
  return { ...current, look, accent: "look", effects: d.effects, lineHighlight: d.lineHighlight, boldKeywords: d.boldKeywords };
}

/** What the shipped theme files are made from. */
export const DEFAULTS: Choices = lookDefaults("glass");

export interface TokenRule {
  name: string;
  scope: string[];
  settings: { foreground?: Hex; fontStyle?: string };
}
export interface Theme {
  colors: Record<string, Hex>;
  rules: TokenRule[];
  /** The colour each pickable role ended up as (for the panel's pickers). */
  roles: Record<Role, Hex>;
}

/** Text after the contrast choice, then moved (if needed) until it passes on every background it sits on. */
function text(colour: Hex, c: Choices["contrast"], dark: boolean, backgrounds: Hex[], min = AA): Hex {
  const bg = backgrounds[0]!;
  const adjusted = c === "soft" ? mix(colour, bg, 0.15) : c === "high" ? mix(colour, dark ? "#ffffff" : "#000000", 0.35) : colour;
  return nearestPassing(adjusted, backgrounds, min);
}

/** The preset's colours for a variant, with the accent preset and your own colours on top. */
function base(choices: Choices, variant: Variant): Base {
  const look = LOOKS[choices.look];
  const src = look.tonal ? tonalBase(choices.seed[variant], variant) : look[variant];
  const b: Base = { ...src, syntax: { ...src.syntax } };
  const mine = choices.colours[variant];
  if (choices.accent !== "look") b.accent = b.accent2 = ACCENTS[choices.accent][variant];
  if (mine.bg) {
    const dark = isDark(mine.bg);
    const to = dark ? "#000000" : "#5a5650";
    b.bg = mine.bg;
    b.side = mix(mine.bg, to, dark ? 0.12 : 0.04);
    b.deep = mix(mine.bg, to, look.cards ? (dark ? 0.6 : 0.18) : dark ? 0.25 : 0.08);
  }
  if (mine.fg) b.fg = mine.fg;
  if (mine.accent) b.accent = b.accent2 = mine.accent;
  if (mine.sel) b.sel = mine.sel;
  for (const k of ["kw", "fn", "str", "comment"] as const) if (mine[k]) b.syntax[k] = mine[k];
  return b;
}

export function buildTheme(choices: Choices, variant: Variant): Theme {
  const look = LOOKS[choices.look];
  const mine = choices.colours[variant];
  const b = base(choices, variant);
  const dark = isDark(b.bg);
  const [d, g, t, c] = EFFECTS.map((e) => choices.effects[e] / 100) as [number, number, number, number];
  const high = choices.contrast === "high";
  const shade = dark ? "#000000" : "#ffffff";

  const B = high && !mine.bg ? (dark ? mix(b.bg, "#000000", 0.3) : mix(b.bg, "#ffffff", 0.5)) : b.bg;
  const side0 = high ? mix(b.side, B, 0.5) : b.side;
  const deep0 = high ? mix(b.deep, B, 0.5) : b.deep;
  const S = mix(mix(side0, b.accent, t * 0.14), shade, look.cards ? 0 : d * 0.25);
  const D = mix(mix(deep0, b.accent2, t * 0.22), shade, look.cards ? 0 : d * 0.35);
  const TB = mix(mix(deep0, b.accent2, t * 0.18), shade, look.cards ? 0 : d * 0.35);
  const frame = look.cards ? mix(deep0, dark ? "#000000" : "#8a867c", d * 0.5) : D;
  const BR = look.cards ? frame : look.solid ? b.hair : g > 0 ? alpha(b.hair, g * 0.5) : NONE;
  const widgetBorder = look.cards ? frame : look.solid ? b.hair : alpha(b.hair, 0.08 + g * 0.6);
  const lineFill = alpha(b.sel, 0.02 + c * 0.08);
  // Text must read on every background it sits on, including the current line.
  const backs = [B, S, TB, D, over(lineFill, B)];
  const tx = (colour: Hex, role?: Role, min = look.minText ?? AA) => (role && mine[role] ? colour : text(colour, choices.contrast, dark, backs, min));

  const F = tx(b.fg, "fg");
  const M = tx(b.muted);
  const L = tx(b.lineNo, undefined, UI); // line numbers and indent guides are decoration: 3:1
  const A = mine.accent ?? nearestPassing(b.accent, [B, S], look.minText ?? AA);
  const AF = textOn(A);
  const cursor = mine.cursor ?? nearestPassing(A, [B], UI);
  const st = Object.fromEntries(Object.entries(STATUS[dark ? "dark" : "light"]).map(([k, v]) => [k, tx(v)])) as (typeof STATUS)["dark"];
  const syn: Syntax = {
    kw: tx(b.syntax.kw, "kw"), fn: tx(b.syntax.fn, "fn"), str: tx(b.syntax.str, "str"), comment: tx(b.syntax.comment, "comment"),
    num: tx(b.syntax.num), type: tx(b.syntax.type), prop: tx(b.syntax.prop), punct: tx(b.syntax.punct),
  };

  // Selected text keeps its colour in VS Code, so a selection may only get as strong as the text allows.
  const cap = (a: number) => {
    while (a > 0.05 && contrastRatio(F, over(alpha(b.sel, a), B)) < AA) a -= 0.02;
    return a;
  };
  const sa = cap(look.solid ? 0.35 + c * 0.55 : 0.1 + c * 0.4);
  const ia = cap(look.solid ? 0.25 + c * 0.3 : 0.05 + c * 0.2);
  const sel = alpha(b.sel, sa);
  const hover = alpha(b.sel, 0.06 + c * 0.06);
  const listSel = alpha(b.sel, 0.12 + c * 0.25);
  const W = mix(S, F, dark ? 0.05 : 0.02);
  const I = dark ? mix(frame, "#000000", 0.2) : mix(B, "#ffffff", 0.6);
  const shadow = look.solid ? NONE : alpha("#000000", (dark ? 0.35 : 0.12) + d * (dark ? 0.5 : 0.25));
  const statusBg = look.status ? (look.solid && !dark ? b.sel : A) : mix(TB, b.accent2, t * 0.25);
  const statusFg = look.status ? textOn(statusBg) : nearestPassing(M, [statusBg], AA);
  const lh = choices.lineHighlight;
  const lineBorder = look.solid ? alpha(b.hair, 0.9) : alpha(b.sel, 0.1 + g * 0.3);
  const brackets = choices.bracketPairs ? [syn.kw, syn.fn, syn.type] : [F, F, F];
  const solidBorder = look.solid ? b.hair : alpha(b.hair, 0.1 + g * 0.3);

  const colors: Record<string, Hex> = {
    focusBorder: A,
    foreground: F,
    descriptionForeground: M,
    disabledForeground: L,
    errorForeground: st.error,
    "icon.foreground": M,
    "selection.background": sel,
    "widget.shadow": shadow,
    "widget.border": widgetBorder,
    "sash.hoverBorder": A,
    "textLink.foreground": A,
    "textLink.activeForeground": A,
    "textPreformat.foreground": syn.str,
    "textBlockQuote.background": S,
    "textBlockQuote.border": solidBorder,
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
    "input.border": solidBorder,
    "input.placeholderForeground": M,
    "inputOption.activeBorder": A,
    "inputOption.activeBackground": alpha(A, 0.2),
    "dropdown.background": W,
    "dropdown.foreground": F,
    "dropdown.border": solidBorder,
    "checkbox.background": I,
    "checkbox.foreground": F,
    "checkbox.border": solidBorder,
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
    "list.inactiveSelectionBackground": alpha(b.sel, 0.08 + c * 0.14),
    "list.inactiveSelectionForeground": F,
    "list.hoverBackground": hover,
    "list.focusOutline": A,
    "list.highlightForeground": A,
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
    "editor.inactiveSelectionBackground": alpha(b.sel, ia),
    "editor.selectionHighlightBackground": alpha(b.sel, sa / 2.5),
    "editor.wordHighlightBackground": alpha(b.sel, sa / 2.5),
    "editor.wordHighlightStrongBackground": alpha(b.sel, sa / 1.8),
    "editor.findMatchBackground": alpha(syn.type, 0.25 + c * 0.2),
    "editor.findMatchBorder": syn.type,
    "editor.findMatchHighlightBackground": alpha(syn.type, 0.12 + c * 0.12),
    "editor.findRangeHighlightBackground": alpha(b.sel, 0.08),
    "editor.rangeHighlightBackground": alpha(b.sel, 0.08),
    "editor.lineHighlightBackground": lh === "fill" || lh === "both" ? lineFill : NONE,
    "editor.lineHighlightBorder": lh === "border" || lh === "both" ? lineBorder : NONE,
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
    "editorWidget.border": widgetBorder,
    "editorSuggestWidget.background": W,
    "editorSuggestWidget.border": widgetBorder,
    "editorSuggestWidget.foreground": F,
    "editorSuggestWidget.selectedBackground": listSel,
    "editorSuggestWidget.highlightForeground": A,
    "editorHoverWidget.background": W,
    "editorHoverWidget.border": widgetBorder,
    "peekView.border": A,
    "peekViewEditor.background": S,
    "peekViewResult.background": S,
    "peekViewTitle.background": S,
    "diffEditor.insertedTextBackground": alpha(st.added, 0.18),
    "diffEditor.removedTextBackground": alpha(st.deleted, 0.18),
    "diffEditor.insertedLineBackground": alpha(st.added, 0.08),
    "diffEditor.removedLineBackground": alpha(st.deleted, 0.08),
    "panel.background": S,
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
    "titleBar.activeBackground": TB,
    "titleBar.activeForeground": F,
    "titleBar.inactiveBackground": TB,
    "titleBar.inactiveForeground": M,
    "titleBar.border": BR,
    "menu.background": W,
    "menu.foreground": F,
    "menu.selectionBackground": listSel,
    "menu.selectionForeground": F,
    "menu.border": widgetBorder,
    "menu.separatorBackground": solidBorder,
    "quickInput.background": W,
    "quickInput.foreground": F,
    "quickInputList.focusBackground": listSel,
    "pickerGroup.foreground": A,
    "pickerGroup.border": solidBorder,
    "notifications.background": W,
    "notifications.foreground": F,
    "notifications.border": widgetBorder,
    "notificationCenterHeader.background": S,
    "keybindingLabel.background": alpha(F, 0.08),
    "keybindingLabel.foreground": F,
    "keybindingLabel.border": solidBorder,
    "settings.headerForeground": F,
    "terminal.background": S,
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

  const kwStyle = [choices.italicKeywords && "italic", choices.boldKeywords && "bold"].filter(Boolean).join(" ");
  const r = (name: string, scope: string[], foreground: Hex | undefined, fontStyle?: string): TokenRule => ({
    name: `Stackfizz ${name}`,
    scope,
    settings: { ...(foreground ? { foreground } : {}), ...(fontStyle !== undefined ? { fontStyle } : {}) },
  });
  const rules: TokenRule[] = [
    r("Comment", ["comment", "punctuation.definition.comment"], syn.comment, choices.italicComments ? "italic" : ""),
    r("Keyword", ["keyword", "storage.type", "storage.modifier", "keyword.control", "variable.language.this", "variable.language.self", "variable.parameter.function.language.special.self.python"], syn.kw, kwStyle),
    r("Operator", ["keyword.operator", "punctuation", "meta.brace", "punctuation.separator", "punctuation.terminator"], syn.punct, ""),
    r("String", ["string", "punctuation.definition.string", "markup.inline.raw", "markup.fenced_code.block"], syn.str),
    r("Escape", ["constant.character.escape", "string.regexp", "constant.other.placeholder", "constant.character.format.placeholder"], syn.num),
    r("Number", ["constant.numeric", "constant.language", "support.constant", "constant.other.color", "keyword.other.unit", "constant.other.php"], syn.num),
    r("Function", ["entity.name.function", "support.function", "meta.function-call.generic", "string.other.link", "markup.underline.link"], syn.fn),
    r("Type", ["entity.name.type", "entity.name.class", "entity.name.namespace", "support.class", "support.type", "entity.other.inherited-class", "entity.other.attribute-name.class.css", "entity.other.attribute-name.id.css", "entity.name.function.decorator", "meta.decorator punctuation.decorator"], syn.type),
    r("Variable", ["variable", "variable.other", "variable.parameter", "punctuation.definition.variable.php", "meta.definition.variable"], F),
    r("Property", ["variable.other.property", "variable.other.object.property", "meta.object-literal.key", "support.type.property-name", "support.type.property-name.json", "entity.name.tag.yaml", "meta.attribute.python"], syn.prop),
    r("Tag", ["entity.name.tag", "punctuation.definition.tag", "markup.heading", "entity.name.section.markdown", "punctuation.definition.heading.markdown"], syn.kw, "bold"),
    r("Attribute", ["entity.other.attribute-name", "punctuation.definition.list.begin.markdown", "markup.quote"], syn.prop),
    r("Bold", ["markup.bold"], undefined, "bold"),
    r("Italic", ["markup.italic"], undefined, "italic"),
    r("Invalid", ["invalid", "invalid.illegal"], st.error),
    r("Deprecated", ["invalid.deprecated"], undefined, "strikethrough"),
  ];
  const roles: Record<Role, Hex> = { bg: B, fg: F, accent: A, cursor, sel: b.sel, kw: syn.kw, fn: syn.fn, str: syn.str, comment: syn.comment };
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

/** A colour you picked that fails the contrast guard. `fix` is the value the Fix button sets. */
export interface Warning {
  role: Role;
  variant: Variant;
  ratio: number;
  min: number;
  fix: Hex;
}

/** Checks the colours you picked against the background (generated colours always pass). */
export function check(choices: Choices): Warning[] {
  const out: Warning[] = [];
  for (const variant of VARIANTS) {
    const mine = choices.colours[variant];
    const bg = buildTheme(choices, variant).colors["editor.background"]!;
    for (const role of ROLES) {
      const colour = mine[role];
      if (!colour || role === "bg" || role === "sel") continue;
      const min = role === "cursor" ? UI : AA;
      const ratio = contrastRatio(colour, bg);
      if (ratio < min) out.push({ role, variant, ratio, min, fix: nearestPassing(colour, [bg], min) });
    }
  }
  return out;
}

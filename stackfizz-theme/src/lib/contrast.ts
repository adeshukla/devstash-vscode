/** Colour helpers and the WCAG contrast guard. Colours are "#rrggbb" or "#rrggbbaa". */

export const AA = 4.5;
/** WCAG 1.4.11: non-text things you must see (cursor, focus ring). */
export const UI = 3;

const HEX = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i;

export function isHex(value: string): boolean {
  return HEX.test(value);
}

function parse(hex: string): { rgb: [number, number, number]; a: number } {
  const m = HEX.exec(hex);
  if (!m) throw new Error(`Not a #rrggbb colour: ${hex}`);
  const n = parseInt(m[1]!, 16);
  return { rgb: [(n >> 16) & 255, (n >> 8) & 255, n & 255], a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
}

const toHex = (rgb: readonly number[]) =>
  "#" + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");

/** `t` of the way from a to b (alpha dropped). */
export function mix(a: string, b: string, t: number): string {
  const x = parse(a).rgb;
  const y = parse(b).rgb;
  return toHex(x.map((v, i) => v + (y[i]! - v) * t));
}

/** Same colour with alpha 0..1. */
export function alpha(hex: string, a: number): string {
  return toHex(parse(hex).rgb) + Math.round(a * 255).toString(16).padStart(2, "0");
}

/** What a see-through colour looks like painted on an opaque background. */
export function over(fg: string, bg: string): string {
  const { rgb, a } = parse(fg);
  const b = parse(bg).rgb;
  return toHex(rgb.map((v, i) => v * a + b[i]! * (1 - a)));
}

function luminance(hex: string): number {
  const [r, g, b] = parse(hex).rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** A dark background (light text goes on it). */
export function isDark(hex: string): boolean {
  return luminance(hex) < 0.2;
}

/** WCAG 2.x contrast ratio. A see-through foreground is first painted on the (opaque) background. */
export function contrastRatio(fg: string, bg: string): number {
  const l1 = luminance(over(fg, bg));
  const l2 = luminance(bg);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/** Black or white, whichever reads better on `bg`. Always at least 4.58:1. */
export function textOn(bg: string): string {
  return contrastRatio("#000000", bg) >= contrastRatio("#ffffff", bg) ? "#000000" : "#ffffff";
}

/** HSL with hue in degrees, saturation and lightness 0..1. */
export function hsl(h: number, s: number, l: number): string {
  return fromHsl((((h % 360) + 360) % 360) / 360, s, l);
}

/** [hue in degrees, saturation, lightness]. */
export function hueOf(hex: string): [number, number, number] {
  const [h, s, l] = toHsl(hex);
  return [h * 360, s, l];
}

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = parse(hex).rgb.map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function fromHsl(h: number, s: number, l: number): string {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const ch = (t: number) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return toHex([ch(h + 1 / 3), ch(h), ch(h - 1 / 3)].map((v) => v * 255));
}

/** Keeps hue and saturation, lowers saturation to `s` times. */
export function desaturate(hex: string, s: number): string {
  const [h, sat, l] = toHsl(hex);
  return fromHsl(h, sat * s, l);
}

/**
 * The shade of `colour` (same hue and saturation, lightness moved as little as possible) that
 * reaches `min` against every background. Returns the colour unchanged when it already passes.
 */
export function nearestPassing(colour: string, backgrounds: readonly string[], min: number): string {
  const passes = (c: string) => backgrounds.every((bg) => contrastRatio(c, bg) >= min);
  const solid = toHex(parse(colour).rgb);
  if (passes(solid)) return solid;
  const [h, s, l] = toHsl(solid);
  for (let d = 0.005; d <= 1; d += 0.005) {
    for (const next of [l + d, l - d]) {
      if (next < 0 || next > 1) continue;
      const c = fromHsl(h, s, next);
      if (passes(c)) return c;
    }
  }
  return textOn(backgrounds[0] ?? "#000000");
}

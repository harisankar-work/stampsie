import type { Look, Photo, ThemeId, Tone } from './types';
import { rgb } from './draw';

/** Colours are mixed in OKLCH, where equal steps look equal: lightness 0 to 1, strength 0 to about 0.3, hue in degrees. */
type LCH = [number, number, number];
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const LIN = Array.from({ length: 256 }, (_, i) => lin(i / 255));
/** OKLab: lightness, then green to red, then blue to yellow. */
export function toLab(R: number, G: number, B: number): LCH {
  const r = LIN[R]!, g = LIN[G]!, b = LIN[B]!;
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
}
export function toLch(R: number, G: number, B: number): LCH {
  const [L, a, b] = toLab(R, G, B);
  return [L, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
}
export function lch(L: number, C: number, H: number): string {
  const t = (H * Math.PI) / 180;
  for (let c = C; ; c = c < 0.004 ? 0 : c * 0.92) {
    const a = c * Math.cos(t), b = c * Math.sin(t), l = (L + 0.3963 * a + 0.2158 * b) ** 3, m = (L - 0.1056 * a - 0.0639 * b) ** 3, s = (L - 0.0895 * a - 1.2915 * b) ** 3;
    const v = [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2684 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s];
    // Colours a screen cannot show lose strength, never hue.
    if (!c || v.every((q) => q > -0.002 && q < 1.002)) return `#${v.map((q) => Math.round(Math.min(1, Math.max(0, gam(Math.max(0, q)))) * 255).toString(16).padStart(2, '0')).join('')}`;
  }
}

const BINS = 24;
/** Reads a small copy of a picture: how light it is, how colourful, how much contrast, and how much of each hue. */
export function toneOf(px: Uint8ClampedArray): Tone {
  const hues = Array<number>(BINS).fill(0), n = px.length / 4;
  let l = 0, c = 0, sq = 0;
  for (let i = 0; i < px.length; i += 4) {
    const [L, C, H] = toLch(px[i]!, px[i + 1]!, px[i + 2]!);
    l += L; c += C; sq += L * L;
    if (C > 0.025) hues[Math.floor((H / 360) * BINS) % BINS]! += C * (0.35 + L);
  }
  l /= n; c /= n;
  const round = (v: number) => Math.round(v * 1000) / 1000;
  return { l: round(l), c: round(c), k: round(Math.sqrt(Math.max(0, sq / n - l * l))), hues: hues.map((h) => round(h / n)) };
}
const NONE: Tone = { l: 0.6, c: 0, k: 0.1, hues: Array<number>(BINS).fill(0) };
/** The tone as printed: a one-ink stamp has the ink's colour, whatever the photo was. */
export function printed(p: Pick<Photo, 'tone'> & { look: Pick<Look, 'filter' | 'ink'> }): Tone {
  const t = p.tone ?? NONE, f = p.look.filter;
  if (f === 'mono') return { ...t, c: 0, hues: NONE.hues };
  if (f !== 'ink' && f !== 'engrave' && f !== 'dots') return t;
  const [, C, H] = toLch(...rgb(p.look.ink)), hues = [...NONE.hues]; hues[Math.floor((H / 360) * BINS) % BINS] = C * 0.5;
  return { ...t, c: C * 0.5, hues };
}
export function alike(a: Tone, b: Tone): number {
  const A = Math.hypot(...a.hues) || 1, B = Math.hypot(...b.hues) || 1, hue = a.hues.reduce((s, v, i) => s + v * b.hues[i]!, 0) / A / B;
  return Math.max(0, 0.55 * hue + 0.45 * (1 - Math.abs(a.l - b.l) * 2.5));
}
/** The same photo, also when it was saved again as another file. */
export const same = (a: Tone, b: Tone) => Math.abs(a.l - b.l) + Math.abs(a.c - b.c) + Math.abs(a.k - b.k) < 0.012 && a.hues.every((h, i) => Math.abs(h - b.hues[i]!) < 0.006);
export const strong = (t: Tone) => Math.min(1, t.c * 3.5 + t.k * 1.6);

export interface Scheme { base: string; deep: string; glow: string; line: string; tapes: string[] }
export type Matched = 'opposite' | 'deep' | 'dusk' | 'tint' | 'mount';
export const isMatched = (t: ThemeId): t is Matched => t === 'opposite' || t === 'deep' || t === 'dusk' || t === 'tint' || t === 'mount';
/** The page's colours, worked out from the photos on it. `main` is the hue they share most, `other` the strongest one far from it. */
export function schemeFor(theme: Matched, tones: Tone[]): Scheme {
  const sum = Array.from({ length: BINS }, (_, i) => tones.reduce((s, t) => s + t.hues[i]! / (0.03 + t.c), 0)), wide = sum.map((_, i) => [-2, -1, 0, 1, 2].reduce((s, d) => s + sum[(i + d + BINS) % BINS]! * (1 - Math.abs(d) * 0.3), 0));
  const best = wide.reduce((b, v, i) => (v > wide[b]! ? i : b), 0), weight = [-2, -1, 0, 1, 2].map((d) => sum[(best + d + BINS) % BINS]!), all = weight.reduce((a, b) => a + b, 0);
  const has = all > 1e-6, main = has ? ((best + 0.5 + weight.reduce((s, w, i) => s + w * (i - 2), 0) / all) * 15 + 360) % 360 : 250;
  const far = (i: number) => { const d = Math.abs(i * 15 + 7.5 - main); return Math.min(d, 360 - d); }, rest = wide.map((v, i) => (far(i) >= 70 ? v : 0)), o = rest.reduce((b, v, i) => (v > rest[b]! ? i : b), 0);
  const other = has && rest[o]! > wide[best]! * 0.12 ? o * 15 + 7.5 : (main + 180) % 360, against = (main + 180) % 360, s = has ? 1 : 0.25;
  const tape = (l: number, c: number) => [lch(l, c * s, main), lch(l + 0.05, c * 0.8 * s, other), lch(l + 0.08, 0.03 * s, main)];
  if (theme === 'opposite') return { base: lch(0.33, 0.062 * s, against), deep: lch(0.24, 0.055 * s, against), glow: lch(0.46, 0.07 * s, against), line: lch(0.8, 0.075 * s, main), tapes: tape(0.76, 0.115) };
  if (theme === 'deep') return { base: lch(0.255, 0.042 * s, main), deep: lch(0.17, 0.032 * s, main), glow: lch(0.38, 0.062 * s, main), line: lch(0.78, 0.08 * s, main), tapes: tape(0.74, 0.1) };
  if (theme === 'dusk') return { base: lch(0.24, 0.075 * s, against - 25), deep: lch(0.17, 0.06 * s, against), glow: lch(0.45, 0.115 * s, main - 22), line: lch(0.85, 0.11 * s, main), tapes: tape(0.78, 0.11) };
  if (theme === 'tint') return { base: lch(0.925, 0.026 * s, against), deep: lch(0.83, 0.05 * s, against), glow: lch(0.97, 0.014 * s, main), line: lch(0.55, 0.08 * s, against), tapes: tape(0.76, 0.105) };
  return { base: lch(0.82, 0.004, 90), deep: lch(0.7, 0.005, 90), glow: lch(0.87, 0.004, 90), line: lch(0.42, 0.006, 90), tapes: tape(0.7, 0.07) };
}

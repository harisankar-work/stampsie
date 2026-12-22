import { font } from './formats';
import type { FontId } from './types';

type Ctx = CanvasRenderingContext2D;

/** Small seeded random generator: the same seed always gives the same page. */
export const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const hash = (s: string) => { let h = 7; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return h; };
export const rgb = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
export const isDark = (h: string) => { const [r, g, b] = rgb(h); return r * 0.3 + g * 0.59 + b * 0.11 < 120; };

/** Sets the font, shrinking it if the text would be wider than maxW. */
export function fit(x: Ctx, text: string, id: FontId, px: number, maxW: number) {
  x.font = font(id, px);
  const w = x.measureText(text).width;
  if (w > maxW && w) x.font = font(id, (px * maxW) / w);
}
/** Whole letters as a reader sees them, so Hindi and Malayalam marks stay attached. */
const letters = (s: string) => ('Segmenter' in Intl ? [...new Intl.Segmenter().segment(s)].map((g) => g.segment) : [...s]);

export function arcText(x: Ctx, text: string, cx: number, cy: number, r: number, mid: number, up: boolean) {
  const cs = letters(text), ws = cs.map((c) => x.measureText(c).width * 1.08), d = up ? 1 : -1;
  let a = mid - (d * ws.reduce((p, q) => p + q, 0)) / 2 / r;
  x.textAlign = 'center';
  cs.forEach((c, i) => {
    const half = (d * ws[i]!) / 2 / r;
    a += half;
    x.save(); x.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.rotate(a + (d * Math.PI) / 2);
    x.fillText(c, 0, 0); x.restore();
    a += half;
  });
}
/** Diagonal air mail stripes over a w by h area. Clip first. */
export function stripes(x: Ctx, w: number, h: number, s: number, colours: string[]) {
  for (let i = -Math.ceil(h / s), k = 0; i < w / s + 1; i++, k++) {
    x.fillStyle = colours[k % colours.length]!;
    x.beginPath(); x.moveTo(i * s, h); x.lineTo(i * s + s, h); x.lineTo(i * s + s + h, 0); x.lineTo(i * s + h, 0); x.fill();
  }
}

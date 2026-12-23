import { rng } from './draw';
import { clamp } from './formats';
import type { ArrangeId, StampItem } from './types';

/** What the arranger may know about the stamps. All of it is optional. */
export interface Hints {
  arrange?: ArrangeId;
  /** Room kept free for writing at the top and bottom. */
  top?: number; bottom?: number;
  /** 0 for two very different pictures, 1 for similar ones, more for the same picture twice. */
  alike?: (a: StampItem, b: StampItem) => number;
  /** How much a picture deserves the big place, 0 to 1. */
  strong?: (a: StampItem) => number;
}
interface Box { x: number; y: number; w: number; h: number; ratio: number }
/** Stamps side by side, or one above the other. Its height is always `a * width + b`, so every gap comes out the same. */
type Tree = { a: number; b: number; leaf: number } | { a: number; b: number; side: boolean; one: Tree; two: Tree };

const EDGE = 48;
function grow(r: () => number, ids: number[], ratios: number[], target: number, gap: number, uneven: number): Tree {
  const n = ids.length;
  if (n === 1) return { a: 1 / ratios[ids[0]!]!, b: 0, leaf: ids[0]! };
  const share = r() < uneven ? 1 / n + (r() * 0.5) / n : 0.3 + r() * 0.4, m = clamp(Math.round(n * share), 1, n - 1);
  const side = Math.log(target / 0.85) + (r() - 0.5) * 1.5 > 0, f = m === 1 && n > 2 ? clamp(0.3 + r() * 0.35, 0.3, 0.65) : m / n, parts = [ids.slice(0, m), ids.slice(m)], shares = [f, 1 - f];
  if (r() < 0.5) { parts.reverse(); shares.reverse(); }
  const [one, two] = parts.map((p, i) => grow(r, p, ratios, side ? target * shares[i]! : target / shares[i]!, gap, uneven)) as [Tree, Tree];
  if (!side) return { a: one.a + two.a, b: one.b + two.b + gap, side, one, two };
  const sum = one.a + two.a;
  return { a: (one.a * two.a) / sum, b: (one.a * (two.b - one.b - two.a * gap)) / sum + one.b, side, one, two };
}
function place(t: Tree, x: number, y: number, w: number, gap: number, ratios: number[], out: Box[]) {
  if ('leaf' in t) { out[t.leaf] = { x: x + w / 2, y: y + (t.a * w) / 2, w, h: t.a * w, ratio: ratios[t.leaf]! }; return; }
  if (!t.side) { place(t.one, x, y, w, gap, ratios, out); place(t.two, x, y + t.one.a * w + t.one.b + gap, w, gap, ratios, out); return; }
  const w1 = (t.two.a * (w - gap) + t.two.b - t.one.b) / (t.one.a + t.two.a);
  place(t.one, x, y, w1, gap, ratios, out); place(t.two, x + w1 + gap, y, w - gap - w1, gap, ratios, out);
}

/** Tries many collages and keeps the best: full, with one clear leader and no crumbs. */
function collage(r: () => number, ratios: number[], W: number, H: number, gap: number, big: boolean): Box[] {
  const n = ratios.length, tries = Math.max(60, Math.min(900, Math.round(16000 / n))), leader = big ? (n > 9 ? 0.27 : 0.36) : Math.min(0.5, 2.5 / n);
  let best: Box[] = [], top = -Infinity;
  for (let i = 0; i < tries; i++) {
    const ids = ratios.map((_, k) => k);
    for (let k = n - 1; k > 0; k--) { const o = Math.floor(r() * (k + 1)); [ids[k], ids[o]] = [ids[o]!, ids[k]!]; }
    const t = grow(r, ids, ratios, W / H, gap, big ? 0.5 : 0.28), w = Math.min(W, (H - t.b) / t.a);
    if (!(w > 0)) continue;
    const out: Box[] = []; place(t, (W - w) / 2, (H - (t.a * w + t.b)) / 2, w, gap, ratios, out);
    if (out.some((b) => b.w < 24 || b.h < 24)) continue;
    const areas = out.map((b) => b.w * b.h).sort((a, b) => b - a), sum = areas.reduce((a, b) => a + b, 0), mid = areas[n >> 1]!, box = w * (t.a * w + t.b);
    const score = (1.1 * sum + 0.9 * box) / (W * H) - (n > 2 ? 0.34 * Math.abs(Math.log(areas[0]! / sum / leader)) : 0) - 0.6 * Math.max(0, 0.5 - areas[n - 1]! / mid) - (n < 6 ? 0 : big ? 0.5 * Math.max(0, areas[1]! / areas[0]! - 0.4) : 0.12 * Math.max(0, areas[0]! / areas[1]! - 1.9));
    if (score > top) { top = score; best = out; }
  }
  return best;
}
function rows(ratios: number[], W: number, H: number, gap: number): Box[] {
  const n = ratios.length;
  let best: Box[] = [], top = -1;
  for (let c = 1; c <= n; c++) {
    const count = Math.ceil(n / c), cw = (W - gap * (c - 1)) / c, ch = (H - gap * (count - 1)) / count;
    if (cw < 1 || ch < 1) continue;
    // One size for the whole page, and a short last row sits in the middle.
    const cell = Math.min(...ratios.map((a) => Math.min(cw, ch * a) / a)), widest = cell * Math.max(...ratios), empty = c * count - n;
    const value = cell * cell * Math.min(...ratios) * (1 - 0.1 * (empty / c));
    if (value <= top) continue;
    top = value;
    const y0 = (H - count * cell - (count - 1) * gap) / 2;
    best = ratios.map((a, i) => { const row = Math.floor(i / c), many = Math.min(c, n - row * c); return { x: W / 2 + ((i % c) - (many - 1) / 2) * (widest + gap), y: y0 + row * (cell + gap) + cell / 2, w: cell * a, h: cell, ratio: a }; });
  }
  return best;
}
/** Stamps tipped out on the page: each covers a little of its neighbours, and all of them can be seen. */
function pile(r: () => number, ratios: number[], W: number, H: number): Box[] {
  const n = ratios.length, flat = ratios.reduce((a, b) => a + b, 0) / n;
  let c = 1, top = 0;
  for (let k = 1; k <= n; k++) { const count = Math.ceil(n / k), v = Math.min(W / k, (H / count) * flat) * (1 - 0.06 * ((k * count - n) / k)); if (v > top) { top = v; c = k; } }
  const count = Math.ceil(n / c), short = count * c - n, boxes: Box[] = [];
  // Short rows are shared out over the page, so no corner is left bare.
  for (let row = 0, i = 0; row < count; row++) {
    const many = c - Math.floor(((row + 1) * short) / count) + Math.floor((row * short) / count);
    for (let k = 0; k < many && i < n; k++, i++) {
      const a = ratios[i]!, cw = W / many, ch = H / count, w = Math.min(W * 0.86, H * 0.86 * a, Math.min((W / c) * 1.13, ch * 1.13 * a) * (n < 3 ? 0.8 : 0.93 + r() * 0.16)), h = w / a;
      boxes.push({ x: clamp((k + 0.5) * cw + (r() - 0.5) * cw * 0.16, w / 2, W - w / 2), y: clamp((row + 0.5) * ch + (r() - 0.5) * ch * 0.16, h / 2, H - h / 2), w, h, ratio: a });
    }
  }
  return boxes;
}

/** Decides which picture goes where: a strong one leads, and pictures that look alike stay apart. */
function cast(r: () => number, stamps: StampItem[], boxes: Box[], { alike, strong }: Hints): number[] {
  const n = stamps.length, who = stamps.map((_, i) => i);
  if (n < 3 || (!alike && !strong)) return who;
  const total = boxes.reduce((s, b) => s + b.w * b.h, 0), force = stamps.map((s) => strong?.(s) ?? 0), kin = stamps.map((a) => stamps.map((b) => alike?.(a, b) ?? 0));
  // Only one copy of a picture may lead.
  kin.forEach((row, i) => { if (row.some((v, k) => k < i && v >= 2)) force[i] = 0; });
  const near = boxes.map((a) => boxes.map((b) => { const reach = (Math.hypot(a.w, a.h) + Math.hypot(b.w, b.h)) / 2; return (reach / Math.max(reach * 0.4, Math.hypot(a.x - b.x, a.y - b.y))) ** 2; }));
  const cost = (i: number, p: number, but: number) => { let c = -9 * force[p]! * ((boxes[i]!.w * boxes[i]!.h) / total); for (let k = 0; k < n; k++) if (k !== i && k !== but) c += kin[p]![who[k]!]! * near[i]![k]!; return c; };
  for (let t = 0; t < Math.min(9000, n * 260); t++) {
    const i = Math.floor(r() * n), k = Math.floor(r() * n), a = who[i]!, b = who[k]!;
    // Only stamps of the same shape can change places.
    if (i === k || Math.abs(boxes[i]!.ratio - boxes[k]!.ratio) > 0.005) continue;
    if (cost(i, b, k) + cost(k, a, i) < cost(i, a, k) + cost(k, b, i) - 1e-9) { who[i] = b; who[k] = a; }
  }
  return who;
}

/** Arranges every stamp on the page. Returns new items in the same order; same seed, same result. */
export function autoLayout(stamps: StampItem[], ratioOf: (it: StampItem) => number, H: number, seed: number, hints: Hints = {}): StampItem[] {
  const n = stamps.length, r = rng(seed * 7919 + 5), { arrange = 'scrap', top = H < 800 ? 105 : 150, bottom = H < 800 ? 60 : 90 } = hints;
  if (!n) return [];
  const ratios = stamps.map(ratioOf), W = 1000 - 2 * EDGE, room = Math.max(120, H - top - bottom), tight = Math.min(1, Math.sqrt(12 / n));
  const gap = { scrap: 26, mosaic: 14, feature: 22, rows: 24, pile: 0 }[arrange] * tight;
  let boxes = arrange === 'rows' ? rows(ratios, W, room, gap) : arrange === 'pile' ? pile(r, ratios, W, room) : collage(r, ratios, W, room, gap, arrange === 'feature');
  if (boxes.length < n) boxes = rows(ratios, W, room, gap);
  if (n === 1) { const b = boxes[0]!; b.w *= 0.86; b.h *= 0.86; }
  const who = cast(r, stamps, boxes, hints), out: StampItem[] = [];
  boxes.forEach((b, i) => {
    // A tilt never uses up more than its share of the gap, so tidy arrangements never touch.
    const long = Math.hypot(b.w, b.h), most = arrange === 'pile' ? 0.17 : arrange === 'scrap' ? (n === 1 ? 0.05 : Math.min(0.05, (gap * 0.85) / long)) : arrange === 'feature' ? (gap * 0.3) / long : 0;
    const rotation = most ? (r() < 0.5 ? -1 : 1) * most * (0.45 + r() * 0.55) : 0, c = Math.abs(Math.cos(rotation)), s = Math.abs(Math.sin(rotation)), hw = (b.w * c + b.h * s) / 2, hh = (b.h * c + b.w * s) / 2;
    const at = stamps[who[i]!]!;
    out[who[i]!] = { ...at, size: b.w, rotation, x: clamp(EDGE + b.x, Math.min(500, 12 + hw), Math.max(500, 988 - hw)), y: clamp(top + b.y, Math.min(H / 2, 12 + hh), Math.max(H / 2, H - 12 - hh)) };
  });
  return out;
}

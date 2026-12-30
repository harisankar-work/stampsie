import { printed, schemeFor, strong } from './colour';
import { isDark, rng } from './draw';
import { aspect, clamp, pageRatio } from './formats';
import { tornSheet } from './papers';
import { tapeStrip } from './slambook';
import type { Doc, Drawable, FilterId, Look, MarkId, MixedDoc, MixItem, MixStyle, PatternId, Photo, StrokeId, Tone } from './types';

type Ctx = CanvasRenderingContext2D;
type Random = () => number;
/** `c` holds a strong colour, a second one, a light one, a dark one and one between. */
export interface Palette { base: string; c: string[] }

const OWN: Record<MixStyle, Palette> = {
  torn: { base: '#efe6d6', c: ['#d9573b', '#e9ae3f', '#fbf5e9', '#1f3a5f', '#4c8a86'] },
  pop: { base: '#ffd23f', c: ['#f2405f', '#1f9bd1', '#fffdf6', '#1b1a24', '#37a874'] },
  zine: { base: '#e9e7e1', c: ['#e0312b', '#8d8b86', '#fbfaf7', '#1b1a24', '#c9c6bd'] },
  paint: { base: '#fbf8f1', c: ['#e8563f', '#2f7dc0', '#fffdf8', '#24324a', '#f3b13a'] },
  letters: { base: '#c9a77a', c: ['#96392b', '#d8b06a', '#f6ecd3', '#2f3b4f', '#6f8f86'] },
};
/** The picture's colours: its style's own, or mixed from the photos in it. Kraft paper and newsprint keep their own ground. */
export function paletteOf(style: MixStyle, match: boolean, tones: Tone[]): Palette {
  const own = OWN[style];
  if (!match || !tones.length) return own;
  const light = schemeFor('tint', tones), dark = schemeFor('opposite', tones);
  return { base: style === 'letters' || style === 'zine' ? own.base : style === 'pop' ? light.tapes[1]! : style === 'paint' ? own.base : light.base, c: [light.tapes[0]!, light.tapes[1]!, light.glow, dark.deep, light.line] };
}
export const colourOf = (colour: string, p: Palette) => (/^c[0-4]$/.test(colour) ? p.c[Number(colour[1])]! : colour);

// ---------- what is in the picture ----------
const FEW = 4;
export const mixPhotos = (doc: Pick<Doc, 'photos' | 'mixed'>): Photo[] => {
  const { photos, touched, items } = doc.mixed, ids = touched ? items.flatMap((i) => (i.kind === 'photo' ? [i.photoId] : [])) : photos;
  return ids ? doc.photos.filter((p) => ids.includes(p.id)) : doc.photos.slice(0, FEW);
};
let last: { photos: Photo[]; mixed: MixedDoc; items: MixItem[] } | null = null;
/** Every piece, from the back to the front: as laid out by the app, or as somebody left it. */
export function mixItems(doc: Pick<Doc, 'photos' | 'mixed'>): MixItem[] {
  const { photos, mixed } = doc;
  if (last?.photos !== photos || last.mixed !== mixed) {
    const there = new Set(photos.map((p) => p.id));
    last = { photos, mixed, items: mixed.touched ? mixed.items.filter((i) => !('photoId' in i) || there.has(i.photoId)) : autoMix(mixed.style, mixPhotos(doc), 1000 / pageRatio(mixed.format), mixed.seed) };
  }
  return last.items;
}
export const mixColours = (doc: Pick<Doc, 'photos' | 'mixed'>) => paletteOf(doc.mixed.style, doc.mixed.match, mixPhotos(doc).map(printed));

/** A photo as a piece of paper: its own crop, light and colour, with the piece's shape and print. The stamp's words stay on the stamp. */
export const pieceLook = (p: Photo, it: MixItem & { kind: 'photo' }, pal: Palette): Look => ({ ...p.look, layout: 'bleed', edge: 'cut', format: it.shape, filter: it.print, ink: colourOf(it.colour, pal), paper: pal.c[2]!, showName: false, showValue: false, showCaption: false, postmark: false });

const PAINT_TALL: Record<StrokeId, number> = { brush: 0.3, blob: 0.86, wash: 0.8, splash: 0.9 };
const MARK_TALL: Record<MarkId, number> = { ring: 0.72, scribble: 0.4, arrow: 0.6, crosses: 0.34, rays: 1, lines: 0.24 };
export function mixHeight(it: MixItem, p?: Photo): number {
  if (it.kind === 'photo') return p ? it.size / aspect({ format: it.shape }, p.crop, p) : it.size;
  if (it.kind === 'stamp') return p ? it.size / aspect(p.look, p.crop, p) : it.size;
  return it.size * (it.kind === 'paper' ? it.tall : it.kind === 'paint' ? PAINT_TALL[it.stroke] : it.kind === 'ink' ? MARK_TALL[it.mark] : 0.27);
}

// ---------- layout ----------
interface Recipe { prints: FilterId[]; cuts: (MixItem & { kind: 'photo' })['cut'][]; patterns: PatternId[]; papers: number; strokes: StrokeId[]; marks: MarkId[]; tapes: number; stamps: number; tilt: number }
/** The first print and cut are the main photo's. */
const RECIPES: Record<MixStyle, Recipe> = {
  torn: { prints: ['none', 'none', 'mono', 'none'], cuts: ['torn', 'torn', 'cut', 'torn'], patterns: ['plain', 'grid', 'plain', 'news', 'stripes'], papers: 4, strokes: ['brush'], marks: ['scribble', 'crosses', 'ring'], tapes: 2, stamps: 1, tilt: 0.09 },
  pop: { prints: ['none', 'dots', 'none', 'ink'], cuts: ['cut', 'circle', 'cut', 'circle'], patterns: ['spots', 'stripes', 'plain', 'spots'], papers: 3, strokes: ['blob', 'blob'], marks: ['rays', 'arrow', 'crosses'], tapes: 0, stamps: 1, tilt: 0.08 },
  zine: { prints: ['mono', 'dots', 'mono', 'ink'], cuts: ['cut', 'strips', 'torn', 'cut'], patterns: ['news', 'plain', 'news', 'grid'], papers: 4, strokes: ['brush'], marks: ['ring', 'lines', 'arrow'], tapes: 3, stamps: 0, tilt: 0.06 },
  paint: { prints: ['none', 'none', 'ink', 'none'], cuts: ['torn', 'cut', 'torn', 'circle'], patterns: ['plain'], papers: 1, strokes: ['wash', 'brush', 'wash', 'brush', 'splash'], marks: ['lines', 'rays'], tapes: 1, stamps: 0, tilt: 0.05 },
  letters: { prints: ['vintage', 'engrave', 'vintage', 'mono'], cuts: ['cut', 'torn', 'torn', 'cut'], patterns: ['ruled', 'music', 'plain', 'grid', 'news'], papers: 5, strokes: ['wash'], marks: ['lines', 'ring'], tapes: 1, stamps: 2, tilt: 0.07 },
};
interface Spot { x: number; y: number; w: number; h: number }
const shared = (a: Spot, b: Spot) => Math.max(0, Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2)) * Math.max(0, Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2));

/** Finds places where the photos overlap a little, hide none of each other's middles and leave no large hole. */
function scatter(r: Random, spots: Spot[], H: number) {
  const inside = (s: Spot) => { const a = Math.max(0, 500 - s.w / 2 - 24), b = Math.max(0, H / 2 - s.h / 2 - 24); s.x = clamp(s.x, 500 - a, 500 + a); s.y = clamp(s.y, H / 2 - b, H / 2 + b); };
  const cost = () => {
    let bad = 0;
    for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) { const s = shared(a, b) / Math.min(a.w * a.h, b.w * b.h); bad += s > 0.2 ? (s - 0.2) * 9 + 0.3 : 0; }
    for (let gx = 0; gx < 6; gx++) for (let gy = 0; gy < 7; gy++) {
      const px = (gx + 0.5) * (1000 / 6), py = (gy + 0.5) * (H / 7);
      if (!spots.some((s) => Math.abs(px - s.x) < s.w / 2 + 30 && Math.abs(py - s.y) < s.h / 2 + 30)) bad += 0.055;
    }
    return bad;
  };
  let best = Infinity, kept = spots.map((s) => [s.x, s.y] as const);
  for (let go = 0; go < 6; go++) {
    for (const s of spots) { s.x = r() * 1000; s.y = r() * H; inside(s); }
    let now = cost();
    for (let i = 0; i < 160; i++) {
      const s = spots[Math.floor(r() * spots.length)]!, { x, y } = s, far = i < 60 ? 500 : 160;
      s.x += (r() - 0.5) * far; s.y += (r() - 0.5) * far; inside(s);
      const next = cost();
      if (next <= now) now = next; else { s.x = x; s.y = y; }
    }
    if (now < best) { best = now; kept = spots.map((s) => [s.x, s.y] as const); }
  }
  spots.forEach((s, i) => { [s.x, s.y] = kept[i]!; });
}

/** A whole picture from a style, some photos and a seed. The same three always give the same picture. */
export function autoMix(style: MixStyle, photos: Photo[], H: number, seed: number): MixItem[] {
  if (!photos.length) return [];
  const R = RECIPES[style], r = rng(seed * 7919 + style.length * 31), A = 1000 * H, tilt = (k = 1) => (r() - 0.5) * 2 * R.tilt * k, some = <T>(list: readonly T[]) => list[Math.floor(r() * list.length)]!, whole = () => Math.floor(r() * 1e6);
  // The strongest picture leads. Shuffle now and then lets another one.
  const order = [...photos].sort((a, b) => strong(printed(b)) - strong(printed(a)));
  if (seed % 3 === 0) order.push(order.shift()!);
  // One or two photos come back as smaller pieces in another print, so that there is something to layer.
  const n = photos.length, again = n === 1 ? 2 : n === 2 ? 1 : 0, parts = [...order, ...Array.from({ length: again }, (_, i) => order[i % n]!)];
  const lead = [0.4, 0.36, 0.34, 0.32][n - 1] ?? 0.24, share = n === 1 ? 0.09 : Math.min(0.17, (0.82 - lead) / (parts.length - 1));
  const turn = Math.floor(r() * 3);
  const pics = parts.map((p, i): Spot & { it: MixItem & { kind: 'photo' } } => {
    const cut = i ? R.cuts[1 + ((i + turn) % (R.cuts.length - 1))]! : R.cuts[0]!, print = i ? R.prints[1 + ((i + turn) % (R.prints.length - 1))]! : R.prints[0]!;
    const shape = cut === 'circle' ? 'sq' as const : i >= n ? 'p45' as const : 'orig' as const, ratio = aspect({ format: shape }, p.crop, p), area = A * (i ? share * (0.85 + r() * 0.3) : lead);
    const w = Math.min(Math.sqrt(area * ratio), 840, H * 0.72 * ratio), id = `p${i}-${p.id}`;
    return { x: 0, y: 0, w, h: w / ratio, it: { id, kind: 'photo', photoId: p.id, cut, print, shape, colour: print === 'dots' && style === 'pop' ? 'c0' : 'c3', seed: whole(), x: 0, y: 0, size: w, rotation: tilt() } };
  });
  scatter(r, pics, H);
  const items: MixItem[] = [], put = (it: MixItem) => items.push({ ...it, x: Math.round(it.x), y: Math.round(it.y), size: Math.round(it.size), rotation: Math.round(it.rotation * 1000) / 1000 });
  // Large sheets behind everything, then paint, then a scrap under some of the photos.
  const corners = [[0.16, 0.2], [0.86, 0.82], [0.88, 0.16], [0.12, 0.84]].sort(() => r() - 0.5);
  for (let i = 0; i < R.papers; i++) {
    const [a, b] = corners[i % 4]!, big = i < 3;
    const under = big ? null : pics[(i + 1) % pics.length]!;
    put({ id: `s${i}`, kind: 'paper', pattern: R.patterns[(i + turn) % R.patterns.length]!, torn: style !== 'pop' && r() < 0.8, tall: 0.75 + r() * 0.6, colour: ['c0', 'c1', 'c2', 'c4'][(i + turn) % 4]!, seed: whole(), x: under ? under.x + (r() - 0.5) * 90 : 1000 * a!, y: under ? under.y + (r() < 0.5 ? -1 : 1) * under.h * 0.28 : H * b!, size: under ? under.w * 1.08 : 400 + r() * 240, rotation: tilt(2) });
  }
  for (const [i, stroke] of R.strokes.entries()) {
    if (stroke === 'splash') continue;
    const by = pics[i % pics.length]!;
    put({ id: `b${i}`, kind: 'paint', stroke, colour: ['c1', 'c0', 'c4'][(i + turn) % 3]!, seed: whole(), x: clamp(by.x + (r() - 0.5) * by.w * 0.6, 120, 880), y: clamp(by.y + (r() < 0.5 ? -1 : 1) * by.h * 0.48, 90, H - 90), size: stroke === 'brush' ? 560 + r() * 320 : 330 + r() * 260, rotation: tilt(3) });
  }
  // The main photo lies over the others, and the second prints over that.
  for (const p of [...pics.slice(1, n).reverse(), pics[0]!, ...pics.slice(n)]) put({ ...p.it, x: p.x, y: p.y });
  // Small things go where they hide the least: near edges, away from the middle of a photo and from each other.
  const taken: { x: number; y: number }[] = [];
  const free = (w: number) => {
    let best = -Infinity, at = { x: 500, y: 100 };
    for (let i = 0; i < 70; i++) {
      const x = w / 2 + 30 + r() * (940 - w), y = w / 2 + 30 + r() * (H - 60 - w);
      const middle = Math.min(...pics.map((p) => Math.hypot((x - p.x) / p.w, (y - p.y) / p.h) * 2)), apart = Math.min(3, ...taken.map((t) => Math.hypot(t.x - x, t.y - y) / 200)), score = Math.min(middle, 1.25) * 2 + Math.min(apart, 1.6);
      if (score > best) { best = score; at = { x, y }; }
    }
    taken.push(at); return at;
  };
  const printedAs: string[] = [];
  for (let i = 0; i < R.stamps; i++) {
    // Never beside the same picture, and never the same stamp twice when there is another.
    const at = free(200), near = (p: Photo) => Math.min(...pics.filter((q) => q.it.photoId === p.id).map((q) => Math.hypot(q.x - at.x, q.y - at.y))) - (printedAs.includes(p.id) ? 9999 : 0), p = [...order].sort((a, b) => near(b) - near(a))[0]!;
    printedAs.push(p.id);
    put({ id: `m${i}`, kind: 'stamp', photoId: p.id, colour: 'c0', seed: whole(), size: 170 + r() * 50, rotation: tilt(2), ...at });
  }
  for (const [i, mark] of R.marks.entries()) put({ id: `i${i}`, kind: 'ink', mark, colour: style === 'zine' && i === 0 ? 'c0' : some(['c3', 'c3', 'c0']), seed: whole(), size: 130 + r() * 90, rotation: tilt(2), ...free(170) });
  if (R.strokes.includes('splash')) put({ id: 'b9', kind: 'paint', stroke: 'splash', colour: 'c0', seed: whole(), size: 300, rotation: tilt(9), ...free(220) });
  for (let i = 0; i < Math.min(R.tapes, pics.length); i++) {
    const p = pics[i]!, q = p.it.rotation, up = p.h / 2;
    if (p.it.cut !== 'circle') put({ id: `t${i}`, kind: 'tape', colour: ['c1', 'c0', 'c4'][i % 3]!, seed: whole(), x: p.x + Math.sin(q) * up, y: p.y - Math.cos(q) * up, size: clamp(p.w * 0.36, 100, 190), rotation: q + (r() - 0.5) * 0.3 });
  }
  return items;
}

// ---------- drawing ----------
/** A soft shadow. Canvas shadows ignore rotation, so the offset is turned here to keep the screen and the file the same. */
function lift(x: Ctx, down = 5, blur = 12) {
  const t = x.getTransform(), k = Math.hypot(t.a, t.b);
  x.shadowColor = 'rgba(30,20,20,.36)'; x.shadowBlur = blur * k; x.shadowOffsetX = -down * t.b; x.shadowOffsetY = down * t.a;
}
/** A closed line through some points, with the corners rounded off. */
function loop(points: [number, number][]) {
  const p = new Path2D(), mid = (i: number) => { const a = points[i % points.length]!, b = points[(i + 1) % points.length]!; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const; };
  p.moveTo(...mid(0)); for (let i = 1; i <= points.length; i++) p.quadraticCurveTo(...points[i % points.length]!, ...mid(i));
  p.closePath(); return p;
}
const round = (r: Random, w: number, h: number, n: number, rough: number) => loop(Array.from({ length: n }, (_, i): [number, number] => { const a = (i / n) * Math.PI * 2, k = 1 - rough * r(); return [(Math.cos(a) * w * k) / 2, (Math.sin(a) * h * k) / 2]; }));
const box = (w: number, h: number): [number, number][] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

function drawPhoto(x: Ctx, it: MixItem & { kind: 'photo' }, pic: Drawable, w: number, h: number) {
  const r = rng(it.seed), show = () => { x.imageSmoothingQuality = 'high'; x.drawImage(pic, -w / 2, -h / 2, w, h); };
  if (it.cut === 'torn') return tornSheet(x, it.seed, box(w, h), '#fffdf8', show);
  if (it.cut === 'strips') {
    const n = 5, s = w / n;
    for (let i = 0; i < n; i++) {
      const left = -w / 2 + i * s, dy = (i % 2 ? 1 : -1) * Math.min(26, h * 0.045) * (0.5 + r() * 0.5);
      x.save(); x.translate(0, dy); x.save(); lift(x, 4, 8); x.fillStyle = '#fffdf8'; x.fillRect(left + 2, -h / 2, s - 5, h); x.restore();
      x.beginPath(); x.rect(left + 2, -h / 2, s - 5, h); x.clip(); show(); x.restore();
    }
    return;
  }
  // Cut with scissors: a white rim that is never quite even.
  const rim = Math.min(16, w * 0.04), j = () => (r() - 0.5) * rim * 0.9;
  let edge: Path2D, inner: Path2D;
  if (it.cut === 'circle') { edge = round(r, w, h, 18, 0.02); inner = round(r, w - rim * 2, h - rim * 2, 18, 0.03); }
  else {
    const line = (k: number) => { const p = new Path2D(); box(w - 2 * k, h - 2 * k).forEach(([a, b], i, all) => { const [c, d] = all[(i + 1) % 4]!; p.lineTo(a + j(), b + j()); p.lineTo((a + c) / 2 + j(), (b + d) / 2 + j()); }); p.closePath(); return p; };
    edge = line(0); inner = line(rim);
  }
  x.save(); lift(x); x.fillStyle = '#fffdf8'; x.fill(edge); x.restore();
  x.save(); x.clip(inner); show(); x.restore();
}

function pattern(x: Ctx, id: PatternId, w: number, h: number, colour: string, r: Random) {
  const dark = isDark(colour), L = -w / 2, T = -h / 2, faint = dark ? 'rgba(255,255,255,.3)' : 'rgba(30,35,50,.26)';
  const line = (a: number, b: number, c: number, d: number) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
  x.strokeStyle = x.fillStyle = faint; x.lineWidth = 1.6;
  if (id === 'grid') { for (let a = L; a < -L; a += 26) line(a, T, a, -T); for (let b = T; b < -T; b += 26) line(L, b, -L, b); }
  if (id === 'ruled') for (let b = T + 34; b < -T; b += 30) line(L, b, -L, b);
  if (id === 'music') for (let b = T + 40; b < -T - 20; b += 92) {
    for (let i = 0; i < 5; i++) line(L, b + i * 10, -L, b + i * 10);
    for (let a = L + 40 + r() * 30; a < -L - 20; a += 44 + r() * 34) { const y = b + Math.floor(r() * 9) * 5; x.beginPath(); x.ellipse(a, y, 7, 5, -0.4, 0, 7); x.fill(); x.lineWidth = 2.2; line(a + 6, y, a + 6, y - 34); x.lineWidth = 1.6; }
  }
  if (id === 'stripes') { x.fillStyle = dark ? 'rgba(255,255,255,.26)' : 'rgba(255,255,255,.55)'; for (let a = L - h; a < -L; a += 58) { x.beginPath(); x.moveTo(a, -T); x.lineTo(a + 28, -T); x.lineTo(a + 28 + h, T); x.lineTo(a + h, T); x.fill(); } }
  if (id === 'spots') { x.fillStyle = dark ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.62)'; for (let b = T + 14, k = 0; b < -T + 12; b += 30, k++) for (let a = L + (k % 2) * 17; a < -L + 12; a += 34) { x.beginPath(); x.arc(a, b, 8, 0, 7); x.fill(); } }
  // Newsprint has bars in place of words, so that nothing in it can be read.
  if (id === 'news') {
    x.fillStyle = dark ? 'rgba(255,255,255,.45)' : 'rgba(25,25,35,.5)';
    x.fillRect(L + 26, T + 28, w * (0.45 + r() * 0.3), 24);
    const n = Math.max(1, Math.round(w / 170)), s = (w - 52) / n;
    for (let c = 0; c < n; c++) for (let b = T + 74, k = 0; b < -T - 20; b += 13, k++) {
      const left = L + 26 + c * s, end = s - 18 - (k % 7 === 6 ? s * 0.4 * r() + 20 : 0);
      for (let a = 0; a < end;) { const word = Math.min(end - a, 10 + r() * 32); x.fillRect(left + a, b, word, 5); a += word + 6; }
    }
  }
}
function drawPaper(x: Ctx, it: MixItem & { kind: 'paper' }, w: number, h: number, colour: string) {
  const fill = () => {
    const r = rng(it.seed + 5);
    pattern(x, it.pattern, w, h, colour, r);
    for (let i = 0; i < (w * h) / 1500; i++) { x.fillStyle = r() < 0.5 ? 'rgba(60,40,20,.1)' : 'rgba(255,255,255,.2)'; x.fillRect((r() - 0.5) * w, (r() - 0.5) * h, 2 + r() * 7, 1.2); }
  };
  if (it.torn) return tornSheet(x, it.seed, box(w, h), colour, fill);
  x.save(); lift(x); x.fillStyle = colour; x.fillRect(-w / 2, -h / 2, w, h); x.restore();
  x.save(); x.beginPath(); x.rect(-w / 2, -h / 2, w, h); x.clip(); fill(); x.restore();
}
function drawPaint(x: Ctx, it: MixItem & { kind: 'paint' }, w: number, h: number, colour: string) {
  const r = rng(it.seed);
  x.save(); x.fillStyle = x.strokeStyle = colour; x.lineCap = 'round';
  if (it.stroke === 'brush') {
    // Every bristle runs out of paint at its own place.
    const n = 54, bend = (r() - 0.5) * h * 0.35, y0 = (i: number) => -h * 0.4 + (i / (n - 1)) * h * 0.8;
    const bristle = (i: number, from: number, to: number, wide: number) => { const y = y0(i) + (r() - 0.5) * 2; x.lineWidth = wide; x.beginPath(); x.moveTo(from, y); x.quadraticCurveTo((from + to) / 2, y + bend, to, y + (r() - 0.5) * 3); x.stroke(); };
    for (let i = 0; i < n; i++) { const edge = Math.abs(i / (n - 1) - 0.5) * 2; x.globalAlpha = 0.72 + r() * 0.24; bristle(i, -w / 2 + 8 + r() * w * (0.03 + edge * 0.06), w / 2 - 8 - r() ** 2 * w * 0.3, (h / n) * (1.1 + r() * 0.7)); }
    for (let i = 0; i < n; i += 2) { x.globalAlpha = 0.05 + r() * 0.13; x.strokeStyle = r() < 0.5 ? '#fff' : '#000'; const a = -w * 0.42 + r() * w * 0.3; bristle(i, a, a + w * (0.2 + r() * 0.35), 1.6); }
  } else if (it.stroke === 'blob') { x.globalAlpha = 0.94; x.fill(round(r, w, h, 9, 0.34)); }
  else if (it.stroke === 'wash') {
    for (let i = 0; i < 5; i++) { x.globalAlpha = 0.17; x.fill(round(r, w * (1 - i * 0.06), h * (1 - i * 0.06), 13, 0.26)); }
    x.globalAlpha = 0.2; x.lineWidth = 3; x.stroke(round(rng(it.seed), w, h, 13, 0.26));   // the darker rim that dries last
  } else {
    x.globalAlpha = 0.95;
    for (let i = 0; i < 46; i++) { const a = r() * 7, d = r() ** 0.7 * 0.47, s = (1 - d * 1.7) ** 2 * w * 0.05 * r() + w * 0.006; x.beginPath(); x.ellipse(Math.cos(a) * d * w, Math.sin(a) * d * h, s * (1 + d), s, a, 0, 7); x.fill(); }
  }
  x.restore();
}
function drawInk(x: Ctx, it: MixItem & { kind: 'ink' }, w: number, h: number, colour: string) {
  const r = rng(it.seed), j = (k = 0.03) => (r() - 0.5) * w * k * 2;
  const pen = (points: [number, number][]) => { x.beginPath(); points.forEach(([a, b], i) => { const [c, d] = points[i + 1] ?? [a, b]; if (!i) x.moveTo(a, b); else x.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2); }); x.stroke(); };
  x.save(); x.strokeStyle = colour; x.lineWidth = Math.max(3.5, w * 0.03); x.lineCap = x.lineJoin = 'round';
  if (it.mark === 'ring') pen(Array.from({ length: 34 }, (_, i): [number, number] => { const a = (i / 15) * Math.PI * 2 - 1.8, k = 0.88 + i * 0.003; return [(Math.cos(a) * w * k) / 2 + j(0.012), (Math.sin(a) * h * k) / 2 + j(0.012)]; }));
  if (it.mark === 'scribble') pen(Array.from({ length: 19 }, (_, i): [number, number] => [-w * 0.46 + (i / 18) * w * 0.92 + j(0.015), (i % 2 ? 1 : -1) * h * (0.32 + r() * 0.14)]));
  if (it.mark === 'arrow') { pen([[-w * 0.44, h * 0.3], [-w * 0.3, -h * 0.35], [w * 0.1, -h * 0.4], [w * 0.4, h * 0.26]]); pen([[w * 0.17, h * 0.17], [w * 0.41, h * 0.32], [w * 0.41, h * 0.32]]); pen([[w * 0.41, h * 0.32], [w * 0.46, -h * 0.12], [w * 0.46, -h * 0.12]]); }
  if (it.mark === 'crosses') for (const c of [-0.34, 0, 0.34]) { const s = h * 0.36; for (const q of [1, -1]) pen([[c * w - s + j(), -s * q + j()], [c * w + s + j(), s * q + j()], [c * w + s, s * q]]); }
  if (it.mark === 'rays') for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + j(0.001), e = 0.4 + r() * 0.08; pen([[Math.cos(a) * w * 0.22, Math.sin(a) * h * 0.22], [Math.cos(a) * w * e, Math.sin(a) * h * e], [Math.cos(a) * w * e, Math.sin(a) * h * e]]); }
  if (it.mark === 'lines') for (const [i, b] of [-0.3, 0, 0.3].entries()) pen([[-w * 0.46 + j(), b * h + j(0.01)], [0, b * h + j(0.03)], [w * (0.46 - i * 0.1) + j(), b * h + j(0.01)], [w * (0.46 - i * 0.1), b * h]]);
  x.restore();
}
/** One piece about its own centre. `pic` is the printed photo or the finished stamp, for the pieces that have one. */
export function drawMixItem(x: Ctx, it: MixItem, h: number, pal: Palette, pic?: Drawable | null) {
  const w = it.size, colour = colourOf(it.colour, pal);
  if (it.kind === 'photo') { if (pic) drawPhoto(x, it, pic, w, h); }
  else if (it.kind === 'stamp') { if (pic) { x.save(); lift(x, 4, 9); x.imageSmoothingQuality = 'high'; x.drawImage(pic, -w / 2, -h / 2, w, h); x.restore(); } }
  else if (it.kind === 'paper') drawPaper(x, it, w, h, colour);
  else if (it.kind === 'paint') drawPaint(x, it, w, h, colour);
  else if (it.kind === 'ink') drawInk(x, it, w, h, colour);
  else tapeStrip(x, w, h, colour);
}
/** The sheet everything is stuck to, 1000 units wide. */
export function mixBase(x: Ctx, style: MixStyle, H: number, pal: Palette) {
  const r = rng(23), W = 1000, disc = (a: number, b: number, s: number) => { x.beginPath(); x.arc(a, b, s, 0, 7); x.fill(); };
  x.fillStyle = pal.base; x.fillRect(0, 0, W, H);
  if (style === 'pop') { x.fillStyle = 'rgba(255,255,255,.4)'; for (let b = 0, k = 0; b < H + 20; b += 26, k++) for (let a = (k % 2) * 13; a < W + 20; a += 26) { const s = 9 * clamp(1.05 - (a / W + b / H) * 0.75, 0, 1); if (s > 0.6) disc(a, b, s); } }
  const long = style === 'letters' || style === 'torn';
  for (let i = 0; i < H * (style === 'zine' ? 2.4 : 1.2); i++) {
    x.fillStyle = r() < 0.55 ? (style === 'zine' ? 'rgba(20,20,20,.3)' : 'rgba(80,50,20,.12)') : 'rgba(255,255,255,.28)';
    x.save(); x.translate(r() * W, r() * H); x.rotate(r() * 6); x.fillRect(0, 0, long ? 4 + r() * 10 : 1.6, 1.4); x.restore();
  }
}

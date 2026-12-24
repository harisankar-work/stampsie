import { BLACK, CREAM, type Doodle } from './doodle';
import { rng, stripes } from './draw';
import { font } from './formats';
import { postmark } from './stamp';
import type { CardBack, Photo, Size } from './types';

type Ctx = CanvasRenderingContext2D;
interface Area { x: number; y: number; w: number; h: number }
/** Where everything goes on the back of a card. The shorter side of the card is 1000 units. */
export interface BackPlan { W: number; H: number; stamp: Area; mark: { x: number; y: number; r: number }; note: Area; to: { x: number; w: number; lines: number[] }; rule: [number, number, number, number] }

export const MESSAGE_MAX = 400, TO_MAX = 160;
const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();
/** The back of a photo's card. Until something on it is changed it is blank, with the photo's own stamp and today's date. */
export const backOf = (p: Photo): CardBack => ({ text: '', to: '', font: 'caveat', colour: '#1d3f94', mark: true, place: '', date: today(), edge: true, seed: 1, ...p.back });

/** `ratio` is the stamp's own shape. An upright card has the address above the message. The others have it beside the message. */
export function planBack(card: number, ratio: number): BackPlan {
  const W = 1000 * Math.max(1, card), H = 1000 * Math.max(1, 1 / card), m = 78, bw = 250, bh = 300, w = Math.min(bw, bh * ratio), h = w / ratio;
  const stamp = { x: W - m - w, y: m, w, h }, r = 96, mark = { x: W - m - bw - r * 0.42, y: m + Math.min(h * 0.62, 190), r };
  if (card < 1) return { W, H, stamp, mark, note: { x: m, y: 500, w: W - 2 * m, h: H - 500 - m }, to: { x: m, w: 400, lines: [165, 243, 321, 399] }, rule: [m, 450, W - m, 450] };
  const mid = W * 0.5, first = 560, step = (H - m - 20 - first) / 3;
  return { W, H, stamp, mark, note: { x: m, y: m, w: mid - m - 42, h: H - 2 * m }, to: { x: mid + 42, w: W - m - mid - 42, lines: [0, 1, 2, 3].map((i) => first + i * step) }, rule: [mid, m + 10, mid, H - m - 10] };
}

/** Breaks writing into lines no wider than `w`. A word that is too long on its own is cut. */
export function wrap(measure: (s: string) => number, text: string, w: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const longer = line ? `${line} ${word}` : word;
      if (measure(longer) <= w) { line = longer; continue; }
      if (line) out.push(line);
      line = '';
      for (const c of word) { if (line && measure(line + c) > w) { out.push(line); line = ''; } line += c; }
    }
    out.push(line);
  }
  return out;
}
/** The largest writing that fits the area, up to a comfortable size. */
function write(x: Ctx, text: string, b: CardBack, a: Area) {
  let px = Math.min(110, Math.max(82, a.h * 0.09)), lines: string[] = [];
  for (; ; px *= 0.93) { x.font = font(b.font, px); lines = wrap((s) => x.measureText(s).width, text, a.w); if (lines.length * px * 1.22 <= a.h || px < 16) break; }
  x.fillStyle = b.colour; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  lines.forEach((l, i) => { if ((i + 1) * px * 1.22 <= a.h + 1) x.fillText(l, a.x, a.y + px * (0.92 + i * 1.22)); });
}
/** A pen line that shakes a little, like the ones in the drawing. */
function penLine(x: Ctx, [x0, y0, x1, y1]: [number, number, number, number], seed: number, wide: number) {
  const r = rng(seed), long = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(long / 70)), nx = (y0 - y1) / long, ny = (x1 - x0) / long;
  const at = Array.from({ length: n + 1 }, (_, i) => { const k = (r() - 0.5) * 7, t = i / n; return [x0 + (x1 - x0) * t + nx * k, y0 + (y1 - y0) * t + ny * k] as const; });
  x.strokeStyle = BLACK; x.lineWidth = wide; x.lineCap = 'round'; x.beginPath(); x.moveTo(...at[0]!);
  for (let i = 1; i < n; i++) x.quadraticCurveTo(...at[i]!, (at[i]![0] + at[i + 1]![0]) / 2, (at[i]![1] + at[i + 1]![1]) / 2);
  x.lineTo(...at[n]!); x.stroke();
}
/** Two strong colours of the drawing, for the edge, so both sides belong together. */
export function edgeColours(d: Doodle | null): [string, string] {
  const all = [...new Set((d?.fills ?? []).map((f) => f.c))].filter((c) => c !== CREAM && c !== BLACK);
  return [all[0] ?? '#ee4a33', all[1] ?? '#1f3f57'];
}

/** Card, edge, lines and writing. */
export function drawBack(x: Ctx, p: BackPlan, b: CardBack, colours: [string, string]) {
  x.fillStyle = CREAM; x.fillRect(0, 0, p.W, p.H);
  if (b.edge) {
    const t = 30;
    x.save(); x.beginPath(); x.rect(0, 0, p.W, p.H); x.rect(t, t, p.W - 2 * t, p.H - 2 * t); x.clip('evenodd');
    stripes(x, p.W, p.H, 52, [colours[0], CREAM, colours[1], CREAM]); x.restore();
  }
  penLine(x, p.rule, 5, 5);
  p.to.lines.forEach((y, i) => penLine(x, [p.to.x, y, p.to.x + p.to.w, y], 20 + i, 3.5));
  if (b.text.trim()) write(x, b.text, b, p.note);
  x.fillStyle = b.colour; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  b.to.split('\n').slice(0, p.to.lines.length).forEach((l, i) => {
    x.font = font(b.font, 58); const w = x.measureText(l).width; if (w > p.to.w - 8) x.font = font(b.font, (58 * (p.to.w - 8)) / w);
    x.fillText(l, p.to.x + 4, p.to.lines[i]! - 13);
  });
}
const lean = (b: CardBack) => { const r = rng(b.seed * 31); return { stamp: (r() - 0.5) * 0.09, mark: -0.24 + (r() - 0.5) * 0.36, dx: (r() - 0.5) * 22, dy: (r() - 0.5) * 34 }; };
/** The person's own stamp, stuck a little crooked. */
export function drawBackStamp(x: Ctx, p: BackPlan, b: CardBack, stamp: HTMLCanvasElement) {
  const s = p.stamp;
  x.save(); x.translate(s.x + s.w / 2, s.y + s.h / 2); x.rotate(lean(b).stamp);
  x.shadowColor = 'rgba(20,35,63,.34)'; x.shadowBlur = 9 * x.getTransform().a; x.shadowOffsetY = 4 * x.getTransform().a;
  x.imageSmoothingQuality = 'high'; x.drawImage(stamp, -s.w / 2, -s.h / 2, s.w, s.h); x.restore();
}
/** Where the postmark lands. */
export const markAt = (p: BackPlan, b: CardBack) => { const l = lean(b); return { x: p.mark.x + l.dx, y: p.mark.y + l.dy }; };
export function drawBackMark(x: Ctx, p: BackPlan, b: CardBack) {
  const at = markAt(p, b);
  x.save(); x.globalAlpha = 0.82; x.translate(at.x, at.y); x.rotate(lean(b).mark); postmark(x, p.mark.r, b.place, b.date, BLACK); x.restore();
}
/** The whole back in one picture. The screen paints the same three parts on layers, so that they can move. */
export function paintBack(x: Ctx, size: Size, p: BackPlan, b: CardBack, colours: [string, string], stamp: HTMLCanvasElement) {
  x.scale(size.width / p.W, size.height / p.H);
  drawBack(x, p, b, colours); drawBackStamp(x, p, b, stamp);
  if (b.mark) { x.globalCompositeOperation = 'multiply'; drawBackMark(x, p, b); x.globalCompositeOperation = 'source-over'; }
}

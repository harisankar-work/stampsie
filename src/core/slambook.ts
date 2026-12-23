import { hash, rng, stripes } from './draw';
import { clamp, font } from './formats';
import { TEXTURES } from './papers';
import { postmark } from './stamp';
import type { StampItem, StickerId, StickerItem, StickId, TextItem, ThemeId } from './types';

type Ctx = CanvasRenderingContext2D;
const TAPES = ['#ffd257', '#ff9db5', '#8fd3e6', '#b9dd8b', '#f6a56b'];
const BASE: Record<ThemeId, string> = { ruled: '#fffef8', pink: '#ffc2d3', kraft: '#c69a68', graph: '#fdfefe', night: '#1d1a26', sky: '#a9d6ee', crumple: '#e2d0bb', torn: '#5f8f94', cork: '#cb9c62', picnic: '#fffaf4', music: '#f6ecd6', map: '#f1ecd8' };

/** The empty page, 1000 units wide. */
export function pageBase(x: Ctx, theme: ThemeId, H: number) {
  const W = 1000, r = rng(11);
  const line = (a: number, b: number, c: number, d: number) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
  const disc = (a: number, b: number, s: number) => { x.beginPath(); x.arc(a, b, s, 0, 7); x.fill(); };
  x.fillStyle = BASE[theme]; x.fillRect(0, 0, W, H);
  if (theme === 'ruled') {
    x.strokeStyle = '#b9d4ee'; x.lineWidth = 1.6; for (let y = 130; y < H; y += 38) line(0, y, W, y);
    x.strokeStyle = '#ee6f7c'; x.lineWidth = 2.4; line(92, 0, 92, H);
    x.fillStyle = 'rgba(40,20,30,.2)'; for (let y = 80; y < H - 40; y += (H - 160) / 3) disc(42, y, 15);
  } else if (theme === 'pink') {
    x.fillStyle = 'rgba(255,255,255,.42)';
    for (let y = 24, k = 0; y < H + 20; y += 48, k++) for (let a = (k % 2) * 30 + 14; a < W; a += 60) disc(a, y, 7);
    x.fillStyle = '#fff7f9'; x.beginPath(); x.roundRect(34, 34, W - 68, H - 68, 34); x.fill();
    x.strokeStyle = '#ef5b87'; x.lineWidth = 4; x.setLineDash([16, 12]); x.beginPath(); x.roundRect(50, 50, W - 100, H - 100, 24); x.stroke(); x.setLineDash([]);
  } else if (theme === 'kraft' || theme === 'night') {
    for (let i = 0; i < 1500; i++) {
      x.fillStyle = theme === 'kraft' ? (r() < 0.5 ? 'rgba(80,45,15,.16)' : 'rgba(255,235,200,.2)') : 'rgba(255,255,255,.05)';
      x.save(); x.translate(r() * W, r() * H); x.rotate(r() * 6); x.fillRect(0, 0, 4 + r() * 12, 1.5); x.restore();
    }
    x.strokeStyle = theme === 'kraft' ? 'rgba(255,248,230,.75)' : 'rgba(255,233,176,.4)'; x.lineWidth = 3;
    x.setLineDash([12, 9]); x.strokeRect(28, 28, W - 56, H - 56); x.setLineDash([]);
  } else if (theme === 'graph') {
    for (const [step, colour] of [[25, '#cfe4ee'], [125, '#9cc8dc']] as const) {
      x.strokeStyle = colour; x.lineWidth = 1;
      for (let a = 0; a < W; a += step) line(a, 0, a, H);
      for (let a = 0; a < H; a += step) line(0, a, W, a);
    }
  } else if (theme !== 'sky') {
    TEXTURES[theme](x, H);
  } else {
    x.save(); x.beginPath(); x.rect(0, 0, W, H); x.rect(26, 26, W - 52, H - 52); x.clip('evenodd');
    stripes(x, W, H, 34, ['#d8322f', '#fff', '#1d4fa8', '#fff']); x.restore();
  }
}

/** Draws a stamp item about its own centre: shadow, stamp, then tape or corners. */
export function drawStampItem(x: Ctx, it: StampItem, cv: HTMLCanvasElement, stick: StickId, oval: boolean, theme: ThemeId) {
  const w = it.size, h = (w * cv.height) / cv.width, k = Math.hypot(x.getTransform().a, x.getTransform().b);
  // Canvas shadows ignore rotation. Turning the offset with the item keeps the screen and the file the same.
  const t = x.getTransform(), a = Math.atan2(t.b, t.a);
  x.save(); x.shadowColor = 'rgba(30,12,16,.42)'; x.shadowBlur = 13 * k;
  x.shadowOffsetX = (3 * Math.cos(a) - 6 * Math.sin(a)) * k; x.shadowOffsetY = (3 * Math.sin(a) + 6 * Math.cos(a)) * k;
  x.imageSmoothingQuality = 'high'; x.drawImage(cv, -w / 2, -h / 2, w, h); x.restore();
  if (stick === 'tape') tape(x, it.id, w, h);
  if (stick === 'corners' && !oval) {
    const c = Math.min(w, h) * 0.17, g = 7;
    x.fillStyle = theme === 'night' ? '#ffe9b0' : '#26222b';
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const X = sx * (w / 2 + g), Y = sy * (h / 2 + g);
      x.beginPath(); x.moveTo(X, Y); x.lineTo(X - sx * c, Y); x.lineTo(X, Y - sy * c); x.fill();
    }
  }
}
function tape(x: Ctx, id: string, w: number, h: number) {
  const r = rng(hash(id)), colour = TAPES[Math.floor(r() * 5)]!;
  const pieces = w > 330 && r() < 0.5 ? [[-w * 0.46, -h * 0.47, -0.75], [w * 0.46, -h * 0.47, 0.75]] : [[(r() - 0.5) * w * 0.3, -h / 2, (r() - 0.5) * 0.3]];
  for (const [a, b, q] of pieces as [number, number, number][]) {
    const L = clamp(w * 0.36, 50, 130), k = L * 0.3;
    x.save(); x.translate(a, b); x.rotate(q); x.globalAlpha = 0.8; x.fillStyle = colour;
    x.beginPath(); x.moveTo(-L / 2, -k / 2); x.lineTo(L / 2, -k / 2);
    for (let i = 1; i <= 6; i++) x.lineTo(L / 2 - (i % 2) * k * 0.13, -k / 2 + (k * i) / 6);
    x.lineTo(-L / 2, k / 2);
    for (let i = 1; i <= 6; i++) x.lineTo(-L / 2 + (i % 2) * k * 0.13, k / 2 - (k * i) / 6);
    x.fill(); x.globalAlpha = 0.35; x.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) x.fillRect(-L * 0.4 + i * L * 0.18, -k / 2, L * 0.06, k);
    x.restore();
  }
}

export function textSize(x: Ctx, it: TextItem) {
  x.font = font(it.font, it.size);
  const lines = (it.text || ' ').split('\n');
  return { w: Math.max(...lines.map((l) => x.measureText(l).width), 20), h: lines.length * it.size * 1.12, lines };
}
export function drawTextItem(x: Ctx, it: TextItem) {
  const { h, lines } = textSize(x, it);
  x.fillStyle = it.colour; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => x.fillText(l, 0, -h / 2 + (i + 0.5) * it.size * 1.12));
}

const SHAPES: Partial<Record<StickerId, string>> = {
  heart: 'M0 .4C-.62-.02-.4-.46-.14-.4-.04-.38 0-.26 0-.22 0-.26 .04-.38 .14-.4 .4-.46 .62-.02 0 .4z',
  star: 'M0-.45L.13-.15 .45-.13 .2 .09 .28 .41 0 .23-.28 .41-.2 .09-.45-.13-.13-.15z',
  bolt: 'M.1-.45L-.27 .06H-.03L-.12 .45 .27-.1H.03z',
  flower: [0, 1, 2, 3, 4].map((i) => { const a = i * 1.2566 - 1.57, x = Math.cos(a) * 0.25, y = Math.sin(a) * 0.25; return `M${x + 0.19} ${y}A.19 .19 0 1 1 ${x - 0.19} ${y}A.19 .19 0 1 1 ${x + 0.19} ${y}`; }).join(''),
};
export function drawSticker(x: Ctx, it: Pick<StickerItem, 'sticker' | 'size' | 'colour' | 'place' | 'date'>) {
  const k = it.sticker, shape = SHAPES[k];
  const disc = (r: number, colour: string) => { x.fillStyle = colour; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); };
  x.save(); x.scale(it.size, it.size); x.lineJoin = x.lineCap = 'round'; x.fillStyle = it.colour;
  if (shape) { const p = new Path2D(shape); x.strokeStyle = '#fff'; x.lineWidth = 0.16; x.stroke(p); x.fill(p); }
  if (k === 'flower') disc(0.14, '#ffc42e');
  if (k === 'smile') {
    disc(0.48, '#fff'); disc(0.41, '#ffc42e'); x.fillStyle = x.strokeStyle = '#2a1a10';
    for (const e of [-0.14, 0.14]) { x.beginPath(); x.ellipse(e, -0.1, 0.04, 0.07, 0, 0, 7); x.fill(); }
    x.lineWidth = 0.05; x.beginPath(); x.arc(0, 0.02, 0.21, 0.3, 2.84); x.stroke();
  }
  x.lineWidth = 0.07; x.strokeStyle = it.colour;
  if (k === 'arrow') x.stroke(new Path2D('M-.42 .2C-.3-.3 .1-.35 .36 .08M.4-.16L.38 .1 .12 .06'));
  if (k === 'squiggle') x.stroke(new Path2D('M-.46 .05Q-.35-.2-.23 .05T0 .05 .23 .05 .46 .05'));
  if (k === 'mark') {
    // Drawn 100 times larger, because browsers round very small font sizes.
    x.globalAlpha = 0.75; x.translate(-0.18, 0); x.scale(0.01, 0.01); postmark(x, 27, it.place ?? '', it.date ?? '', it.colour);
  }
  x.restore();
}

/** Lays every stamp out in loose, tilted rows that fill the page. Returns new items; same seed, same result. */
export function autoLayout(stamps: StampItem[], ratioOf: (it: StampItem) => number, H: number, seed: number): StampItem[] {
  const n = stamps.length;
  if (!n) return [];
  const r = rng(seed), wide = H < 800, side = 70, top = wide ? 105 : 165, w = 1000 - 2 * side, h = H - top - (wide ? 60 : 125);
  const ars = stamps.map(ratioOf);
  let best = { v: 0, c: 1, rows: n, cw: w, ch: h / n };
  for (let c = 1; c <= n; c++) {
    const rows = Math.ceil(n / c), cw = w / c, ch = h / rows, v = Math.min(...ars.map((a) => Math.min(cw, ch * a) ** 2 / a));
    if (v > best.v) best = { v, c, rows, cw, ch };
  }
  return stamps.map((s, i) => {
    const row = Math.floor(i / best.c), inRow = Math.min(best.c, n - row * best.c), a = ars[i]!;
    const size = Math.min(best.cw, best.ch * a) * (n === 1 ? 0.84 : 1 + r() * 0.13);
    const x = 500 + ((i % best.c) - (inRow - 1) / 2) * best.cw + (r() - 0.5) * best.cw * 0.08;
    const y = top + (row + 0.5) * best.ch + (r() - 0.5) * Math.max(best.ch * 0.07, (best.ch - size / a) * 0.5);
    const rotation = (r() - 0.5) * (n === 1 ? 0.1 : 0.26), hh = size / a / 2;
    return { ...s, size, rotation, x: clamp(x, 32 + size / 2, 968 - size / 2), y: clamp(y, Math.min(H / 2, 16 + hh), Math.max(H / 2, H - 16 - hh)) };
  });
}

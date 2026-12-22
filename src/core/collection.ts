import { fit, isDark } from './draw';
import type { CollectionDoc } from './types';

type Ctx = CanvasRenderingContext2D;
export interface Cell { x: number; y: number; w: number; h: number }
export interface CollectionLayout { H: number; cells: Cell[]; rows: number; cols: number; top: number; ch: number; cw: number; gap: number }

/** Page height and cells for stamps with the given ratios, on a page 1000 units wide. */
export function collectionLayout(o: CollectionDoc, ars: number[], fixed: number | null): CollectionLayout {
  const n = ars.length, sheet = o.mode === 'sheet', album = o.mode === 'album', stock = o.mode === 'stock';
  const M = album ? 92 : 56, gap = sheet ? 0 : stock ? 26 : 34, cap = album && o.names ? 34 : 0;
  const head = o.title ? (album ? 150 : 118) : M, foot = album ? 80 : M, cellAR = sheet ? (ars[0] ?? 0.8) : Math.max(0.56, Math.min(...ars, 1.2));
  const attempt = (c: number) => {
    const rows = Math.max(1, Math.ceil(n / c)), cw = (1000 - 2 * M - gap * (c - 1)) / c;
    let ch = cw / cellAR;
    if (fixed) ch = Math.max(8, Math.min(ch, (1000 / fixed - head - foot - (rows - 1) * gap - rows * cap) / rows));
    return { c, rows, cw, ch, v: Math.min(cw, ch * cellAR) };
  };
  let g = attempt(1);
  if (o.columns) g = attempt(Math.min(o.columns, Math.max(1, n)));
  else {
    const limit = fixed ? n : Math.ceil(Math.sqrt(n * 1.1));
    for (let c = 2; c <= limit; c++) { const t = attempt(c); if (fixed ? t.v > g.v : c === limit) g = t; }
  }
  const body = g.rows * (g.ch + cap) + (g.rows - 1) * gap, H = fixed ? 1000 / fixed : head + body + foot;
  const top = head + Math.max(0, (H - head - foot - body) / 2), cw = sheet ? Math.min(g.cw, g.ch * cellAR) : g.cw;
  const cells = ars.map((ar, i) => {
    const row = Math.floor(i / g.c), inRow = stock || sheet ? g.c : Math.min(g.c, n - row * g.c);
    const y = top + row * (g.ch + cap + gap), w = Math.min(cw, g.ch * ar), h = w / ar;
    return { x: 500 + ((i % g.c) - (inRow - 1) / 2) * (cw + gap), y: y + g.ch / 2 + (stock ? (g.ch - h) / 2 : 0), w, h };
  });
  return { H, cells, rows: g.rows, cols: g.c, top, ch: g.ch, cw, gap };
}

export function collectionBase(x: Ctx, o: CollectionDoc, L: CollectionLayout) {
  const { H } = L, m = o.mode, dark = m === 'stock' || (m === 'wall' && isDark(o.background));
  const ink = m === 'album' ? '#5a2a1c' : m === 'sheet' ? '#1d3f94' : dark ? '#fff' : '#26222b';
  x.fillStyle = m === 'stock' ? '#1b191f' : m === 'album' ? '#fffaf0' : m === 'sheet' ? '#fff' : o.background; x.fillRect(0, 0, 1000, H);
  if (m === 'album') { x.strokeStyle = ink; x.lineWidth = 5; x.strokeRect(30, 30, 940, H - 60); x.lineWidth = 1.6; x.strokeRect(41, 41, 918, H - 82); }
  if (m === 'stock') for (let r = 0; r < L.rows; r++) { x.fillStyle = '#2a272f'; x.fillRect(26, L.top + r * (L.ch + L.gap) + L.ch * 0.62, 948, L.ch * 0.42 + 6); }
  if (o.title) { x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, o.title, 'yatra', m === 'album' ? 54 : 50, 800); x.fillText(o.title, 500, m === 'album' ? 100 : 62); }
}
/** One stamp, drawn about the cell's centre. */
export function collectionCell(x: Ctx, o: CollectionDoc, c: Cell, cv: HTMLCanvasElement, name: string) {
  const k = Math.hypot(x.getTransform().a, x.getTransform().b), l = -c.w / 2, t = -c.h / 2;
  if (o.mode === 'album') {
    x.strokeStyle = '#b79c86'; x.lineWidth = 1.5; x.strokeRect(l - 9, t - 9, c.w + 18, c.h + 18);
    if (o.names && name) { x.fillStyle = '#5a2a1c'; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, name, 'caveat', 26, c.w); x.fillText(name, 0, t + c.h + 26); }
  }
  x.save();
  if (o.mode !== 'sheet') { x.shadowColor = 'rgba(20,8,12,.4)'; x.shadowBlur = 10 * k; x.shadowOffsetY = 4 * k; }
  x.imageSmoothingQuality = 'high'; x.drawImage(cv, l, t, c.w, c.h); x.restore();
}
/** What lies over the stamps: clear stock book strips, or the holes between mint stamps. */
export function collectionTop(x: Ctx, o: CollectionDoc, L: CollectionLayout) {
  if (o.mode === 'stock') for (let r = 0; r < L.rows; r++) {
    const y = L.top + r * (L.ch + L.gap) + L.ch * 0.74;
    x.fillStyle = 'rgba(255,255,255,.17)'; x.fillRect(26, y, 948, L.ch * 0.3 + 6); x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(26, y, 948, 2);
  }
  const first = L.cells[0];
  if (o.mode === 'sheet' && first) {
    const x0 = first.x - first.w / 2, y0 = L.top, y1 = y0 + L.rows * L.ch, d = Math.min(L.cw, L.ch) / 20;
    const dot = (a: number, b: number) => { x.beginPath(); x.arc(a, b, d * 0.24, 0, 7); x.fill(); };
    x.fillStyle = 'rgba(38,34,43,.62)';
    for (let c = 0; c <= L.cols; c++) for (let y = y0; y < y1; y += d) dot(x0 + c * L.cw, y);
    for (let r = 0; r <= L.rows; r++) for (let a = 14; a < 992; a += d) dot(a, y0 + r * L.ch);
  }
}

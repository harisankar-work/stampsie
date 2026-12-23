import { context, make } from './canvas';
import { rng } from './draw';

type Ctx = CanvasRenderingContext2D;
const W = 1000;

/** Smooth random hills between about -0.7 and 0.7. The same seed gives the same hills at every size. */
function hills(seed: number) {
  const r = rng(seed), order = Array.from({ length: 256 }, (_, i) => i), gx = new Float32Array(256), gy = new Float32Array(256);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = order[i]!; order[i] = order[j]!; order[j] = t; }
  for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const p = new Uint8Array(512); for (let i = 0; i < 512; i++) p[i] = order[i & 255]!;
  return (x: number, y: number) => {
    const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = X & 255, b = Y & 255;
    const at = (i: number, j: number) => { const k = p[p[a + i]! + ((b + j) & 255)]!; return gx[k]! * (u - i) + gy[k]! * (v - j); };
    const s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10);
    const top = at(0, 0) + s * (at(1, 0) - at(0, 0)), low = at(0, 1) + s * (at(1, 1) - at(0, 1));
    return top + t * (low - top);
  };
}

/** Flat, tilted faces that meet at straight creases: random heights at the corners of a grid of triangles. */
function faces(seed: number) {
  const r = rng(seed), v = Float32Array.from({ length: 4096 }, () => r() - 0.5), at = (i: number, j: number) => v[((i * 37 + j * 113) ^ (j * 7)) & 4095]!;
  return (x: number, y: number) => {
    const k = (x + y) * 0.366, X = Math.floor(x + k), Y = Math.floor(y + k), u = x + k - X, w = y + k - Y, a = at(X, Y), d = at(X + 1, Y + 1);
    return u > w ? a + (at(X + 1, Y) - a) * (u - w) + (d - a) * w : a + (at(X, Y + 1) - a) * (w - u) + (d - a) * u;
  };
}

const kept = new Map<string, HTMLCanvasElement>();
/** Light falling on crumpled paper: soft swells, with sharp creases that come and go. Both sides of a crease slope away, so one is lit and the other is dark. */
function folds(H: number, w: number): HTMLCanvasElement {
  const key = `${w}x${Math.round(H)}`, old = kept.get(key);
  if (old) return old;
  const h = Math.round((w * H) / W), c = make(w, h), x = context(c), im = x.createImageData(w, h), n = hills(23), m = hills(57), big = faces(5), mid = faces(12), small = faces(29), grain = rng(3), step = W / w;
  const crease = (v: number, sharp: number, where: number) => { const e = 1 - Math.abs(v) * sharp; return e > 0 && where > 0 ? e * e * Math.min(1, where * 3.2) : 0; };
  const height = (px: number, py: number) => {
    const a = px / W, b = py / W, u = a + 0.05 * m(a * 2.6 + 11, b * 2.6) + 0.012 * m(a * 15, b * 15), v = b + 0.05 * m(a * 2.6, b * 2.6 + 31) + 0.012 * m(a * 15 + 9, b * 15 + 50);
    return 46 * n(a * 2.6, b * 3.4) + 30 * big(u * 4 + v * 1.4, v * 5 - u) + 15 * mid(u * 8.5 - v * 5, v * 9.5 + u * 4) + 5 * n(u * 19, v * 22 + 40)
      + 25 * crease(mid(u * 3 + v * 1.2 + 9, v * 5.4 - u * 1.8), 6, m(a * 3.4, b * 3.4) + 0.08) - 19 * crease(small(u * 4.4 - v * 2 + 70, v * 6 + u * 2), 5, m(a * 4 + 30, b * 4) + 0.04)
      + 9 * crease(big(u * 10 + v * 4, v * 13 - u * 3 + 80), 4.2, m(a * 5 + 60, b * 5)) - 5 * crease(small(u * 24 - v * 8, v * 27 + u * 8), 3.2, m(a * 6, b * 6 + 90) + 0.05);
  };
  let above = new Float32Array(w + 1);
  for (let i = 0; i <= w; i++) above[i] = height(i * step, 0);
  for (let j = 0; j < h; j++) {
    const row = new Float32Array(w + 1);
    for (let i = 0; i <= w; i++) row[i] = height(i * step, (j + 1) * step);
    for (let i = 0; i < w; i++) {
      const light = (0.5 * (above[i + 1]! - above[i]!) + 0.87 * (row[i]! - above[i]!)) / step, s = Math.tanh(light * 1.15) + (grain() - 0.5) * 0.34, k = (j * w + i) * 4;
      const [r, g, b, a] = s > 0 ? [255, 247, 237, s * 165] : [96, 70, 52, -s * 100];
      im.data[k] = r!; im.data[k + 1] = g!; im.data[k + 2] = b!; im.data[k + 3] = a!;
    }
    above = row;
  }
  x.putImageData(im, 0, 0);
  // The page and its small card, at one or two shapes. The large one made for a file is not kept.
  if (w <= 700) { if (kept.size > 5) kept.delete(kept.keys().next().value!); kept.set(key, c); }
  return c;
}

function crumpled(x: Ctx, H: number) {
  const r = rng(31), t = x.getTransform(), k = Math.hypot(t.a, t.b);
  x.save(); x.imageSmoothingQuality = 'high'; x.drawImage(folds(H, k < 0.25 ? 200 : k < 1.6 ? 700 : 1600), 0, 0, W, H);
  for (let i = 0; i < H * 2.6; i++) {
    const dark = r() < 0.55;
    x.fillStyle = dark ? 'rgba(110,74,42,.17)' : 'rgba(255,250,240,.3)';
    x.save(); x.translate(r() * W, r() * H); x.rotate(r() * 6); x.fillRect(0, 0, 2 + r() * 8, 1.1); x.restore();
  }
  for (let i = 0; i < 38; i++) {
    x.fillStyle = ['rgba(70,45,30,.6)', 'rgba(255,255,255,.75)', 'rgba(80,120,150,.5)'][Math.floor(r() * 3)]!;
    x.beginPath(); x.ellipse(r() * W, r() * H, 1 + r() * 2.2, 1 + r() * 1.4, r() * 3, 0, 7); x.fill();
  }
  x.restore();
}

/** A sheet with a ragged edge. The paper's pale inside shows along the tear. */
function tornSheet(x: Ctx, seed: number, points: [number, number][], colour: string, inside?: () => void) {
  const edge = (depth: number) => {
    const r = rng(seed), path = new Path2D();
    points.forEach(([a, b], i) => {
      const [c, d] = points[(i + 1) % points.length]!, L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L / 9)), nx = -(d - b) / L, ny = (c - a) / L;
      let drift = 0;
      for (let q = 0; q < n; q++) {
        drift = drift * 0.86 + (r() - 0.5) * 7;
        const off = drift + (r() - 0.5) * 4 + depth * (0.35 + r()), px = a + ((c - a) * q) / n + nx * off, py = b + ((d - b) * q) / n + ny * off;
        if (i || q) path.lineTo(px, py); else path.moveTo(px, py);
      }
    });
    path.closePath(); return path;
  };
  const t = x.getTransform(), k = Math.hypot(t.a, t.b), outer = edge(0), inner = edge(9);
  x.save(); x.shadowColor = 'rgba(30,20,20,.35)'; x.shadowBlur = 14 * k; x.shadowOffsetY = 5 * k; x.fillStyle = '#fffdf8'; x.fill(outer); x.restore();
  x.save(); x.clip(inner); x.fillStyle = colour; x.fillRect(-W, -W, W * 4, W * 5); inside?.(); x.restore();
}

function torn(x: Ctx, H: number) {
  const line = (a: number, b: number, c: number, d: number) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
  tornSheet(x, 4, [[-40, H * 0.52], [420, H * 0.6], [380, H + 40], [-40, H + 40]], '#e8b44c');
  tornSheet(x, 9, [[600, -40], [W + 40, -40], [W + 40, H * 0.42], [690, H * 0.36]], '#d9e8ea', () => {
    x.strokeStyle = '#a9c8cf'; x.lineWidth = 1.2; for (let a = 0; a < W; a += 24) { line(a, 0, a, H); line(0, a, W, a); }
  });
  tornSheet(x, 15, [[46, 30], [W - 58, 44], [W - 36, H - 20], [58, H - 16]], '#f8f1e3');
}

function cork(x: Ctx, H: number) {
  const r = rng(17), shades = ['rgba(122,74,34,.42)', 'rgba(236,196,140,.5)', 'rgba(160,104,54,.4)', 'rgba(84,48,22,.3)'];
  for (let i = 0; i < H * 3.4; i++) {
    x.fillStyle = shades[Math.floor(r() * 4)]!; const s = 1.5 + r() * r() * 8;
    x.beginPath(); x.ellipse(r() * W, r() * H, s, s * (0.4 + r() * 0.5), r() * 3, 0, 7); x.fill();
  }
  const b = 24, bars: [number, number, number, number][] = [[0, 0, W, b], [0, H - b, W, b], [0, 0, b, H], [W - b, 0, b, H]];
  x.fillStyle = 'rgba(50,25,8,.28)'; x.fillRect(b, b, W - 2 * b, 7); x.fillRect(b, b, 7, H - 2 * b);
  for (const [a, c, w, h] of bars) { x.fillStyle = '#7b4a26'; x.fillRect(a, c, w, h); x.fillStyle = 'rgba(255,220,170,.22)'; x.fillRect(a, c, w > h ? w : 5, w > h ? 5 : h); }
}

function picnic(x: Ctx, H: number) {
  const s = 50; x.fillStyle = 'rgba(214,72,72,.2)';
  for (let a = 0; a < W; a += s * 2) x.fillRect(a, 0, s, H);
  for (let a = 0; a < H; a += s * 2) x.fillRect(0, a, W, s);
  x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 1; x.beginPath();
  for (let a = 0; a < W; a += 5) { x.moveTo(a, 0); x.lineTo(a, H); }
  for (let a = 0; a < H; a += 5) { x.moveTo(0, a); x.lineTo(W, a); }
  x.stroke();
}

function music(x: Ctx, H: number) {
  const r = rng(8), gap = 12, n = Math.max(3, Math.round((H - 150) / 138)), pitch = (H - 150) / n;
  x.strokeStyle = 'rgba(92,70,50,.42)'; x.fillStyle = 'rgba(92,70,50,.4)'; x.lineWidth = 1.5;
  const line = (a: number, b: number, c: number, d: number, w = 1.5) => { x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
  for (let i = 0; i < n; i++) {
    const y = 150 + i * pitch;
    for (let l = 0; l < 5; l++) line(56, y + l * gap, W - 56, y + l * gap);
    for (let b = 0; b <= 4; b++) line(56 + b * 222, y, 56 + b * 222, y + 4 * gap, b === 4 ? 5 : 1.5);
    for (let b = 0; b < 4; b++) for (let q = 0; q < 4; q++) {
      const a = 92 + b * 222 + q * 48, at = Math.floor(r() * 8), c = y + at * gap * 0.5, up = at > 3, open = r() < 0.2;
      x.beginPath(); x.ellipse(a, c, 8, 5.6, -0.35, 0, 7); x.lineWidth = 2; if (open) x.stroke(); else x.fill();
      line(a + (up ? 7.4 : -7.4), c, a + (up ? 7.4 : -7.4), c + (up ? -40 : 40), 2);
    }
  }
}

function map(x: Ctx, H: number) {
  const n = hills(77), s = 10, at = (a: number, b: number) => n(a / 330, b / 330) + 0.3 * n(a / 140 + 9, b / 140);
  type Dot = [number, number];
  /** The four corners of a square, with their heights. */
  const square = (a: number, b: number) => ([[a, b], [a + s, b], [a + s, b + s], [a, b + s]] as Dot[]).map((d) => ({ d, v: at(...d) }));
  const squares: ReturnType<typeof square>[] = [];
  for (let a = 0; a < W; a += s) for (let b = 0; b < H; b += s) squares.push(square(a, b));
  /** Where a height crosses each side, and the low part of the square. */
  const slice = (q: (typeof squares)[number], v: number) => {
    const hit: Dot[] = [], low: Dot[] = [];
    q.forEach((p, i) => {
      const o = q[(i + 1) % 4]!; if (p.v < v) low.push(p.d);
      if (p.v < v !== o.v < v) { const f = (v - p.v) / (o.v - p.v), d: Dot = [p.d[0] + (o.d[0] - p.d[0]) * f, p.d[1] + (o.d[1] - p.d[1]) * f]; hit.push(d); low.push(d); }
    });
    return { hit, low };
  };
  x.fillStyle = 'rgba(133,178,120,.32)'; x.beginPath();
  for (const q of squares) slice(q, -0.12).low.forEach((d, i) => (i ? x.lineTo(...d) : x.moveTo(...d)));
  x.fill();
  x.strokeStyle = 'rgba(96,120,140,.25)'; x.lineWidth = 1.4; x.beginPath();
  for (let a = 200; a < W; a += 200) { x.moveTo(a, 0); x.lineTo(a, H); }
  for (let a = 200; a < H; a += 200) { x.moveTo(0, a); x.lineTo(W, a); }
  x.stroke();
  // Lines of equal height, found one small square at a time.
  for (let l = -8; l <= 8; l++) {
    const v = l * 0.075 + 0.01; x.strokeStyle = 'rgba(166,112,62,.55)'; x.lineWidth = l % 4 ? 1.3 : 2.6; x.beginPath();
    for (const q of squares) { const { hit } = slice(q, v); for (let i = 0; i + 1 < hit.length; i += 2) { x.moveTo(...hit[i]!); x.lineTo(...hit[i + 1]!); } }
    x.stroke();
  }
  x.lineCap = 'round'; x.strokeStyle = '#86bcd6'; x.lineWidth = 11; x.beginPath(); x.moveTo(-20, H * 0.3); x.bezierCurveTo(W * 0.35, H * 0.18, W * 0.3, H * 0.75, W * 0.62, H * 0.7); x.bezierCurveTo(W * 0.85, H * 0.66, W * 0.8, H * 0.92, W + 20, H * 0.9); x.stroke();
  x.strokeStyle = '#c4402f'; x.lineWidth = 5; x.setLineDash([16, 14]); x.beginPath(); x.moveTo(90, H * 0.92); x.bezierCurveTo(W * 0.3, H * 0.6, W * 0.55, H * 0.6, W * 0.6, H * 0.36); x.quadraticCurveTo(W * 0.66, H * 0.18, W * 0.9, H * 0.2); x.stroke(); x.setLineDash([]);
  x.lineCap = 'butt';
}

export const TEXTURES = { crumple: crumpled, torn, cork, picnic, music, map };

import { lch, toLab } from './colour';
import { rgb, rng } from './draw';

/**
 * Turns a picture into a crooked cartoon: flat shapes and thin pen lines, worked out from the pixels on the device.
 * The result is a list of shapes, not pixels, so it is equally sharp on the screen and in a 4K file.
 */
export type DoodleColours = 'pop' | 'true' | 'ink';
export interface DoodleOptions { colours: DoodleColours; /** 0 simple, 1 normal, 2 fine */ detail: number; /** 0 to 2 */ wobble: number; marks: boolean; seed: number }
/** What the pen network drew: how dark the ink is, from 0 to 255, at each point. */
export interface Drawn { ink: Uint8Array; width: number; height: number }
/** Points are x, y, x, y and so on, in a box 1000 wide and `height` high. */
export interface Doodle { height: number; fills: { c: string; loops: number[][] }[]; lines: { p: number[]; w: number; c?: string }[]; blobs: number[][] }

/** How many pixels are read for a picture of this shape. Every shape gets about as many. */
export const rasterFor = (ratio: number) => { const width = Math.round(Math.sqrt(240_000 * ratio)); return { width, height: Math.round(width / ratio) }; };
export const CREAM = '#fbf4e2', BLACK = '#1b191e';
const POP = [CREAM, BLACK, '#f8d824', '#ee4a33', '#2850c4', '#3d9a4c', '#e98fa6', '#8fcdea', '#f28f2e', '#7c4a30', '#f3c9a5', '#c98a5e', '#1f3f57', '#b9d66b', '#b7a6dc'];
type Lab = [number, number, number];
const lab = (r: number, g: number, b: number): Lab => toLab(r, g, b);
const far = (a: Lab, b: Lab) => (a[0] - b[0]) ** 2 + 2 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

function blur(a: Float32Array, W: number, H: number, s: number): Float32Array {
  const r = Math.ceil(s * 2.5), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))), sum = k.reduce((p, q) => p + q, 0);
  const pass = (from: Float32Array, w: number, h: number, step: number, line: number) => {
    const to = new Float32Array(from.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) v += from[y * line + Math.min(w - 1, Math.max(0, x + i)) * step]! * k[i + r]!; to[y * line + x * step] = v / sum; }
    return to;
  };
  return pass(pass(a, W, H, 1, W), H, W, W, 1);
}
/** A wide blur, worked out on a quarter-size copy, because nothing fine is left in it. */
function haze(a: Float32Array, W: number, H: number, s: number): Float32Array {
  const w = W / 4, h = H / 4, small = new Float32Array(w * h), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) small[(y >> 2) * w + (x >> 2)]! += a[y * W + x]! / 16;
  const b = blur(small, w, h, s / 4);
  for (let y = 0; y < H; y++) { const v = Math.min(h - 1, Math.max(0, (y - 1.5) / 4)), j = Math.min(h - 2, Math.floor(v)), t = v - j; for (let x = 0; x < W; x++) { const u = Math.min(w - 1, Math.max(0, (x - 1.5) / 4)), i = Math.min(w - 2, Math.floor(u)), k = u - i, p = j * w + i; out[y * W + x] = (b[p]! * (1 - k) + b[p + 1]! * k) * (1 - t) + (b[p + w]! * (1 - k) + b[p + w + 1]! * k) * t; } }
  return out;
}
/** Kuwahara filter: every pixel takes the mean of its calmest corner, which flattens areas and keeps their edges. */
function flatten(ch: Float32Array[], W: number, H: number, r: number): Float32Array[] {
  const S = W + 1, sums = [...ch, ...ch.map((c) => c.map((v) => v * v))].map((c) => { const t = new Float64Array(S * (H + 1)); for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += c[y * W + x]!; t[(y + 1) * S + x + 1] = t[y * S + x + 1]! + row; } } return t; });
  const [s0, s1, s2, s3, s4, s5] = sums as [Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array], out = ch.map(() => new Float32Array(W * H)), [o0, o1, o2] = out as [Float32Array, Float32Array, Float32Array];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let best = Infinity;
    for (let q = 0; q < 4; q++) {
      const x0 = Math.max(0, q & 1 ? x : x - r), x1 = Math.min(W, (q & 1 ? x + r : x) + 1), y0 = Math.max(0, q & 2 ? y : y - r), y1 = Math.min(H, (q & 2 ? y + r : y) + 1), n = (x1 - x0) * (y1 - y0);
      const a = y1 * S + x1, b = y0 * S + x1, c = y1 * S + x0, d = y0 * S + x0;
      const p = (s0[a]! - s0[b]! - s0[c]! + s0[d]!) / n, u = (s1[a]! - s1[b]! - s1[c]! + s1[d]!) / n, w = (s2[a]! - s2[b]! - s2[c]! + s2[d]!) / n;
      const v = (s3[a]! - s3[b]! - s3[c]! + s3[d]!) / n - p * p + 2 * ((s4[a]! - s4[b]! - s4[c]! + s4[d]! + s5[a]! - s5[b]! - s5[c]! + s5[d]!) / n - u * u - w * w);
      if (v < best) { best = v; o0[y * W + x] = p; o1[y * W + x] = u; o2[y * W + x] = w; }
    }
  }
  return out;
}
/** Sorts the pixels into a few colours. */
function sort(ch: Float32Array[], n: number, r: () => number, shade = 1): Uint8Array {
  const N = ch[0]!.length, px: Lab[] = []; for (let i = 0; i < N; i += 13) px.push([ch[0]![i]! * shade, ch[1]![i]!, ch[2]![i]!]);
  let mid: Lab[] = [px[Math.floor(r() * px.length)]!];
  while (mid.length < n) { const d = px.map((p) => Math.min(...mid.map((m) => far(p, m)))); let t = r() * d.reduce((a, b) => a + b, 0), i = 0; while (i < d.length - 1 && (t -= d[i]!) > 0) i++; mid.push(px[i]!); }
  const near = (p: Lab) => { let b = 0, bd = Infinity; for (let i = 0; i < mid.length; i++) { const m = mid[i]!, x = p[0] - m[0], y = p[1] - m[1], z = p[2] - m[2], d = x * x + 2 * (y * y + z * z); if (d < bd) { bd = d; b = i; } } return b; };
  for (let k = 0; k < 9; k++) { const s = mid.map(() => [0, 0, 0, 0]); for (const p of px) { const t = s[near(p)]!; t[0]! += p[0]; t[1]! += p[1]; t[2]! += p[2]; t[3]!++; } mid = s.map((t, i) => (t[3] ? [t[0]! / t[3]!, t[1]! / t[3]!, t[2]! / t[3]!] : mid[i]!)); }
  const out = new Uint8Array(N); for (let i = 0; i < N; i++) out[i] = near([ch[0]![i]! * shade, ch[1]![i]!, ch[2]![i]!]);
  return out;
}
/** Each pixel takes the commonest colour around it, so ragged edges become clean. */
export function vote(l: Uint8Array, W: number, H: number, r: number): Uint8Array {
  const n = l.reduce((a, b) => Math.max(a, b), 0) + 1, out = new Uint8Array(l.length), c = new Uint16Array(n);
  for (let y = 0; y < H; y++) {
    c.fill(0);
    const col = (x: number, by: number) => { if (x >= 0 && x < W) for (let j = Math.max(0, y - r); j <= Math.min(H - 1, y + r); j++) c[l[j * W + x]!]! += by; };
    for (let x = -r; x < r; x++) col(x, 1);
    for (let x = 0; x < W; x++) { col(x + r, 1); let b = l[y * W + x]!; for (let i = 0; i < n; i++) if (c[i]! > c[b]!) b = i; out[y * W + x] = b; col(x - r, -1); }
  }
  return out;
}

interface Area { n: number; sum: Lab; next: Map<number, [number, number]> }
/** Finds the separate shapes, joins those with no real edge between them (a sky that slowly darkens), and gives crumbs to a neighbour. */
function shapes(l: Uint8Array, ch: Float32Array[], W: number, H: number, crumb: number, soft: number, ink?: Float32Array) {
  const id = new Int32Array(l.length).fill(-1), areas: Area[] = [], stack: number[] = [], [L, A, B] = ch as [Float32Array, Float32Array, Float32Array];
  for (let s = 0; s < l.length; s++) {
    if (id[s]! >= 0) continue;
    const me = areas.length, a: Area = { n: 0, sum: [0, 0, 0], next: new Map() }; areas.push(a); id[s] = me; stack.push(s);
    while (stack.length) {
      const p = stack.pop()!, x = p % W; a.n++; a.sum[0] += L[p]!; a.sum[1] += A[p]!; a.sum[2] += B[p]!;
      for (const q of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < l.length && id[q]! < 0 && l[q] === l[s]) { id[q] = me; stack.push(q); }
    }
  }
  const touch = (a: number, b: number, edge: number, len = 1) => { for (const [p, q] of [[a, b], [b, a]] as const) { const t = areas[p]!.next.get(q); if (t) { t[0] += len; t[1] += edge; } else areas[p]!.next.set(q, [len, edge]); } };
  // Where the pen drew nothing, a step in brightness is mostly a shadow, so it counts for little.
  const step = (p: number, q: number) => ink ? (0.3 + 2.2 * Math.max(ink[p]!, ink[q]!, ink[(p + q) >> 1]!)) * Math.sqrt(0.5 * (L[p]! - L[q]!) ** 2 + 4 * ((A[p]! - A[q]!) ** 2 + (B[p]! - B[q]!) ** 2)) : Math.sqrt((L[p]! - L[q]!) ** 2 + 2 * ((A[p]! - A[q]!) ** 2 + (B[p]! - B[q]!) ** 2));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (x < W - 1 && id[p] !== id[p + 1]) touch(id[p]!, id[p + 1]!, step(p - Math.min(3, x), p + 1 + Math.min(3, W - 2 - x)));
    if (y < H - 1 && id[p] !== id[p + W]) touch(id[p]!, id[p + W]!, step(p - Math.min(3, y) * W, p + W + Math.min(3, H - 2 - y) * W));
  }
  const up = areas.map((_, i) => i), root = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]!]!; i = up[i]!; } return i; };
  const mean = (a: Area): Lab => [a.sum[0] / a.n, a.sum[1] / a.n, a.sum[2] / a.n];
  const join = (a: number, b: number) => {   // b goes into a
    const x = areas[a]!, y = areas[b]!; up[b] = a; x.n += y.n; for (let i = 0; i < 3; i++) x.sum[i]! += y.sum[i]!;
    x.next.delete(b); for (const [k, [n, e]] of y.next) { areas[k]!.next.delete(b); if (k !== a) touch(a, k, e, n); }
    y.next.clear();
  };
  const crumbs = (least: number) => {
    for (const i of areas.map((_, i) => i).sort((a, b) => areas[a]!.n - areas[b]!.n)) {
      if (up[i] !== i || areas[i]!.n >= least || !areas[i]!.next.size) continue;
      let best = -1, bd = Infinity; const m = mean(areas[i]!);
      for (const [k, [n]] of areas[i]!.next) { const d = (far(m, mean(areas[k]!)) + 0.002) / Math.sqrt(n); if (d < bd) { bd = d; best = k; } }
      if (areas[best]!.n >= areas[i]!.n) join(best, i); else join(i, best);
    }
  };
  crumbs(crumb / 6);
  // A soft edge joins freely only while both sides look alike; a white wall under a grey sky stays a wall.
  const melts = (e: number, a: Area, b: Area) => { if (ink) { const x = mean(a), y = mean(b), dark = Math.min(x[0], y[0]) < 0.3 && Math.abs(x[0] - y[0]) > 0.2; return !dark && e < soft && 0.35 * (x[0] - y[0]) ** 2 + 4 * ((x[1] - y[1]) ** 2 + (x[2] - y[2]) ** 2) < 0.02; } const d = far(mean(a), mean(b)); return e < soft && d < (e < soft * 0.45 ? 0.05 : 0.005); };
  for (let again = true; again;) {
    again = false;
    const pairs: [number, number, number][] = [];
    areas.forEach((a, i) => { if (up[i] === i) for (const [k, [n, e]] of a.next) if (i < k && melts(e / n, a, areas[k]!)) pairs.push([e / n, i, k]); });
    for (const [, i, k] of pairs.sort((p, q) => p[0] - q[0])) { const a = root(i), b = root(k), t = areas[a]!.next.get(b); if (a !== b && t && melts(t[1] / t[0], areas[a]!, areas[b]!)) { join(areas[a]!.n > areas[b]!.n ? a : b, areas[a]!.n > areas[b]!.n ? b : a); again = true; } }
  }
  for (let i = 0; i < 3; i++) crumbs(crumb);
  const left = areas.map((_, i) => i).filter((i) => up[i] === i), name = new Map(left.map((v, i) => [v, i]));
  for (let p = 0; p < id.length; p++) id[p] = name.get(root(id[p]!))!;
  return { id, areas: left.map((i) => ({ n: areas[i]!.n, next: new Map([...areas[i]!.next].map(([k, v]) => [name.get(k)!, v])) })) };
}

interface Loop { x: number[]; y: number[]; other: number[]; of: number }
/** Walks round every shape with the shape on the right hand side. `other` is what lies across each step. */
function trace(id: ArrayLike<number>, W: number, H: number, wanted?: number): Loop[] {
  const seen = new Uint8Array(W * H), out: Loop[] = [], at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : id[y * W + x]!);
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], RX = [0, -1, -1, 0], RY = [0, 0, -1, -1], LX = [0, 0, -1, -1], LY = [-1, 0, 0, -1];
  for (let s = 0; s < W * H; s++) {
    const r = id[s]!, sx = s % W, sy = (s - sx) / W;
    if (seen[s] || (wanted !== undefined && r !== wanted) || at(sx, sy - 1) === r) continue;
    const loop: Loop = { x: [], y: [], other: [], of: r }; let x = sx, y = sy, d = 0;
    do {
      if (!d) seen[y * W + x] = 1;
      loop.x.push(x); loop.y.push(y); loop.other.push(at(x + LX[d]!, y + LY[d]!));
      x += DX[d]!; y += DY[d]!;
      if (at(x + RX[d]!, y + RY[d]!) !== r) d = (d + 1) % 4; else if (at(x + LX[d]!, y + LY[d]!) === r) d = (d + 3) % 4;
    } while (x !== sx || y !== sy || d);
    out.push(loop);
  }
  return out;
}
/** Takes the stairs out of a loop. Points on the edge of the picture stay there. */
function smooth(l: Loop, W: number, H: number, times: number) {
  const n = l.x.length, fixed = l.x.map((x, i) => (x === 0 || x === W ? 1 : 0) | (l.y[i] === 0 || l.y[i] === H ? 2 : 0));
  for (let t = 0; t < times; t++) for (const [a, bit] of [[l.x, 1], [l.y, 2]] as const) {
    const b = a.slice(); for (let i = 0; i < n; i++) if (!(fixed[i]! & bit)) a[i] = (b[(i - 2 + n) % n]! + 4 * b[(i - 1 + n) % n]! + 6 * b[i]! + 4 * b[(i + 1) % n]! + b[(i + 2) % n]!) / 16;
  }
  return l;
}
function noise(r: () => number, W: number, H: number, cell: number) {
  const w = Math.ceil(W / cell) + 3, g = Array.from({ length: w * (Math.ceil(H / cell) + 3) }, () => r() * 2 - 1), e = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const u = Math.min(W, Math.max(0, x)) / cell, v = Math.min(H, Math.max(0, y)) / cell, i = Math.floor(u), j = Math.floor(v), a = e(u - i), b = e(v - j), p = j * w + i;
    return (g[p]! * (1 - a) + g[p + 1]! * a) * (1 - b) + (g[p + w]! * (1 - a) + g[p + w + 1]! * a) * b;
  };
}

/** The colours of a printed comic: the photo's own colours, made flat, warm and strong. */
function comic([L, A, B]: Lab, dim: number): string {
  const C = Math.hypot(A, B), h = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  if (dim < 0.36 - C * 1.6) return '#232126';
  if (h > 190 && h < 290 && C > 0.012 && L > 0.45) return lch(Math.min(0.88, 0.2 + 0.75 * L), Math.min(0.19, 0.05 + C * 1.5), h * 0.5 + 126);
  if (L > 0.66 && C < (h > 35 && h < 75 ? 0.036 : 0.05)) return '#f5ecd6';
  if (C < 0.022) return lch(0.2 + 0.85 * Math.round(L * 7) / 7, 0.012, 70);
  if (h > 78 && h < 112 && C > 0.11 && L > 0.55) return lch(0.87, 0.175, 95);
  // Skin and wood become the same friendly orange, light or deep as in the photo.
  if (h > 25 && h < 95 && C < 0.16) return L > 0.84 ? lch(0.91, 0.07, 85) : lch(0.38 + 0.5 * L, Math.min(0.15, 0.055 + C * 1.1), h * 0.4 + 36);
  return lch(Math.min(0.88, 0.22 + 0.76 * (Math.round(L * 9) / 9)), Math.min(0.215, Math.max(0.085, 0.03 + C * 1.45)), h);
}

/** Without `drawn` the lines are traced from the photo, which is plainer. */
export function doodle(px: Uint8ClampedArray, { width: W, height: H }: { width: number; height: number }, o: DoodleOptions, drawn?: Drawn): Doodle {
  const N = W * H, U = 1000 / W, thick = U * 0.6, r = rng(o.seed * 7919 + 17), raw = [0, 1, 2].map(() => new Float32Array(N));
  for (let i = 0; i < N; i++) { const v = lab(px[i * 4]!, px[i * 4 + 1]!, px[i * 4 + 2]!); for (let c = 0; c < 3; c++) raw[c]![i] = v[c]!; }
  // Dark and flat pictures are opened up first, or half of them would turn black.
  const some = Array.from({ length: Math.floor(N / 9) }, (_, i) => raw[0]![i * 9]!).sort((a, b) => a - b), lo = some[Math.floor(some.length * 0.02)]!, span = Math.max(0.12, some[Math.floor(some.length * 0.98)]! - lo), mid = Math.min(0.95, Math.max(0.05, (some[some.length >> 1]! - lo) / span)), power = Math.min(1.15, Math.max(0.6, Math.log(0.55) / Math.log(mid)));
  for (let i = 0; i < N; i++) raw[0]![i] = 0.1 + 0.88 * Math.min(1, Math.max(0, (raw[0]![i]! - lo) / span)) ** power;
  let ink: Float32Array | undefined;
  if (drawn) { const d = new Float32Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[y * W + x] = drawn.ink[Math.floor(((y + 0.5) * drawn.height) / H) * drawn.width + Math.floor(((x + 0.5) * drawn.width) / W)]! / 255; ink = blur(d, W, H, 1); }
  const n = [7, 10, 14][o.detail]! + (ink ? 4 : 0), flat = flatten(flatten(raw, W, H, [6, 5, 3][o.detail]!), W, H, 3);
  let l = sort(flat, n, r, ink ? 0.6 : 1); l = vote(vote(l, W, H, 3), W, H, 2);
  const { id, areas } = shapes(l, flat, W, H, (ink ? [600, 230, 110] : [750, 380, 150])[o.detail]!, (ink ? [0.075, 0.055, 0.04] : [0.085, 0.065, 0.05])[o.detail]!, ink);

  // ---------- colours ----------
  const sum = areas.map((): Lab => [0, 0, 0]); for (let i = 0; i < N; i++) { const s = sum[id[i]!]!; s[0] += raw[0]![i]!; s[1] += raw[1]![i]!; s[2] += raw[2]![i]!; }
  const mean = sum.map((s, i): Lab => [s[0] / areas[i]!.n, s[1] / areas[i]!.n, s[2] / areas[i]!.n]);
  // The lit part of a shape says more about its colour than its shadow does.
  const lit = sum.map((): Lab => [0, 0, 0]), much = new Float32Array(areas.length); for (let i = 0; i < N; i++) { const k = id[i]!, s = lit[k]!, w = raw[0]![i]! ** 1.6 + 1e-6; s[0] += raw[0]![i]! * w; s[1] += raw[1]![i]! * w; s[2] += raw[2]![i]! * w; much[k]! += w; }
  lit.forEach((s, i) => { for (let c = 0; c < 3; c++) s[c]! /= much[i]!; });
  let ha = 0, hb = 0; for (let i = 0; i < N; i += 7) { const c = Math.hypot(raw[1]![i]!, raw[2]![i]!); ha += raw[1]![i]! * c; hb += raw[2]![i]! * c; }
  const hue = Math.hypot(ha, hb) / N > 1e-5 ? ((Math.atan2(hb, ha) * 180) / Math.PI + 360) % 360 : 28;
  const inks = o.colours === 'ink' ? [CREAM, BLACK, lch(0.64, 0.2, hue), lch(0.86, 0.075, hue)] : POP, tones = inks.map((c) => lab(...rgb(c))), paint: string[] = [], took: number[] = [];
  for (const i of areas.map((_, i) => i).sort((a, b) => areas[b]!.n - areas[a]!.n)) {
    const [L, A, B] = mean[i]!, C = Math.hypot(A, B), h = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
    if (ink && o.colours === 'pop') { paint[i] = comic(lit[i]!, mean[i]![0]); continue; }
    if (o.colours === 'true') { paint[i] = lch(Math.min(0.96, Math.round(L * 11) / 11), Math.min(0.24, C * 1.5), h); continue; }
    const boost = o.colours === 'ink' ? 1 : 1.7, near = areas[i]!.next, all = [...near.values()].reduce((s, [k]) => s + k, 1); let best = 0, bd = Infinity;
    tones.forEach((t, k) => {
      // Earth and skin colours are kept for things that really have them.
      const plain = o.colours === 'pop' && (k === 9 || k === 10 || k === 11) ? (C < 0.035 ? 0.05 : 0.008) : 0;
      let d = o.colours === 'ink' ? (L - t[0]) ** 2 * 1.4 + (C > 0.05 ? 0.4 : 0.05) * ((A - t[1]) ** 2 + (B - t[2]) ** 2) : (L - t[0]) ** 2 * 0.75 + 2 * ((A * boost - t[1]) ** 2 + (B * boost - t[2]) ** 2);
      // Neighbours that differ in the picture should not end up the same colour here.
      for (const [q, [len]] of near) if (took[q] === k) d += (0.06 * len) / all;
      // A clear colour may turn stronger, but hair does not turn green.
      const c = Math.hypot(t[1], t[2]); if (o.colours === 'pop' && C > 0.035 && c > 0.05) d += 0.05 * (1 - (A * t[1] + B * t[2]) / (C * c));
      d += plain;
      if (d < bd) { bd = d; best = k; }
    });
    took[i] = best; paint[i] = inks[best]!;
  }

  // ---------- hand ----------
  const amp = [0.55, 1.15, 2][o.wobble]!, big = [noise(r, W, H, 95), noise(r, W, H, 95)], little = [noise(r, W, H, 21), noise(r, W, H, 21)], out = (v: number) => Math.round(v * U * 10) / 10;
  const bend = (x: number, y: number): [number, number] => [x + amp * (6 * big[0]!(x, y) + 1.7 * little[0]!(x, y)), y + amp * (6 * big[1]!(x, y) + 1.7 * little[1]!(x, y))];
  const loops = trace(id, W, H).map((t) => smooth(t, W, H, 5)), fills: Doodle['fills'] = [], lines: Doodle['lines'] = [];
  const slip = areas.map(() => { const s = r() < 0.3 ? 3.2 : 1.1; return [(r() - 0.5) * 2 * s + 0.8, (r() - 0.5) * 2 * s - 0.6] as const; });
  for (const i of areas.map((_, i) => i).sort((a, b) => areas[b]!.n - areas[a]!.n)) fills.push({ c: paint[i]!, loops: [] });
  const place = new Map(areas.map((_, i) => i).sort((a, b) => areas[b]!.n - areas[a]!.n).map((v, k) => [v, k]));
  for (const t of loops) {
    const p: number[] = [], [dx, dy] = slip[t.of]!;
    for (let i = 0; i < t.x.length; i += 3) {
      const x = t.x[i]!, y = t.y[i]!, [u, v] = bend(x, y);
      p.push(out(x <= 0 ? -20 : x >= W ? W + 20 : u + dx), out(y <= 0 ? -20 : y >= H ? H + 20 : v + dy));
    }
    if (p.length > 5) fills[place.get(t.of)!]!.loops.push(p);
  }
  /** One pen line, lifted now and then and sometimes gone over twice. */
  const pen = (p: [number, number][], w: number) => {
    for (let i = 0; i < p.length - 2;) {
      const len = 14 + Math.floor(r() * 46), part = p.slice(i, i + len + 1); let jx = 0, jy = 0;
      const shaky = part.map(([x, y]) => { jx = jx * 0.9 + (r() - 0.5) * 0.35; jy = jy * 0.9 + (r() - 0.5) * 0.35; return [x + jx, y + jy] as const; });
      lines.push({ w: thick * w * (0.82 + r() * 0.4), p: shaky.flatMap(([x, y]) => [out(x), out(y)]) });
      if (r() < 0.07 && part.length > 8) { const a = (r() - 0.5) * 5, b = (r() - 0.5) * 5; lines.push({ w: thick * w * 0.75, p: shaky.slice(2, 2 + Math.floor(part.length * 0.6)).flatMap(([x, y]) => [out(x + a), out(y + b)]) }); }
      i += len + (r() < 0.24 ? 1 + Math.floor(r() * 2) : 0);
    }
  };
  if (!ink) for (const t of loops) {
    // Two shapes share each edge, so only one of them draws it. Start where the neighbour changes.
    const m = t.x.length, start = Math.max(0, t.other.findIndex((v, i) => v !== t.other[(i - 1 + m) % m])); let run: [number, number][] = [];
    for (let j = 0; j <= m; j++) {
      const i = (start + j) % m, q = t.other[i]!, before = t.other[(i - 1 + m) % m]!;
      if (j === m || (j && q !== before)) { if (before > t.of) { run.push(bend(t.x[i]!, t.y[i]!)); if (run.length > 3) pen(run, 2.3); } run = []; }
      if (j < m && q > t.of && (j % 3 === 0 || !run.length)) run.push(bend(t.x[i]!, t.y[i]!));
    }
  }

  // ---------- features: eyes, letters, leaves. Dark strokes found beside lighter ones ----------
  const f = new Float32Array(N); let sharp: { v: Float32Array; w: number; h: number } | null = null;
  if (ink && drawn) {
    // The pen network's thin grey lines become one brush. Where everything is a line, only the strongest stay.
    const { width: w, height: h } = drawn, cut = [0.27, 0.19, 0.14][o.detail]!, v = blur(Float32Array.from(drawn.ink, (k) => k / 255), w, h, 0.8), busy = haze(v.map((k) => (k > cut ? 1 : 0)), w, h, 12);
    for (let i = 0; i < v.length; i++) v[i] = v[i]! - cut * (1 + Math.max(0, busy[i]! - 0.26) * 3);
    sharp = { v, w, h };
  } else {
    const g = raw[0]!, a = blur(g, W, H, 1.1), b = blur(g, W, H, 2.6), m1 = haze(g, W, H, 11), m2 = haze(g.map((v) => v * v), W, H, 11), cut = [0.2, 0.145, 0.1][o.detail]!;
    for (let i = 0; i < N; i++) f[i] = (b[i]! - a[i]!) / (Math.sqrt(Math.max(0, m2[i]! - m1[i]! ** 2)) + 0.07);
    // Where everything is a stroke (leaves, gravel) only the strongest ones are kept.
    const busy = haze(f.map((v) => (v > cut ? 1 : 0)), W, H, 13); for (let i = 0; i < N; i++) f[i] = f[i]! - cut * (1 + Math.max(0, busy[i]! - 0.09) * 9);
  }
  const W2 = W * 2, H2 = H * 2, mask = new Uint8Array(W2 * H2);
  const { v: from, w: FW, h: FH } = sharp ?? { v: f, w: W, h: H };
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const u = Math.min(FW - 1.001, Math.max(0, ((x + 0.5) * FW) / W2 - 0.5)), v = Math.min(FH - 1.001, Math.max(0, ((y + 0.5) * FH) / H2 - 0.5)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, p = j * FW + i; mask[y * W2 + x] = (from[p]! * (1 - s) + from[p + 1]! * s) * (1 - t) + (from[p + FW]! * (1 - s) + from[p + FW + 1]! * s) * t > 0 ? 1 : 0; }
  const blobs: number[][] = [], least = (ink ? [90, 46, 26] : [150, 90, 55])[o.detail]!, taken = new Uint8Array(N);
  for (const t of trace(mask, W2, H2, 1)) {
    let size = 0; for (let i = 0, k = t.x.length; i < k; i++) size += (t.x[i]! * t.y[(i + 1) % k]! - t.x[(i + 1) % k]! * t.y[i]!) / 2;
    if (Math.abs(size) < (size > 0 ? least : 12)) continue;
    smooth(t, W2, H2, ink ? 2 : 3); const p: number[] = [];
    for (let i = 0; i < t.x.length; i += ink ? 2 : 3) { const x = t.x[i]! / 2, y = t.y[i]! / 2, [u, v] = bend(x, y); p.push(out(u), out(v)); taken[Math.min(H - 1, Math.floor(y)) * W + Math.min(W - 1, Math.floor(x))] = 1; }
    blobs.push(p);
  }

  // ---------- a few marks in empty places ----------
  if (o.marks) {
    const d = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i % W; d[i] = !x || x === W - 1 || i < W || i >= N - W || taken[i] || id[i] !== id[i - 1] || id[i] !== id[i - W] ? 0 : 1e4; }
    for (let i = W; i < N; i++) if (i % W) d[i] = Math.min(d[i]!, d[i - 1]! + 1, d[i - W]! + 1, d[i - W - 1]! + 1.4);
    for (let i = N - W - 1; i >= 0; i--) if ((i + 1) % W) d[i] = Math.min(d[i]!, d[i + 1]! + 1, d[i + W]! + 1, d[i + W + 1]! + 1.4);
    // Marks belong in the sky, on walls and on the ground, not on people, so only shapes that reach the top or the sides count.
    const open = new Set<number>(); for (let x = 0; x < W; x++) open.add(id[x]!); for (let y = 0; y < H * 0.8; y++) { open.add(id[y * W]!); open.add(id[y * W + W - 1]!); }
    const spots: [number, number][] = [];
    for (let k = 0; k < 4; k++) {
      let best = -1, bs = 30; for (let i = Math.floor(r() * 40); i < N; i += 37) { const x = i % W, y = (i - x) / W; if (d[i]! > 26 && open.has(id[i]!) && spots.every(([u, v]) => Math.hypot(u - x, v - y) > 150)) { const s = Math.min(60, d[i]!) * (0.6 + r()); if (s > bs) { bs = s; best = i; } } }
      if (best < 0) break;
      const x = best % W, y = (best - x) / W, s = 11 + r() * 7, kind = (k + o.seed) % 4, turn = (r() - 0.5) * 0.8; spots.push([x, y]);
      const c = paint[id[best]!]!, L = lab(...rgb(c))[0], gold = k % 2 === (o.seed & 1), tint = gold && c !== '#f8d824' && !(L > 0.8 && L < 0.9) ? '#f3c62f' : L < 0.45 ? CREAM : undefined, put = (q: [number, number][]) => lines.push({ w: thick * 4.4, p: q.flatMap(([u, v]) => [out(x + s * (u * Math.cos(turn) - v * Math.sin(turn)) + r() - 0.5), out(y + s * (u * Math.sin(turn) + v * Math.cos(turn)) + r() - 0.5)]), ...(tint ? { c: tint } : {}) });
      if (kind === 0) put(Array.from({ length: 6 }, (_, i) => [Math.sin(i * 2.513) * (0.9 + r() * 0.35), -Math.cos(i * 2.513) * (0.9 + r() * 0.35)]));
      else if (kind === 1) for (const q of [-0.6, 0, 0.6]) put([[q * 1.2, -0.7 - r() * 0.3], [q * 0.7, 0.6]]);
      else if (kind === 2) for (let q = 0; q < 4; q++) { const a = q * 0.785, b = 0.8 + r() * 0.5; put([[Math.cos(a) * b, Math.sin(a) * b], [-Math.cos(a) * b, -Math.sin(a) * b]]); }
      else for (const q of [-1.1, -0.45, 0.2]) put([[Math.sin(q) * 0.7, -Math.cos(q) * 0.7], [Math.sin(q) * 1.6, -Math.cos(q) * 1.6]]);
    }
  }
  return { height: 1000 * H / W, fills, lines, blobs };
}

const path = (x: CanvasRenderingContext2D, p: number[], close: boolean) => { x.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i]!, p[i + 1]!); if (close) x.closePath(); };
/** Draws it from 0,0, in a box 1000 wide. Without `ink` only the colours are drawn, as after the first pull of the press. */
export function drawDoodle(x: CanvasRenderingContext2D, d: Doodle, ink = true) {
  x.save(); x.fillStyle = CREAM; x.fillRect(0, 0, 1000, d.height); x.beginPath(); x.rect(0, 0, 1000, d.height); x.clip();
  x.lineJoin = x.lineCap = 'round';
  for (const f of d.fills) { x.beginPath(); for (const l of f.loops) path(x, l, true); x.fillStyle = x.strokeStyle = f.c; x.fill('evenodd'); x.lineWidth = 2.4 * Math.sqrt(d.height * 0.0015); x.stroke(); }
  if (ink) {
    x.fillStyle = BLACK; x.beginPath(); for (const b of d.blobs) path(x, b, true); x.fill('evenodd');
    for (const l of d.lines) { x.beginPath(); path(x, l.p, false); x.lineWidth = l.w; x.strokeStyle = l.c ?? BLACK; x.stroke(); }
  }
  x.restore();
}

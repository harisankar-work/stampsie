import { context, make } from './canvas';
import type { EdgeId } from './types';

const masks = new Map<string, HTMLCanvasElement>();
export function edgeMask(edge: EdgeId, W: number, H: number): HTMLCanvasElement {
  const k = [edge, W, H].join();
  let c = masks.get(k);
  if (!c) {
    c = drawMask(edge, W, H);
    if (W < 1600) masks.set(k, c);
    if (masks.size > 24) masks.delete(masks.keys().next().value!);
  }
  return c;
}
function drawMask(e: EdgeId, W: number, H: number) {
  const c = make(W, H), x = context(c), S = Math.min(W, H);
  const dot = (a: number, b: number, r: number) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  x.fillStyle = '#000';
  if (e === 'cut') { x.fillRect(0, 0, W, H); return c; }
  if (e === 'round') {
    x.beginPath(); x.ellipse(W / 2, H / 2, W / 2, H / 2, 0, 0, 7); x.fill();
    x.globalCompositeOperation = 'destination-out';
    const pts: [number, number, number][] = [];
    let len = 0;
    for (let i = 0; i <= 2000; i++) {
      const t = (i / 2000) * 2 * Math.PI, px = W / 2 + (Math.cos(t) * W) / 2, py = H / 2 + (Math.sin(t) * H) / 2, last = pts[i - 1];
      if (last) len += Math.hypot(px - last[0], py - last[1]);
      pts.push([px, py, len]);
    }
    const n = Math.round(len / (S / 17));
    for (let k = 0, i = 0; k < n; k++) { while (pts[i]![2] < (len * k) / n) i++; dot(pts[i]![0], pts[i]![1], (S / 17) * 0.29); }
    return c;
  }
  // The count is rounded so that holes meet exactly at the corners.
  const p = S / (e === 'fine' ? 26 : e === 'scallop' ? 11 : 16), nx = Math.round(W / p), ny = Math.round(H / p), px = W / nx, py = H / ny;
  if (e === 'scallop') {
    const k = p * 0.5;
    x.fillRect(k, k, W - 2 * k, H - 2 * k);
    for (let i = 0; i < nx; i++) { dot((i + 0.5) * px, k, k); dot((i + 0.5) * px, H - k, k); }
    for (let i = 0; i < ny; i++) { dot(k, (i + 0.5) * py, k); dot(W - k, (i + 0.5) * py, k); }
  } else {
    x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i <= nx; i++) { dot(i * px, 0, p * 0.29); dot(i * px, H, p * 0.29); }
    for (let i = 0; i <= ny; i++) { dot(0, i * py, p * 0.29); dot(W, i * py, p * 0.29); }
  }
  return c;
}

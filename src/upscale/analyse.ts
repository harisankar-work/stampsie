import { context, resized } from '../core/canvas';
import type { Drawable } from '../core/types';

/** Variance of the Laplacian on a small grey copy: low means few crisp edges. */
export function sharpness(im: Drawable): number {
  const k = Math.min(1, 1000 / Math.max(im.width, im.height)), c = resized(im, im.width * k, im.height * k), W = c.width, H = c.height;
  const d = context(c).getImageData(0, 0, W, H).data, g = new Float32Array(W * H);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4]! * 0.3 + d[i * 4 + 1]! * 0.59 + d[i * 4 + 2]! * 0.11;
  let s = 0, q = 0, n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, v = g[i - 1]! + g[i + 1]! + g[i - W]! + g[i + W]! - 4 * g[i]!;
    s += v; q += v * v; n++;
  }
  return n ? q / n - (s / n) ** 2 : 0;
}

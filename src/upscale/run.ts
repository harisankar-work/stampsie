import { context, make, resized } from '../core/canvas';
import { clamp } from '../core/formats';
import type { Drawable } from '../core/types';
import { unsharp } from './fallback';
import { loadNet, loadTf } from './model';
import { upscalePlan, type UpscaleMode } from './plan';

export interface Stop { on: boolean }
export class Stopped extends Error {}
type Tick = (share: number, secondsLeft: number | null) => void;

/**
 * Runs a network tile by tile. Tiles are cut to the same size, overlap by 8 px, and repeat edge pixels outside the photo.
 * `limit` is the most seconds it may take, judged from the second tile: the first also compiles GPU programs.
 */
export async function runNet(src: HTMLCanvasElement, scale: 2 | 4, tick: Tick, stop: Stop, limit = Infinity, tile = 184): Promise<HTMLCanvasElement> {
  const net = await loadNet(scale), tf = await loadTf(), W = src.width, H = src.height, pad = 8;
  const TW = Math.ceil(W / Math.ceil(W / tile)), TH = Math.ceil(H / Math.ceil(H / tile)), NW = TW + 2 * pad, NH = TH + 2 * pad;
  const s = context(src).getImageData(0, 0, W, H).data, out = make(W * scale, H * scale), g = context(out);
  const total = Math.ceil(W / TW) * Math.ceil(H / TH);
  let done = 0, t0 = 0;
  for (let ty = 0; ty < H; ty += TH) for (let tx = 0; tx < W; tx += TW) {
    if (stop.on) throw new Stopped();
    const f = new Float32Array(NW * NH * 3);
    for (let y = 0, k = 0; y < NH; y++) {
      const row = clamp(ty + y - pad, 0, H - 1) * W;
      for (let x = 0; x < NW; x++, k += 3) { const i = (row + clamp(tx + x - pad, 0, W - 1)) * 4; f[k] = s[i]!; f[k + 1] = s[i + 1]!; f[k + 2] = s[i + 2]!; }
    }
    const w = Math.min(TW, W - tx) * scale, h = Math.min(TH, H - ty) * scale;
    const t = tf.tidy(() => (net.predict(tf.tensor4d(f, [1, NH, NW, 3])) as import('@tensorflow/tfjs').Tensor4D).slice([0, pad * scale, pad * scale, 0], [1, h, w, 3]).clipByValue(0, 255));
    const d = await t.data();
    t.dispose();
    const im = new ImageData(w, h), o = im.data;
    for (let i = 0, k = 0; k < d.length; i += 4, k += 3) { o[i] = d[k]!; o[i + 1] = d[k + 1]!; o[i + 2] = d[k + 2]!; o[i + 3] = 255; }
    g.putImageData(im, tx * scale, ty * scale);
    done++;
    const now = performance.now();
    if (done === 1) t0 = now;
    const each = done > 1 ? (now - t0) / 1000 / (done - 1) : null;
    if (done === 2 && total > 3 && each! * total > limit) throw new Error('slow');
    tick(done / total, each === null ? null : each * (total - done));
    await new Promise((r) => setTimeout(r));
  }
  if (stop.on) throw new Stopped();
  return out;
}

export async function upscale(im: Drawable, mode: UpscaleMode, maxArea: number, tick: Tick, stop: Stop) {
  const p = upscalePlan(mode, im, maxArea), src = resized(im, p.iw, p.ih);
  try {
    const out = await runNet(src, p.scale, tick, stop, 75);
    return { canvas: mode === 'blur' ? unsharp(out, 0.35) : out, ai: true };
  } catch (e) {
    if (e instanceof Stopped || stop.on) throw new Stopped();
    return { canvas: unsharp(resized(src, p.ow, p.oh), 0.9), ai: false };
  }
}

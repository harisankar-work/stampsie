import { context, free, make } from './canvas';
import { isDark, rgb } from './draw';
import { clamp } from './formats';
import type { Look } from './types';

export const isPlain = (l: Look) => l.filter === 'none' && !l.light && !l.contrast && !l.saturation && !l.sharpness;

/** Print styles and colour. Runs in strips, so a 40-megapixel stamp does not need one giant buffer. */
export function grade(cv: HTMLCanvasElement, look: Look, S: number) {
  if (isPlain(look)) return;
  const { filter: f, light, contrast, saturation, sharpness } = look;
  const x = context(cv, { willReadFrequently: true }), W = cv.width, H = cv.height;
  const ink = rgb(look.ink), pap = rgb(isDark(look.paper) ? '#fbf3df' : look.paper);
  let low: HTMLCanvasElement | null = null;
  if (sharpness) {
    const sw = Math.min(W / 2, 700), small = make(sw, (sw * H) / W);
    context(small).drawImage(cv, 0, 0, small.width, small.height);
    low = make(W, H);
    const g = context(low, { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, W, H);
  }
  const con = 1 + contrast / 100, add = light * 1.1, sat = 1 + saturation / 100, amt = sharpness / 45;
  const per = S / (f === 'engrave' ? 125 : 95), P2 = Math.PI * 2, soft = Math.max(0.16, 0.7 / per);
  for (let y0 = 0; y0 < H; y0 += 256) {
    const h = Math.min(256, H - y0), id = x.getImageData(0, y0, W, h), d = id.data;
    const q = low && context(low).getImageData(0, y0, W, h).data;
    for (let i = 0, y = y0; y < y0 + h; y++) for (let px = 0; px < W; px++, i += 4) {
      let r = d[i]!, g = d[i + 1]!, b = d[i + 2]!;
      if (q) { r += (r - q[i]!) * amt; g += (g - q[i + 1]!) * amt; b += (b - q[i + 2]!) * amt; }
      r = (r - 128) * con + 128 + add; g = (g - 128) * con + 128 + add; b = (b - 128) * con + 128 + add;
      const l = r * 0.3 + g * 0.59 + b * 0.11;
      if (saturation) { r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat; }
      if (f === 'mono') r = g = b = (l - 128) * 1.12 + 128;
      else if (f === 'vintage') { r = (l + (r - l) * 0.72) * 0.82 + 46; g = (l + (g - l) * 0.72) * 0.8 + 36; b = (l + (b - l) * 0.72) * 0.68 + 38; }
      else if (f !== 'none') {
        let t = clamp(l / 255, 0, 1);
        if (f === 'engrave') {
          const w = 0.5 + 0.5 * Math.sin((P2 * (y + Math.sin((px / per) * 0.2) * per * 0.45)) / per);
          t = clamp((t * 1.12 - 0.06 - w) / soft + 0.5, 0, 1);
        } else if (f === 'dots') {
          const p = per * 1.5, u = (((px + y) * 0.7071) / p) * P2, v = (((px - y) * 0.7071) / p) * P2, w = 0.5 + 0.25 * (Math.cos(u) + Math.cos(v));
          t = clamp((t * 1.1 - 0.05 - w) / (soft * 0.7) + 0.5, 0, 1);
        }
        r = ink[0] + (pap[0] - ink[0]) * t; g = ink[1] + (pap[1] - ink[1]) * t; b = ink[2] + (pap[2] - ink[2]) * t;
      }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
    x.putImageData(id, 0, y0);
  }
  if (low) free(low);
}

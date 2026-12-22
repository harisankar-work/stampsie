import type { Size } from '../core/types';

export type UpscaleMode = '2x' | '4x' | 'blur';
/** Limits on the finished photo, in pixels. */
export const upscaleArea = () => (matchMedia('(pointer: coarse)').matches ? 12e6 : 24e6);

/** The size a job starts from and ends at, without passing `maxArea`. */
export function upscalePlan(mode: UpscaleMode, photo: Size, maxArea: number) {
  const { width: w, height: h } = photo, scale: 2 | 4 = mode === '2x' ? 2 : 4;
  let k = mode === 'blur' ? Math.min(1, 800 / Math.max(w, h)) : 1;
  k = Math.min(k, Math.sqrt(maxArea / (w * h)) / scale);
  const iw = Math.max(1, Math.floor(w * k)), ih = Math.max(1, Math.floor(h * k));
  return { scale, iw, ih, ow: iw * scale, oh: ih * scale, useful: mode === 'blur' ? w * h < maxArea : iw * scale > w * 1.05 };
}
export const isSmall = (p: Size) => Math.min(p.width, p.height) < 1000;
/** Set on five photos only, so this is a hint and never a block. */
export const SOFT_BELOW = 60;

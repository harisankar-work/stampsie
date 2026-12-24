import { decode, free, resized } from '../core/canvas';
import { toneOf } from '../core/colour';
import { cropMath } from '../core/crop';
import { cardCrop } from '../core/formats';
import { nativeWidth } from '../core/export';
import { renderStamp, type Keep } from '../core/stamp';
import type { Drawable, Look, Photo, Size, Tone } from '../core/types';
import { sharpness } from '../upscale/analyse';

/** Blobs, previews and drawn stamps live here, outside the store, because the store must survive JSON. */
interface Media { blob: Blob; preview: HTMLCanvasElement; width: number; height: number; tone: Tone; sharp?: number }
const media = new Map<string, Media>();
export const PREVIEW = 1500;

export async function prepare(blob: Blob): Promise<Media> {
  const { image, close } = await decode(blob);
  try {
    const { width, height } = image, k = Math.min(1, PREVIEW / Math.max(width, height));
    const preview = resized(image, width * k, height * k), small = resized(preview, 48, 48);
    const tone = toneOf(small.getContext('2d')!.getImageData(0, 0, 48, 48).data); free(small);
    return { blob, preview, width, height, tone };
  } finally { close(); }
}
export const addMedia = (key: string, m: Media) => { media.set(key, m); };
export const versionOf = (p: Photo) => p.upscaled ?? p.blob;
export const mediaOf = (p: Photo) => media.get(versionOf(p));
export const originalOf = (p: Photo) => media.get(p.blob);
export function sharpnessOf(p: Photo): number | null {
  const m = originalOf(p);
  return m ? (m.sharp ??= sharpness(m.preview)) : null;
}

const cache = new Map<string, HTMLCanvasElement>(), prints = new Map<string, HTMLCanvasElement>();
/** The last few printed pictures, without paper, words or teeth. */
const keep = (photo: string): Keep => (rest, print) => {
  const key = photo + rest, c = prints.get(key) ?? print();
  prints.delete(key); prints.set(key, c);
  if (prints.size > 12) { const [old, gone] = prints.entries().next().value!; prints.delete(old); free(gone); }
  return c;
};
const keyOf = (p: Photo, look: Look, w: number) => JSON.stringify([p.id, versionOf(p), w, look, p.crop]);
const whole = (width: number) => Math.max(24, Math.round(width));
/** Whether a stamp can be shown without drawing it. */
export const isDrawn = (p: Photo, look: Look, width: number) => cache.has(keyOf(p, look, whole(width)));
/** A drawn stamp for the screen, from the preview. Never draw into the result. */
export function stampFor(p: Photo, look: Look, width: number): HTMLCanvasElement | null {
  const m = mediaOf(p);
  if (!m) return null;
  const w = whole(width), key = keyOf(p, look, w);
  let c = cache.get(key);
  if (c) cache.delete(key);
  else c = renderStamp(m.preview, look, p.crop, w, p.id, keep(`${p.id} ${versionOf(p)} `));
  cache.set(key, c);
  if (cache.size > 90) cache.delete(cache.keys().next().value!);
  return c;
}
/** Fonts arrive after the first drawing, so stamps drawn before then must go. */
export const clearStamps = () => cache.clear();

/** For exports: the preview when it has enough detail, otherwise the full photo. */
export async function sourceFor(p: Photo, look: Look, width: number): Promise<{ image: Drawable; close: () => void }> {
  const m = mediaOf(p);
  if (!m) throw new Error(`The photo for ${p.name} is still loading. Try again in a moment.`);
  if (m.width <= m.preview.width || nativeWidth(look, p.crop, m.preview) >= width) return { image: m.preview, close: () => {} };
  return decode(m.blob);
}
/** The photo for a postcard this wide: the preview when it has enough detail, otherwise the full photo. */
export async function cardSource(p: Photo, width: number): Promise<{ image: Drawable; close: () => void }> {
  const m = mediaOf(p);
  if (!m) throw new Error(`The photo for ${p.name} is still loading. Try again in a moment.`);
  if (m.width <= m.preview.width || cropMath(cardCrop(p), m.preview, width, (width * 2) / 3).scale <= 1) return { image: m.preview, close: () => {} };
  return decode(m.blob);
}
/** The photo's real pixels, counting an upscaled version. */
export const trueSize = (p: Photo): Size => mediaOf(p) ?? p;
/** The widest stamp this photo can fill without being stretched. */
export const detailWidth = (p: Photo, look: Look) => nativeWidth(look, p.crop, trueSize(p));

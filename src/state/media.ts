import { decode, resized } from '../core/canvas';
import { nativeWidth } from '../core/export';
import { renderStamp } from '../core/stamp';
import type { Drawable, Look, Photo, Size } from '../core/types';
import { sharpness } from '../upscale/analyse';

/** Blobs, previews and drawn stamps live here, outside the store, because the store must survive JSON. */
interface Media { blob: Blob; preview: HTMLCanvasElement; width: number; height: number; sharp?: number }
const media = new Map<string, Media>();
export const PREVIEW = 1500;

export async function prepare(blob: Blob): Promise<Media> {
  const { image, close } = await decode(blob);
  try {
    const { width, height } = image, k = Math.min(1, PREVIEW / Math.max(width, height));
    return { blob, preview: resized(image, width * k, height * k), width, height };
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

const cache = new Map<string, HTMLCanvasElement>();
/** A drawn stamp for the screen, from the preview. Never draw into the result. */
export function stampFor(p: Photo, look: Look, width: number): HTMLCanvasElement | null {
  const m = mediaOf(p);
  if (!m) return null;
  const w = Math.max(24, Math.round(width)), key = JSON.stringify([p.id, versionOf(p), w, look, p.crop]);
  let c = cache.get(key);
  if (c) cache.delete(key);
  else c = renderStamp(m.preview, look, p.crop, w, p.id);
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
/** The photo's real pixels, counting an upscaled version. */
export const trueSize = (p: Photo): Size => mediaOf(p) ?? p;
/** The widest stamp this photo can fill without being stretched. */
export const detailWidth = (p: Photo, look: Look) => nativeWidth(look, p.crop, trueSize(p));

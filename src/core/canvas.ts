import type { Drawable, FileType } from './types';

export function make(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
export function context(c: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D {
  const x = c.getContext('2d', options);
  if (!x) throw new Error('This device could not make a picture that large.');
  return x;
}
/** Gives the memory back at once; iOS is slow to do it alone. */
export function free(c: HTMLCanvasElement) { c.width = c.height = 1; }

/** Shrinks in halves so nothing shimmers, then does one smooth resize. */
export function resized(im: Drawable, w: number, h: number): HTMLCanvasElement {
  let c: Drawable = im, W = im.width, H = im.height;
  while (W > w * 2.2) {
    W = Math.round(W / 2); H = Math.round(H / 2);
    const d = make(W, H);
    context(d).drawImage(c, 0, 0, W, H);
    c = d;
  }
  const d = make(w, h), x = context(d);
  x.imageSmoothingQuality = 'high';
  x.drawImage(c, 0, 0, d.width, d.height);
  return d;
}

export const MIME: Record<FileType, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

export function toBlob(c: HTMLCanvasElement, type: FileType, quality = 0.94): Promise<Blob> {
  return new Promise((ok, no) => c.toBlob((b) => {
    // A browser that cannot write a type quietly returns PNG instead.
    if (!b) no(new Error('This picture is too large for this device. Choose a smaller size.'));
    else if (b.type !== MIME[type]) no(new Error(`This browser cannot save ${type.toUpperCase()}. Choose PNG or JPG.`));
    else ok(b);
  }, MIME[type], quality));
}

export async function decode(blob: Blob): Promise<{ image: Drawable; close: () => void }> {
  try {
    const b = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    return { image: b, close: () => b.close() };
  } catch {
    const url = URL.createObjectURL(blob), im = new Image();
    try {
      im.src = url;
      await im.decode();
      if (!im.naturalWidth) throw new Error('empty');
      const c = make(im.naturalWidth, im.naturalHeight);
      context(c).drawImage(im, 0, 0, c.width, c.height);
      return { image: c, close: () => free(c) };
    } finally { URL.revokeObjectURL(url); }
  }
}

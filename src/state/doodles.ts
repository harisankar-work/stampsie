import { context, free, make } from '../core/canvas';
import { drawCrop } from '../core/crop';
import { doodle, RASTER, type Doodle, type DoodleOptions } from '../core/doodle';
import { hash } from '../core/draw';
import { cardCrop } from '../core/formats';
import type { Doc, Photo } from '../core/types';
import { mediaOf, versionOf } from './media';

/** Drawings are worked out again when needed, never saved. The same photo and settings always give the same drawing. */
const done = new Map<string, Doodle>(), going = new Map<string, Promise<Doodle>>();
export const doodleKey = (p: Photo, o: Doc['postcard']) => JSON.stringify([versionOf(p), cardCrop(p), o.colours, o.detail, o.wobble, o.marks, o.seed]);
export const doodleNow = (p: Photo, o: Doc['postcard']) => done.get(doodleKey(p, o)) ?? null;

let worker: Worker | null | undefined, count = 0;
const waiting = new Map<number, (d: Doodle | null) => void>();
function broken() { worker?.terminate(); worker = null; for (const f of waiting.values()) f(null); waiting.clear(); }
function away(px: Uint8ClampedArray, options: DoodleOptions): Promise<Doodle | null> {
  if (worker === undefined) try {
    worker = new Worker(new URL('./doodle.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; drawing: Doodle | null }>) => { waiting.get(e.data.id)?.(e.data.drawing); waiting.delete(e.data.id); };
    worker.onerror = (e) => { e.preventDefault(); broken(); };
  } catch { worker = null; }
  if (!worker) return Promise.resolve(null);
  return new Promise((ok) => { const id = ++count; waiting.set(id, ok); worker!.postMessage({ id, px, options }); });
}
export function doodleFor(p: Photo, o: Doc['postcard']): Promise<Doodle> {
  const key = doodleKey(p, o), ready = done.get(key), m = mediaOf(p);
  if (ready) return Promise.resolve(ready);
  if (!m) return Promise.reject(new Error(`The photo for ${p.name} is still loading. Try again in a moment.`));
  let job = going.get(key);
  if (!job) {
    const c = make(RASTER.width, RASTER.height), x = context(c, { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); drawCrop(x, cardCrop(p), m.preview, c.width, c.height);
    const px = x.getImageData(0, 0, c.width, c.height).data, options = { colours: o.colours, detail: o.detail, wobble: o.wobble, marks: o.marks, seed: (hash(p.blob) % 9973) + o.seed }; free(c);
    // Without a worker the page draws it itself, which takes about half a second.
    job = away(px, options).then((d) => d ?? doodle(px, options)).then((d) => { done.set(key, d); if (done.size > 16) done.delete(done.keys().next().value!); return d; }).finally(() => going.delete(key));
    going.set(key, job);
  }
  return job;
}

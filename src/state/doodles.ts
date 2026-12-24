import { context, free, make } from '../core/canvas';
import { drawCrop } from '../core/crop';
import { doodle, RASTER, type Doodle, type DoodleOptions, type Drawn } from '../core/doodle';
import { hash } from '../core/draw';
import { cardCrop } from '../core/formats';
import type { Doc, Drawable, Photo } from '../core/types';
import { mediaOf, versionOf } from './media';

/** Drawings are worked out again when needed, never saved. The same photo and settings always give the same drawing. */
const done = new Map<string, Doodle>(), going = new Map<string, Promise<Doodle>>();
export const doodleKey = (p: Photo, o: Doc['postcard']) => JSON.stringify([versionOf(p), cardCrop(p), o.colours, o.detail, o.wobble, o.marks, o.seed]);
export const doodleNow = (p: Photo, o: Doc['postcard']) => done.get(doodleKey(p, o)) ?? null;

let worker: Worker | null | undefined, count = 0;
const waiting = new Map<number, (d: Doodle | null) => void>();
function broken() { worker?.terminate(); worker = null; for (const f of waiting.values()) f(null); waiting.clear(); }
function away(px: Uint8ClampedArray, options: DoodleOptions, drawn?: Drawn): Promise<Doodle | null> {
  if (worker === undefined) try {
    worker = new Worker(new URL('./doodle.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; drawing: Doodle | null }>) => { waiting.get(e.data.id)?.(e.data.drawing); waiting.delete(e.data.id); };
    worker.onerror = (e) => { e.preventDefault(); broken(); };
  } catch { worker = null; }
  if (!worker) return Promise.resolve(null);
  return new Promise((ok) => { const id = ++count; waiting.set(id, ok); worker!.postMessage({ id, px, options, drawn }); });
}
/** The pixels the drawing starts from. They always come from the preview, so the screen and the file get the same drawing. */
function pixels(p: Photo, image: Drawable, width: number, height: number) {
  const c = make(width, height), x = context(c, { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, width, height); drawCrop(x, cardCrop(p), image, width, height);
  const px = x.getImageData(0, 0, width, height).data; free(c); return px;
}
const optionsFor = (p: Photo, o: Doc['postcard']): DoodleOptions => ({ colours: o.colours, detail: o.detail, wobble: o.wobble, marks: o.marks, seed: (hash(p.blob) % 9973) + o.seed });
/** The plainer drawing, without the pen network. The landing page uses it, so that visitors do not download the network. */
export async function traceFor(p: Photo, image: Drawable, o: Doc['postcard']): Promise<Doodle> {
  const px = pixels(p, image, RASTER.width, RASTER.height), options = optionsFor(p, o);
  return (await away(px, options)) ?? doodle(px, options);
}
/** The pen network needs a real graphics chip. Without one, or if it fails or takes too long once, the lines are traced for the rest of the visit. */
let pen: boolean | undefined;
const drawnBefore = new Map<string, Drawn>();
function chip(): boolean {
  const g = document.createElement('canvas').getContext('webgl2'); if (!g) return false;
  const info = g.getExtension('WEBGL_debug_renderer_info'), name = String(g.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : g.RENDERER));
  g.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|software|basic render/i.test(name);
}
async function penFor(p: Photo, image: Drawable): Promise<Drawn | undefined> {
  if (!(pen ??= chip())) return undefined;
  const key = JSON.stringify([versionOf(p), cardCrop(p)]), had = drawnBefore.get(key); if (had) return had;
  let timer = 0;
  try {
    const { PEN, penLines, warmPen } = await import('../pen/model'); await warmPen();
    const ink = await Promise.race([penLines(pixels(p, image, PEN.width, PEN.height)), new Promise<never>((_, no) => { timer = window.setTimeout(() => no(new Error('slow')), 30_000); })]), drawn = { ink, ...PEN };
    drawnBefore.set(key, drawn); if (drawnBefore.size > 8) drawnBefore.delete(drawnBefore.keys().next().value!);
    return drawn;
  } catch (e) { console.warn('The pen lines are traced instead.', e); if (navigator.onLine) pen = false; return undefined; } finally { clearTimeout(timer); }
}
export function doodleFor(p: Photo, o: Doc['postcard']): Promise<Doodle> {
  const key = doodleKey(p, o), ready = done.get(key), m = mediaOf(p);
  if (ready) return Promise.resolve(ready);
  if (!m) return Promise.reject(new Error(`The photo for ${p.name} is still loading. Try again in a moment.`));
  let job = going.get(key);
  if (!job) {
    const px = pixels(p, m.preview, RASTER.width, RASTER.height), options = optionsFor(p, o);
    // Without a worker the page draws it itself, which takes about half a second.
    job = penFor(p, m.preview).then(async (drawn) => (await away(px, options, drawn)) ?? doodle(px, options, drawn)).then((d) => { done.set(key, d); if (done.size > 16) done.delete(done.keys().next().value!); return d; }).finally(() => going.delete(key));
    going.set(key, job);
  }
  return job;
}

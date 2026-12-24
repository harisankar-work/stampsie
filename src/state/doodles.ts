import { context, free, make } from '../core/canvas';
import { drawCrop } from '../core/crop';
import { doodle, rasterFor, type Doodle, type DoodleOptions, type Drawn } from '../core/doodle';
import { hash } from '../core/draw';
import { cardCrop, cardRatio } from '../core/formats';
import type { Doc, Drawable, Photo, Size } from '../core/types';
import { mediaOf, versionOf } from './media';

/** Drawings are worked out again when needed, never saved. The same photo and settings always give the same drawing. */
const done = new Map<string, Doodle>(), going = new Map<string, Promise<Doodle>>();
/** What the picture is of: the photo, the part that shows and the shape. */
export const sceneKey = (p: Photo, o: Doc['postcard']) => JSON.stringify([versionOf(p), cardCrop(p), o.shape]);
export const doodleKey = (p: Photo, o: Doc['postcard']) => JSON.stringify([sceneKey(p, o), o.colours, o.detail, o.wobble, o.marks, o.seed]);
export const doodleNow = (p: Photo, o: Doc['postcard']) => done.get(doodleKey(p, o)) ?? null;

let worker: Worker | null | undefined, count = 0;
const waiting = new Map<number, (d: Doodle | null) => void>();
function broken() { worker?.terminate(); worker = null; for (const f of waiting.values()) f(null); waiting.clear(); }
function away(px: Uint8ClampedArray, size: Size, options: DoodleOptions, drawn?: Drawn): Promise<Doodle | null> {
  if (worker === undefined) try {
    worker = new Worker(new URL('./doodle.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; drawing: Doodle | null }>) => { waiting.get(e.data.id)?.(e.data.drawing); waiting.delete(e.data.id); };
    worker.onerror = (e) => { e.preventDefault(); broken(); };
  } catch { worker = null; }
  if (!worker) return Promise.resolve(null);
  return new Promise((ok) => { const id = ++count; waiting.set(id, ok); worker!.postMessage({ id, px, size, options, drawn }); });
}
/** The pixels the drawing starts from. They always come from the preview, so the screen and the file get the same drawing. */
function pixels(p: Photo, image: Drawable, { width, height }: Size, ratio: number) {
  const c = make(width, height), x = context(c, { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, width, height); x.scale(1, (height * ratio) / width); drawCrop(x, cardCrop(p), image, width, width / ratio);
  const px = x.getImageData(0, 0, width, height).data; free(c); return px;
}
const optionsFor = (p: Photo, o: Doc['postcard']): DoodleOptions => ({ colours: o.colours, detail: o.detail, wobble: o.wobble, marks: o.marks, seed: (hash(p.blob) % 9973) + o.seed });
/** The plainer drawing, without the pen network. The landing page uses it, so that visitors do not download the network. */
export async function traceFor(p: Photo, image: Drawable, o: Doc['postcard']): Promise<Doodle> {
  const ratio = cardRatio(o.shape), size = rasterFor(ratio), px = pixels(p, image, size, ratio), options = optionsFor(p, o);
  return (await away(px, size, options)) ?? doodle(px, size, options);
}
/** The pen network needs a real graphics chip. Without one, or if it fails or takes too long once, the lines are traced for the rest of the visit. */
let pen: boolean | undefined;
const drawnBefore = new Map<string, Promise<Drawn | undefined>>();
function chip(): boolean {
  const g = document.createElement('canvas').getContext('webgl2'); if (!g) return false;
  const info = g.getExtension('WEBGL_debug_renderer_info'), name = String(g.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : g.RENDERER));
  g.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|software|basic render/i.test(name);
}
/** The lines depend only on the scene, so a change of colour or detail uses them again, also while they are still being drawn. */
function penFor(p: Photo, image: Drawable, o: Doc['postcard']): Promise<Drawn | undefined> {
  if (!(pen ??= chip())) return Promise.resolve(undefined);
  const key = sceneKey(p, o); let job = drawnBefore.get(key);
  if (!job) {
    job = lines(p, image, cardRatio(o.shape)).then((d) => { if (!d) drawnBefore.delete(key); return d; });
    drawnBefore.set(key, job); if (drawnBefore.size > 8) drawnBefore.delete(drawnBefore.keys().next().value!);
  }
  return job;
}
async function lines(p: Photo, image: Drawable, ratio: number): Promise<Drawn | undefined> {
  let timer = 0;
  try {
    const { penLines, penSize, warmPen } = await import('../pen/model'), size = penSize(ratio), px = pixels(p, image, size, ratio); await warmPen();
    return { ink: await Promise.race([penLines(px, size), new Promise<never>((_, no) => { timer = window.setTimeout(() => no(new Error('slow')), 30_000); })]), ...size };
  } catch (e) { console.warn('The pen lines are traced instead.', e); if (navigator.onLine) pen = false; return undefined; } finally { clearTimeout(timer); }
}
export function doodleFor(p: Photo, o: Doc['postcard']): Promise<Doodle> {
  const key = doodleKey(p, o), ready = done.get(key), m = mediaOf(p);
  if (ready) return Promise.resolve(ready);
  if (!m) return Promise.reject(new Error(`The photo for ${p.name} is still loading. Try again in a moment.`));
  let job = going.get(key);
  if (!job) {
    const ratio = cardRatio(o.shape), size = rasterFor(ratio), px = pixels(p, m.preview, size, ratio), options = optionsFor(p, o);
    // Without a worker the page draws it itself, which takes about half a second.
    job = penFor(p, m.preview, o).then(async (drawn) => (await away(px, size, options, drawn)) ?? doodle(px, size, options, drawn)).then((d) => { done.set(key, d); if (done.size > 16) done.delete(done.keys().next().value!); return d; }).finally(() => going.delete(key));
    going.set(key, job);
  }
  return job;
}

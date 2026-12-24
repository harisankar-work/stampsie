import { doodle, type DoodleOptions, type Drawn } from '../core/doodle';

/** Draws away from the page, so the page never stops while it works. */
self.onmessage = (e: MessageEvent<{ id: number; px: Uint8ClampedArray; options: DoodleOptions; drawn?: Drawn }>) => {
  const { id, px, options, drawn } = e.data;
  try { self.postMessage({ id, drawing: doodle(px, options, drawn) }); } catch { self.postMessage({ id, drawing: null }); }
};

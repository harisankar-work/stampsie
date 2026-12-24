import { doodle, type DoodleOptions } from '../core/doodle';

/** Draws away from the page, so the page never stops while it works. */
self.onmessage = (e: MessageEvent<{ id: number; px: Uint8ClampedArray; options: DoodleOptions }>) => {
  const { id, px, options } = e.data;
  try { self.postMessage({ id, drawing: doodle(px, options) }); } catch { self.postMessage({ id, drawing: null }); }
};

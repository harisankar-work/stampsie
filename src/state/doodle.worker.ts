import { doodle, type DoodleOptions, type Drawn } from '../core/doodle';
import type { Size } from '../core/types';

/** Draws away from the page, so the page never stops while it works. */
self.onmessage = (e: MessageEvent<{ id: number; px: Uint8ClampedArray; size: Size; options: DoodleOptions; drawn?: Drawn }>) => {
  const { id, px, size, options, drawn } = e.data;
  try { self.postMessage({ id, drawing: doodle(px, size, options, drawn) }); } catch { self.postMessage({ id, drawing: null }); }
};

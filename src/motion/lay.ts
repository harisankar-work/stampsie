import { context } from '../core/canvas';
import { cutHole, drawDie, drawPrint, punchLayout } from '../core/punch';
import type { Crop, Drawable, Look } from '../core/types';

interface Lay { look: Look; crop: Crop; image: Drawable; w: number; h: number; room: { w: number; h: number }; scene: HTMLElement; print: HTMLCanvasElement; die: HTMLCanvasElement; dpr: number; most?: number }
/** Lays the whole picture on the counter with the puncher over it, sized to fit the room. */
export function layPuncher({ look, crop, image, w, h, room, scene, print, die, dpr, most }: Lay) {
  const at = punchLayout(look, crop, image, w, h, most), b = at.body;
  const k = Math.max(0.25, Math.min(1, (room.w - 20) / b.w, (room.h - 20) / b.h)), q = Math.min(k * dpr, 1800 / Math.max(b.w, b.h));
  const rest = `translate(${(w / 2 - b.x - b.w / 2) * k}px,${(h / 2 - b.y - b.h / 2) * k}px) scale(${k})`;
  const on = (c: HTMLCanvasElement, r: typeof b) => {
    c.width = Math.round(r.w * q); c.height = Math.round(r.h * q);
    Object.assign(c.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    const x = context(c); x.setTransform(q, 0, 0, q, -r.x * q, -r.y * q);
    return x;
  };
  /** Draws the print, with the puncher left where it is. What reaches past the puncher is drawn as far as the room goes. */
  const slide = (to: Crop) => {
    const p = punchLayout(look, to, image, w, h), f = p.full, mx = Math.max(0, room.w / k - b.w) / 2, my = Math.max(0, room.h / k - b.h) / 2;
    const l = Math.min(b.x, Math.max(f.x, b.x - mx)), t = Math.min(b.y, Math.max(f.y, b.y - my)), r = Math.max(b.x + b.w, Math.min(f.x + f.w, b.x + b.w + mx)), d = Math.max(b.y + b.h, Math.min(f.y + f.h, b.y + b.h + my));
    const x = on(print, { x: l, y: t, w: r - l, h: d - t });
    drawPrint(x, p, look, to, image, w, h);
    return x;
  };
  const paper = slide(crop);
  drawDie(on(die, b), at, look, w, h, q);
  scene.style.transform = rest; scene.style.setProperty('--u', `${Math.min(w, h)}px`);
  return { rest, k, slide, reach: b.h + h / 2 + room.h / k, cut: () => cutHole(paper, look, w, h, q) };
}

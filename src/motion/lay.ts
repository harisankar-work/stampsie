import { context } from '../core/canvas';
import { cutHole, drawDie, drawPrint, punchLayout } from '../core/punch';
import type { Crop, Drawable, Look } from '../core/types';

interface Lay { look: Look; crop: Crop; image: Drawable; w: number; h: number; room: { w: number; h: number }; scene: HTMLElement; print: HTMLCanvasElement; die: HTMLCanvasElement; dpr: number }
/** Lays the whole picture on the counter with the puncher over it, sized to fit the room. */
export function layPuncher({ look, crop, image, w, h, room, scene, print, die, dpr }: Lay) {
  const at = punchLayout(look, crop, image, w, h), b = at.body;
  const k = Math.max(0.25, Math.min(1, (room.w - 20) / b.w, (room.h - 20) / b.h)), q = Math.min(k * dpr, 1800 / Math.max(b.w, b.h));
  const rest = `translate(${(w / 2 - b.x - b.w / 2) * k}px,${(h / 2 - b.y - b.h / 2) * k}px) scale(${k})`;
  const on = (c: HTMLCanvasElement) => {
    c.width = Math.round(b.w * q); c.height = Math.round(b.h * q);
    Object.assign(c.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
    const x = context(c); x.setTransform(q, 0, 0, q, -b.x * q, -b.y * q);
    return x;
  };
  const paper = on(print);
  drawPrint(paper, at, look, crop, image, w, h); drawDie(on(die), at, look, w, h, q);
  scene.style.transform = rest; scene.style.setProperty('--u', `${Math.min(w, h)}px`);
  return { rest, reach: b.h + h / 2 + room.h / k, cut: () => cutHole(paper, look, w, h, q) };
}

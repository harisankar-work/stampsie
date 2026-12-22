import { cropMath, drawCrop } from './crop';
import { edgeMask } from './edges';
import { photoBox } from './stamp';
import type { Crop, Drawable, Look, Size } from './types';

/** All measured in stamp pixels, with the stamp's top left at 0,0. The stamp is cut exactly where its own picture sits, so photo and stamp line up. */
export interface PunchLayout {
  /** The paper print, turned by `angle` about the middle of the stamp's picture. */
  paper: { x: number; y: number; w: number; h: number; cx: number; cy: number; angle: number };
  /** The upright box that the punch covers: the whole print and a little more, unless `most` holds it back. */
  body: { x: number; y: number; w: number; h: number };
  /** The upright box round the whole print. */
  full: { x: number; y: number; w: number; h: number };
}

/** `most` is how far the punch may reach past the stamp, as a share of its short side. Without it, zooming in would shrink the window to nothing. */
export function punchLayout(look: Look, crop: Crop, photo: Size, w: number, h: number, most = Infinity): PunchLayout {
  const S = Math.min(w, h), b = photoBox(look, w, h), { scale, slackX, slackY } = cropMath(crop, photo, b.w, b.h);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, angle = (crop.angle * Math.PI) / 180, cs = Math.cos(angle), sn = Math.sin(angle);
  const turned = crop.quarterTurns % 2, iw = (turned ? photo.height : photo.width) * scale, ih = (turned ? photo.width : photo.height) * scale;
  const mx = crop.x * slackX, my = crop.y * slackY, pad = S * 0.06;
  let l = mx - iw / 2, r = mx + iw / 2, t = my - ih / 2, d = my + ih / 2;
  // The print has a white border wide enough to leave paper all round the hole.
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]] as const) {
    const u = (x - cx) * cs + (y - cy) * sn, v = -(x - cx) * sn + (y - cy) * cs;
    l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, v); d = Math.max(d, v);
  }
  l -= pad; r += pad; t -= pad; d += pad;
  const xs = [l, r, l, r].map((u, i) => cx + u * cs - (i < 2 ? t : d) * sn), ys = [l, r, l, r].map((u, i) => cy + u * sn + (i < 2 ? t : d) * cs);
  const box = (x: number, y: number, x1: number, y1: number) => ({ x, y, w: x1 - x, h: y1 - y }), far = most * S;
  const x = Math.min(...xs) - pad, y = Math.min(Math.min(...ys) - pad, -S * 0.27), x1 = Math.max(...xs) + pad, y1 = Math.max(...ys) + pad;   // room for the hinge above the window
  return { paper: { x: l, y: t, w: r - l, h: d - t, cx, cy, angle }, body: box(Math.max(x, -far), Math.max(y, -far), Math.min(x1, w + far), Math.min(y1, h + far)), full: box(x, y, x1, y1) };
}

type Ctx = CanvasRenderingContext2D;
/** The whole photo as a print on buff paper, before it is cut. Buff, so that a white stamp stands out from it. `x` is already scaled to stamp pixels. */
export function drawPrint(x: Ctx, { paper: p }: PunchLayout, look: Look, crop: Crop, im: Drawable, w: number, h: number) {
  const b = photoBox(look, w, h);
  x.save(); x.translate(p.cx, p.cy); x.rotate(p.angle); x.fillStyle = '#f1dfc0'; x.fillRect(p.x, p.y, p.w, p.h); x.restore();
  x.save(); x.translate(b.x, b.y); drawCrop(x, crop, im, b.w, b.h); x.restore();
}
/** Cuts the stamp's outline out of whatever is drawn. The stamp then shows through from below. */
export function cutHole(x: Ctx, look: Look, w: number, h: number, q: number) {
  x.save(); x.globalCompositeOperation = 'destination-out'; x.drawImage(edgeMask(look.edge, Math.round(w * q), Math.round(h * q)), 0, 0, w, h); x.restore();
}
/** The body of the puncher: an enamelled plate over the whole print, a steel die in the shape of the stamp, and the hinge for the lever. */
export function drawDie(x: Ctx, { body: b }: PunchLayout, look: Look, w: number, h: number, q: number) {
  const S = Math.min(w, h), oval = look.edge === 'round', e = S * 0.05;
  const plate = (k: number) => { x.beginPath(); x.roundRect(b.x + k, b.y + k, b.w - 2 * k, b.h - 2 * k, S * 0.09 - k); };
  const ring = (k: number) => { x.beginPath(); if (oval) x.ellipse(w / 2, h / 2, w / 2 + k, h / 2 + k, 0, 0, 7); else x.roundRect(-k, -k, w + 2 * k, h + 2 * k, k * 0.6); };
  const ramp = (x0: number, y0: number, x1: number, y1: number, colours: string[]) => { const g = x.createLinearGradient(x0, y0, x1, y1); colours.forEach((c, i) => g.addColorStop(i / (colours.length - 1), c)); return g; };
  const steel = ['#7d8790', '#f4f7f9', '#aab3ba', '#ffffff', '#87919a'];
  plate(0); x.fillStyle = '#560c07'; x.fill();
  plate(S * 0.012); x.fillStyle = ramp(0, b.y, 0, b.y + b.h, ['#df4a3c', '#c3271d', '#98190f']); x.fill();
  plate(S * 0.03); x.strokeStyle = '#ffffff40'; x.lineWidth = S * 0.006; x.stroke();
  const r = S * 0.022;
  for (const cx of [b.x + S * 0.07, b.x + b.w - S * 0.07]) for (const cy of [b.y + S * 0.07, b.y + b.h - S * 0.07]) {
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = ramp(cx - r, cy - r, cx + r, cy + r, ['#fff', '#7d8790']); x.fill();
    x.beginPath(); x.moveTo(cx - r * 0.6, cy + r * 0.4); x.lineTo(cx + r * 0.6, cy - r * 0.4); x.strokeStyle = '#3a4349'; x.lineWidth = r * 0.3; x.stroke();
  }
  // The hinge: a steel pin between two lugs.
  const y = -S * 0.15, t = S * 0.055;
  x.fillStyle = ramp(0, y - t, 0, y + t, ['#5d666d', '#fff', '#8b959d', '#4b545a']);
  x.beginPath(); x.roundRect(w * 0.06, y - t * 0.6, w * 0.88, t * 1.2, t * 0.6); x.fill();
  for (const cx of [w * 0.05, w * 0.95]) { x.beginPath(); x.roundRect(cx - S * 0.045, y - t * 1.35, S * 0.09, t * 2.7, S * 0.02); x.fillStyle = '#560c07'; x.fill(); x.beginPath(); x.arc(cx, y, t * 0.5, 0, 7); x.fillStyle = '#e8edf0'; x.fill(); }
  ring(e); x.fillStyle = ramp(0, 0, w, h, steel); x.fill(); x.strokeStyle = '#560c07'; x.lineWidth = S * 0.01; x.stroke();
  ring(e * 0.45); x.strokeStyle = '#5d666d88'; x.lineWidth = S * 0.004; x.stroke();
  cutHole(x, look, w, h, q);
}

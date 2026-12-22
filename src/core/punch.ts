import { cropMath, drawCrop } from './crop';
import { edgeMask } from './edges';
import { photoBox } from './stamp';
import type { Crop, Drawable, Look, Size } from './types';

/** All measured in stamp pixels, with the stamp's top left at 0,0. The stamp is cut exactly where its own picture sits, so photo and stamp line up. */
export interface PunchLayout {
  /** The paper print, turned by `angle` about the middle of the stamp's picture. */
  paper: { x: number; y: number; w: number; h: number; cx: number; cy: number; angle: number };
  /** The upright box that the punch covers: the whole print and a little more. */
  body: { x: number; y: number; w: number; h: number };
}

export function punchLayout(look: Look, crop: Crop, photo: Size, w: number, h: number): PunchLayout {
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
  const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { paper: { x: l, y: t, w: r - l, h: d - t, cx, cy, angle }, body: { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y } };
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
/** The body of the punch: a wooden plate over the whole print, with a brass die in the shape of the stamp. */
export function drawDie(x: Ctx, { body: b }: PunchLayout, look: Look, w: number, h: number, q: number) {
  const S = Math.min(w, h), oval = look.edge === 'round', plate = () => { x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, S * 0.06); };
  const ring = (k: number) => { x.beginPath(); if (oval) x.ellipse(w / 2, h / 2, w / 2 + k, h / 2 + k, 0, 0, 7); else x.roundRect(-k, -k, w + 2 * k, h + 2 * k, k * 0.7); };
  const wood = x.createLinearGradient(0, b.y, 0, b.y + b.h), brass = x.createLinearGradient(0, 0, w, h);
  wood.addColorStop(0, '#8a4a20'); wood.addColorStop(0.5, '#6b3414'); wood.addColorStop(1, '#4a210c');
  for (const [i, c] of ['#9a6a10', '#ffe59a', '#c9962c', '#fff0b8', '#8a5b0c'].entries()) brass.addColorStop(i / 4, c);
  plate(); x.fillStyle = wood; x.fill();
  x.save(); plate(); x.clip(); x.strokeStyle = '#2a100433'; x.lineWidth = S * 0.008;
  for (let i = 1; i < 14; i++) { const y = b.y + (b.h * i) / 14; x.beginPath(); x.moveTo(b.x, y); x.bezierCurveTo(b.x + b.w * 0.3, y + S * 0.03, b.x + b.w * 0.6, y - S * 0.03, b.x + b.w, y); x.stroke(); }
  x.restore();
  plate(); x.strokeStyle = '#d99a5699'; x.lineWidth = S * 0.012; x.stroke();
  const e = S * 0.045;
  ring(e); x.fillStyle = brass; x.fill(); x.strokeStyle = '#3d1c0a'; x.lineWidth = S * 0.008; x.stroke();
  cutHole(x, look, w, h, q);
}

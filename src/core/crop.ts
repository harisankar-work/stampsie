import { clamp } from './formats';
import type { Crop, Drawable, Size } from './types';

/** Scale and spare room for a photo in a w by h window. The photo always covers the window. */
export function cropMath(c: Crop, photo: Size, w: number, h: number) {
  const a = (Math.abs(c.angle) * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
  const turned = c.quarterTurns % 2, iw = turned ? photo.height : photo.width, ih = turned ? photo.width : photo.height;
  const bw = w * cs + h * sn, bh = w * sn + h * cs, scale = Math.max(bw / iw, bh / ih) * c.zoom;
  return { scale, slackX: Math.max(0, (iw * scale - bw) / 2), slackY: Math.max(0, (ih * scale - bh) / 2) };
}
/** Draws the photo with the window's top left at 0,0. It is not clipped, so the crop screen can show what is outside. */
export function drawCrop(x: CanvasRenderingContext2D, c: Crop, im: Drawable, w: number, h: number, spin = 0) {
  const { scale, slackX, slackY } = cropMath(c, im, w, h);
  x.save();
  x.imageSmoothingQuality = 'high';
  x.translate(w / 2, h / 2); x.rotate(((c.angle + spin) * Math.PI) / 180); x.translate(c.x * slackX, c.y * slackY);
  if (c.flip) x.scale(-1, 1);
  x.rotate((c.quarterTurns * Math.PI) / 2); x.scale(scale, scale);
  x.drawImage(im, -im.width / 2, -im.height / 2);
  x.restore();
}
/** Moves the crop by a pointer distance measured in the same units as w and h. */
export function panCrop(c: Crop, photo: Size, w: number, h: number, dx: number, dy: number): Crop {
  const { slackX, slackY } = cropMath(c, photo, w, h), a = (-c.angle * Math.PI) / 180;
  const u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a);
  return { ...c, x: slackX > 0.01 ? clamp(c.x + u / slackX, -1, 1) : c.x, y: slackY > 0.01 ? clamp(c.y + v / slackY, -1, 1) : c.y };
}
/** Changes zoom while keeping the middle of the window on the same part of the photo. */
export function zoomCrop(c: Crop, photo: Size, w: number, h: number, zoom: number): Crop {
  const next = { ...c, zoom: clamp(zoom, 1, 4) }, a = cropMath(c, photo, w, h), b = cropMath(next, photo, w, h), k = b.scale / a.scale;
  return {
    ...next,
    x: b.slackX > 0.01 ? clamp((c.x * a.slackX * k) / b.slackX, -1, 1) : c.x,
    y: b.slackY > 0.01 ? clamp((c.y * a.slackY * k) / b.slackY, -1, 1) : c.y,
  };
}
export const quarterTurn = (c: Crop): Crop => ({ ...c, quarterTurns: ((c.quarterTurns + 1) % 4) as Crop['quarterTurns'], x: -c.y, y: c.x });

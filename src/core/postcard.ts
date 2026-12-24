import { drawCrop } from './crop';
import { drawDoodle, type Doodle } from './doodle';
import type { Crop, Drawable } from './types';

/** A postcard is 3:4. Each half is exactly 3:2, and both show the same part of the photo. */
export const CARD = { width: 1000, height: 4000 / 3, half: 2000 / 3 };

/** Draws the postcard from 0,0 in a box 1000 wide. Nothing lies between the halves. */
export function drawPostcard(x: CanvasRenderingContext2D, photo: Drawable | null, crop: Crop, drawing: Doodle | null, share = 1) {
  x.save(); x.translate(0, CARD.half);
  if (drawing) drawDoodle(x, drawing, share);
  x.restore();
  x.save(); x.beginPath(); x.rect(0, 0, CARD.width, CARD.half); x.clip();
  if (photo) drawCrop(x, crop, photo, CARD.width, CARD.half);
  x.restore();
}

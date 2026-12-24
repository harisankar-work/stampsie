import { context, free, make } from './canvas';
import { lch, toLch } from './colour';
import { rgb } from './draw';
import { cardSides } from './formats';
import { drawHand } from './handstamp';
import type { CardShape, Size } from './types';

export const FPS = 30;
/** When things happen, in seconds. */
const TURN = 1.5, TURNED = 2.1, FALL = 2.25, STUCK = 2.59, DOWN = 2.8, HIT = 3.14, UP = 3.25, GONE = 3.6;
/** The parts of a card, each the size of the card, as they are drawn for the screen and the files. */
export interface Sides { front: HTMLCanvasElement; base: HTMLCanvasElement; stamp: HTMLCanvasElement; mark: HTMLCanvasElement | null; stampAt: [number, number]; markAt: [number, number]; tint: string }

/** A soft version of one of the drawing's colours, to lay the card on. */
export function tableColour(c: string): string { const [, strength, hue] = toLch(...rgb(c)); return lch(0.87, Math.min(0.07, strength * 0.45), hue); }
/** Long enough to read the message once, at an easy pace. */
export const filmLength = (message: string) => GONE + Math.min(18, Math.max(2.4, 1.6 + message.trim().length / 16));
/** The film has the card's shape. Both sides are even, which video needs. */
export function filmSize(shape: CardShape, short: number): Size { const [a, b] = cardSides(shape), k = short / Math.min(a, b), even = (v: number) => Math.round((v * k) / 2) * 2; return { width: even(a), height: even(b) }; }
/** The card inside the film, with room round it to turn in. */
export const cardInFilm = (s: Size): Size => ({ width: Math.round(s.width * 0.82), height: Math.round(s.height * 0.82) });

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const slow = (k: number) => 1 - (1 - k) ** 3, fast = (k: number) => k ** 2.4, mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** One moment of the film. The same moment always gives the same picture. */
export function drawFilm(x: CanvasRenderingContext2D, size: Size, s: Sides, t: number) {
  const { width: W, height: H } = size, w = s.front.width, h = s.front.height, u = Math.min(w, h);
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.imageSmoothingQuality = 'high';
  x.fillStyle = s.tint; x.fillRect(0, 0, W, H);
  const k = part(t, TURN, TURNED), first = k < 0.4, angle = first ? (Math.PI / 2) * fast(k / 0.4) : (-Math.PI / 2) * (1 - slow((k - 0.4) / 0.6)), turning = k > 0 && k < 1;
  const jolt = t >= HIT ? 1 - slow(part(t, HIT, HIT + 0.24)) : 0, grow = (turning ? 1 + 0.05 * Math.sin(k * Math.PI) : 1) * (1 - 0.015 * jolt);
  x.translate(W / 2, H / 2 + jolt * 0.006 * u); x.scale(grow, grow);
  // Only the shadow is wanted, so the shape that casts it stands outside the picture.
  x.save(); x.shadowColor = 'rgba(20,35,63,.36)'; x.shadowBlur = 0.05 * u; x.shadowOffsetX = 3 * W * grow; x.shadowOffsetY = 0.022 * u; x.translate(-3 * W, 0); x.fillStyle = '#000'; outline(x, w, h, angle); x.fill(); x.restore();
  if (turning) { turned(x, first ? s.front : s.base, angle); return; }
  if (!k) { x.drawImage(s.front, -w / 2, -h / 2); return; }
  x.translate(-w / 2, -h / 2); x.drawImage(s.base, 0, 0);
  if (t >= FALL) {
    const f = part(t, FALL, STUCK), e = fast(f), land = t < STUCK ? 1 : 1 - 0.05 * (1 - slow(part(t, STUCK, STUCK + 0.16)));
    x.save(); x.globalAlpha = Math.min(1, f * 3); x.translate(s.stampAt[0], s.stampAt[1] - u * 0.16 * (1 - e)); x.rotate(0.15 * (1 - e)); const z = mix(1.7, 1, e) * land; x.scale(z, z);
    x.drawImage(s.stamp, -s.stampAt[0], -s.stampAt[1]); x.restore();
  }
  if (!s.mark) return;
  if (t >= HIT) { x.globalCompositeOperation = 'multiply'; x.drawImage(s.mark, 0, 0); x.globalCompositeOperation = 'source-over'; }
  if (t > DOWN && t < GONE) {
    const away = t < HIT ? 1 - fast(part(t, DOWN, HIT)) : fast(part(t, UP, GONE));
    x.save(); x.globalAlpha = Math.min(1, (1 - away) * 2.4); x.translate(s.markAt[0], s.markAt[1] + u * 0.06 - away * u * 0.34); x.rotate(away * 0.19); drawHand(x, u); x.restore();
  }
}
/** Where an upright line of the card is seen once it is turned, and how much nearer it is. */
const seen = (w: number, h: number, angle: number) => { const eye = 4 * Math.max(w, h), c = Math.cos(angle), s = Math.sin(angle); return (v: number) => { const near = eye / (eye - v * s); return { X: v * c * near, near }; }; };
function outline(x: CanvasRenderingContext2D, w: number, h: number, angle: number) {
  const at = seen(w, h, angle), l = at(-w / 2), r = at(w / 2);
  x.beginPath(); x.moveTo(l.X, (-h * l.near) / 2); x.lineTo(r.X, (-h * r.near) / 2); x.lineTo(r.X, (h * r.near) / 2); x.lineTo(l.X, (h * l.near) / 2); x.closePath();
}
/** A picture turned about its upright middle line, seen from close by. It is drawn in thin upright slices. */
function turned(x: CanvasRenderingContext2D, im: HTMLCanvasElement, angle: number) {
  const w = im.width, h = im.height, n = Math.max(1, Math.round(w / 3)), step = w / n, at = seen(w, h, angle);
  for (let i = 0; i < n; i++) {
    const v = i * step - w / 2, a = at(v), b = at(v + step), tall = h * (a.near + b.near) / 2;
    if (b.X > a.X) x.drawImage(im, i * step, 0, step, h, a.X, -tall / 2, b.X - a.X + 0.7, tall);
  }
  // The side that turns away from the light goes a little darker.
  x.globalAlpha = 0.22 * Math.abs(Math.sin(angle)); x.fillStyle = '#14233f'; outline(x, w, h, angle); x.fill(); x.globalAlpha = 1;
}

/** How large one picture of both sides is. Upright and square cards lie side by side, wide ones one above the other. */
export function pairSize(card: Size): Size { const g = Math.round(Math.min(card.width, card.height) * 0.07); return card.width > card.height ? { width: card.width + 2 * g, height: card.height * 2 + 3 * g } : { width: card.width * 2 + 3 * g, height: card.height + 2 * g }; }
export function makePair(front: HTMLCanvasElement, back: HTMLCanvasElement, tint: string): HTMLCanvasElement {
  const { width: w, height: h } = front, size = pairSize(front), g = Math.round(Math.min(w, h) * 0.07), cv = make(size.width, size.height), x = context(cv);
  x.fillStyle = tint; x.fillRect(0, 0, size.width, size.height);
  x.shadowColor = 'rgba(20,35,63,.32)'; x.shadowBlur = g * 0.5; x.shadowOffsetY = g * 0.18;
  x.drawImage(front, g, g); if (w > h) x.drawImage(back, g, h + 2 * g); else x.drawImage(back, w + 2 * g, g);
  free(front); free(back); return cv;
}

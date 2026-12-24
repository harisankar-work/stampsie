import { context } from '../core/canvas';
import { drawHand, HAND } from '../core/handstamp';
import { sound } from './sound';

const calm = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
const part = (name: string, into: HTMLElement, tag = 'div') => { const e = document.createElement(tag); e.className = name; into.append(e); return e; };
/** How far the foot of the tool is above the edge of its picture, as a share of the card. */
const FOOT = 0.03;
type Draw = (x: CanvasRenderingContext2D) => void;
export interface Back { /** Width of the card in the units the parts are drawn in. */ units: number; base: Draw; stamp: Draw; mark: Draw | null; stampAt: [number, number]; markAt: [number, number] }

/** The back of a postcard: the stamp drops into its corner, and a wooden hand stamp thumps the postmark over it. A new call takes over from the last. */
export class PostDesk {
  private sheet: HTMLElement; private base: HTMLCanvasElement; private stamp: HTMLCanvasElement; private mark: HTMLCanvasElement; private hand: HTMLCanvasElement;
  private w = 0; private h = 0; private turn = 0; private live: Animation[] = []; private back: Back | null = null;
  constructor(private bed: HTMLElement) {
    bed.classList.add('desk'); bed.dataset.phase = 'done'; this.sheet = part('pressed', bed);
    [this.base, this.stamp, this.mark] = ['written', 'stuck', 'marked'].map((n) => part(n, this.sheet, 'canvas') as HTMLCanvasElement) as [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
    this.hand = part('handstamp', bed, 'canvas') as HTMLCanvasElement;
  }
  remove() { this.stop(); this.sheet.remove(); this.hand.remove(); }
  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; Object.assign(this.bed.style, { width: `${w}px`, height: `${h}px` }); this.bed.style.setProperty('--u', `${Math.min(w, h)}px`); this.paint();
  }
  /** Shows the back as it is now. Writing while the stamp is still coming down does not stop it. */
  show(back: Back) { this.back = back; this.paint(); }
  /** Puts the stamp and the postmark on again, after `wait` seconds. */
  async post(wait = 0) {
    this.stop(); const b = this.back, now = this.turn;
    if (!b || calm()) return;
    this.bed.dataset.phase = 'post';
    const k = this.w / b.units, u = Math.min(this.w, this.h), later = (a: Animation, f: () => void) => { a.finished.then(() => { if (now === this.turn) f(); }).catch(() => {}); };
    this.stamp.style.transformOrigin = b.stampAt.map((v) => `${v * k}px`).join(' ');
    const fall = this.run(this.stamp, [{ transform: `translateY(${-u * 0.16}px) rotate(9deg) scale(1.7)`, opacity: 0 }, { transform: `translateY(${-u * 0.1}px) rotate(6deg) scale(1.5)`, opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], 0.34, 'cubic-bezier(.5,0,.9,.6)', wait);
    later(fall, () => { sound('stick'); this.run(this.stamp, [{ transform: 'scale(.95)' }, { transform: 'none' }], 0.16, 'ease-out'); });
    let last = fall;
    if (b.mark) {
      const [mx, my] = b.markAt.map((v) => v * k) as [number, number], hit = wait + 0.34 + 0.2 + 0.34, high = `translate(-50%, -100%) translateY(${-u * 0.34}px) rotate(11deg)`, flat = 'translate(-50%, -100%)';
      Object.assign(this.hand.style, { left: `${mx}px`, top: `${my + u * (0.06 + FOOT)}px` });
      this.run(this.mark, [{ opacity: 0 }, { opacity: 0 }], hit, 'linear');
      const down = this.run(this.hand, [{ transform: high, opacity: 0 }, { transform: `translate(-50%, -100%) translateY(${-u * 0.22}px) rotate(5deg)`, opacity: 1, offset: 0.5 }, { transform: flat, opacity: 1 }], 0.34, 'cubic-bezier(.6,0,.9,.5)', hit - 0.34);
      later(down, () => {
        sound('thump'); navigator.vibrate?.(22);
        for (const a of this.mark.getAnimations()) a.cancel();
        this.run(this.sheet, [{ transform: 'translateY(4px) scale(.985)' }, { transform: 'none' }], 0.24, 'cubic-bezier(.2,.8,.3,1)');
      });
      last = this.run(this.hand, [{ transform: flat, opacity: 1 }, { transform: flat, opacity: 1, offset: 0.24 }, { transform: high, opacity: 0 }], 0.46, 'cubic-bezier(.4,0,.6,1)', hit, 'forwards');
    }
    await last.finished.catch(() => {});
    if (now === this.turn) this.stop();
  }
  private stop() { this.turn++; for (const a of this.live) a.cancel(); this.live = []; this.bed.dataset.phase = 'done'; }
  private run(e: Element, k: Keyframe[], seconds: number, easing: string, delay = 0, fill: FillMode = 'both') { const a = e.animate(k, { duration: seconds * 1000, delay: delay * 1000, easing, fill }); this.live.push(a); return a; }
  private paint() {
    const b = this.back; if (!this.w || !b) return;
    const dpr = Math.min(2.5, devicePixelRatio || 1), k = (this.w * dpr) / b.units;
    for (const [c, draw] of [[this.base, b.base], [this.stamp, b.stamp], [this.mark, b.mark]] as const) { c.width = Math.round(this.w * dpr); c.height = Math.round(this.h * dpr); const x = context(c); x.scale(k, k); draw?.(x); }
    // Room round the tool for its shadow, and a foot that stands on the lower edge.
    const u = Math.min(this.w, this.h), W = u * HAND.w * 1.3, H = u * HAND.h * 1.1, c = this.hand; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); Object.assign(c.style, { width: `${W}px`, height: `${H}px` });
    const x = context(c); x.scale(dpr, dpr); x.translate(W / 2, H - u * FOOT); drawHand(x, u);
  }
}

/** Turns a card over: one face goes edge on, then the other comes round. */
export function turnOver(from: HTMLElement, to: HTMLElement, way: 1 | -1) {
  if (calm()) return;
  const at = (deg: number, k: number) => `perspective(1300px) scale(${k}) rotateY(${deg}deg)`, shown = 'visible';
  for (const e of [from, to]) for (const a of e.getAnimations()) a.cancel();
  from.animate([{ transform: at(0, 1), visibility: shown }, { transform: at(90 * way, 1.05), visibility: shown }], { duration: 170, easing: 'cubic-bezier(.5,0,.9,.6)' });
  to.animate([{ transform: at(-90 * way, 1.05) }, { transform: at(7 * way, 1.01), offset: 0.7 }, { transform: at(0, 1) }], { duration: 330, delay: 170, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' });
  sound('peel');
}

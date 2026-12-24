import { context } from '../core/canvas';
import { drawCrop } from '../core/crop';
import { BLACK, drawDoodle, type Doodle } from '../core/doodle';
import type { Crop, Drawable } from '../core/types';
import { sound } from './sound';

const calm = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
const hung = (deg: number, y = 0) => `perspective(1400px) translateY(${y}%) rotateX(${deg}deg)`;
const part = (name: string, into: HTMLElement, tag = 'div') => { const e = document.createElement(tag); e.className = name; into.append(e); return e; };

/**
 * A small screen-printing press for postcards. The photo lies on the bed and an inked screen swings down over it.
 * The squeegee pulls the colours down and pushes the black lines back up, the screen lifts, and the finished card is left.
 * The app and the landing page both use it. A new call always takes over from the one before, so nothing has to wait.
 */
export class PrintPress {
  private sheet: HTMLElement; private under: HTMLCanvasElement; private colours: HTMLCanvasElement; private card: HTMLCanvasElement;
  private screen: HTMLElement; private blade: HTMLElement;
  private w = 0; private h = 0; private turn = 0; private live: Animation[] = []; private down: Promise<unknown> = Promise.resolve();
  private photo: { image: Drawable; crop: Crop } | null = null; private drawing: Doodle | null = null; private before: Doodle | null = null;

  constructor(private bed: HTMLElement) {
    bed.classList.add('bed'); bed.dataset.phase = 'empty';
    this.sheet = part('pressed', bed);
    this.under = part('under', this.sheet, 'canvas') as HTMLCanvasElement; this.colours = part('colours', this.sheet, 'canvas') as HTMLCanvasElement; this.card = part('final', this.sheet, 'canvas') as HTMLCanvasElement;
    this.screen = part('screen', bed); this.blade = part('blade', part('deck', this.screen));
  }
  remove() { this.stop(); this.sheet.remove(); this.screen.remove(); }

  /** The size of the card on the page. */
  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; Object.assign(this.bed.style, { width: `${w}px`, height: `${h}px` }); this.bed.style.setProperty('--u', `${Math.min(w, h)}px`);
    this.paint();
  }
  /** Only the photo, while it is being moved. */
  lay(image: Drawable, crop: Crop) { this.stop(); this.photo = { image, crop }; this.before = null; this.paint('under'); this.phase('photo'); }
  /** The screen comes down over the photo, and the squeegee spreads the ink until the drawing is ready. */
  wait() {
    this.stop(); this.phase('wait');
    if (calm()) return;
    const drop = this.run(this.screen, [{ transform: hung(64, -70), opacity: 0 }, { transform: hung(40, -12), opacity: 1, offset: 0.55 }, { transform: hung(0), opacity: 1 }], 0.32, 'cubic-bezier(.4,0,.7,1)'), mine = this.turn;
    this.down = drop.finished.then(() => {
      if (mine !== this.turn) return;
      sound('stick'); this.wet('#e9c33f');
      this.live.push(this.blade.animate([{ transform: 'none' }, { transform: `translateY(${this.h}px)` }], { duration: 1300, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }));
    }).catch(() => {});
  }
  /** Shows a finished card at once. */
  still(d: Doodle) { this.stop(); this.drawing = d; this.photo = null; this.before = null; this.paint(); this.phase('done'); }
  /** Prints the drawing. `full` uses the screen, over the photo. Otherwise one pull puts the new drawing over the old one. */
  async print(d: Doodle, full: boolean) {
    if (calm() || (!full && !this.drawing)) return this.still(d);
    const mine = this.turn; if (full) await this.down;
    if (mine !== this.turn) return;
    const from = full ? new DOMMatrix(getComputedStyle(this.blade).transform).m42 : 0;
    this.stop(); this.before = full ? null : this.drawing; this.drawing = d; this.paint(); this.phase(full ? 'print' : 'over');
    const now = this.turn, y = `translateY(${this.h}px)`, end = 'inset(0)', later = (a: Animation, f: () => void) => { a.finished.then(() => { if (now === this.turn) f(); }).catch(() => {}); };
    this.wet(d.fills[0]?.c ?? BLACK);
    if (!full) {
      sound('pull'); this.run(this.blade, [{ transform: 'none' }, { transform: y }], 0.5, 'cubic-bezier(.5,.1,.4,1)');
      await this.run(this.card, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: end }], 0.5, 'cubic-bezier(.5,.1,.4,1)').finished.catch(() => {});
    } else {
      // Each reveal keeps the same time as the squeegee, so the ink appears right behind it.
      const pull = 'cubic-bezier(.45,.05,.45,1)', back = 0.05 + 0.2 * (from / this.h), up = back + 0.66, off = up + 0.56;
      later(this.run(this.blade, [{ transform: `translateY(${from}px)` }, { transform: 'none' }], back, 'ease-out'), () => sound('pull'));
      later(this.run(this.blade, [{ transform: 'none' }, { transform: y }], 0.6, pull, back, 'forwards'), () => { sound('pull'); this.wet(BLACK); });
      this.run(this.colours, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: end }], 0.6, pull, back);
      later(this.run(this.blade, [{ transform: y }, { transform: 'none' }], 0.5, pull, up, 'forwards'), () => sound('peel'));
      this.run(this.card, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: end }], 0.5, pull, up);
      this.run(this.screen, [{ transform: hung(0), opacity: 1 }, { transform: hung(46, -20), opacity: 1, offset: 0.55 }, { transform: hung(66, -90), opacity: 0 }], 0.36, 'cubic-bezier(.4,0,.8,.7)', off);
      // The card comes up off the bed, shows itself and lands.
      const lift = this.run(this.sheet, [
        { transform: 'none', easing: 'cubic-bezier(.2,.8,.3,1)' }, { transform: 'translateY(-18px) rotate(-2.2deg) scale(1.045)', offset: 0.42, easing: 'cubic-bezier(.5,0,.8,.5)' },
        { transform: 'translateY(2px) rotate(.3deg) scale(.992)', offset: 0.78, easing: 'ease-out' }, { transform: 'none' }], 0.6, 'linear', off + 0.12);
      later(this.run(this.bed, [{ opacity: 1 }, { opacity: 1 }], off + 0.12 + 0.46, 'linear'), () => { sound('thump'); navigator.vibrate?.(16); });
      await lift.finished.catch(() => {});
    }
    if (now === this.turn) this.still(d);
  }

  private phase(p: string) { this.bed.dataset.phase = p; }
  private wet(c: string) { this.blade.style.setProperty('--wet', c); }
  private stop() { this.turn++; for (const a of this.live) a.cancel(); this.live = []; this.down = Promise.resolve(); }
  private run(e: Element, k: Keyframe[], seconds: number, easing: string, delay = 0, fill: FillMode = 'both') { const a = e.animate(k, { duration: seconds * 1000, delay: delay * 1000, easing, fill }); this.live.push(a); return a; }
  private paint(only?: 'under') {
    if (!this.w) return;
    const dpr = Math.min(2.5, devicePixelRatio || 1), k = (this.w * dpr) / 1000;
    const on = (c: HTMLCanvasElement, draw: (x: CanvasRenderingContext2D) => void) => { c.width = Math.round(this.w * dpr); c.height = Math.round(this.h * dpr); const x = context(c); x.scale(k, k); draw(x); };
    on(this.under, (x) => { if (this.photo) drawCrop(x, this.photo.crop, this.photo.image, 1000, (1000 * this.h) / this.w); else if (this.before) drawDoodle(x, this.before); });
    if (only || !this.drawing) return;
    const d = this.drawing; on(this.colours, (x) => drawDoodle(x, d, false)); on(this.card, (x) => drawDoodle(x, d));
  }
}

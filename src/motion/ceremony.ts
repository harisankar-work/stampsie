import { sound } from './sound';

/** What the stage hands over. `scene` holds the whole print and the puncher, scaled by `rest` so that all of it fits the stage. `reach` is how far the puncher must rise to leave it. */
export interface StageParts { box: HTMLElement; scene: HTMLElement; print: HTMLElement; punch: HTMLElement; lever: HTMLElement; stamp: HTMLCanvasElement; rest: string; cut: () => void; reach: number; width: number; height: number }
type Prepare = (photoId: string) => Promise<StageParts | null>;
let prepareStage: Prepare | null = null;
export const registerStage = (f: Prepare | null) => { prepareStage = f; };

let skipping = false, running: Promise<boolean> | null = null;
const live = new Set<Animation>();
/** Finishes the current moment at once, and any that follow in the same import. */
export function skip() { if (running) { skipping = true; for (const a of live) a.finish(); } }
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Plays the stamping moment for a photo. Resolves false when it was skipped. */
export const playStage = (photoId: string, ms: number) => start(photoId, (parts) => ceremony(parts, ms));
/** The punch by hand: the puncher is already over the picture. `from` is how far the finger has brought the lever down, and `hop` is what stands on the bench and feels the bang. */
export const playPunch = (photoId: string, from: number, hop: Element[]) => start(photoId, (parts) => byHand(parts, from, hop));
async function start(photoId: string, play: (parts: StageParts) => Promise<void>): Promise<boolean> {
  if (running) await running;
  const parts = document.hidden ? null : await prepareStage?.(photoId);
  if (!parts) return true;
  skipping = false;
  running = play(parts).then(() => !skipping).finally(() => { running = null; });
  return running;
}

/** The lever, hinged above the window. Open, it leans back over the hinge and leaves the window clear. At 90 it is seen edge on, so it does not show: that is how it waits. */
export const lever = (deg: number) => `perspective(1500px) rotateX(${deg}deg)`, WAIT = 90;
const OPEN = 118;
/** Where the lever is now, also in the middle of a transition. */
export const leverAt = (arm: Element) => { const m = new DOMMatrix(getComputedStyle(arm).transform); return Math.atan2(m.m23, m.m22) * 180 / Math.PI; };

/** Starts moves that `skip` can finish. Lengths and delays are shares of `ms`. */
function reel(ms: number) {
  const all: Animation[] = [];
  const run = (el: Element, k: Keyframe[], share: number, easing = 'ease-out', delay = 0, fill: FillMode = 'both') => {
    const a = el.animate(k, { duration: Math.max(1, ms * share), delay: ms * delay, easing, fill });
    all.push(a); live.add(a); a.onfinish = a.oncancel = () => live.delete(a);
    if (skipping) a.finish();
    return a;
  };
  const step = (a: Animation) => a.finished.catch(() => {});
  const after = (a: Animation, f: () => void) => { a.finished.then(() => { if (!skipping) f(); }).catch(() => {}); };
  return { run, step, after, clear: () => { for (const a of all) a.cancel(); } };
}
function tidy({ scene, punch, stamp }: StageParts) { stamp.style.visibility = stamp.style.filter = punch.style.visibility = ''; stamp.classList.remove('popping'); scene.hidden = true; }

/** The gummed side of a stamp, in the shape of the stamp itself. */
function gummed(stamp: HTMLCanvasElement) {
  const c = document.createElement('canvas'), x = c.getContext('2d')!;
  c.width = stamp.width; c.height = stamp.height; c.className = 'stamp back popping'; c.setAttribute('aria-hidden', 'true');
  x.drawImage(stamp, 0, 0);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = '#efe3c6'; x.fillRect(0, 0, c.width, c.height);
  const g = x.createLinearGradient(0, 0, c.width, c.height);
  g.addColorStop(0, '#fff8'); g.addColorStop(0.5, '#fff0'); g.addColorStop(1, '#fff6');
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  return c;
}
/**
 * The lever snaps shut from wherever the finger left it, and the bench jumps. The puncher lifts away,
 * and the stamp turns over once in the air, showing its gummed back, and lands. About 1.6 seconds.
 */
async function byHand(parts: StageParts, from: number, hop: Element[]) {
  const { box, scene, print, punch, lever: arm, stamp, rest, cut, reach, width: w, height: h } = parts;
  if (still()) { tidy(parts); sound('thump'); return; }
  const { run, step, after, clear } = reel(1000);   // so that the numbers below are seconds
  let back: HTMLCanvasElement | null = null;
  scene.hidden = false; punch.style.visibility = ''; stamp.style.visibility = 'hidden';
  try {
    run(stamp, [{ transform: rest }, { transform: rest }], 0.001);
    await step(run(arm, [{ transform: lever(from) }, { transform: lever(0) }], 0.1, 'cubic-bezier(.6,0,1,.7)'));
    if (!skipping) { sound('thump'); navigator.vibrate?.([22, 30, 12]); }
    // The closed lever hides the window, so the picture can be cut and the finished stamp put in the hole unseen.
    cut(); stamp.style.visibility = ''; stamp.style.filter = 'none';
    run(box, [{ transform: 'none' }, { transform: 'translateY(14px) scale(.972)', offset: 0.25 }, { transform: 'translateY(-4px)', offset: 0.6 }, { transform: 'none' }], 0.3, 'ease-out', 0, 'none');
    hop.forEach((el, i) => run(el, [
      { transform: 'none' }, { transform: `translateY(${-12 + (i % 3) * 2}px) rotate(${i % 2 ? 4 : -4}deg)`, offset: 0.4, easing: 'ease-in' },
      { transform: 'none', offset: 0.8 }, { transform: 'translateY(-2px)', offset: 0.9 }, { transform: 'none' },
    ], 0.42, 'ease-out', 0.02 + i * 0.022, 'none'));
    after(run(arm, [{ transform: lever(0) }, { transform: lever(OPEN + 6), offset: 0.75 }, { transform: lever(OPEN) }], 0.24, 'cubic-bezier(.3,.6,.4,1)', 0.13), () => sound('peel'));
    await step(run(punch, [{ transform: 'none' }, { transform: `translateY(${-reach}px) rotate(5deg)` }], 0.3, 'cubic-bezier(.5,0,.8,.6)', 0.235));
    punch.style.visibility = 'hidden';
    stamp.style.filter = ''; stamp.classList.add('popping'); stamp.after(back = gummed(stamp));
    if (!skipping) { sound('pop'); chads(box, w, h, 1000); }
    run(print, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(75%) rotate(9deg)', opacity: 1, offset: 0.85 }, { transform: 'translateY(82%) rotate(9deg)', opacity: 0 }], 0.42, 'ease-in', 0.06);
    // Two sheets turn as one, the back half a turn ahead, and each hides while it faces away.
    const turn = (ahead: number): Keyframe[] => {
      const at = (place: string, deg: number) => `perspective(1100px) ${place} rotateX(${deg + ahead}deg)`;
      return [
        { transform: at(rest, 0), easing: 'cubic-bezier(.2,.7,.4,1)' },
        { transform: at('translate(0px,-12px) scale(.84)', 200), offset: 0.46, easing: 'cubic-bezier(.6,0,.9,.6)' },
        { transform: at('translate(0px,0px) scale(1)', 360), offset: 0.74 },
        { transform: at('translate(0px,-10px) scale(1.015)', 360), offset: 0.85, easing: 'ease-in' },
        { transform: at('translate(0px,0px) scale(1)', 360) },
      ];
    };
    run(back, turn(180), 0.98, 'linear');
    after(run(box, [{ opacity: 1 }, { opacity: 1 }], 0.725, 'linear', 0, 'none'), () => sound('stick'));   // the moment it lands
    await step(run(stamp, turn(0), 0.98, 'linear'));
  } finally {
    back?.remove(); tidy(parts); clear();
  }
}
/**
 * The puncher clamps over the whole picture, its lever snaps down and springs back, and it lifts away.
 * The stamp then pops out of the hole it left, and the rest of the picture drops off the counter.
 */
async function ceremony(parts: StageParts, ms: number) {
  const { box, scene, print, punch, lever: arm, stamp, rest, cut, reach, width: w, height: h } = parts;
  if (still()) { tidy(parts); sound('thump'); return; }
  ms /= 1.28;   // the steps below add up to 1.28, so that `ms` is the whole length
  scene.hidden = false; punch.style.visibility = ''; stamp.style.visibility = 'hidden';
  const { run, step, after, clear } = reel(ms);
  try {
    run(stamp, [{ transform: rest }, { transform: rest }], 0.001);
    run(arm, [{ transform: lever(OPEN) }, { transform: lever(OPEN) }], 0.001);
    // Moves are lined up with delays and awaited only three times: each wait costs a frame or more, which adds up over ten photos.
    run(print, [{ transform: 'translateY(30px) rotate(-3deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 0.13);
    // Comes in high, stops a little off, then nudges square with the picture.
    const place = run(punch, [
      { transform: `translate(6%,${-reach}px) rotate(-7deg) scale(1.08)`, easing: 'cubic-bezier(.2,.7,.3,1)' },
      { transform: 'translate(4%,-6%) rotate(-2.5deg) scale(1.05)', offset: 0.62, easing: 'ease-in-out' },
      { transform: 'translate(0,-1%) scale(1.03)', offset: 0.86, easing: 'ease-in' },
      { transform: 'none' },
    ], 0.26, 'linear', 0.07);
    after(place, () => sound('stick'));
    // The lever is taken up slowly, then snaps shut.
    await step(run(arm, [{ transform: lever(OPEN) }, { transform: lever(84), offset: 0.55, easing: 'cubic-bezier(.7,0,1,.7)' }, { transform: lever(0) }], 0.2, 'ease-in-out', 0.33));
    sound('thump'); navigator.vibrate?.([14, 30, 10]);
    // The closed lever hides the window, so the picture can be cut and the finished stamp put in the hole unseen.
    cut(); stamp.style.visibility = ''; stamp.style.filter = 'none';
    run(box, [{ transform: 'none' }, { transform: 'translateY(6px) scale(.985)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], 0.12, 'ease-out', 0, 'none');
    run(punch, [{ transform: 'none' }, { transform: 'scale(.97)' }, { transform: 'none' }], 0.09);
    // The spring throws the lever open again, and the puncher lifts away.
    const open = run(arm, [{ transform: lever(0), easing: 'cubic-bezier(.3,.6,.4,1)' }, { transform: lever(OPEN + 12), offset: 0.7, easing: 'ease-in-out' }, { transform: lever(OPEN) }], 0.14, 'linear', 0.09);
    after(open, () => sound('peel'));
    await step(run(punch, [{ transform: 'none' }, { transform: `translateY(${-reach}px) rotate(4deg)` }], 0.17, 'cubic-bezier(.5,0,.8,.6)', 0.23, 'forwards'));
    punch.style.visibility = 'hidden';
    // One beat with the stamp still sitting in the picture, then out it comes.
    stamp.style.filter = ''; stamp.classList.add('popping');
    const pop = run(stamp, [
      { transform: rest },
      { transform: `${rest} scale(.95)`, offset: 0.12, easing: 'cubic-bezier(.2,.9,.3,1)' },
      { transform: `${rest} translateY(-30%) rotate(-6deg) scale(1.1)`, offset: 0.46, easing: 'cubic-bezier(.5,0,.3,1)' },
      { transform: 'translateY(-6px) rotate(2deg) scale(1.06)', offset: 0.74, easing: 'ease-in-out' },
      { transform: 'translateY(2px) rotate(-.5deg) scale(.99)', offset: 0.89, easing: 'ease-out' },
      { transform: 'none' },
    ], 0.38, 'linear', 0.03);
    run(print, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(4px) scale(.985)', opacity: 1, offset: 0.5, easing: 'ease-in' }, { transform: 'translateY(75%) rotate(7deg)', opacity: 0.9, offset: 0.92 }, { transform: 'translateY(80%) rotate(7deg)', opacity: 0 }], 0.32, 'ease-out', 0.09);
    if (!skipping) { setTimeout(() => { if (!skipping && box.isConnected) { sound('pop'); chads(box, w, h, ms); } }, ms * 0.08); }
    await step(pop);
  } finally {
    tidy(parts); clear();
  }
}
/** The little paper dots punched out of the edge. */
function chads(box: HTMLElement, w: number, h: number, ms: number) {
  const n = ms > 700 ? 26 : 10;
  for (let i = 0; i < n; i++) {
    const d = document.createElement('i'), side = i % 4, k = Math.random() - 0.5, s = 5 + Math.random() * 5;
    const x = side < 2 ? k * w : (side - 2.5) * w, y = side < 2 ? (side - 0.5) * h : k * h;
    d.className = 'chad'; d.style.width = d.style.height = `${s}px`; box.append(d);
    const a = d.animate([
      { transform: `translate(${x}px,${y}px)`, opacity: 1 },
      { transform: `translate(${x * 1.18}px,${y * 1.12 - 24}px)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${x * 1.3}px,${y * 1.15 + 90}px)`, opacity: 0 },
    ], { duration: 520 + Math.random() * 380, easing: 'cubic-bezier(.2,.6,.6,1)', fill: 'both' });
    a.onfinish = a.oncancel = () => d.remove();
  }
}

import { sound } from './sound';

/** What the stage hands over: three elements stacked in one grid cell. */
export interface StageParts { box: HTMLElement; raw: HTMLCanvasElement; tool: HTMLElement; stamp: HTMLCanvasElement; width: number; height: number }
type Prepare = (photoId: string) => Promise<StageParts | null>;
let prepareStage: Prepare | null = null;
export const registerStage = (f: Prepare | null) => { prepareStage = f; };

let skipping = false, running: Promise<boolean> | null = null;
const live = new Set<Animation>();
/** Finishes the current moment at once, and any that follow in the same import. */
export function skip() { if (running) { skipping = true; for (const a of live) a.finish(); } }
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Plays the stamping moment for a photo. Resolves false when it was skipped. `from` is where a hand let go of the stamper. */
export async function playStage(photoId: string, ms: number, from?: string): Promise<boolean> {
  if (running) await running;
  const parts = document.hidden ? null : await prepareStage?.(photoId);
  if (!parts) return true;
  skipping = false;
  running = ceremony(parts, ms, from).then(() => !skipping).finally(() => { running = null; });
  return running;
}

async function ceremony({ box, raw, tool, stamp, width: w, height: h }: StageParts, ms: number, from?: string) {
  if (still()) { sound('thump'); return; }
  tool.style.setProperty('--u', `${Math.min(w, h)}px`);
  raw.hidden = tool.hidden = false; stamp.style.visibility = 'hidden';
  const all: Animation[] = [];
  const run = (el: Element, k: Keyframe[], d: number, easing: string, fill: FillMode = 'forwards') => {
    const a = el.animate(k, { duration: Math.max(1, d), easing, fill });
    all.push(a); live.add(a); a.onfinish = a.oncancel = () => live.delete(a);
    return a;
  };
  const step = async (a: Animation) => { if (skipping) a.finish(); await a.finished.catch(() => {}); };
  try {
    if (from) await step(run(tool, [{ transform: from }, { transform: 'translateY(-16%) scale(1.02)', offset: 0.6, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: 'none' }], ms * 0.3, 'ease-out'));
    else {
      run(raw, [{ transform: 'translateY(16px) rotate(-3deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], ms * 0.2, 'ease-out');
      await step(run(tool, [
        { transform: 'translateY(-125%) rotate(-9deg)', opacity: 1 },
        { transform: 'translateY(-34%) rotate(-3deg)', opacity: 1, offset: 0.55, easing: 'cubic-bezier(.7,0,1,.6)' },
        { transform: 'none', opacity: 1 },
      ], ms * 0.42, 'ease-out'));
    }
    sound('thump'); navigator.vibrate?.(18);
    raw.hidden = true; stamp.style.visibility = '';
    run(box, [{ transform: 'none' }, { transform: 'translateY(5px) scale(.985)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], ms * 0.22, 'ease-out', 'none');
    await step(run(tool, [{ transform: 'none' }, { transform: 'scale(.975,.955)' }, { transform: 'none' }], ms * 0.16, 'ease-out'));
    if (!skipping) { sound('peel'); chads(box, w, h, ms); }
    await step(run(tool, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-120%) rotate(7deg)', opacity: 1, offset: 0.9 }, { transform: 'translateY(-130%) rotate(8deg)', opacity: 0 }], ms * 0.38, 'cubic-bezier(.4,0,.7,1)'));
  } finally {
    stamp.style.visibility = ''; raw.hidden = tool.hidden = true;
    for (const a of all) a.cancel();
  }
}
/** The little paper dots punched out of the edge. */
function chads(box: HTMLElement, w: number, h: number, ms: number) {
  const n = ms > 500 ? 26 : 10;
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

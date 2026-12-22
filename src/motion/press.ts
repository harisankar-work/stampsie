import { lever } from './ceremony';

/** How far the lever comes down while the Punch button is held, in degrees. */
const HELD = 40;
/** Brings a waiting lever part of the way down, or lets it spring back. */
export const holdLever = (arm: HTMLElement, down: boolean) => { arm.style.transform = down ? lever(HELD) : ''; };

/** The Punch button: `hold` runs while it is held, `go` when it is let go on the button. Letting go elsewhere does nothing. Returns a function that takes it all off again. */
export function pressable(button: HTMLElement, hold: (down: boolean) => void, go: () => void) {
  const off = new AbortController(), on = <K extends keyof HTMLElementEventMap>(type: K, f: (e: HTMLElementEventMap[K]) => void) => button.addEventListener(type, f, { signal: off.signal });
  const inside = (e: PointerEvent) => { const r = button.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  let held = 0, late = 0;
  const run = () => { clearTimeout(late); go(); };
  on('pointerdown', (e) => { if (!e.button) { held = performance.now(); hold(true); } });
  on('pointermove', (e) => { if (held) hold(inside(e)); });
  on('pointerleave', () => hold(false));
  on('pointercancel', () => { held = 0; hold(false); });
  on('pointerup', (e) => {
    // Phones may send no click after a long hold. Wait a moment for one, then punch anyway.
    if (e.pointerType !== 'mouse' && held && performance.now() - held > 350 && inside(e)) late = window.setTimeout(run, 60); else hold(false);
    held = 0;
  });
  on('keydown', (e) => { if (e.key === ' ') hold(true); });
  on('keyup', (e) => { if (e.key === ' ') hold(false); });
  on('blur', () => hold(false));
  on('contextmenu', (e) => e.preventDefault());
  on('click', run);
  return () => off.abort();
}

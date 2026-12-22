/**
 * Carries each stamp from where it was to where it is after `change`. The browser's own view transitions
 * block every press while they run, so this animates the real elements instead: nothing is ever locked.
 * Elements opt in with data-glide="photo id". data-tilt is the rotation, in radians, of what holds them.
 */
export function glide(change: () => void) {
  const from = new Map<string, DOMRect>();
  for (const el of document.querySelectorAll<HTMLElement>('[data-glide]')) if (!from.has(el.dataset.glide!)) from.set(el.dataset.glide!, el.getBoundingClientRect());
  change();
  const root = document.querySelector('.app')!, moves: Promise<unknown>[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('[data-glide]:not(.thumb)')) {
    const a = from.get(el.dataset.glide!), b = el.getBoundingClientRect();
    if (!a || !a.width || !b.width || moves.length > 40) continue;
    from.delete(el.dataset.glide!);   // a second copy of the same stamp just appears
    const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2, t = -Number(el.dataset.tilt ?? 0);
    moves.push(el.animate([{ translate: `${dx * Math.cos(t) - dy * Math.sin(t)}px ${dx * Math.sin(t) + dy * Math.cos(t)}px`, scale: a.width / b.width }, { translate: '0 0', scale: 1 }],
      { duration: 520, delay: Math.min(moves.length, 12) * 14, easing: 'cubic-bezier(.25, 1.15, .4, 1)', fill: 'backwards' }).finished.catch(() => {}));
  }
  if (!moves.length) return;
  // Stamps cross the page's edge on the way in, so it must not cut them off.
  root.classList.add('gliding');
  void Promise.all(moves).then(() => root.classList.remove('gliding'));
}

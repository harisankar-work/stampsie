import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { cropMath, panCrop, zoomCrop } from '../core/crop';
import { photoBox } from '../core/stamp';
import type { Crop, Photo } from '../core/types';
import { leverAt, playPunch, skip, WAIT } from '../motion/ceremony';
import type { layPuncher } from '../motion/lay';
import { holdLever, pressable } from '../motion/press';
import { patchPhoto } from '../state/doc';
import { app, calm, edit, goStep, useApp } from '../state/store';
import { ARROWS, useDrag } from './drag';
import { Icon } from './kit';

type Laid = ReturnType<typeof layPuncher>;
interface Parts { photo: Photo; on: boolean; w: number; h: number; lay: () => Laid | null; scene: RefObject<HTMLElement | null>; stamp: RefObject<HTMLElement | null>; arm: RefObject<HTMLElement | null>; tilt: RefObject<HTMLElement | null>; deps: unknown[] }

/** How long a flicked photo keeps sliding, and how far the puncher may lean. */
const GLIDE = 210, LEAN = 14;
const lean = (v: number) => Math.max(-LEAN, Math.min(LEAN, v * 14));

/** The photo waiting under the open puncher. It can be moved and zoomed until it sits right in the window. */
export function useBench({ photo, on, w, h, lay, scene, stamp, arm, tilt, deps }: Parts) {
  const [punching, setPunching] = useState(false), laid = useRef<Laid | null>(null), waiting = on && !punching, id = photo.id;
  const b = photoBox(photo.look, w, h), draft = useRef<Crop>(photo.crop), speed = useRef({ x: 0, y: 0, t: 0 }), grabbed = useRef(id);
  // A photo that is held or still sliding is ahead of the document, so a new render must not pull it back. `ahead` keeps whose move it is.
  const ahead = useRef({ held: false, frame: 0, id, crop: photo.crop });
  if (!(ahead.current.held || ahead.current.frame) || ahead.current.id !== id) draft.current = photo.crop;
  useLayoutEffect(() => {
    const s = scene.current!, c = stamp.current!;
    if (!waiting || !(laid.current = lay())) return;
    if (draft.current !== photo.crop) laid.current.slide(draft.current);   // drawn again while the photo is held or slides
    s.hidden = false; c.style.visibility = 'hidden';
    return () => { s.hidden = true; c.style.visibility = ''; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, photo, w, h, ...deps]);

  const save = (crop: Crop) => edit((d) => patchPhoto(d, id, { crop }));
  // Whatever comes next stops a held or sliding photo where it is and saves it there, on the photo that was moved.
  const settle = () => {
    const a = ahead.current;
    if (!a.held && !a.frame) return;
    cancelAnimationFrame(a.frame); a.frame = 0; a.held = false;
    edit((d) => patchPhoto(d, a.id, { crop: a.crop }));
  };
  const pan = (dx: number, dy: number) => {
    const l = laid.current!, was = draft.current;
    draft.current = panCrop(was, photo, b.w, b.h, dx / l.k, dy / l.k); l.slide(draft.current);
    return Math.abs(draft.current.x - was.x) + Math.abs(draft.current.y - was.y) > 1e-5;
  };
  const glide = () => {
    const v = speed.current;
    let t = performance.now();
    const go = (now: number) => {
      const dt = Math.min(32, Math.max(0, now - t)), moved = !dt || (!!laid.current && pan(v.x * dt, v.y * dt));
      ahead.current.crop = draft.current;
      t = now; v.x *= Math.exp(-dt / GLIDE); v.y *= Math.exp(-dt / GLIDE);
      if (moved && Math.hypot(v.x, v.y) > 0.03) ahead.current.frame = requestAnimationFrame(go); else settle();
    };
    ahead.current.frame = requestAnimationFrame(go); ahead.current.held = false;
  };
  // Choosing another photo finishes a punch that is still running.
  useEffect(() => () => skip(), [id]);
  // Choosing another photo, leaving the punch step or hiding the page keeps where the photo had got to.
  useEffect(() => {
    const hide = () => { if (document.hidden) settle(); };
    document.addEventListener('visibilitychange', hide, true);
    return () => { document.removeEventListener('visibilitychange', hide, true); settle(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, on]);
  // While a finger is down only the print is drawn again. The document changes once, when it lifts.
  const drag = useDrag((dx, dy, grow) => {
    const l = laid.current;
    if (!l || grabbed.current !== id) return;   // a finger still down from the photo before does not move this one
    const v = speed.current, now = performance.now(), dt = Math.max(1, now - v.t);
    const moved = pan(dx, dy);
    if (grow !== 1) { draft.current = zoomCrop(draft.current, photo, b.w, b.h, draft.current.zoom * grow); l.slide(draft.current); v.x = v.y = 0; }
    else { v.x = v.x * 0.6 + (dx / dt) * 0.4; v.y = v.y * 0.6 + (dy / dt) * 0.4; }
    v.t = now;
    Object.assign(ahead.current, { held: true, id, crop: draft.current });
    // The puncher leans with the hand, and further when the photo can go no further. The stage lets it spring back.
    if (!calm() && dx * dx + dy * dy) { const x = lean(v.x * (moved ? 1 : 1.6)), y = lean(v.y * (moved ? 1 : 1.6)); Object.assign(tilt.current!.style, { transition: 'none', transform: `translate(${x * 0.35}px,${y * 0.35}px) rotate(${x * 0.12}deg)` }); }
  }, () => {
    const v = speed.current;
    if (!ahead.current.held) return;
    if (!calm() && performance.now() - v.t < 60 && Math.hypot(v.x, v.y) > 0.12) glide(); else settle();
  });
  const onPointerDown = (e: PointerEvent) => { if (ahead.current.frame) settle(); grabbed.current = id; speed.current = { x: 0, y: 0, t: performance.now() }; drag.onPointerDown(e); };
  // Read from the draft, which is ahead of the document while the photo slides.
  const zoomTo = (zoom: number) => { settle(); save(zoomCrop(draft.current, photo, b.w, b.h, zoom)); };
  const onKeyDown = (e: KeyboardEvent) => {
    const d = ARROWS[e.key];
    if (d) { e.preventDefault(); settle(); save(panCrop(draft.current, photo, b.w, b.h, ...d)); }
    if (e.key === '+' || e.key === '=') zoomTo(photo.crop.zoom + 0.1);
    if (e.key === '-') zoomTo(photo.crop.zoom - 0.1);
  };
  const { slackX, slackY } = cropMath(photo.crop, photo, b.w, b.h), loose = slackX + slackY > 1;

  const press = async () => {
    if (punching) return skip();
    settle();
    const a = arm.current!, from = calm() ? WAIT : leverAt(a);
    flushSync(() => setPunching(true));   // puts the waiting puncher away first, so that the punch can take it over
    a.style.transform = '';
    await playPunch(id, from, inSight());
    if (app().selected === id && app().step === 'punch' && app().view === 'stamps') goStep('finish');
    setPunching(false);
  };
  /** Holding the button brings the lever part of the way down. Letting go elsewhere springs it back. */
  const hold = (down: boolean) => { if (arm.current && waiting && !calm()) holdLever(arm.current, down); };
  return { waiting, loose, press, hold, zoomTo, grab: { ...drag, onPointerDown, onKeyDown } };
}
/** The small prints that can be seen, in the order they stand. */
function inSight() {
  const row = document.querySelector('.tray'), r = row?.getBoundingClientRect();
  return r ? [...row!.querySelectorAll('.contact')].filter((c) => { const b = c.getBoundingClientRect(); return b.right > r.left && b.left < r.right && b.bottom > 0 && b.top < innerHeight; }).slice(0, 14) : [];
}
type Bench = ReturnType<typeof useBench>;

/** The window of the puncher: what a finger holds to move the photo. */
export function Window({ bench: { grab, loose, zoomTo }, zoom }: { bench: Bench; zoom: number }) {
  const ref = useRef<HTMLDivElement>(null), wheel = useRef<(e: WheelEvent) => void>(() => {});
  wheel.current = (e) => { e.preventDefault(); zoomTo(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))); };
  useEffect(() => {
    // React listens to wheel passively, and this must stop the page from scrolling.
    const el = ref.current!, on = (e: WheelEvent) => wheel.current(e);
    el.addEventListener('wheel', on, { passive: false });
    return () => el.removeEventListener('wheel', on);
  }, []);
  return <div ref={ref} className="grab" tabIndex={0} role="group" aria-label={`Drag the photo to move it, or use the arrow keys.${loose ? '' : ' Zoom in to make room to move.'}`} {...grab} />;
}

export function PunchBar({ photo, bench: { loose, press, hold, zoomTo } }: { photo: Photo; bench: Bench }) {
  const z = photo.crop.zoom, ready = useApp((s) => s.ready);
  const button = useRef<HTMLButtonElement>(null), latest = useRef({ hold, press });
  latest.current = { hold, press };
  useEffect(() => pressable(button.current!, (down) => latest.current.hold(down), () => void latest.current.press()), []);
  return (
    <div className="punchbar">
      <div className="aim">
        <button type="button" className="round" aria-label="Zoom out" title="Zoom out" disabled={z <= 1} onClick={() => zoomTo(z - 0.2)}><Icon name="smaller" /></button>
        <p>{photo.sample && 'These are samples. '}{loose ? 'Drag the photo until it sits right.' : 'Zoom in to move the photo.'}</p>
        <button type="button" className="round" aria-label="Zoom in" title="Zoom in" disabled={z >= 4} onClick={() => zoomTo(z + 0.2)}><Icon name="bigger" /></button>
      </div>
      <button type="button" className="press" ref={button} disabled={!ready}>Punch</button>
    </div>
  );
}

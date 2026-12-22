import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { cropMath, panCrop, zoomCrop } from '../core/crop';
import { photoBox } from '../core/stamp';
import type { Crop, Photo } from '../core/types';
import { playStage, skip } from '../motion/ceremony';
import type { layPuncher } from '../motion/lay';
import { patchPhoto } from '../state/doc';
import { app, edit, goStep, useApp } from '../state/store';
import { ARROWS, useDrag } from './drag';
import { Icon } from './kit';

type Laid = ReturnType<typeof layPuncher>;
interface Parts { photo: Photo; on: boolean; w: number; h: number; lay: () => Laid | null; scene: RefObject<HTMLElement | null>; stamp: RefObject<HTMLElement | null>; deps: unknown[] }

/** The photo waiting under the open puncher. It can be moved and zoomed until it sits right in the window. */
export function useBench({ photo, on, w, h, lay, scene, stamp, deps }: Parts) {
  const [punching, setPunching] = useState(false), laid = useRef<Laid | null>(null), waiting = on && !punching, id = photo.id;
  useLayoutEffect(() => {
    const s = scene.current!, c = stamp.current!;
    if (!waiting || !(laid.current = lay())) return;
    s.hidden = false; c.style.visibility = 'hidden';
    return () => { s.hidden = true; c.style.visibility = ''; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, photo, w, h, ...deps]);
  // Choosing another photo finishes a punch that is still running.
  useEffect(() => () => skip(), [id]);

  const b = photoBox(photo.look, w, h), draft = useRef<Crop>(photo.crop);
  draft.current = photo.crop;
  const save = (crop: Crop) => edit((d) => patchPhoto(d, id, { crop }));
  // While a finger is down only the print is drawn again. The document changes once, when it lifts.
  const drag = useDrag((dx, dy, grow) => {
    const l = laid.current;
    if (!l) return;
    const p = panCrop(draft.current, photo, b.w, b.h, dx / l.k, dy / l.k);
    draft.current = grow === 1 ? p : zoomCrop(p, photo, b.w, b.h, p.zoom * grow);
    l.slide(draft.current);
  }, () => { if (draft.current !== photo.crop) save(draft.current); });
  const zoomTo = (zoom: number) => save(zoomCrop(photo.crop, photo, b.w, b.h, zoom));
  const onKeyDown = (e: KeyboardEvent) => {
    const d = ARROWS[e.key];
    if (d) { e.preventDefault(); save(panCrop(photo.crop, photo, b.w, b.h, ...d)); }
    if (e.key === '+' || e.key === '=') zoomTo(photo.crop.zoom + 0.1);
    if (e.key === '-') zoomTo(photo.crop.zoom - 0.1);
  };
  const { slackX, slackY } = cropMath(photo.crop, photo, b.w, b.h), loose = slackX + slackY > 1;

  const press = async () => {
    if (punching) return skip();
    flushSync(() => setPunching(true));   // puts the waiting puncher away first, so that the punch can take it over
    await playStage(id, 2200, true);
    if (app().selected === id && app().step === 'punch' && app().view === 'stamps') goStep('finish');
    setPunching(false);
  };
  return { waiting, loose, press, zoomTo, grab: { ...drag, onKeyDown } };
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

export function PunchBar({ photo, bench: { loose, press, zoomTo } }: { photo: Photo; bench: Bench }) {
  const z = photo.crop.zoom, ready = useApp((s) => s.ready);
  return (
    <div className="punchbar">
      <div className="aim">
        <button type="button" className="round" aria-label="Zoom out" title="Zoom out" disabled={z <= 1} onClick={() => zoomTo(z - 0.2)}><Icon name="smaller" /></button>
        <p>{photo.sample && 'These are samples. '}{loose ? 'Drag the photo until it sits right.' : 'Zoom in to move the photo.'}</p>
        <button type="button" className="round" aria-label="Zoom in" title="Zoom in" disabled={z >= 4} onClick={() => zoomTo(z + 0.2)}><Icon name="bigger" /></button>
      </div>
      <button type="button" className="press" disabled={!ready} onClick={() => void press()}>Punch</button>
    </div>
  );
}

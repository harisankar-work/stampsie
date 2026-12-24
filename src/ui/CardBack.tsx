import { useLayoutEffect, useRef, type RefObject } from 'react';
import { backOf, drawBack, drawBackMark, drawBackStamp, edgeColours, markAt, MESSAGE_MAX, planBack, TO_MAX } from '../core/cardback';
import { aspect, cardRatio, PEN_COLOURS } from '../core/formats';
import type { CardBack as Card, Photo } from '../core/types';
import { PostDesk } from '../motion/posting';
import { fontsFor } from '../state/actions';
import { patchPhoto, stampOn } from '../state/doc';
import { doodleNow } from '../state/doodles';
import { stampFor, trueSize } from '../state/media';
import { app, edit, useApp } from '../state/store';
import { fontOptions } from './Controls';
import { Choices, dpr, Field, Group, Swatches, Toggle } from './kit';
import { StampPic } from './StampPic';

export const setBack = (p: Photo, c: Partial<Card>) => edit((d) => patchPhoto(d, p.id, { back: { ...backOf(p), ...c } }));
/** Cards whose stamp has already come down once. They do not wait for it again. */
const posted = new Set<string>();

/** The back of the card. It is drawn all the time, and stamped the first time it is seen. */
export function BackFace({ bed, photo, w, h, drawn, up }: { bed: RefObject<HTMLDivElement | null>; photo: Photo; w: number; h: number; drawn: boolean; up: boolean }) {
  const o = useApp((s) => s.doc.postcard), photos = useApp((s) => s.doc.photos), tick = useApp((s) => s.mediaTick), desk = useRef<PostDesk | null>(null), was = useRef(up);
  const b = backOf(photo), one = stampOn(photos, photo), once = [photo.id, one.id, b.mark, b.seed].join(' ');
  useLayoutEffect(() => { const d = (desk.current = new PostDesk(bed.current!)); return () => { d.remove(); desk.current = null; }; }, [bed]);
  useLayoutEffect(() => {
    const p = planBack(cardRatio(o.shape), aspect(one.look, one.crop, trueSize(one))), pic = stampFor(one, one.look, (p.stamp.w * w * dpr()) / p.W), m = markAt(p, b), colours = edgeColours(doodleNow(photo, o));
    desk.current!.resize(w, h);
    desk.current!.show({ units: p.W, base: (x) => drawBack(x, p, b, colours), stamp: (x) => { if (pic) drawBackStamp(x, p, b, pic); }, mark: b.mark ? (x) => drawBackMark(x, p, b) : null, stampAt: [p.stamp.x + p.stamp.w / 2, p.stamp.y + p.stamp.h / 2], markAt: [m.x, m.y] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo, one, o, w, h, tick, drawn]);
  useLayoutEffect(() => {
    const turned = up && !was.current; was.current = up;
    if (!up || posted.has(once)) return;
    posted.add(once); void desk.current!.post(turned ? 0.42 : 0);
  }, [up, once]);
  return null;
}

export function BackControls({ photo }: { photo: Photo }) {
  const photos = useApp((s) => s.doc.photos), b = backOf(photo), one = stampOn(photos, photo);
  const change = (c: Partial<Card>) => { setBack(photo, c); void fontsFor(); };
  return (
    <>
      <div className="field"><label htmlFor="card-note">Message</label><textarea id="card-note" rows={4} maxLength={MESSAGE_MAX} value={b.text} placeholder="Write something" onChange={(e) => change({ text: e.target.value })} /></div>
      <div className="field"><label htmlFor="card-to">To</label><textarea id="card-to" rows={3} maxLength={TO_MAX} value={b.to} placeholder="Name and address, up to 4 lines" onChange={(e) => change({ to: e.target.value })} /></div>
      {photos.length > 1 && <Group title="Stamp"><Choices kind="cards" label="Stamp on the card" value={one.id} onChange={(stamp) => change({ stamp })} options={photos.map((p, i) => ({ id: p.id, name: `Stamp ${i + 1}`, art: <StampPic photo={p} boxW={74} boxH={86} /> }))} /></Group>}
      <Toggle label="Postmark" on={b.mark} onChange={(mark) => change({ mark })} />
      {b.mark && <div className="pair"><Field label="Place" value={b.place} onChange={(place) => change({ place })} max={20} /><Field label="Date" value={b.date} onChange={(date) => change({ date })} max={14} /></div>}
      <Group title="Pen"><Choices label="Pen" options={fontOptions} value={b.font} onChange={(font) => change({ font })} /></Group>
      <Group title="Pen colour"><Swatches label="Pen colour" options={PEN_COLOURS.slice(0, 6)} value={b.colour} onChange={(colour) => change({ colour })} /></Group>
      <Toggle label="Striped edge" note="In the colours of your drawing" on={b.edge} onChange={(edge) => change({ edge })} />
    </>
  );
}
/** Puts the stamp and postmark on again, at a slightly different angle. */
export const stampAgain = (id: string) => { const p = app().doc.photos.find((q) => q.id === id); if (p) setBack(p, { seed: backOf(p).seed + 1 }); };

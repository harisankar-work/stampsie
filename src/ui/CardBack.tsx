import { useLayoutEffect, useRef, type RefObject } from 'react';
import { backOf, drawBack, drawBackMark, drawBackStamp, edgeColours, markAt, MESSAGE_MAX, planBack, TO_MAX } from '../core/cardback';
import { aspect, cardRatio, PEN_COLOURS } from '../core/formats';
import type { CardBack as Card, Photo } from '../core/types';
import { PostDesk } from '../motion/posting';
import { cropBeside, fontsFor, importFiles } from '../state/actions';
import { patchPhoto, stampOn } from '../state/doc';
import { doodleNow } from '../state/doodles';
import { stampFor, trueSize } from '../state/media';
import { app, calm, designStamp, edit, useApp } from '../state/store';
import { fontOptions } from './Controls';
import { Choices, dpr, Field, Group, Icon, showSettings, Swatches, Toggle } from './kit';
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
  const p = planBack(cardRatio(o.shape), aspect(one.look, one.crop, trueSize(one))), share = (v: number, of: number) => `${(v / of) * 100}%`;
  return <button type="button" className="on-stamp" aria-label="Change the stamp" title="Change the stamp" style={{ left: share(p.stamp.x, p.W), top: share(p.stamp.y, p.H), width: share(p.stamp.w, p.W), height: share(p.stamp.h, p.H) }} onClick={() => { const g = document.getElementById('card-stamp'); g?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); g?.querySelector<HTMLElement>('input:checked, button')?.focus({ preventScroll: true }); }} />;
}

export function BackControls({ photo }: { photo: Photo }) {
  const photos = useApp((s) => s.doc.photos), importing = useApp((s) => !!s.importing), b = backOf(photo), one = stampOn(photos, photo), file = useRef<HTMLInputElement>(null);
  const change = (c: Partial<Card>) => { setBack(photo, c); void fontsFor(); };
  return (
    <>
      <div className="field"><label htmlFor="card-note">Message</label><textarea id="card-note" rows={4} maxLength={MESSAGE_MAX} value={b.text} placeholder="Write something" onChange={(e) => change({ text: e.target.value })} /></div>
      <div className="field"><label htmlFor="card-to">To</label><textarea id="card-to" rows={3} maxLength={TO_MAX} value={b.to} placeholder="Name and address, up to 4 lines" onChange={(e) => change({ to: e.target.value })} /></div>
      <div id="card-stamp"><Group title="Stamp">
        {photos.length > 1 && <Choices kind="cards" label="Stamp on the card" value={one.id} onChange={(stamp) => change({ stamp })} options={photos.map((p, i) => ({ id: p.id, name: `Stamp ${i + 1}`, art: <StampPic photo={p} boxW={74} boxH={86} /> }))} />}
        {photo.sample ? <p className="hint-text">Once you add your own photo, its stamp can be a different photo.</p> : (
          <>
            <button type="button" className="main" disabled={importing} onClick={() => file.current?.click()}><Icon name="plus" />Use a different photo</button>
            <input ref={file} id="stamp-picker" type="file" accept="image/*,.heic,.heif" hidden onChange={(e) => { if (e.target.files?.length) scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); void importFiles(e.target.files ?? [], photo.id); e.target.value = ''; }} />
          </>
        )}
        <div className="pair">
          <button type="button" className="quiet" onClick={() => cropBeside(one.id)}><Icon name="crop" />Crop stamp</button>
          <button type="button" className="quiet" onClick={() => { designStamp(photo.id, one.id); for (const e of [window, document.querySelector('.controls')]) e?.scrollTo({ top: 0, behavior: 'instant' }); showSettings(); }}><Icon name="stamp" />Design stamp</button>
        </div>
      </Group></div>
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

import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { panCrop, zoomCrop } from '../core/crop';
import type { DoodleColours } from '../core/doodle';
import { cardCrop, cardRatio, CARDS } from '../core/formats';
import type { Crop, Doc } from '../core/types';
import { turnOver } from '../motion/posting';
import { PrintPress } from '../motion/printing';
import { patchPhoto } from '../state/doc';
import { doodleFor, doodleKey, doodleNow, sceneKey } from '../state/doodles';
import { mediaOf } from '../state/media';
import { app, current, edit, say, set, useApp } from '../state/store';
import { BackControls, BackFace, stampAgain } from './CardBack';
import { shape as icon } from './Controls';
import { ARROWS, useDrag } from './drag';
import { Choices, Group, Icon, Toggle, useSize } from './kit';

const saveCrop = (id: string, card: Crop) => edit((d) => patchPhoto(d, id, { card }));
const change = (c: Partial<Doc['postcard']>) => edit((d) => ({ ...d, postcard: { ...d.postcard, ...c } }));

export function Postcard() {
  const photo = useApp(current), options = useApp((s) => s.doc.postcard), ready = useApp((s) => s.ready), area = useRef<HTMLDivElement>(null), bed = useRef<HTMLDivElement>(null), press = useRef<PrintPress | null>(null);
  const back = useApp((s) => s.side === 'back'), front = useRef<HTMLDivElement>(null), rear = useRef<HTMLDivElement>(null), desk = useRef<HTMLDivElement>(null), side = useRef(back);
  // The screen of the press is a little larger than the card, so it needs room round it.
  const { w: aw, h: ah } = useSize(area), r = cardRatio(options.shape), w = Math.max(40, Math.floor(Math.min(aw - 76, 640, (ah - 92) * r))), h = Math.round(w / r);
  const media = photo && mediaOf(photo), key = photo ? doodleKey(photo, options) : '', scene = photo ? sceneKey(photo, options) : '';
  const [busy, setBusy] = useState(true), last = useRef({ scene: '', seed: 0 });
  // While the photo is being moved the crop is a draft, saved once when it is let go.
  const live = useRef<Crop | null>(null);
  useLayoutEffect(() => { const p = (press.current = new PrintPress(bed.current!)); last.current = { scene: '', seed: 0 }; return () => { p.remove(); press.current = null; }; }, []);
  useLayoutEffect(() => { press.current!.resize(w, h); }, [w, h]);
  useLayoutEffect(() => {
    const p = press.current!; live.current = null;
    if (!photo || !media) return;
    const had = doodleNow(photo, options), was = last.current, fresh = was.scene !== scene || was.seed !== options.seed;
    if (had) { p.still(had); last.current = { scene, seed: options.seed }; setBusy(false); return; }
    let on = true; setBusy(true);
    if (fresh) { p.lay(media.preview, cardCrop(photo)); if (!side.current) p.wait(); }
    // A key held down moves the photo many times, so the drawing starts when it rests.
    const timer = setTimeout(() => doodleFor(photo, options).then((d) => {
      if (!on) return;
      last.current = { scene, seed: options.seed }; setBusy(false); if (side.current) p.still(d); else void p.print(d, fresh);
    }).catch((e) => { if (on) { console.warn(e); say('This postcard could not be made. Try another photo.'); } }), was.scene && was.scene !== scene ? 180 : 0);
    return () => { on = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, !!media]);

  useLayoutEffect(() => {
    if (side.current === back) return;
    side.current = back; turnOver(back ? front.current! : rear.current!, back ? rear.current! : front.current!, back ? 1 : -1);
    // Nothing goes on printing, unseen, on the other side.
    const p = current(app()), d = back && p && doodleNow(p, app().doc.postcard); if (d) press.current!.still(d);
  }, [back]);

  const move = (next: (c: Crop) => Crop) => { const p = current(app()), m = p && mediaOf(p); if (p && m) { live.current = next(live.current ?? cardCrop(p)); press.current!.lay(m.preview, live.current); } };
  const settle = () => {
    const p = current(app()), c = live.current; live.current = null;
    if (!p || !c) return;
    if (JSON.stringify(c) !== JSON.stringify(cardCrop(p))) return saveCrop(p.id, c);
    const d = doodleNow(p, options); if (d) press.current!.still(d); else press.current!.wait();
  };
  const drag = useDrag((dx, dy, grow) => { if (photo && (dx || dy || grow !== 1)) move((c) => { const p = panCrop(c, photo, w, h, dx, dy); return grow === 1 ? p : zoomCrop(p, photo, w, h, p.zoom * grow); }); }, settle);
  const zoomTo = (z: number) => { if (photo) saveCrop(photo.id, zoomCrop(cardCrop(photo), photo, w, h, z)); };
  const onKey = (e: KeyboardEvent) => {
    const d = ARROWS[e.key], z = e.key === '+' || e.key === '=' ? 0.1 : e.key === '-' ? -0.1 : 0;
    if (!photo || (!d && !z)) return;
    e.preventDefault(); if (d) saveCrop(photo.id, panCrop(cardCrop(photo), photo, w, h, ...d)); else zoomTo(cardCrop(photo).zoom + z);
  };
  const zoom = photo ? cardCrop(photo).zoom : 1;
  return (
    <>
      <div className="stage" ref={area}>
        <div className="mailcard" role="group" aria-label="Postcard" aria-busy={!!photo && busy}>
          <div className="face" ref={front} inert={back}>
          <div ref={bed} hidden={!photo} aria-hidden="true" />
          {photo ? <div className="grab" tabIndex={0} role="group" aria-label="Drag the picture, or use the arrow keys, to choose the part that shows. Plus and minus zoom." {...drag} onKeyDown={onKey} /> : ready && <p>Add a photo to make a postcard.</p>}
          </div>
          <div className="face" ref={rear} inert={!back}>
            <div ref={desk} hidden={!photo} aria-hidden="true" />
            {photo && <BackFace bed={desk} photo={photo} w={w} h={h} drawn={!busy} up={back} />}
            {photo && <button type="button" className="grab write" aria-label="Write on the card" onClick={() => document.getElementById('card-note')?.focus()} />}
          </div>
        </div>
        <p className="sr" role="status">{photo ? (back ? 'The back of the postcard' : busy ? 'Drawing your photo' : 'The postcard is ready') : ''}</p>
      </div>
      {photo && (
        <div className="punchbar">
          {back ? <div className="aim"><p>Press the card to write, or the stamp to change it.</p></div> : <div className="aim">
            <button type="button" className="round" aria-label="Zoom out" title="Zoom out" disabled={zoom <= 1} onClick={() => zoomTo(zoom - 0.2)}><Icon name="smaller" /></button>
            <p>{busy ? 'Drawing your photo' : 'Drag the picture to move it.'}</p>
            <button type="button" className="round" aria-label="Zoom in" title="Zoom in" disabled={zoom >= 4} onClick={() => zoomTo(zoom + 0.2)}><Icon name="bigger" /></button>
          </div>}
          <div className="sides">
          <button type="button" className="press" disabled={!ready} onClick={() => (back ? stampAgain(photo.id) : change({ seed: options.seed + 1 }))}>{back ? 'Stamp again' : 'Print again'}</button>
            <button type="button" className="quiet" onClick={() => set({ side: back ? 'front' : 'back' })}><Icon name="flip" />Turn over</button>
          </div>
        </div>
      )}
    </>
  );
}

const COLOURS: { id: DoodleColours; name: string }[] = [{ id: 'pop', name: 'Pop' }, { id: 'true', name: 'Like the photo' }, { id: 'ink', name: 'Two inks' }];
export function PostcardControls() {
  const o = useApp((s) => s.doc.postcard), photo = useApp(current), back = useApp((s) => s.side === 'back');
  if (!photo) return null;
  if (back) return <div className="panel"><BackControls photo={photo} /></div>;
  return (
    <div className="panel">
      <Group title="Shape"><Choices label="Postcard shape" options={CARDS.map(({ id, name, ratio }) => ({ id, name, art: icon(ratio) }))} value={o.shape} onChange={(shape) => change({ shape })} /></Group>
      <Group title="Colours"><Choices label="Drawing colours" options={COLOURS} value={o.colours} onChange={(colours) => change({ colours })} /></Group>
      <Group title="Detail"><Choices label="Detail" options={[{ id: 0, name: 'Simple' }, { id: 1, name: 'Normal' }, { id: 2, name: 'Fine' }]} value={o.detail} onChange={(detail) => change({ detail })} /></Group>
      <Group title="Lines"><Choices label="Lines" options={[{ id: 0, name: 'Steady' }, { id: 1, name: 'Wobbly' }, { id: 2, name: 'Very wobbly' }]} value={o.wobble} onChange={(wobble) => change({ wobble })} /></Group>
      <Toggle label="Small marks" note="A few stars and squiggles in empty places" on={o.marks} onChange={(marks) => change({ marks })} />
      <p className="about">Every print comes out a little different. Stampsie draws it on your device, so your photo is not sent anywhere.</p>
    </div>
  );
}

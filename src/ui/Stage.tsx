import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { aspect } from '../core/formats';
import { wordBoxes, wordsOn, type Word } from '../core/stamp';
import { registerStage, skip } from '../motion/ceremony';
import { layPuncher } from '../motion/lay';
import { duplicateSelected, fontsFor, needsUpscale, openCrop, removeSelected } from '../state/actions';
import { movePhoto } from '../state/doc';
import { mediaOf, stampFor } from '../state/media';
import { app, calm, current, edit, goStep, set, setLook, useApp } from '../state/store';
import { isSmall } from '../upscale/plan';
import { PunchBar, useBench, Window } from './Bench';
import { dpr, Icon, Tool, useSize, showSettings } from './kit';
import { pickFiles } from './pick';

/** How far the puncher may reach past the stamp. A photo zoomed in further than this shows at its sides. */
const MOST = 0.75;
export function Stage() {
  const photo = useApp(current), importing = useApp((s) => s.importing), ready = useApp((s) => s.ready);
  return photo ? <Counter /> : (
    <div className="stage">
      <div className="empty">
        <div className="blank" aria-hidden="true"><i /></div>
        {importing || !ready ? <p>Getting your photos ready</p> : <><p>Your stamps will appear here.</p><button type="button" className="gold" onClick={pickFiles}><Icon name="plus" />Add photos</button></>}
      </div>
    </div>
  );
}

function Counter() {
  const photo = useApp(current)!, photos = useApp((s) => s.doc.photos), tick = useApp((s) => s.mediaTick), importing = useApp((s) => s.importing), ready = useApp((s) => s.ready), lining = useApp((s) => s.step === 'punch') && !importing;
  const area = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), tilt = useRef<HTMLDivElement>(null);
  const stamp = useRef<HTMLCanvasElement>(null), scene = useRef<HTMLDivElement>(null), print = useRef<HTMLCanvasElement>(null), die = useRef<HTMLCanvasElement>(null), punch = useRef<HTMLDivElement>(null), lever = useRef<HTMLDivElement>(null);
  const { w: aw, h: ah } = useSize(area), r = aspect(photo.look, photo.crop, photo);
  const w = Math.max(40, Math.floor(Math.min(aw - 110, 620, (ah - 84) * r))), h = w / r, at = photos.findIndex((p) => p.id === photo.id);

  const [word, setWord] = useState<Word | null>(null), opener = useRef<HTMLElement | null>(null);
  const openWords = (which: Word) => { skip(); opener.current = document.activeElement as HTMLElement; setWord(which); };
  const closeWords = () => { setWord(null); requestAnimationFrame(() => (opener.current?.isConnected ? opener.current : document.querySelector<HTMLElement>('.stage .words'))?.focus()); };

  useLayoutEffect(() => {
    const c = stamp.current!, s = stampFor(photo, photo.look, w * dpr());
    if (s) { c.width = s.width; c.height = s.height; c.getContext('2d')!.drawImage(s, 0, 0); }
  }, [photo, w, tick]);

  /** Lays the whole picture on the counter with the puncher over it, sized to fit the stage. */
  const lay = () => {
    const p = current(app()), m = p && mediaOf(p), el = scene.current;
    if (!p || !m || !el) return null;
    return layPuncher({ look: p.look, crop: p.crop, image: m.preview, w, h, room: { w: aw - 16, h: ah - 24 }, scene: el, print: print.current!, die: die.current!, dpr: dpr(), most: MOST });
  };
  const bench = useBench({ photo, on: lining, w, h, lay, scene, stamp, arm: lever, tilt, deps: [aw, ah, tick] });
  // The latest size is read through a ref, because the import loop asks for the stage right after a render.
  const parts = useRef(() => ({ width: w, height: h, lay }));
  parts.current = () => ({ width: w, height: h, lay });
  useEffect(() => {
    registerStage(async (id) => {
      if (current(app())?.id !== id || !box.current) return null;
      const { width, height, lay } = parts.current(), laid = lay();
      if (!laid) return null;
      return { ...laid, box: box.current, scene: scene.current!, print: print.current!, punch: punch.current!, lever: lever.current!, stamp: stamp.current!, width, height };
    });
    return () => registerStage(null);
  }, []);

  // Flick through the stamps: the card follows the finger, then the next one slides in.
  const last = useRef(at), flick = useRef<{ id: number; x: number; dx: number } | null>(null);
  useLayoutEffect(() => {
    const by = Math.sign(at - last.current); last.current = at;
    if (by && !calm() && !app().importing) tilt.current!.animate([{ transform: `translateX(${by * 90}px) rotate(${by * 5}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,1.2,.3,1)' });
  }, [at]);
  const down = (e: PointerEvent) => {
    skip();
    if (importing || lining || e.button) return;
    flick.current = { id: e.pointerId, x: e.clientX, dx: 0 };
  };
  const move = (e: PointerEvent) => {
    const t = tilt.current!, f = flick.current;
    if (f?.id === e.pointerId) {
      f.dx = e.clientX - f.x;
      if (Math.abs(f.dx) > 6) { e.currentTarget.setPointerCapture(e.pointerId); t.style.transition = 'none'; t.style.transform = `translateX(${f.dx}px) rotate(${f.dx * 0.03}deg)`; }
    } else if (e.pointerType === 'mouse' && !lining && !calm()) {
      const b = box.current!.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
      t.style.transition = ''; t.style.transform = Math.abs(x) < 0.7 && Math.abs(y) < 0.7 ? `rotateX(${-y * 13}deg) rotateY(${x * 16}deg) translateZ(14px)` : '';
    }
  };
  const up = () => {
    const f = flick.current, t = tilt.current;
    flick.current = null;
    if (t) { t.style.transition = ''; t.style.transform = ''; }
    if (f && Math.abs(f.dx) > 70) { const next = photos[at + (f.dx < 0 ? 1 : -1)]; if (next) set({ selected: next.id }); }
  };

  return (
    <>
      <div className={`stage ${bench.waiting ? 'bench' : ''}`} ref={area} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
        <div className="tilt" ref={tilt}>
          <div className="card" ref={box} style={{ width: w, height: h }} data-glide={photo.id} role={lining ? undefined : 'img'} aria-label={lining ? undefined : `Stamp made from ${photo.name}`}>
            <canvas ref={stamp} className="stamp" />
            <div ref={scene} className="scene" hidden>
              <canvas ref={print} className="print" aria-hidden="true" />
              <div ref={punch} className="punch" aria-hidden="true">
                <canvas ref={die} className="die" />
                <div ref={lever} className="lever"><b /><i><svg viewBox="0 0 40 50"><path d="M3 3h34v44H3z" fill="currentColor" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray="0.1 5.65" /><path d="M10 10h20v24H10zM10 40h11" fill="none" stroke="#1d2b28" strokeWidth="2.5" /></svg></i></div>
              </div>
              {bench.waiting && <Window bench={bench} zoom={photo.crop.zoom} />}
            </div>
            {!importing && !lining && wordBoxes(photo.look, w, h).map((b, i) => (
              <button key={i} type="button" className="word" tabIndex={-1} aria-hidden="true" title="Change this" style={{ left: b.x + b.w / 2, top: b.y + b.h / 2, '--w': `${b.w + 14}px`, '--h': `${b.h + 10}px` } as CSSProperties}
                onPointerDown={(e) => e.stopPropagation()} onClick={() => openWords(b.word)} />
            ))}
          </div>
        </div>
        {photo.sample && !lining && <p className="note top">These are samples</p>}
        {!importing && !lining && ready && <button type="button" className="note hint words" onPointerDown={(e) => e.stopPropagation()} onClick={() => openWords('caption')}>{wordsOn(photo.look).any ? 'Edit the words' : 'Add a caption or number'}</button>}
        {importing && <p className="note" role="status">{importing.total > 1 ? `Stamping ${Math.min(importing.done + 1, importing.total)} of ${importing.total}. Tap to skip.` : 'Stamping'}</p>}
        {!importing && !lining && ready && <Hint />}
      </div>
      {lining ? <PunchBar photo={photo} bench={bench} /> : word && !importing ? <WordStrip key={word} first={word} onDone={closeWords} /> : <div className="tools" role="toolbar" aria-label="This stamp">
        <Tool icon="crop" label="Crop" onClick={() => openCrop(photo.id)} />
        <Tool icon="stamp" label="Punch again" disabled={!!importing} onClick={() => goStep('punch')} />
        {photos.length > 1 && <>
          <Tool icon="left" label="Earlier" disabled={at === 0} onClick={() => edit((d) => movePhoto(d, photo.id, -1))} />
          <Tool icon="right" label="Later" disabled={at === photos.length - 1} onClick={() => edit((d) => movePhoto(d, photo.id, 1))} />
        </>}
        <Tool icon="copy" label="Duplicate" onClick={duplicateSelected} />
        <Tool icon="bin" label="Remove" onClick={removeSelected} />
      </div>}
    </>
  );
}

/** The words, typed straight onto the stamp above. Typing turns a word on; clearing it takes it off. */
function WordStrip({ first, onDone }: { first: Word; onDone: () => void }) {
  const l = useApp(current)!.look, start = useRef<HTMLInputElement>(null);
  useEffect(() => { start.current?.focus(); start.current?.select(); }, []);
  const field = (word: Word, label: string, value: string, on: boolean, max: number, change: (v: string) => void) => (
    <input ref={word === first ? start : undefined} type="text" className={word} aria-label={label} placeholder={label} value={on ? value : ''} maxLength={max} autoComplete="off" enterKeyHint="done" onChange={(e) => { change(e.target.value); void fontsFor(); }} />
  );
  return (
    <form className="tools strip" aria-label="Words on this stamp" onSubmit={(e) => { e.preventDefault(); onDone(); }} onKeyDown={(e) => { if (e.key === 'Escape') onDone(); }}>
      {field('caption', 'Caption', l.caption, l.showCaption, 60, (caption) => setLook({ caption, showCaption: !!caption }))}
      {field('value', 'Number', l.value, l.showValue, 6, (value) => setLook({ value, showValue: !!value }))}
      {field('country', 'Name', l.country, l.showName, 24, (country) => setLook({ country, showName: !!country }))}
      <button type="submit" className="gold">Done</button>
    </form>
  );
}

/** Small or soft photos get a nudge. Looking for softness takes a moment, so it waits until nothing else is happening. */
function Hint() {
  const photo = useApp(current), [show, setShow] = useState<string | null>(null), tab = useApp((s) => s.tab);
  const id = photo?.id, version = photo?.upscaled;
  useEffect(() => { const t = setTimeout(() => { const p = current(app()); setShow(p && needsUpscale(p) ? p.id : null); }, 500); return () => clearTimeout(t); }, [id, version]);
  if (!photo || show !== photo.id || photo.upscaled || tab === 'upscale') return null;
  return <button type="button" className="note hint top" onPointerDown={(e) => e.stopPropagation()} onClick={() => { set({ tab: 'upscale' }); showSettings(); }}>{isSmall(photo) ? 'Small' : 'Soft'} photo. Upscale it</button>;
}

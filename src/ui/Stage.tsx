import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { context } from '../core/canvas';
import { aspect } from '../core/formats';
import { cutHole, drawDie, drawPrint, punchLayout } from '../core/punch';
import { wordBoxes, wordsOn, type Word } from '../core/stamp';
import { playStage, registerStage, skip } from '../motion/ceremony';
import { sound } from '../motion/sound';
import { duplicateSelected, fontsFor, needsUpscale, openCrop, removeSelected } from '../state/actions';
import { movePhoto } from '../state/doc';
import { mediaOf, stampFor } from '../state/media';
import { app, calm, current, edit, set, setLook, useApp } from '../state/store';
import { dpr, Icon, Tool, useSize } from './kit';
import { pickFiles } from './pick';

const FULL = 2600;
/** The puncher waiting on the counter, seen from the side with its lever up. */
const PuncherArt = () => (
  <svg viewBox="0 0 100 92" aria-hidden="true">
    <defs><linearGradient id="enamel" x2="0" y2="1"><stop offset="0" stopColor="#df4a3c" /><stop offset="1" stopColor="#98190f" /></linearGradient><linearGradient id="steel" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#87919a" /></linearGradient></defs>
    <ellipse cx="50" cy="86" rx="48" ry="6" fill="#14233f55" />
    <path d="M20 46 88 8q8-3 10 4 1 5-5 8L30 58z" fill="url(#steel)" stroke="#5d666d" />
    <path d="M58 25 86 9q10-5 13 3 2 7-6 11L67 38q-7 3-11-3t2-10z" fill="#1b2a4d" stroke="#0f1a33" strokeWidth="1.5" />
    <path d="M56 40v18M64 36v22" stroke="#e8edf0" strokeWidth="4" strokeLinecap="round" />
    <path d="M6 76V50q0-14 14-14h8q10 0 12 10l2 8h46q8 0 8 8v2H34v6h64v8q0 6-6 6H12q-6 0-6-8z" fill="url(#enamel)" stroke="#560c07" strokeWidth="2" />
    <circle cx="23" cy="50" r="6" fill="url(#steel)" stroke="#560c07" strokeWidth="1.5" />
  </svg>
);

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
  const photo = useApp(current)!, photos = useApp((s) => s.doc.photos), tick = useApp((s) => s.mediaTick), importing = useApp((s) => s.importing), ready = useApp((s) => s.ready);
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
    const at = punchLayout(p.look, p.crop, m.preview, w, h), b = at.body;
    const k = Math.max(0.25, Math.min(1, (aw - 20) / b.w, (ah - 20) / b.h)), q = Math.min(k * dpr(), 1800 / Math.max(b.w, b.h));
    const rest = `translate(${(w / 2 - b.x - b.w / 2) * k}px,${(h / 2 - b.y - b.h / 2) * k}px) scale(${k})`;
    const on = (c: HTMLCanvasElement) => {
      c.width = Math.round(b.w * q); c.height = Math.round(b.h * q);
      Object.assign(c.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
      const x = context(c); x.setTransform(q, 0, 0, q, -b.x * q, -b.y * q);
      return x;
    };
    const paper = on(print.current!);
    drawPrint(paper, at, p.look, p.crop, m.preview, w, h); drawDie(on(die.current!), at, p.look, w, h, q);
    el.style.transform = rest; el.style.setProperty('--u', `${Math.min(w, h)}px`);
    return { rest, reach: b.h + (h / 2) + ah / k, cut: () => cutHole(paper, p.look, w, h, q) };
  };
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
    if (importing) return skip();
    skip();
    if (e.button) return;
    flick.current = { id: e.pointerId, x: e.clientX, dx: 0 };
  };
  const move = (e: PointerEvent) => {
    const t = tilt.current!, f = flick.current;
    if (f?.id === e.pointerId) {
      f.dx = e.clientX - f.x;
      if (Math.abs(f.dx) > 6) { e.currentTarget.setPointerCapture(e.pointerId); t.style.transition = 'none'; t.style.transform = `translateX(${f.dx}px) rotate(${f.dx * 0.03}deg)`; }
    } else if (e.pointerType === 'mouse' && !calm()) {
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
      <div className="stage" ref={area} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
        <div className="tilt" ref={tilt}>
          <div className="card" ref={box} style={{ width: w, height: h }} data-glide={photo.id} role="img" aria-label={`Stamp made from ${photo.name}`}>
            <canvas ref={stamp} className="stamp" />
            <div ref={scene} className="scene" hidden aria-hidden="true">
              <canvas ref={print} className="print" />
              <div ref={punch} className="punch">
                <canvas ref={die} className="die" />
                <div ref={lever} className="lever"><b /><i><svg viewBox="0 0 40 50"><path d="M3 3h34v44H3z" fill="currentColor" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray="0.1 5.65" /><path d="M10 10h20v24H10zM10 40h11" fill="none" stroke="#1b2a4d" strokeWidth="2.5" /></svg></i></div>
              </div>
            </div>
            {!importing && wordBoxes(photo.look, w, h).map((b, i) => (
              <button key={i} type="button" className="word" tabIndex={-1} aria-hidden="true" title="Change this" style={{ left: b.x + b.w / 2, top: b.y + b.h / 2, '--w': `${b.w + 14}px`, '--h': `${b.h + 10}px` } as CSSProperties}
                onPointerDown={(e) => e.stopPropagation()} onClick={() => openWords(b.word)} />
            ))}
          </div>
        </div>
        {photo.sample && <p className="note top">These are samples</p>}
        {!importing && ready && <button type="button" className="note hint words" onPointerDown={(e) => e.stopPropagation()} onClick={() => openWords('caption')}>{wordsOn(photo.look).any ? 'Edit the words' : 'Add a caption or number'}</button>}
        {importing && <p className="note" role="status">{importing.total > 1 ? `Stamping ${Math.min(importing.done + 1, importing.total)} of ${importing.total}. Tap to skip.` : 'Stamping'}</p>}
        {!importing && ready && <Hint />}
        {!importing && <Hand key={photo.id} scene={scene} stamp={stamp} lay={lay} photoId={photo.id} />}
      </div>
      {word && !importing ? <WordStrip key={word} first={word} onDone={closeWords} /> : <div className="tools" role="toolbar" aria-label="This stamp">
        <Tool icon="crop" label="Crop" onClick={() => openCrop(photo.id)} />
        <Tool icon="stamp" label="Stamp it" onClick={() => void playStage(photo.id, FULL)} />
        <Tool icon="left" label="Earlier" disabled={at === 0} onClick={() => edit((d) => movePhoto(d, photo.id, -1))} />
        <Tool icon="right" label="Later" disabled={at === photos.length - 1} onClick={() => edit((d) => movePhoto(d, photo.id, 1))} />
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
  return <button type="button" className="note hint top" onPointerDown={(e) => e.stopPropagation()} onClick={() => set({ tab: 'upscale' })}>This photo looks small or soft. Upscale it</button>;
}

/** The puncher waiting on the counter. Picking it up lays the whole picture out; let go over it to punch. */
function Hand({ scene, stamp, lay, photoId }: { scene: React.RefObject<HTMLDivElement | null>; stamp: React.RefObject<HTMLCanvasElement | null>; lay: () => unknown; photoId: string }) {
  const ref = useRef<HTMLButtonElement>(null), grab = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null), dragged = useRef(false);
  const show = (photo: boolean) => { if (scene.current) { scene.current.hidden = !photo; scene.current.querySelector<HTMLElement>('.punch')!.style.visibility = photo ? 'hidden' : ''; } if (stamp.current) stamp.current.style.visibility = photo ? 'hidden' : ''; };
  const over = () => {
    const a = ref.current!.getBoundingClientRect(), b = scene.current!.querySelector('.print')!.getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2;
    return x > b.left && x < b.right && y > b.top && y < b.bottom;
  };
  const end = async (e: PointerEvent, dropped: boolean) => {
    const g = grab.current, el = ref.current!;
    if (!g || g.id !== e.pointerId) return;
    grab.current = null; el.classList.remove('held', 'over');
    if (!g.moved) return;
    // Measured before the picture is put away: hidden elements have no size.
    const a = el.getBoundingClientRect(), b = scene.current!.getBoundingClientRect(), hit = dropped && over();
    if (!hit) show(false);
    if (hit) {
      el.style.visibility = 'hidden'; el.style.transform = '';
      const s = a.width / scene.current!.querySelector('.die')!.getBoundingClientRect().width, k = b.width / scene.current!.offsetWidth;
      await playStage(photoId, FULL, `translate(${(a.left + a.width / 2 - b.left - b.width / 2) / k}px,${(a.top + a.height / 2 - b.top - b.height / 2) / k}px) scale(${s})`);
      if (ref.current) { ref.current.style.visibility = ''; if (!calm()) ref.current.animate([{ transform: 'translateY(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,1.4,.4,1)' }); }
    } else { el.style.transform = ''; sound('stick'); }
  };
  return (
    <button ref={ref} type="button" className="hand" aria-label="Stamp it. Drag onto the photo, or press" title="Drag me onto the photo"
      onPointerDown={(e) => { e.stopPropagation(); if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); dragged.current = false; grab.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; }}
      onPointerMove={(e) => {
        const g = grab.current;
        e.stopPropagation();
        if (!g || g.id !== e.pointerId) return;
        const dx = e.clientX - g.x, dy = e.clientY - g.y;
        if (!g.moved && Math.hypot(dx, dy) < 7) return;
        if (!g.moved) { g.moved = dragged.current = true; skip(); lay(); show(true); e.currentTarget.classList.add('held'); }
        e.currentTarget.style.transform = `translate(${dx}px,${dy - 14}px) scale(1.25) rotate(${Math.max(-14, Math.min(14, e.movementX))}deg)`;
        e.currentTarget.classList.toggle('over', over());
      }}
      onPointerUp={(e) => { e.stopPropagation(); void end(e, true); }} onPointerCancel={(e) => void end(e, false)}
      onClick={() => { if (dragged.current) dragged.current = false; else void playStage(photoId, FULL); }}>
      <PuncherArt />
    </button>
  );
}

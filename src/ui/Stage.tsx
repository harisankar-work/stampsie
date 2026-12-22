import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { drawCrop } from '../core/crop';
import { aspect } from '../core/formats';
import { playStage, registerStage, skip } from '../motion/ceremony';
import { sound } from '../motion/sound';
import { duplicateSelected, needsUpscale, openCrop, removeSelected } from '../state/actions';
import { movePhoto } from '../state/doc';
import { mediaOf, stampFor } from '../state/media';
import { app, calm, current, edit, set, useApp } from '../state/store';
import { dpr, Icon, Tool, useSize } from './kit';
import { pickFiles } from './pick';

const FULL = 1150;
/** Gradient ids must differ: a gradient inside a hidden stamper does not paint the visible one. */
export const StamperArt = ({ id }: { id: string }) => (
  <svg viewBox="0 0 100 156" aria-hidden="true">
    <defs>
      <linearGradient id={`wood-${id}`}><stop offset="0" stopColor="#7a3d17" /><stop offset=".35" stopColor="#d98d4c" /><stop offset="1" stopColor="#6b3212" /></linearGradient>
      <linearGradient id={`brass-${id}`}><stop offset="0" stopColor="#9a6a10" /><stop offset=".35" stopColor="#ffe59a" /><stop offset="1" stopColor="#8a5b0c" /></linearGradient>
    </defs>
    <ellipse cx="54" cy="142" rx="46" ry="15" fill="#4a210a66" />
    <path d="M20 134q0-12 14-16h32q14 4 14 16a30 10 0 0 1-60 0z" fill={`url(#brass-${id})`} />
    <path d="M38 120c4-20-8-34-13-50h50c-5 16-17 30-13 50a12 5 0 0 1-24 0z" fill={`url(#wood-${id})`} />
    <ellipse cx="50" cy="42" rx="38" ry="36" fill={`url(#wood-${id})`} /><ellipse cx="38" cy="26" rx="13" ry="9" fill="#ffd9a6" opacity=".6" />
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
  const stamp = useRef<HTMLCanvasElement>(null), raw = useRef<HTMLCanvasElement>(null), tool = useRef<HTMLDivElement>(null);
  const { w: aw, h: ah } = useSize(area), r = aspect(photo.look, photo.crop, photo);
  const w = Math.max(40, Math.floor(Math.min(aw - 110, 620, (ah - 84) * r))), h = w / r, at = photos.findIndex((p) => p.id === photo.id);

  useLayoutEffect(() => {
    const c = stamp.current!, s = stampFor(photo, photo.look, w * dpr());
    if (s) { c.width = s.width; c.height = s.height; c.getContext('2d')!.drawImage(s, 0, 0); }
  }, [photo, w, tick]);

  const drawRaw = () => {
    const p = current(app()), m = p && mediaOf(p), c = raw.current;
    if (!p || !m || !c) return;
    c.width = Math.round(w * dpr()); c.height = Math.round(h * dpr());
    drawCrop(c.getContext('2d')!, p.crop, m.preview, c.width, c.height);
  };
  // The latest size is read through a ref, because the import loop asks for the stage right after a render.
  const parts = useRef(() => ({ width: w, height: h, drawRaw }));
  parts.current = () => ({ width: w, height: h, drawRaw });
  useEffect(() => {
    registerStage(async (id) => {
      if (current(app())?.id !== id || !box.current) return null;
      const { width, height, drawRaw } = parts.current();
      drawRaw();
      return { box: box.current, raw: raw.current!, tool: tool.current!, stamp: stamp.current!, width, height };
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
            <canvas ref={raw} className="raw" hidden />
            <div ref={tool} className="stamper" hidden aria-hidden="true"><StamperArt id="press" /></div>
          </div>
        </div>
        {photo.sample && <p className="note">These are samples</p>}
        {importing && <p className="note" role="status">{importing.total > 1 ? `Stamping ${Math.min(importing.done + 1, importing.total)} of ${importing.total}. Tap to skip.` : 'Stamping'}</p>}
        {!importing && ready && <Hint />}
        {!importing && <Hand key={photo.id} card={box} raw={raw} stamp={stamp} drawRaw={drawRaw} photoId={photo.id} />}
      </div>
      <div className="tools" role="toolbar" aria-label="This stamp">
        <Tool icon="crop" label="Crop" onClick={() => openCrop(photo.id)} />
        <Tool icon="stamp" label="Stamp it" onClick={() => void playStage(photo.id, FULL)} />
        <Tool icon="left" label="Earlier" disabled={at === 0} onClick={() => edit((d) => movePhoto(d, photo.id, -1))} />
        <Tool icon="right" label="Later" disabled={at === photos.length - 1} onClick={() => edit((d) => movePhoto(d, photo.id, 1))} />
        <Tool icon="copy" label="Duplicate" onClick={duplicateSelected} />
        <Tool icon="bin" label="Remove" onClick={removeSelected} />
      </div>
    </>
  );
}

/** Small or soft photos get a nudge. Looking for softness takes a moment, so it waits until nothing else is happening. */
function Hint() {
  const photo = useApp(current), [show, setShow] = useState<string | null>(null), tab = useApp((s) => s.tab);
  const id = photo?.id, version = photo?.upscaled;
  useEffect(() => { const t = setTimeout(() => { const p = current(app()); setShow(p && needsUpscale(p) ? p.id : null); }, 500); return () => clearTimeout(t); }, [id, version]);
  if (!photo || show !== photo.id || photo.upscaled || tab === 'upscale') return null;
  return <button type="button" className="note hint" onPointerDown={(e) => e.stopPropagation()} onClick={() => set({ tab: 'upscale' })}>This photo looks small or soft. Upscale it</button>;
}

/** The stamper waiting on the counter. Pick it up and press it on the photo, or just press the button. */
function Hand({ card, raw, stamp, drawRaw, photoId }: { card: React.RefObject<HTMLDivElement | null>; raw: React.RefObject<HTMLCanvasElement | null>; stamp: React.RefObject<HTMLCanvasElement | null>; drawRaw: () => void; photoId: string }) {
  const ref = useRef<HTMLButtonElement>(null), grab = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null), dragged = useRef(false);
  const show = (photo: boolean) => { if (raw.current) raw.current.hidden = !photo; if (stamp.current) stamp.current.style.visibility = photo ? 'hidden' : ''; };
  const over = () => {
    const a = ref.current!.getBoundingClientRect(), b = card.current!.getBoundingClientRect(), x = a.left + a.width / 2, y = a.bottom - a.height * 0.25;
    return x > b.left && x < b.right && y > b.top && y < b.bottom;
  };
  const end = async (e: PointerEvent, dropped: boolean) => {
    const g = grab.current, el = ref.current!;
    if (!g || g.id !== e.pointerId) return;
    grab.current = null; el.classList.remove('held', 'over');
    if (!g.moved) return;
    const a = el.getBoundingClientRect(), b = card.current!.getBoundingClientRect();
    show(false);
    if (dropped && over()) {
      el.style.visibility = 'hidden'; el.style.transform = '';
      const s = a.width / b.width;
      await playStage(photoId, FULL, `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${s})`);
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
        if (!g.moved) { g.moved = dragged.current = true; skip(); drawRaw(); show(true); e.currentTarget.classList.add('held'); }
        e.currentTarget.style.transform = `translate(${dx}px,${dy - 14}px) scale(1.25) rotate(${Math.max(-14, Math.min(14, e.movementX))}deg)`;
        e.currentTarget.classList.toggle('over', over());
      }}
      onPointerUp={(e) => { e.stopPropagation(); void end(e, true); }} onPointerCancel={(e) => void end(e, false)}
      onClick={() => { if (dragged.current) dragged.current = false; else void playStage(photoId, FULL); }}>
      <StamperArt id="hand" /><i />
    </button>
  );
}

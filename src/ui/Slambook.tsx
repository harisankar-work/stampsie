import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { aspect, clamp, pageRatio, STICKERS } from '../core/formats';
import { drawStampItem, drawSticker, drawTextItem, pageBase, schemeOf, textSize } from '../core/slambook';
import type { Scheme } from '../core/colour';
import { pageTones } from '../core/export';
import type { Doc, Item, Photo } from '../core/types';
import { sound } from '../motion/sound';
import { openCrop } from '../state/actions';
import { patchItem, setItems, uid } from '../state/doc';
import { stampFor } from '../state/media';
import { app, calm, edit, set, useApp } from '../state/store';
import { Paint, Tool, useSize } from './kit';

type Slam = Doc['slambook'];
let scratch: CanvasRenderingContext2D | null = null;
const measure = () => (scratch ??= document.createElement('canvas').getContext('2d')!);
const LIMITS = { stamp: [70, 900], text: [18, 220], sticker: [36, 420] } as const;
const sizeLimit = (it: Item, size: number) => clamp(size, LIMITS[it.kind][0], LIMITS[it.kind][1]);

export function usePageScale(ref: RefObject<HTMLElement | null>, ratio: number, fitHeight: boolean) {
  const { w, h } = useSize(ref);
  const wide = matchMedia('(min-width: 900px)').matches;
  return Math.max(120, wide && fitHeight ? Math.min(w - 48, (h - 40) * ratio) : w - (wide ? 48 : 20)) / 1000;
}

export function Slambook() {
  const s = useApp((a) => a.doc.slambook), photos = useApp((a) => a.doc.photos), selected = useApp((a) => a.item), tick = useApp((a) => a.mediaTick);
  const area = useRef<HTMLDivElement>(null), ratio = pageRatio(s.format), H = 1000 / ratio, k = usePageScale(area, ratio, true);
  const seen = new Set<string>(), it = s.items.find((i) => i.id === selected);
  const scheme = schemeOf(s.theme, pageTones({ photos, slambook: s })), look = JSON.stringify(scheme);
  return (
    <>
      <div className="stage pages" ref={area} onPointerDown={(e) => { if (!(e.target as Element).closest('.item')) set({ item: null }); }}>
        <div className="page" style={{ width: 1000 * k, height: H * k }} role="group" aria-label="Slambook page">
          <Paint w={1000} h={H} k={k} deps={[s.theme, look]} draw={(x) => { x.translate(-500, -H / 2); pageBase(x, s.theme, H, scheme); }} />
          {s.items.map((i) => {
            const p = i.kind === 'stamp' ? photos.find((p) => p.id === i.photoId) : undefined;
            if (i.kind === 'stamp' && !p) return null;
            const first = p && !seen.has(p.id);
            if (p) seen.add(p.id);
            return <Piece key={i.id} it={i} photo={p} k={k} H={H} stick={s.stick} theme={s.theme} scheme={scheme} look={look} on={i.id === selected} tick={tick} glide={first ? p.id : undefined} />;
          })}
        </div>
      </div>
      <ItemTools it={it} s={s} />
    </>
  );
}

const nameOf = (it: Item, p?: Photo) => it.kind === 'stamp' ? `Stamp, ${p?.name ?? ''}` : it.kind === 'text' ? `Writing, ${it.text || 'empty'}` : `Sticker, ${STICKERS.find(([i]) => i === it.sticker)![1]}`;
export const nudge = (it: Item, change: Partial<Item>) => edit((d) => patchItem(d, it.id, change));
export const takeOff = (id: string) => { set({ item: null }); edit((d) => setItems(d, d.slambook.items.filter((i) => i.id !== id))); };
const toFront = (id: string) => edit((d) => setItems(d, [...d.slambook.items.filter((i) => i.id !== id), ...d.slambook.items.filter((i) => i.id === id)]));

function Piece({ it, photo, k, H, stick, theme, scheme, look, on, tick, glide }: { it: Item; photo?: Photo; k: number; H: number; stick: Slam['stick']; theme: Slam['theme']; scheme?: Scheme; look?: string; on: boolean; tick: number; glide?: string }) {
  const ref = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>()), start = useRef<{ x: number; y: number; d: number; a: number; it: Item; handle: boolean } | null>(null), live = useRef<Item | null>(null);
  const text = it.kind === 'text' ? textSize(measure(), it) : null;
  const w = text ? text.w + 16 : it.size, h = text ? text.h : photo ? it.size / aspect(photo.look, photo.crop, photo) : it.size;
  const place = (i: Item, scale = 1) => `translate(${i.x * k}px, ${i.y * k}px) translate(-50%, -50%) rotate(${i.rotation}rad) scale(${scale})`;

  // A gesture works on a copy and is saved once at the end, so a whole drag is one undo step.
  const begin = (handle: boolean) => {
    const ps = [...pointers.current.values()], page = ref.current!.offsetParent!.getBoundingClientRect(), base = live.current ?? it;
    const a = ps[0]!, b = ps[1] ?? (handle ? { x: page.left + base.x * k, y: page.top + base.y * k } : a);
    start.current = { x: (a.x + (ps[1] ? b.x : a.x)) / 2, y: (a.y + (ps[1] ? b.y : a.y)) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(a.y - b.y, a.x - b.x), it: base, handle };
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    const handle = !!(e.target as Element).closest('.handle');
    ref.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!on) set({ item: it.id, ...(photo && { selected: photo.id }) });
    begin(handle);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current, el = ref.current!;
    if (!s || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const ps = [...pointers.current.values()], a = ps[0]!, b = ps[1];
    let next: Item;
    if (s.handle || b) {
      const page = el.offsetParent!.getBoundingClientRect(), c = b ?? { x: page.left + s.it.x * k, y: page.top + s.it.y * k };
      const d = Math.hypot(a.x - c.x, a.y - c.y), turn = Math.atan2(a.y - c.y, a.x - c.x) - s.a;
      next = { ...s.it, size: sizeLimit(s.it, (s.it.size * d) / Math.max(12, s.d)), rotation: s.it.rotation + turn };
      if (b) { next.x = s.it.x + ((a.x + b.x) / 2 - s.x) / k; next.y = s.it.y + ((a.y + b.y) / 2 - s.y) / k; }
    } else {
      if (!live.current && Math.hypot(a.x - s.x, a.y - s.y) < 4) return;
      next = { ...s.it, x: s.it.x + (a.x - s.x) / k, y: s.it.y + (a.y - s.y) / k };
    }
    next.x = clamp(next.x, 0, 1000); next.y = clamp(next.y, 0, H);
    live.current = next;
    el.classList.add('held'); el.style.transform = place(next, next.size / it.size);
    if (!calm()) inner.current!.style.transform = s.handle ? '' : `scale(1.05) rotate(${clamp(e.movementX * 0.5, -7, 7)}deg)`;
  };
  const up = (e: PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    if (pointers.current.size) return begin(false);
    const next = live.current;
    live.current = start.current = null;
    ref.current!.classList.remove('held'); inner.current!.style.transform = '';
    if (next) { nudge(it, { x: next.x, y: next.y, size: next.size, rotation: next.rotation }); sound('stick'); }
  };
  const key = (e: KeyboardEvent) => {
    const by = e.shiftKey ? 40 : 8, moves: Record<string, Partial<Item>> = {
      ArrowLeft: { x: clamp(it.x - by, 0, 1000) }, ArrowRight: { x: clamp(it.x + by, 0, 1000) }, ArrowUp: { y: clamp(it.y - by, 0, H) }, ArrowDown: { y: clamp(it.y + by, 0, H) },
      '+': { size: sizeLimit(it, it.size * 1.06) }, '=': { size: sizeLimit(it, it.size * 1.06) }, '-': { size: sizeLimit(it, it.size / 1.06) }, '[': { rotation: it.rotation - 0.05 }, ']': { rotation: it.rotation + 0.05 },
    };
    if (moves[e.key]) { e.preventDefault(); nudge(it, moves[e.key]!); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); takeOff(it.id); }
    else if (e.key === 'Escape') set({ item: null });
  };
  return (
    <div ref={ref} className={`item ${it.kind} ${on ? 'on' : ''}`} role="button" tabIndex={0} aria-pressed={on} aria-label={nameOf(it, photo)}
      style={{ width: w * k, height: h * k, transform: place(it) }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
      onFocus={() => { if (!on && !pointers.current.size) set({ item: it.id, ...(photo && { selected: photo.id }) }); }}
      onDoubleClick={() => { if (photo) openCrop(photo.id); else document.querySelector<HTMLElement>('#writing')?.focus(); }}>
      <div className="inner" ref={inner} data-glide={glide} data-tilt={it.rotation}>
        <Paint w={w} h={h} pad={it.kind === 'text' ? it.size * 0.4 : 44} k={k} deps={[JSON.stringify({ ...it, x: 0, y: 0, rotation: 0 }), photo, stick, theme, look, tick]} draw={(x, px) => {
          if (it.kind === 'text') drawTextItem(x, it);
          else if (it.kind === 'sticker') drawSticker(x, it);
          else { const c = photo && stampFor(photo, photo.look, it.size * px); if (c) drawStampItem(x, it, c, stick, photo.look.edge === 'round', theme, scheme); }
        }} />
        {on && <span className="handle" />}
      </div>
    </div>
  );
}

function ItemTools({ it, s }: { it: Item | undefined; s: Slam }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollTo({ left: 0 }); }, [it?.id]);
  if (!it) return <p className="tools idle">{s.items.length ? 'Press something on the page to move, resize or tilt it.' : 'The page is empty. Press a stamp below to stick it on.'}</p>;
  const copy = () => { const id = uid(); edit((d) => setItems(d, [...d.slambook.items, { ...it, id, x: clamp(it.x + 40, 0, 1000), y: it.y + 40 }])); set({ item: id }); sound('stick'); };
  return (
    <div className="tools" role="toolbar" aria-label="Selected item" ref={ref}>
      {it.kind === 'stamp' && <Tool icon="crop" label="Crop" onClick={() => openCrop(it.photoId)} />}
      <Tool icon="smaller" label="Smaller" onClick={() => nudge(it, { size: sizeLimit(it, it.size / 1.12) })} />
      <Tool icon="bigger" label="Bigger" onClick={() => nudge(it, { size: sizeLimit(it, it.size * 1.12) })} />
      <Tool icon="tiltl" label="Tilt left" onClick={() => nudge(it, { rotation: it.rotation - 0.07 })} />
      <Tool icon="tiltr" label="Tilt right" onClick={() => nudge(it, { rotation: it.rotation + 0.07 })} />
      <Tool icon="front" label="To front" disabled={app().doc.slambook.items.at(-1)?.id === it.id} onClick={() => toFront(it.id)} />
      <Tool icon="copy" label="Copy" onClick={copy} />
      <Tool icon="off" label="Take off" onClick={() => takeOff(it.id)} />
    </div>
  );
}

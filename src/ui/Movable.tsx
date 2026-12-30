import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { clamp } from '../core/formats';
import { sound } from '../motion/sound';
import { calm, set } from '../state/store';

export interface Place { x: number; y: number; size: number; rotation: number }
interface Props {
  at: Place; w: number; h: number; /** Screen pixels for one page unit, and the page's height in units. */ k: number; H: number; limits: readonly [number, number];
  on: boolean; className: string; label: string; glide?: string;
  onPick: () => void; onChange: (c: Partial<Place>) => void; onRemove: () => void; onOpen?: () => void;
  /** Where pieces lie on top of each other, the frame and handle of the chosen one are drawn here, above them all. */
  frame?: HTMLElement | null;
  /** On a full page a finger must still be able to scroll. There a tap chooses a piece, and only then can it be dragged. */
  tapFirst?: boolean; children: ReactNode;
}

/** Something on a page that can be moved, resized and turned: by one finger, two fingers, its handle, or keys. */
export function Movable({ at, w, h, k, H, limits, on, className, label, glide, onPick, onChange, onRemove, onOpen, frame, tapFirst, children }: Props) {
  const ref = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null), outline = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>()), start = useRef<{ x: number; y: number; d: number; a: number; at: Place; handle: boolean } | null>(null), live = useRef<Place | null>(null);
  const place = (i: Place, scale = 1) => `translate(${i.x * k}px, ${i.y * k}px) translate(-50%, -50%) rotate(${i.rotation}rad) scale(${scale})`;
  const fit = (size: number) => clamp(size, ...limits);

  // A gesture works on a copy and is saved once at the end, so a whole drag is one undo step.
  const begin = (handle: boolean) => {
    const ps = [...pointers.current.values()], page = ref.current!.offsetParent!.getBoundingClientRect(), base = live.current ?? at;
    const a = ps[0]!, b = ps[1] ?? (handle ? { x: page.left + base.x * k, y: page.top + base.y * k } : a);
    start.current = { x: (a.x + (ps[1] ? b.x : a.x)) / 2, y: (a.y + (ps[1] ? b.y : a.y)) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(a.y - b.y, a.x - b.x), at: base, handle };
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button || (tapFirst && !on && e.pointerType === 'touch')) return;
    const handle = !!(e.target as Element).closest('.handle');
    ref.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!on) onPick();
    begin(handle);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current, el = ref.current!;
    if (!s || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const ps = [...pointers.current.values()], a = ps[0]!, b = ps[1];
    let next: Place;
    if (s.handle || b) {
      const page = el.offsetParent!.getBoundingClientRect(), c = b ?? { x: page.left + s.at.x * k, y: page.top + s.at.y * k };
      const d = Math.hypot(a.x - c.x, a.y - c.y), turn = Math.atan2(a.y - c.y, a.x - c.x) - s.a;
      next = { ...s.at, size: fit((s.at.size * d) / Math.max(12, s.d)), rotation: s.at.rotation + turn };
      if (b) { next.x = s.at.x + ((a.x + b.x) / 2 - s.x) / k; next.y = s.at.y + ((a.y + b.y) / 2 - s.y) / k; }
    } else {
      if (!live.current && Math.hypot(a.x - s.x, a.y - s.y) < 4) return;
      next = { ...s.at, x: s.at.x + (a.x - s.x) / k, y: s.at.y + (a.y - s.y) / k };
    }
    next.x = clamp(next.x, 0, 1000); next.y = clamp(next.y, 0, H);
    live.current = next;
    el.classList.add('held'); el.style.transform = place(next, next.size / at.size);
    if (outline.current) { outline.current.classList.add('held'); outline.current.style.transform = el.style.transform; }
    if (!calm() && !frame) inner.current!.style.transform = s.handle ? '' : `scale(1.05) rotate(${clamp(e.movementX * 0.5, -7, 7)}deg)`;
  };
  const up = (e: PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    if (pointers.current.size) return begin(false);
    const next = live.current;
    live.current = start.current = null;
    ref.current!.classList.remove('held'); outline.current?.classList.remove('held'); inner.current!.style.transform = '';
    if (next) { onChange({ x: next.x, y: next.y, size: next.size, rotation: next.rotation }); sound('stick'); }
  };
  const key = (e: KeyboardEvent) => {
    const by = e.shiftKey ? 40 : 8, moves: Record<string, Partial<Place>> = {
      ArrowLeft: { x: clamp(at.x - by, 0, 1000) }, ArrowRight: { x: clamp(at.x + by, 0, 1000) }, ArrowUp: { y: clamp(at.y - by, 0, H) }, ArrowDown: { y: clamp(at.y + by, 0, H) },
      '+': { size: fit(at.size * 1.06) }, '=': { size: fit(at.size * 1.06) }, '-': { size: fit(at.size / 1.06) }, '[': { rotation: at.rotation - 0.05 }, ']': { rotation: at.rotation + 0.05 },
    };
    if (moves[e.key]) { e.preventDefault(); onChange(moves[e.key]!); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); onRemove(); }
    else if (e.key === 'Escape') set({ item: null });
  };
  return (
    <div ref={ref} className={`item ${className} ${on ? 'on' : ''}`} role="button" tabIndex={0} aria-pressed={on} aria-label={label}
      style={{ width: w * k, height: h * k, transform: place(at) }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
      onClick={() => { if (!on) onPick(); }} onFocus={() => { if (!on && !pointers.current.size) onPick(); }} onDoubleClick={onOpen}>
      <div className="inner" ref={inner} data-glide={glide} data-tilt={at.rotation}>
        {children}
        {on && !frame && <span className="handle" />}
      </div>
      {on && frame && createPortal(<div className="frame" ref={outline} style={{ width: w * k, height: h * k, transform: place(at) }}><span className="handle" /></div>, frame)}
    </div>
  );
}

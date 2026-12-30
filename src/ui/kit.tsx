import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';

const PATHS = {
  plus: 'M12 5v14M5 12h14', down: 'M12 4v11m-5-5 5 5 5-5M5 20h14', undo: 'M9 5 4 10l5 5M4 10h11a5 5 0 0 1 0 10h-3', crop: 'M7 2v15h15M2 7h15v15',
  stamp: 'M9 13c1-4-2-5-2-8a5 5 0 0 1 10 0c0 3-3 4-2 8M5 17a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4zM5 21h14', left: 'm14 6-6 6 6 6', right: 'm10 6 6 6-6 6',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1', bin: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', sound: 'M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6', mute: 'M4 9v6h4l5 4V5L8 9zM17 10l4 4m0-4-4 4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
  shuffle: 'M3 7h4l10 10h4M3 17h4l3-3m4-4 3-3h4M18 4l3 3-3 3M18 14l3 3-3 3', text: 'M5 6V4h14v2M12 4v16M9 20h6', bigger: 'M12 7v10M7 12h10M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20', smaller: 'M7 12h10M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
  tiltl: 'M4 9h5V4M4.6 9A9 9 0 1 1 3 14', tiltr: 'M20 9h-5V4M19.4 9A9 9 0 1 0 21 14', front: 'M12 3 2 9l10 6 10-6zM2 15l10 6 10-6', back: 'M12 9 2 15l10 6 10-6zM2 9l10-6 10 6', off: 'M6 6l12 12M18 6 6 18', flip: 'M12 3v18M8 7 3 17h5zM16 7l5 10h-5z', share: 'M12 15V3m-4 4 4-4 4 4M5 12v8h14v-8', upscale: 'M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7',
};
export type IconName = keyof typeof PATHS;
export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

export const Tool = ({ icon, label, onClick, disabled }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean }) => (
  <button type="button" className="tool" onClick={onClick} disabled={disabled}><Icon name={icon} /><span>{label}</span></button>
);

export function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return <section className="group" aria-labelledby={id}><h3 id={id}>{title}</h3>{children}</section>;
}

interface Option<T> { id: T; name: string; art?: ReactNode; style?: CSSProperties }
/** One choice from a few. Each is a real radio button, so arrow keys work. */
export function Choices<T extends string | number>({ label, options, value, onChange, kind = 'chips' }: { label: string; options: Option<T>[]; value: T; onChange: (v: T) => void; kind?: 'chips' | 'cards' }) {
  const name = useId();
  return (
    <div className={kind} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.id} className="choice" style={o.style}>
          <input type="radio" name={name} checked={o.id === value} onChange={() => onChange(o.id)} />
          {o.art}<span>{o.name}</span>
        </label>
      ))}
    </div>
  );
}
export function Swatches({ label, options, value, onChange, custom = true }: { label: string; options: [string, string][]; value: string; onChange: (v: string) => void; custom?: boolean }) {
  const name = useId(), own = custom && value !== 'transparent' && !options.some(([c]) => c === value);
  return (
    <div className="swatches" role="radiogroup" aria-label={label}>
      {options.map(([c, n]) => (
        <label key={c} className={`swatch ${c === 'transparent' ? 'clear' : ''}`} style={{ '--c': c } as CSSProperties} title={n}>
          <input type="radio" name={name} checked={c === value} onChange={() => onChange(c)} aria-label={n} />
        </label>
      ))}
      {custom && <label className={`swatch own ${own ? 'on' : ''}`} style={{ '--c': own ? value : 'transparent' } as CSSProperties} title="Another colour"><input type="color" value={value.startsWith('#') ? value : '#ffffff'} onChange={(e) => onChange(e.target.value)} aria-label={`${label}: another colour`} /></label>}
    </div>
  );
}
export function Slider({ label, value, min, max, step = 1, unit = '', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label><output htmlFor={id}>{Number(value.toFixed(2))}{unit}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ '--at': `${((value - min) / (max - min)) * 100}%` } as CSSProperties} />
    </div>
  );
}
export const Toggle = ({ label, note, on, onChange }: { label: string; note?: string; on: boolean; onChange: (v: boolean) => void }) => (
  <label className="toggle"><span>{label}{note && <small>{note}</small>}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} /></label>
);
export const Field = ({ label, value, onChange, max = 40, placeholder, plain }: { label: string; /** The switch above already names it, so the label is only read aloud. */ plain?: boolean; value: string; onChange: (v: string) => void; max?: number; placeholder?: string }) => (
  <label className="field"><span className={plain ? 'sr' : undefined}>{label}</span><input type="text" value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} autoComplete="off" /></label>
);

/** A modal: the browser traps focus, closes on Escape and gives focus back. */
export function Modal({ title, onClose, className = '', children }: { title: string; onClose: () => void; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current!, back = document.activeElement as HTMLElement | null; d.showModal(); return () => { d.close(); back?.focus?.({ preventScroll: true }); }; }, []);
  return (
    <dialog ref={ref} className={`modal ${className}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onPointerDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="modal-in"><h2 id={id}>{title}</h2>{children}</div>
    </dialog>
  );
}

export function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current!, measure = () => { const w = el.clientWidth, h = el.clientHeight; setSize((s) => (s.w === w && s.h === h ? s : { w, h })); };
    measure();
    const o = new ResizeObserver(measure);
    o.observe(el);
    return () => o.disconnect();
  }, [ref]);
  return size;
}
export const dpr = () => Math.min(2.5, window.devicePixelRatio || 1);

/** On a phone the settings start under the stamp. This brings them up, and leaves the lower part of the stamp in sight. */
export function showSettings() {
  const el = document.querySelector('.controls'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!el || innerWidth >= 900) return;
  const top = el.getBoundingClientRect().top, want = innerHeight * .4;
  if (top > want || top < 0) scrollBy({ top: top - want, behavior: calm ? 'auto' : 'smooth' });
}

/** A canvas `w` by `h` units with `pad` around it. `draw` gets a context with 0,0 at the centre, in units. */
export function Paint({ w, h, pad = 0, k, draw, deps }: { w: number; h: number; pad?: number; k: number; draw: (x: CanvasRenderingContext2D, pixels: number) => void; deps: unknown[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!, s = k * dpr(), W = Math.max(1, Math.round((w + 2 * pad) * s)), H = Math.max(1, Math.round((h + 2 * pad) * s));
    c.width = W; c.height = H;
    const x = c.getContext('2d')!;
    x.translate(W / 2, H / 2); x.scale(s, s);
    draw(x, s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h, pad, k, ...deps]);
  return <canvas ref={ref} className="paint" aria-hidden="true" style={{ width: (w + 2 * pad) * k, height: (h + 2 * pad) * k, left: -pad * k, top: -pad * k }} />;
}

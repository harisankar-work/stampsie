import { useEffect, useRef } from 'react';
import { stick } from '../state/doc';
import { sound } from '../motion/sound';
import { edit, set, useApp } from '../state/store';
import { StampPic } from './StampPic';

/** Every stamp in a row. On the slambook, pressing one that is off the page sticks it back. */
export function Tray() {
  const photos = useApp((s) => s.doc.photos), items = useApp((s) => s.doc.slambook.items), selected = useApp((s) => s.selected), view = useApp((s) => s.view);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = ref.current, el = row?.querySelector<HTMLElement>('[aria-current=true]');
    if (row && el) row.scrollTo({ left: el.offsetLeft - row.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' });
  }, [selected, photos.length]);
  if (!photos.length) return null;
  const press = (id: string) => {
    if (view !== 'slambook') return set({ selected: id });
    let it = items.find((i) => i.kind === 'stamp' && i.photoId === id);
    if (!it) { edit((d) => stick(d, id)); sound('stick'); it = useApp.getState().doc.slambook.items.at(-1); }
    set({ selected: id, item: it?.id ?? null });
  };
  return (
    <div className="tray" ref={ref} role="group" aria-label="Your stamps">
      {photos.map((p, i) => {
        const off = view === 'slambook' && !items.some((it) => it.kind === 'stamp' && it.photoId === p.id);
        return (
          <button key={p.id} type="button" className={`thumb ${off ? 'off' : ''}`} aria-current={p.id === selected} onClick={() => press(p.id)}
            aria-label={`Stamp ${i + 1}, ${p.name}${p.sample ? ', sample' : ''}${off ? ', not on the page. Stick it on' : ''}`}
            data-glide={view === 'stamps' && p.id !== selected ? p.id : undefined}>
            <StampPic photo={p} boxW={60} boxH={64} />
          </button>
        );
      })}
    </div>
  );
}

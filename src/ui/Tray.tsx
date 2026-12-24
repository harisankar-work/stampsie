import { memo, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { drawCrop } from '../core/crop';
import { DEFAULT_CROP } from '../core/formats';
import type { Photo } from '../core/types';
import { stick } from '../state/doc';
import { sound } from '../motion/sound';
import { mediaOf } from '../state/media';
import { edit, set, useApp } from '../state/store';
import { dpr } from './kit';
import { StampPic } from './StampPic';

const roomy = matchMedia('(min-width: 900px)');
const useRoomy = () => useSyncExternalStore((f) => { roomy.addEventListener('change', f); return () => roomy.removeEventListener('change', f); }, () => roomy.matches);
/** The photo as a small print with a white border, before it is a stamp. */
const Print = memo(function Print({ photo }: { photo: Photo }) {
  const ref = useRef<HTMLCanvasElement>(null), tick = useApp((s) => s.mediaTick);
  useLayoutEffect(() => {
    const m = mediaOf(photo), c = ref.current!, k = dpr();
    if (!m) return;
    c.width = 90 * k; c.height = 102 * k;
    const x = c.getContext('2d')!;
    x.scale(k, k); drawCrop(x, DEFAULT_CROP, m.preview, 90, 102);
  }, [photo, tick]);
  return <canvas ref={ref} className="contact" aria-hidden="true" />;
});

/** Every photo or stamp in a row, or beside the puncher on a laptop. On the slambook, pressing one that is off the page sticks it back. */
export function Tray() {
  const photos = useApp((s) => s.doc.photos), items = useApp((s) => s.doc.slambook.items), selected = useApp((s) => s.selected), view = useApp((s) => s.view), lining = useApp((s) => s.view === 'stamps' && s.step === 'punch' && !s.importing), big = useRoomy() && view === 'stamps';
  const ref = useRef<HTMLDivElement>(null), prints = lining || view === 'postcard';
  useEffect(() => {
    const row = ref.current, el = row?.querySelector<HTMLElement>('[aria-current=true]');
    if (row && el) row.scrollTo({ left: el.offsetLeft - row.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' });
  }, [selected, photos.length]);
  if (!photos.length) return null;
  const title = `${photos.some((p) => p.sample) ? 'Sample' : 'Your'} ${prints ? 'photos' : 'stamps'}`;
  const press = (id: string) => {
    if (view !== 'slambook') return set({ selected: id });
    let it = items.find((i) => i.kind === 'stamp' && i.photoId === id);
    if (!it) { edit((d) => stick(d, id)); sound('stick'); it = useApp.getState().doc.slambook.items.at(-1); }
    set({ selected: id, item: it?.id ?? null });
  };
  return (
    <div className="tray" ref={ref} role="group" aria-label={title}>
      <h3 aria-hidden="true">{title}</h3>
      {photos.map((p, i) => {
        const off = view === 'slambook' && !items.some((it) => it.kind === 'stamp' && it.photoId === p.id);
        return (
          <button key={p.id} type="button" className={`thumb ${off ? 'off' : ''}`} aria-current={p.id === selected} onClick={() => press(p.id)}
            aria-label={`${view === 'postcard' ? 'Photo' : 'Stamp'} ${i + 1}, ${p.name}${p.sample ? ', sample' : ''}${off ? ', not on the page. Stick it on' : ''}`}
            data-glide={view === 'stamps' && p.id !== selected ? p.id : undefined}>
            {prints ? <Print photo={p} /> : <StampPic photo={p} boxW={big ? 88 : 60} boxH={big ? 96 : 64} />}
          </button>
        );
      })}
    </div>
  );
}

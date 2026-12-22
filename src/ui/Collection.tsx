import { useLayoutEffect, useMemo, useRef } from 'react';
import { collectionBase, collectionCell, collectionTop } from '../core/collection';
import { collectionLook, layoutCollection } from '../core/export';
import { openCrop } from '../state/actions';
import { stampFor } from '../state/media';
import { calm, useApp } from '../state/store';
import { Paint } from './kit';
import { usePageScale } from './Slambook';

export function Collection() {
  const doc = useApp((s) => s.doc), tick = useApp((s) => s.mediaTick), area = useRef<HTMLDivElement>(null);
  const { o, L } = useMemo(() => layoutCollection(doc), [doc.photos, doc.collection]);
  const k = usePageScale(area, 1000 / L.H, L.H < 1600), look = JSON.stringify([o, L]);
  // A stamp that changes size is scaled from the old one, so the browser lays nothing out again on the way.
  const sizes = useRef(new Map<string, { w: number; h: number }>()), last = useRef(L);
  useLayoutEffect(() => {
    // Only a new layout is animated, not the page being measured or the window changing size.
    const before = sizes.current, same = last.current === L;
    last.current = L;
    sizes.current = new Map(doc.photos.map((p, i) => [p.id, { w: L.cells[i]!.w * k, h: L.cells[i]!.h * k }]));
    if (same || calm()) return;
    for (const el of area.current!.querySelectorAll<HTMLElement>('.cell .inner')) {
      const a = before.get(el.dataset.glide!), b = sizes.current.get(el.dataset.glide!)!;
      if (a && a.w && Math.abs(a.w - b.w) > .5) el.animate([{ scale: a.w / b.w, translate: `${(a.w - b.w) / 2}px ${(a.h - b.h) / 2}px` }, { scale: 1, translate: '0 0' }], { duration: 450, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    }
  }, [doc.photos, L, k]);
  return (
    <div className="stage pages" ref={area}>
      <div className={`page collection ${o.mode}`} style={{ width: 1000 * k, height: L.H * k }} role="group" aria-label={o.title || 'Collection'}>
        <Paint w={1000} h={L.H} k={k} deps={[look, tick]} draw={(x) => { x.translate(-500, -L.H / 2); collectionBase(x, o, L); }} />
        {doc.photos.map((p, i) => {
          const c = L.cells[i]!, stamp = collectionLook(doc, p);
          return (
            <button key={p.id} type="button" className="cell" aria-label={`Crop ${p.name}`} onClick={() => openCrop(p.id)}
              style={{ width: c.w * k, height: c.h * k, transform: `translate(${(c.x - c.w / 2) * k}px, ${(c.y - c.h / 2) * k}px)` }}>
              <span className="inner" data-glide={p.id}><Paint w={c.w} h={c.h} pad={40} k={k} deps={[p, JSON.stringify(stamp), o, tick]} draw={(x, px) => { const s = stampFor(p, stamp, c.w * px); if (s) collectionCell(x, o, c, s, p.look.caption); }} /></span>
            </button>
          );
        })}
        <div className="over"><Paint w={1000} h={L.H} k={k} deps={[look]} draw={(x) => { x.translate(-500, -L.H / 2); collectionTop(x, o, L); }} /></div>
        {!doc.photos.length && <p className="none">Add photos to fill this page.</p>}
      </div>
    </div>
  );
}

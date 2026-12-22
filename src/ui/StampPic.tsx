import { memo, useLayoutEffect, useRef } from 'react';
import { aspect } from '../core/formats';
import type { Look, Photo } from '../core/types';
import { isDrawn, stampFor } from '../state/media';
import { useApp } from '../state/store';
import { dpr } from './kit';

/** One stamp, fitted into a box. These small ones wait: a new one gives way to the screen, and a change is drawn once the typing or sliding pauses. */
export const StampPic = memo(function StampPic({ photo, look = photo.look, boxW, boxH }: { photo: Photo; look?: Look; boxW: number; boxH: number }) {
  const ref = useRef<HTMLCanvasElement>(null), last = useRef(0), tick = useApp((s) => s.mediaTick);
  const r = aspect(look, photo.crop, photo), w = Math.min(boxW, boxH * r), h = w / r;
  useLayoutEffect(() => {
    const show = () => {
      const c = ref.current!, s = stampFor(photo, look, w * dpr());
      if (!s) return;
      last.current = w; c.width = s.width; c.height = s.height;
      c.getContext('2d')!.drawImage(s, 0, 0);
    };
    if (isDrawn(photo, look, w * dpr()) || (last.current && last.current !== w)) return show();
    const t = setTimeout(show, last.current ? 180 : 0);
    return () => clearTimeout(t);
  }, [photo, look, w, tick]);
  return <canvas ref={ref} aria-hidden="true" style={{ width: w, height: h }} />;
});

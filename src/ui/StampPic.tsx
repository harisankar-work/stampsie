import { memo, useLayoutEffect, useRef } from 'react';
import { aspect } from '../core/formats';
import type { Look, Photo } from '../core/types';
import { stampFor } from '../state/media';
import { useApp } from '../state/store';
import { dpr } from './kit';

/** One stamp, fitted into a box. */
export const StampPic = memo(function StampPic({ photo, look = photo.look, boxW, boxH }: { photo: Photo; look?: Look; boxW: number; boxH: number }) {
  const ref = useRef<HTMLCanvasElement>(null), tick = useApp((s) => s.mediaTick);
  const r = aspect(look, photo.crop, photo), w = Math.min(boxW, boxH * r), h = w / r;
  useLayoutEffect(() => {
    const c = ref.current!, s = stampFor(photo, look, w * dpr());
    if (!s) return;
    c.width = s.width; c.height = s.height;
    c.getContext('2d')!.drawImage(s, 0, 0);
  }, [photo, look, w, tick]);
  return <canvas ref={ref} aria-hidden="true" style={{ width: w, height: h }} />;
});

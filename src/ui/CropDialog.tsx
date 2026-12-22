import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cropMath, drawCrop, panCrop, quarterTurn, zoomCrop } from '../core/crop';
import { aspect, DEFAULT_CROP } from '../core/formats';
import { boxPath, photoBox } from '../core/stamp';
import type { Crop, FormatId } from '../core/types';
import { playStage } from '../motion/ceremony';
import { patchPhoto } from '../state/doc';
import { mediaOf } from '../state/media';
import { app, calm, current, edit, set, useApp } from '../state/store';
import { formatChange, formatOptions } from './Controls';
import { Choices, dpr, Modal, Slider, Tool, useSize } from './kit';

export function CropDialog() {
  const photo = useApp(current)!, tick = useApp((s) => s.mediaTick);
  // Work on a draft: Cancel throws it away, Done saves it.
  const [crop, setCrop] = useState<Crop>(photo.crop), [format, setFormat] = useState<FormatId>(photo.look.format);
  const area = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), { w: aw, h: ah } = useSize(area);
  const look = { ...photo.look, ...formatChange(photo.look, format) }, r = aspect(look, crop, photo), unit = photoBox(look, r * 1000, 1000), ratio = unit.w / unit.h;
  const fw = Math.max(40, Math.min(aw - 40, (ah - 40) * ratio)), fh = fw / ratio;

  // The picture eases towards the draft, so turns, zooms and new shapes glide.
  const shown = useRef({ zoom: crop.zoom, x: crop.x, y: crop.y, angle: crop.angle, spin: 0, fw, fh }), frame = useRef(0);
  useEffect(() => {
    const m = mediaOf(photo), c = canvas.current!, s = shown.current, k = dpr();
    if (!m || !aw) return;
    c.width = Math.round(aw * k); c.height = Math.round(ah * k);
    const x = c.getContext('2d')!, target = { zoom: crop.zoom, x: crop.x, y: crop.y, angle: crop.angle, spin: 0, fw, fh };
    const tickFrame = () => {
      let moving = false;
      for (const key of Object.keys(target) as (keyof typeof target)[]) {
        const gap = target[key] - s[key], snap = calm() || Math.abs(gap) < (key === 'fw' || key === 'fh' ? 0.4 : key === 'spin' ? 0.1 : 0.0008);
        s[key] = snap ? target[key] : s[key] + gap * 0.28;
        moving ||= !snap;
      }
      x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = '#1a0e10'; x.fillRect(0, 0, aw, ah);
      const L = (aw - s.fw) / 2, T = (ah - s.fh) / 2;
      x.translate(L, T); drawCrop(x, { ...crop, zoom: s.zoom, x: s.x, y: s.y, angle: s.angle }, m.preview, s.fw, s.fh, s.spin); x.translate(-L, -T);
      const box = { ...unit, x: L, y: T, w: s.fw, h: s.fh };
      x.fillStyle = 'rgba(26,14,16,.68)'; boxPath(x, box); x.rect(0, 0, aw, ah); x.fill('evenodd');
      x.save(); boxPath(x, box); x.clip(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1; x.beginPath();
      for (const t of [1 / 3, 2 / 3]) { x.moveTo(L + s.fw * t, T); x.lineTo(L + s.fw * t, T + s.fh); x.moveTo(L, T + s.fh * t); x.lineTo(L + s.fw, T + s.fh * t); }
      x.stroke(); x.restore(); boxPath(x, box); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
      if (moving) frame.current = requestAnimationFrame(tickFrame);
    };
    tickFrame();
    return () => cancelAnimationFrame(frame.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crop, format, aw, ah, tick]);

  const size = useRef({ fw, fh }); size.current = { fw, fh };
  const zoomTo = (z: (c: Crop) => number) => setCrop((c) => zoomCrop(c, photo, size.current.fw, size.current.fh, z(c)));
  useEffect(() => {
    // React listens to wheel passively, and this must stop the page from scrolling.
    const el = area.current!, wheel = (e: WheelEvent) => { e.preventDefault(); zoomTo((c) => c.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const points = useRef(new Map<number, { x: number; y: number }>());
  const spread = () => { const [a, b] = [...points.current.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const move = (e: PointerEvent) => {
    const last = points.current.get(e.pointerId);
    if (!last) return;
    const before = spread(), n = points.current.size, dx = (e.clientX - last.x) / n, dy = (e.clientY - last.y) / n;
    points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = spread();
    setCrop((c) => { const p = panCrop(c, photo, fw, fh, dx, dy); return before && after ? zoomCrop(p, photo, fw, fh, (p.zoom * after) / before) : p; });
  };
  const key = (e: KeyboardEvent) => {
    const d = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key];
    if (d) { e.preventDefault(); setCrop((c) => panCrop(c, photo, fw, fh, d[0]!, d[1]!)); }
    if (e.key === '+' || e.key === '=') zoomTo((c) => c.zoom + 0.1);
    if (e.key === '-') zoomTo((c) => c.zoom - 0.1);
  };
  const close = () => set({ dialog: null });
  const done = () => {
    edit((d) => patchPhoto(d, photo.id, { crop, look }));
    close();
    if (app().view === 'stamps') requestAnimationFrame(() => void playStage(photo.id, 1800));
  };
  const { slackX, slackY } = cropMath(crop, photo, fw, fh);
  return (
    <Modal title="Crop" onClose={close} className="crop">
      <div className="crop-area" ref={area} tabIndex={0} role="group" aria-label={`Drag the photo to move it, or use the arrow keys.${slackX + slackY < 1 ? ' Zoom in to make room to move.' : ''}`}
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); points.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
        onPointerMove={move} onPointerUp={(e) => points.current.delete(e.pointerId)} onPointerCancel={(e) => points.current.delete(e.pointerId)} onKeyDown={key}>
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <div className="crop-side">
        <Choices label="Shape" options={formatOptions(true)} value={format} onChange={setFormat} />
        <Slider label="Zoom" min={1} max={4} step={0.01} unit="x" value={crop.zoom} onChange={(z) => zoomTo(() => z)} />
        <Slider label="Straighten" min={-20} max={20} step={0.5} unit="°" value={crop.angle} onChange={(angle) => setCrop((c) => ({ ...c, angle }))} />
        <div className="tools" role="toolbar" aria-label="Turn">
          <Tool icon="tiltr" label="Rotate" onClick={() => { shown.current.spin -= 90; const s = shown.current; [s.x, s.y] = [-s.y, s.x]; setCrop(quarterTurn); }} />
          <Tool icon="flip" label="Flip" onClick={() => setCrop((c) => ({ ...c, flip: !c.flip }))} />
          <Tool icon="undo" label="Reset" onClick={() => setCrop(DEFAULT_CROP)} />
        </div>
        <div className="actions"><button type="button" className="quiet" onClick={close}>Cancel</button><button type="button" className="main" onClick={done}>Done</button></div>
      </div>
    </Modal>
  );
}

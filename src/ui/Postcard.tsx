import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cropMath, panCrop, zoomCrop } from '../core/crop';
import type { DoodleColours, Doodle } from '../core/doodle';
import { cardCrop } from '../core/formats';
import { CARD, drawPostcard } from '../core/postcard';
import type { Crop, Doc } from '../core/types';
import { patchPhoto } from '../state/doc';
import { doodleFor, doodleKey, doodleNow } from '../state/doodles';
import { mediaOf } from '../state/media';
import { app, calm, current, edit, say, useApp } from '../state/store';
import { ARROWS, useDrag } from './drag';
import { Choices, Group, Icon, Paint, Slider, Toggle } from './kit';
import { usePageScale } from './Slambook';

const { width: W, height: H, half: HALF } = CARD;
const saveCrop = (id: string, card: Crop) => edit((d) => patchPhoto(d, id, { card }));

export function Postcard() {
  const photo = useApp(current), options = useApp((s) => s.doc.postcard), tick = useApp((s) => s.mediaTick), area = useRef<HTMLDivElement>(null), k = usePageScale(area, W / H, true);
  // While the photo is being moved the crop is a draft, saved once when it is let go.
  const [draft, setDraft] = useState<Crop | null>(null), live = useRef<Crop | null>(null), crop = draft ?? (photo ? cardCrop(photo) : null), media = photo && mediaOf(photo);
  const key = photo ? doodleKey(photo, options) : '', [shown, setShown] = useState<{ key: string; photo: string; crop: Crop; drawing: Doodle } | null>(null), [share, setShare] = useState(1);
  useEffect(() => { live.current = null; setDraft(null); }, [photo?.id]);
  useEffect(() => {
    if (!photo || !media) return;
    let on = true, frame = 0;
    const had = !!doodleNow(photo, options);
    doodleFor(photo, options).then((drawing) => {
      if (!on) return;
      setShown({ key, photo: photo.id, crop: cardCrop(photo), drawing });
      if (had || calm()) return setShare(1);
      const from = performance.now(), step = (t: number) => { const s = Math.min(1, Math.max(0.02, (t - from) / 1100)); setShare(s); if (s < 1) frame = requestAnimationFrame(step); };
      setShare(0.02); frame = requestAnimationFrame(step);
    }).catch((e) => { if (on) { console.warn(e); say('This drawing could not be made. Try another photo.'); } });
    return () => { on = false; cancelAnimationFrame(frame); setShare(1); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, !!media]);
  const change = (next: (c: Crop) => Crop) => { const p = current(app()); if (p) { live.current = next(live.current ?? cardCrop(p)); setDraft(live.current); } };
  const settle = () => { const p = current(app()), c = live.current; live.current = null; setDraft(null); if (p && c) saveCrop(p.id, c); };
  const drag = useDrag((dx, dy, grow) => { if (photo) change((c) => { const p = panCrop(c, photo, W * k, HALF * k, dx, dy); return grow === 1 ? p : zoomCrop(p, photo, W * k, HALF * k, p.zoom * grow); }); }, settle);
  const press = (e: KeyboardEvent) => {
    const d = ARROWS[e.key], z = e.key === '+' || e.key === '=' ? 0.1 : e.key === '-' ? -0.1 : 0;
    if (!photo || (!d && !z)) return;
    e.preventDefault();
    const c = cardCrop(photo); saveCrop(photo.id, d ? panCrop(c, photo, W * k, HALF * k, ...d) : zoomCrop(c, photo, W * k, HALF * k, c.zoom + z));
  };
  const mine = shown && photo && shown.photo === photo.id ? shown : null, waiting = !!photo && mine?.key !== key;
  return (
    <div className="stage pages" ref={area}>
      <div className="page mailcard" style={{ width: W * k, height: H * k }} role="group" aria-label="Postcard" aria-busy={waiting}>
        <Paint w={W} h={H} k={k} deps={[media, crop, mine, share, tick]} draw={(x) => {
          x.translate(-W / 2, -H / 2);
          if (!photo || !crop) return;
          x.fillStyle = '#fbf4e2'; x.fillRect(0, HALF, W, HALF);
          // The old drawing follows the photo while it is moved, until the new one is ready.
          if (mine && JSON.stringify(mine.crop) !== JSON.stringify(crop)) {
            const a = cropMath(mine.crop, photo, W, HALF), b = cropMath(crop, photo, W, HALF), s = b.scale / a.scale;
            x.save(); x.beginPath(); x.rect(0, HALF, W, HALF); x.clip(); x.translate(W / 2 + crop.x * b.slackX - (W / 2 + mine.crop.x * a.slackX) * s, HALF + HALF / 2 + crop.y * b.slackY - (HALF / 2 + mine.crop.y * a.slackY) * s); x.scale(s, s); x.translate(0, -HALF);
            drawPostcard(x, null, crop, mine.drawing); x.restore();
            drawPostcard(x, media?.preview ?? null, crop, null);
          } else drawPostcard(x, media?.preview ?? null, crop, mine?.drawing ?? null, share);
        }} />
        {photo ? <div className="grab" tabIndex={0} role="group" aria-label="Photo on the postcard. Drag it, or use the arrow keys, to choose the part that shows. Plus and minus zoom." {...drag} onKeyDown={press} /> : <p className="none">Add a photo to make a postcard.</p>}
        {photo && !mine && <p className="sketching">Drawing your photo</p>}
      </div>
      <p className="sr" role="status">{photo ? (waiting ? 'Drawing your photo' : 'The drawing is ready') : ''}</p>
    </div>
  );
}

const COLOURS: { id: DoodleColours; name: string }[] = [{ id: 'pop', name: 'Pop' }, { id: 'true', name: 'Like the photo' }, { id: 'ink', name: 'Two inks' }];
export function PostcardControls() {
  const o = useApp((s) => s.doc.postcard), photo = useApp(current), change = (c: Partial<Doc['postcard']>) => edit((d) => ({ ...d, postcard: { ...d.postcard, ...c } }));
  if (!photo) return null;
  const crop = cardCrop(photo);
  return (
    <div className="panel">
      <Group title="Colours"><Choices label="Drawing colours" options={COLOURS} value={o.colours} onChange={(colours) => change({ colours })} /></Group>
      <Group title="Detail"><Choices label="Detail" options={[{ id: 0, name: 'Simple' }, { id: 1, name: 'Normal' }, { id: 2, name: 'Fine' }]} value={o.detail} onChange={(detail) => change({ detail })} /></Group>
      <Group title="Lines"><Choices label="Lines" options={[{ id: 0, name: 'Steady' }, { id: 1, name: 'Wobbly' }, { id: 2, name: 'Very wobbly' }]} value={o.wobble} onChange={(wobble) => change({ wobble })} /></Group>
      <Toggle label="Small marks" note="A few stars and squiggles in empty places" on={o.marks} onChange={(marks) => change({ marks })} />
      <Slider label="Zoom" min={1} max={4} step={0.05} unit="x" value={crop.zoom} onChange={(z) => saveCrop(photo.id, zoomCrop(crop, photo, W, HALF, z))} />
      <button type="button" className="quiet" onClick={() => change({ seed: o.seed + 1 })}><Icon name="shuffle" />Draw it again</button>
      <p className="about">Drag the photo to choose the part that shows. Stampsie draws the picture on your device, so your photo is not sent anywhere.</p>
    </div>
  );
}

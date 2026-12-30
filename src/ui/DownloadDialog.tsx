import { useEffect, useMemo, useRef, useState } from 'react';
import { free, toBlob } from '../core/canvas';
import { areaLimit, collectionLook, layoutCollection, lookFor, makeCollection, makeCardBack, makeMixed, makePostcard, makeSides, makeSlambook, makeStamp, pageSize, postcardSize, stampSize } from '../core/export';
import { backOf, edgeColours } from '../core/cardback';
import { cardInFilm, filmLength, filmSize, makePair, pairSize, tableColour } from '../core/film';
import { pageRatio, PAPERS } from '../core/formats';
import type { Doc, FileType, Photo, SizeId } from '../core/types';
import { mixColours, mixItems, pieceLook } from '../core/mixed';
import { zip } from '../core/zip';
import { fontsFor } from '../state/actions';
import { stampOn } from '../state/doc';
import { doodleFor } from '../state/doodles';
import { filmFor, makeFilm } from '../state/film';
import { detailWidth, sourceFor, trueSize } from '../state/media';
import { app, calm, current, edit, set, useApp } from '../state/store';
import { Choices, Group, Icon, Modal, Swatches, Toggle } from './kit';

type What = 'stamp' | 'all' | 'slambook' | 'collection' | 'postcard' | 'postcards' | 'mixed';
const SIZES: [SizeId, string][] = [['1080', 'HD'], ['1440', '2K'], ['2160', '4K'], ['max', 'Max']];
type Side = 'front' | 'back' | 'film' | 'pair' | 'both';
const SIDES: { id: Side; name: string }[] = [{ id: 'front', name: 'Front' }, { id: 'back', name: 'Back' }, { id: 'film', name: 'Flip video' }, { id: 'pair', name: 'Both sides in one picture' }, { id: 'both', name: 'Both sides (ZIP)' }];
const TYPES: [FileType, string][] = [['png', 'PNG'], ['jpg', 'JPG'], ['webp', 'WebP']];
const clean = (s: string) => s.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'stamp';

/** Names for the files in a ZIP, with no two the same. */
export const fileNames = (photos: Photo[], type: FileType) => photos.map((p, i) => `${String(i + 1).padStart(String(photos.length).length, '0')} ${clean(p.look.caption || p.name)}.${type}`);

/** How many photos have less detail than this download asks for. */
function short(doc: Doc, what: What, photo: Photo | undefined, width: number, words: boolean) {
  const lacks = (p: Photo, w: number) => detailWidth(p, lookFor(p.look, words)) < w * 0.9, k = width / 1000;
  if (what === 'stamp') return photo && lacks(photo, width) ? 1 : 0;
  if (what === 'all') return doc.photos.filter((p) => lacks(p, width)).length;
  if (what === 'slambook') return doc.slambook.items.filter((i) => i.kind === 'stamp' && lacks(doc.photos.find((p) => p.id === i.photoId)!, i.size * k)).length;
  if (what === 'postcard' || what === 'postcards') return 0;
  if (what === 'mixed') {
    const pal = mixColours(doc), soft = mixItems(doc).flatMap((i) => { const p = 'photoId' in i ? doc.photos.find((p) => p.id === i.photoId) : undefined; return p && detailWidth(p, i.kind === 'photo' ? pieceLook(p, i, pal) : lookFor(p.look, words)) < i.size * k * 0.9 ? [p.id] : []; });
    return new Set(soft).size;
  }
  const { L } = layoutCollection(doc, words);
  return doc.photos.filter((p, i) => detailWidth(p, collectionLook(doc, p)) < L.cells[i]!.w * k * 0.9).length;
}

export function DownloadDialog() {
  const doc = useApp((s) => s.doc), photo = useApp(current), view = useApp((s) => s.view), { width, type, background } = doc.export;
  const [what, setWhat] = useState<What>(view === 'stamps' ? 'stamp' : view), [noWords, setNoWords] = useState(false), [side, setSide] = useState<Side>(useApp((s) => s.side));
  const [busy, setBusy] = useState<string | null>(null), [error, setError] = useState(''), [file, setFile] = useState<{ url: string; file: File; picture: boolean; note?: string; film?: boolean } | null>(null);
  const open = useRef(true); useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);
  const option = (c: Partial<Doc['export']>) => edit((d) => ({ ...d, export: { ...d.export, ...c } }));
  const area = areaLimit(), sizeFor = (size: SizeId) => {
    if (what === 'stamp' || what === 'all') { const p = what === 'stamp' ? photo : doc.photos[0]; return p ? stampSize(lookFor(p.look, noWords), p.crop, trueSize(p), size, area) : null; }
    if (what === 'postcard' || what === 'postcards') return photo ? postcardSize(doc.postcard.shape, size, side === 'pair' ? area / 2.55 : area) : null;
    if (what === 'mixed') return pageSize(pageRatio(doc.mixed.format), size, area);
    return pageSize(what === 'slambook' ? pageRatio(doc.slambook.format) : 1000 / layoutCollection(doc, noWords).L.H, size, area);
  };
  // Until a size is chosen, start on the largest one that most of the photos fill.
  const size = useMemo<SizeId>(() => {
    if (width !== 'auto') return width;
    const all = what === 'stamp' || what === 'postcard' ? 1 : doc.photos.length;
    return (['2160', '1440'] as const).find((s) => { const r = sizeFor(s); return r && short(doc, what, photo, r.width, noWords) * 2 <= all - (all % 2); }) ?? '1080';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, what, photo, width, noWords, area]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const real = useMemo(() => sizeFor(size), [doc, what, photo, size, noWords, area, side]);
  const film = what === 'postcard' && side === 'film', shown = !real ? null : film ? filmSize(doc.postcard.shape, 1080) : what.startsWith('postcard') && side === 'pair' ? pairSize(real) : real;
  const weak = useMemo(() => (real ? short(doc, what, photo, real.width, noWords) : 0), [doc, what, photo, real, noWords]);

  async function make() {
    if (!real) return;
    setBusy('Making your picture'); setError(''); setFile(null);
    await new Promise((r) => setTimeout(r, 30));
    try {
      await fontsFor();
      const d = app().doc, bg = type === 'jpg' && background === 'transparent' ? '#ffffff' : background;
      let blob: Blob, name: string, zipped = what === 'all' ? `${d.photos.length} stamps` : '';
      const finish = async (c: HTMLCanvasElement) => { try { return await toBlob(c, type); } finally { free(c); } };
      if (what === 'all') {
        const names = fileNames(d.photos, type), files = [];
        for (const [i, p] of d.photos.entries()) {
          setBusy(`Making stamp ${i + 1} of ${d.photos.length}`);
          const look = lookFor(p.look, noWords), wide = stampSize(look, p.crop, trueSize(p), size, area).width;
          files.push({ name: names[i]!, blob: await finish(await makeStamp(p, look, wide, sourceFor, bg)) });
        }
        blob = await zip(files); name = 'stamps.zip';
      } else if (what === 'postcards' || what === 'postcard') {
        const every = what === 'postcards', cards = every ? d.photos : [photo!], names = every ? fileNames(cards, type).map((n) => n.slice(0, -type.length - 1)) : [`${clean(photo!.look.caption || photo!.name)} postcard`], files: { name: string; blob: Blob }[] = [];
        for (const [i, p] of film ? [] : cards.entries()) {
          if (every) setBusy(`Printing postcard ${i + 1} of ${cards.length}`);
          const drawing = await doodleFor(p, d.postcard), on = stampOn(d.photos, p);
          if (side === 'pair') { files.push({ name: `${names[i]}${every ? '' : ' both sides'}.${type}`, blob: await finish(makePair(makePostcard(drawing, real), await makeCardBack(p, on, trueSize(on), drawing, real, sourceFor), tableColour(edgeColours(drawing)[0]))) }); continue; }
          if (side !== 'back') files.push({ name: `${names[i]}${side === 'both' ? ' front' : ''}.${type}`, blob: await finish(makePostcard(drawing, real)) });
          if (side !== 'front') files.push({ name: `${names[i]} back.${type}`, blob: await finish(await makeCardBack(p, on, trueSize(on), drawing, real, sourceFor)) });
        }
        if (film) {
          const p = photo!, on = stampOn(d.photos, p), shape = d.postcard.shape, how = await filmFor([filmSize(shape, 1080), filmSize(shape, 720)]);
          if (!how) throw new Error('This browser cannot make a video. Choose Both sides in one picture instead.');
          setBusy('Making your video');
          const parts = await makeSides(p, on, trueSize(on), await doodleFor(p, d.postcard), cardInFilm(how.size), sourceFor);
          let made: Blob | null = null;
          try { made = await makeFilm(parts, how, filmLength(backOf(p).text), (k) => setBusy(`Making your video, ${Math.round(k * 100)}%`), () => !open.current); }
          catch (e) { console.warn(e); throw new Error('The video could not be made here. Choose Both sides in one picture instead.'); }
          finally { for (const c of [parts.front, parts.base, parts.stamp, parts.mark]) if (c) free(c); }
          if (!made) return;
          files.push({ name: `${names[0]}.mp4`, blob: made });
        }
        if (files.length === 1 && !every) { blob = files[0]!.blob; name = files[0]!.name; } else { blob = await zip(files); name = every ? 'postcards.zip' : `${names[0]}.zip`; zipped = `${files.length} pictures`; }
      }
      else if (what === 'stamp') { blob = await finish(await makeStamp(photo!, lookFor(photo!.look, noWords), real.width, sourceFor, bg)); name = `${clean(photo!.look.caption || photo!.name)} stamp.${type}`; }
      else if (what === 'slambook') { blob = await finish(await makeSlambook(d, real.width, sourceFor, noWords)); name = `slambook.${type}`; }
      else if (what === 'mixed') { blob = await finish(await makeMixed(d, real.width, sourceFor, noWords)); name = `mixed media.${type}`; }
      else { blob = await finish(await makeCollection(d, real.width, sourceFor, noWords)); name = `${clean(d.collection.title || 'collection')}.${type}`; }
      const f = new File([blob], name, { type: blob.type }), url = URL.createObjectURL(f);
      setFile({ url, file: f, picture: !zipped, film, note: zipped });
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    } catch (e) { setError(e instanceof Error && e.message ? e.message : 'The picture could not be made. Choose a smaller size.'); }
    setBusy(null);
  }
  const canShare = !!file && !!navigator.canShare?.({ files: [file.file] }) && matchMedia('(pointer: coarse)').matches;
  const options: { id: What; name: string }[] = [{ id: 'stamp', name: 'This stamp' }, ...(doc.photos.length > 1 ? [{ id: 'all' as const, name: `All ${doc.photos.length} stamps (ZIP)` }] : []), { id: 'slambook', name: 'Slambook page' }, { id: 'collection', name: 'Collection' }, { id: 'postcard', name: 'Postcard' }, ...(doc.photos.length > 1 ? [{ id: 'postcards' as const, name: `All ${doc.photos.length} postcards (ZIP)` }] : []), { id: 'mixed', name: 'Mixed media' }];
  // The choices for the page you are on come first.
  if (view === 'postcard') options.sort((a, b) => Number(/postcard/.test(b.id)) - Number(/postcard/.test(a.id)));
  if (view === 'mixed') options.unshift(options.pop()!);
  return (
    <Modal title="Download" onClose={() => set({ dialog: null })}>
      {file && !busy ? (
        <div className="made">
          {file.film ? <><video src={file.url} aria-label="Your postcard turning over" controls autoPlay={!calm()} loop muted playsInline /><p>Saved as {file.file.name}. It has no sound.</p></> : file.picture ? <><img src={file.url} alt="Your finished picture" /><p>Saved as {file.file.name}. If it did not save, press and hold the picture.</p></> : <p>Saved as {file.file.name}, with {file.note} inside.</p>}
          <div className="actions">
            <button type="button" className="quiet" onClick={() => setFile(null)}>Change settings</button>
            {canShare ? <button type="button" className="main" onClick={() => void navigator.share({ files: [file.file] }).catch(() => {})}><Icon name="share" />Share</button>
              : <a className="main" href={file.url} download={file.file.name}><Icon name="down" />Save again</a>}
          </div>
        </div>
      ) : (
        <fieldset className="sheet" disabled={!!busy}>
          <Group title="What to save"><Choices label="What to save" options={options} value={what} onChange={(w) => { setWhat(w); if (w === 'postcards' && side === 'film') setSide('pair'); }} /></Group>
          {(what === 'postcard' || what === 'postcards') && <Group title="Side"><Choices label="Side" options={what === 'postcard' ? SIDES : SIDES.filter((s) => s.id !== 'film')} value={side} onChange={setSide} />{film && <p className="hint-text">The card turns over and gets its stamp, and the message stays long enough to read. Good for chats and stories.</p>}</Group>}
          {!film && <Group title="Size"><Choices label="Size" options={SIZES.map(([id, name]) => ({ id, name }))} value={size} onChange={(s) => option({ width: s })} /></Group>}
          {!film && <Group title="File type"><Choices label="File type" options={TYPES.map(([id, name]) => ({ id, name }))} value={type} onChange={(t) => option({ type: t })} /></Group>}
          {(what === 'stamp' || what === 'all') && <Group title="Behind the stamp"><Swatches label="Background" options={[['transparent', type === 'jpg' ? 'White, because JPG cannot be transparent' : 'Transparent'], ...PAPERS]} value={background} onChange={(b) => option({ background: b })} /></Group>}
          {what !== 'postcard' && what !== 'postcards' && <Toggle label="Just the stamps, no words anywhere" note="For this download only" on={noWords} onChange={setNoWords} />}
          {shown && <p className="size" data-testid="size"><strong>{shown.width} x {shown.height}</strong> pixels{film ? `, about ${Math.round(filmLength(photo ? backOf(photo).text : ''))} seconds, MP4` : what === 'all' ? ' for the first stamp' : ''}</p>}
          {weak > 0 && <p className="warn">{what === 'stamp' ? 'This photo has' : weak === 1 ? '1 photo has' : `${weak} photos have`} less detail than this size, so {what === 'stamp' || weak === 1 ? 'it' : 'they'} may look soft. Try a smaller size or Upscale.</p>}
          {error && <p className="warn" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="quiet" onClick={() => set({ dialog: null })}>Close</button>
            <button type="button" className="main" disabled={!real || !doc.photos.length} onClick={() => void make()}><Icon name="down" />{busy ?? 'Download'}</button>
          </div>
        </fieldset>
      )}
    </Modal>
  );
}

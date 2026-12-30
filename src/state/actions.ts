import { backOf } from '../core/cardback';
import { decode, toBlob } from '../core/canvas';
import { DEFAULT_CROP } from '../core/formats';
import type { Photo } from '../core/types';
import { loadFonts } from '../core/export';
import { mixPhotos } from '../core/mixed';
import { playStage, skip } from '../motion/ceremony';
import { sound } from '../motion/sound';
import { isSmall, SOFT_BELOW, upscaleArea, upscalePlan, type UpscaleMode } from '../upscale/plan';
import type { Stop } from '../upscale/run';
import { addPhoto, duplicatePhoto, emptyDoc, lookForNew, mixIn, patchPhoto, removePhotos, uid } from './doc';
import { addMedia, clearStamps, originalOf, prepare, sharpnessOf } from './media';
import { loadDoc, saveBlob, saveDoc } from './persist';
import { startNav } from './nav';
import { samplePhotos, sampleBlob } from './samples';
import { app, current, edit, history, redraw, say, set, useApp } from './store';

const unsaved = () => { if (!app().unsaved) { set({ unsaved: true }); say('This browser is not letting the app save. Download your work before you close the tab.'); } };

// ---------- start-up and saving ----------
let started: Promise<void> | null = null;
export const start = () => (started ??= (async () => {
  startNav();
  let saved: Awaited<ReturnType<typeof loadDoc>> = null;
  try { saved = await loadDoc(); } catch { unsaved(); }
  const doc = saved?.doc ?? samplePhotos().reduce(addPhoto, emptyDoc());
  set({ doc, selected: doc.photos[0]?.id ?? null, step: saved?.doc.photos.length ? 'finish' : 'punch' });
  history.reset(doc);
  const load = async (key: string, blob: Blob) => { try { addMedia(key, await prepare(blob)); redraw(); } catch { /* the photo stays blank; its blob is kept */ } };
  if (saved) for (const [key, blob] of saved.blobs) await load(key, blob);
  else await Promise.all(doc.photos.map((p) => load(p.blob, sampleBlob(p.blob))));
  // Samples, and photos saved by older versions, have no tone yet.
  if (app().doc.photos.some((p) => !p.tone)) {
    const d = app().doc, toned = { ...d, photos: d.photos.map((p) => (p.tone ? p : { ...p, tone: originalOf(p)?.tone })) };
    set({ doc: toned }); if (d === doc) history.reset(toned);
  }
  set({ ready: true });
  void fontsFor();
  watch();
})());

/** Saves at once and settles when the work is safe on the device, or when saving has failed. */
export let saveNow: () => Promise<void> = async () => {};
function watch() {
  let timer: ReturnType<typeof setTimeout> | undefined, last = app().doc, writing = Promise.resolve();
  const save = () => {
    clearTimeout(timer);
    const { doc } = app();
    // Samples are never saved. Once they are gone the document always is, even when it is empty.
    if (doc === last || doc.photos.some((p) => p.sample)) return writing;
    last = doc;
    return (writing = saveDoc(doc).catch(unsaved));
  };
  saveNow = save;
  useApp.subscribe((s, before) => { if (s.doc !== before.doc) { clearTimeout(timer); timer = setTimeout(save, 400); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { void save(); skip(); } });
  addEventListener('pagehide', () => void save());
}
let faces = -1;
/** Loads the fonts the document uses, for the letters it uses. Stamps are drawn again only when another font has arrived. */
export async function fontsFor() {
  const { photos, slambook } = app().doc, texts = slambook.items.flatMap((i) => (i.kind === 'text' ? [i] : []));
  const words = [...photos.flatMap((p) => [p.look.country, p.look.caption, p.look.value, p.look.place, p.back?.text ?? '', p.back?.to ?? '', p.back?.place ?? '']), ...texts.map((t) => t.text), app().doc.collection.title].join('');
  await loadFonts([...photos.map((p) => p.look.font), ...texts.map((t) => t.font), ...photos.flatMap((p) => p.back?.font ?? []), 'oswald', 'yatra', 'caveat'], [...new Set(`Aa${words}`)].join(''));
  const loaded = [...document.fonts].filter((f) => f.status === 'loaded').length;
  if (loaded === faces) return;
  faces = loaded; clearStamps(); redraw();
}

// ---------- import ----------
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
let queue: Promise<void> = Promise.resolve();
/** Waits for start-up and for any import before it, so photos never mix with samples. `card` is a photo whose postcard gets the new one as its stamp. */
export function importFiles(list: Iterable<File>, card?: string) {
  const files = [...list];
  if (files.length) queue = queue.then(start).then(() => run(files, card)).catch((e) => { console.error(e); say('The photos could not be added. Try again.'); });
  return queue;
}
async function run(files: File[], on?: string) {
  const failed: string[] = [], first = app().doc.photos.some((p) => p.sample), look = lookForNew(current(app())), total = files.length, card = app().view === 'postcard', mixing = app().view === 'mixed', stay = card || mixing;
  set({ importing: { done: 0, total }, dialog: null });
  history.hold(true);
  // Two are prepared at once, but they are shown in the order picked.
  type Ready = { photo: Photo } | null;
  const slots: ((r: Ready) => void)[] = [], ready = files.map((_, i) => new Promise<Ready>((ok) => { slots[i] = ok; }));
  let next = 0;
  const work = async () => {
    while (next < total) {
      const i = next++, f = files[i]!;
      try {
        const m = await prepare(f), key = uid();
        addMedia(key, m); saveBlob(key, f).catch(unsaved);
        slots[i]!({ photo: { id: uid(), name: f.name, blob: key, width: m.width, height: m.height, tone: m.tone, look: { ...look }, crop: { ...DEFAULT_CROP }, sample: false } });
      } catch { failed.push(f.name); slots[i]!(null); }
    }
  };
  void work(); void work();
  const each = Math.max(450, Math.min(1500, 4500 / total));
  let shown = 0, skipped = false;
  for (const [i, r] of ready.entries()) {
    const got = await r;
    if (got) {
      edit((d) => addPhoto(d, got.photo));
      // As the stamp of a card it does not take the card's place.
      const host = app().doc.photos.find((p) => p.id === on);
      if (host) { edit((d) => patchPhoto(d, host.id, { back: { ...backOf(host), stamp: got.photo.id } })); shown++; set({ importing: { done: i + 1, total } }); continue; }
      // One photo waits under the puncher to be lined up. Several are punched at once, and can each be lined up again later.
      // On the postcard it goes straight onto the card, and a few added to a mixed media picture go into it.
      if (mixing && total <= 4 && !mixPhotos(app().doc).some((p) => p.id === got.photo.id)) edit((d) => mixIn(d, got.photo.id));
      set(stay ? { selected: got.photo.id, step: 'finish', item: null } : { selected: got.photo.id, view: 'stamps', step: total === 1 ? 'punch' : 'finish', item: null });
      if (!stay && total > 1 && !skipped && (total <= 10 || shown < 8)) { await pause(0); skipped = !(await playStage(got.photo.id, each)); }
      shown++;
    }
    set({ importing: { done: i + 1, total } });
  }
  history.hold(false);
  if (first && shown) history.reset(app().doc);
  set({ importing: null });
  if (failed.length) say(`Could not open ${failed.join(', ')}. Try saving ${failed.length > 1 ? 'them' : 'it'} as JPG first.`);
}

// ---------- one stamp ----------
export function removeSelected() {
  const { doc, selected } = app(), at = doc.photos.findIndex((p) => p.id === selected);
  if (at < 0) return;
  set({ selected: (doc.photos[at + 1] ?? doc.photos[at - 1])?.id ?? null });
  edit((d) => removePhotos(d, (p) => p.id === selected));
}
export function duplicateSelected() {
  const { selected } = app(), id = uid();
  if (!selected) return;
  edit((d) => duplicatePhoto(d, selected, id));
  set({ selected: id });
  sound('stick');
}
export function openCrop(id: string) { set({ selected: id, cropping: null, dialog: 'crop' }); }
/** Crops another photo than the selected one, such as the stamp on a card. */
export const cropBeside = (id: string) => set({ cropping: id, dialog: 'crop' });

// ---------- upscale ----------
export const needsUpscale = (p: Photo) => !p.sample && !p.upscaled && upscalePlan('4x', p, upscaleArea()).useful && (isSmall(p) || (sharpnessOf(p) ?? Infinity) < SOFT_BELOW);
let stop: Stop = { on: false };
export const stopUpscale = () => { stop.on = true; };
export async function upscalePhotos(ids: string[], mode: UpscaleMode | 'auto') {
  if (app().upscaling) return;
  stop = { on: false };
  const mine = stop;
  let fallback = 0, done = 0;
  try {
    for (const [index, id] of ids.entries()) {
      const p = app().doc.photos.find((q) => q.id === id), m = p && originalOf(p);
      if (!p || !m) continue;
      const base = { photoId: id, name: p.name, index, total: ids.length };
      set({ upscaling: { ...base, share: 0, left: null } });
      const { upscale } = await import('../upscale/run');
      const { image, close } = await decode(m.blob);
      try {
        const how = mode === 'auto' ? (isSmall(p) ? '4x' : 'blur') : mode;
        const out = await upscale(image, how, upscaleArea(), (share, left) => set({ upscaling: { ...base, share, left } }), mine);
        const blob = await toBlob(out.canvas, 'jpg', 0.95), key = uid();
        if (mine.on) break;
        addMedia(key, await prepare(blob)); saveBlob(key, blob).catch(unsaved);
        edit((d) => patchPhoto(d, id, { upscaled: key }));
        history.settle();
        done++; if (!out.ai) fallback++;
      } finally { close(); }
    }
  } catch (e) {
    if (!mine.on) { console.error(e); say('This photo could not be upscaled. It has not been changed.'); }
  } finally { set({ upscaling: null }); }
  if (mine.on) say(done ? `Stopped. ${done} finished, the rest are unchanged.` : 'Stopped. The photo is unchanged.');
  else if (fallback) say('This device is too slow for the full upscaler, so the photo was enlarged and sharpened instead.');
  else if (done) say(done > 1 ? `Upscaled ${done} photos.` : 'Upscaled.');
}

import { rng } from '../core/draw';
import { aspect, DEFAULT_LOOK, pageRatio, PENS } from '../core/formats';
import { autoLayout } from '../core/arrange';
import { alike, printed, same, strong } from '../core/colour';
import { mixItems, mixPhotos } from '../core/mixed';
import type { ArrangeId, Doc, FormatId, Item, Look, MixedDoc, MixItem, MixStyle, Photo, StampItem, StickId } from '../core/types';

/** Pure changes to the document. Every function returns a new Doc and leaves the old one alone. */
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function emptyDoc(): Doc {
  const month = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  return {
    version: 1, photos: [],
    slambook: {
      format: 'p45', theme: 'opposite', stick: 'none', arrange: 'scrap', seed: 7, touched: false,
      items: [
        { id: 'title', kind: 'text', text: 'Stuck here so we remember', font: 'caveat', colour: PENS.opposite, x: 500, y: 88, size: 72, rotation: -0.02 },
        { id: 'footer', kind: 'text', text: month, font: 'kalam', colour: PENS.opposite, x: 800, y: 1190, size: 38, rotation: -0.03 },
      ],
    },
    collection: { mode: 'stock', columns: 0, title: 'My stamps', background: '#d7262e', names: false, format: 'auto' },
    mixed: { format: 'p45', style: 'torn', match: true, photos: null, seed: 1, touched: false, items: [] },
    postcard: { shape: 'p34', colours: 'pop', detail: 1, wobble: 1, marks: true, seed: 1 },
    export: { width: 'auto', type: 'png', background: 'transparent' },
  };
}
/** Opens documents saved by older versions. There is only version 1 so far; missing fields take their defaults. */
export function migrate(saved: unknown): Doc | null {
  const d = saved as Partial<Doc> | null;
  if (!d || typeof d !== 'object' || !Array.isArray(d.photos) || (d.version ?? 1) > 1) return null;
  const base = emptyDoc();
  return {
    version: 1,
    photos: d.photos.map((p) => ({ ...p, sample: false, look: fullLook(p.look) })),
    slambook: { ...base.slambook, ...d.slambook }, collection: { ...base.collection, ...d.collection }, mixed: { ...base.mixed, ...d.mixed }, postcard: { ...base.postcard, ...d.postcard }, export: { width: d.export?.width ?? base.export.width, type: d.export?.type ?? base.export.type, background: d.export?.background ?? base.export.background },
  };
}

const pageHeight = (d: Doc) => 1000 / pageRatio(d.slambook.format);
/** The same picture twice must end up far apart. */
const kin = (a: Photo, b: Photo) => (a.blob === b.blob || (a.tone && b.tone && same(a.tone, b.tone)) ? 6 : alike(printed(a), printed(b)));
/** Writing near the top or bottom keeps its place, and the stamps take the rest. */
function margins(d: Doc) {
  const H = pageHeight(d);
  let top = 46, bottom = 46;
  for (const i of d.slambook.items) if (i.kind === 'text' && i.text.trim()) {
    const half = (i.size * 1.12 * i.text.split('\n').length) / 2;
    if (i.y < H * 0.25) top = Math.max(top, Math.min(H * 0.35, i.y + half + 14));
    else if (i.y > H * 0.8) bottom = Math.max(bottom, Math.min(H * 0.25, H - i.y + half + 18));
  }
  return { top, bottom };
}
/** Runs the automatic layout, but only while nobody has moved anything by hand. */
export function relayout(d: Doc): Doc {
  if (d.slambook.touched) return d;
  const byId = new Map(d.photos.map((p) => [p.id, p]));
  const stamps = d.slambook.items.filter((i): i is StampItem => i.kind === 'stamp' && byId.has(i.photoId));
  const laid = new Map(autoLayout(stamps, (i) => { const p = byId.get(i.photoId)!; return aspect(p.look, p.crop, p); }, pageHeight(d), d.slambook.seed, { arrange: d.slambook.arrange, ...margins(d), alike: (a, b) => kin(byId.get(a.photoId)!, byId.get(b.photoId)!), strong: (a) => strong(printed(byId.get(a.photoId)!)) }).map((i) => [i.id, i]));
  return { ...d, slambook: { ...d.slambook, items: d.slambook.items.map((i) => laid.get(i.id) ?? i) } };
}
export const shuffle = (d: Doc): Doc => relayout({ ...d, slambook: { ...d.slambook, seed: d.slambook.seed + 1, touched: false } });
/** Arranges the page afresh, also one that was moved by hand. An old title that never moved comes to the middle. */
export const arrangeAs = (d: Doc, arrange: ArrangeId): Doc => relayout({ ...d, slambook: { ...d.slambook, arrange, touched: false, items: d.slambook.items.map((i) => (i.id === 'title' && i.x === 540 && i.y === 88 ? { ...i, x: 500 } : i)) } });

/** Puts a stamp on the page. On a hand-made page it takes the emptiest spot and nothing else moves. */
export function stick(d: Doc, photoId: string): Doc {
  const it: StampItem = { id: uid(), kind: 'stamp', photoId, x: 500, y: 500, size: 300, rotation: 0 }, H = pageHeight(d);
  if (d.slambook.touched) {
    const r = rng(d.slambook.items.length * 97 + 3), others = d.slambook.items, sizes = others.filter((i) => i.kind === 'stamp').map((i) => i.size).sort((a, b) => a - b);
    it.size = sizes[sizes.length >> 1] ?? 300;
    let best = -1;
    for (let i = 0; i < 60; i++) {
      const x = it.size / 2 + 40 + r() * Math.max(1, 920 - it.size), y = it.size * 0.65 + 40 + r() * Math.max(1, H - 80 - it.size * 1.3), room = Math.min(...others.map((o) => Math.hypot(o.x - x, o.y - y)), 1e4);
      if (room > best) { best = room; it.x = x; it.y = y; }
    }
    it.rotation = (r() - 0.5) * 0.2;
  }
  return relayout({ ...d, slambook: { ...d.slambook, items: [...d.slambook.items, it] } });
}
/** Adds photos after the last one. The first real photo removes every sample. */
export function addPhoto(d: Doc, p: Photo): Doc {
  const base = p.sample || !d.photos.some((q) => q.sample) ? d : removePhotos(d, (q) => q.sample);
  return stick({ ...base, photos: [...base.photos, p] }, p.id);
}
export function removePhotos(d: Doc, gone: (p: Photo) => boolean): Doc {
  const ids = new Set(d.photos.filter(gone).map((p) => p.id));
  return relayout({ ...d, photos: d.photos.filter((p) => !ids.has(p.id)), mixed: unmix(d.mixed, ids), slambook: { ...d.slambook, items: d.slambook.items.filter((i) => i.kind !== 'stamp' || !ids.has(i.photoId)) } });
}
/** The stamp on the back of a photo's card. */
export const stampOn = (photos: Photo[], p: Photo): Photo => photos.find((q) => q.id === p.back?.stamp) ?? p;
export const patchPhoto = (d: Doc, id: string, change: Partial<Photo>): Doc => relayout({ ...d, photos: d.photos.map((p) => (p.id === id ? { ...p, ...change } : p)) });

/** Fills in what a saved look lacks. Older saves had one switch, `words`, for all three. */
export function fullLook(saved: Partial<Look> & { words?: boolean }): Look {
  const { words, ...look } = saved;
  return { ...DEFAULT_LOOK, ...(words ? { showName: true, showValue: true, showCaption: true } : {}), ...look };
}
/** The look a new photo starts with: the selected stamp's, without its caption. */
export const lookForNew = (from: Photo | undefined): Look => (from && !from.sample ? { ...from.look, caption: '' } : { ...DEFAULT_LOOK });
/** Copies a look to every stamp. Captions and values stay as they are. */
export const lookEverywhere = (d: Doc, look: Look): Doc => relayout({ ...d, photos: d.photos.map((p) => ({ ...p, look: { ...look, caption: p.look.caption, value: p.look.value } })) });

export function movePhoto(d: Doc, id: string, by: number): Doc {
  const at = d.photos.findIndex((p) => p.id === id), to = at + by;
  if (at < 0 || to < 0 || to >= d.photos.length) return d;
  const photos = [...d.photos];
  photos.splice(to, 0, photos.splice(at, 1)[0]!);
  return { ...d, photos };
}
export function duplicatePhoto(d: Doc, id: string, newId: string): Doc {
  const at = d.photos.findIndex((p) => p.id === id), p = d.photos[at];
  if (!p) return d;
  return stick({ ...d, photos: [...d.photos.slice(0, at + 1), { ...p, id: newId }, ...d.photos.slice(at + 1)] }, newId);
}
/** One choice for the whole page. It also clears what single stamps had. */
export const stickAll = (d: Doc, stick: StickId): Doc => ({ ...d, slambook: { ...d.slambook, stick, items: d.slambook.items.map((i) => (i.kind === 'stamp' && i.stick ? { ...i, stick: undefined } : i)) } });
/** New words, pens and colours leave the arranging on. Moving, resizing or tilting anything turns it off. */
export const patchItem = (d: Doc, id: string, change: Partial<Item>): Doc => ({ ...d, slambook: { ...d.slambook, touched: d.slambook.touched || ['x', 'y', 'size', 'rotation'].some((k) => k in change), items: d.slambook.items.map((i) => (i.id === id ? ({ ...i, ...change } as Item) : i)) } });
export const setItems = (d: Doc, items: Item[]): Doc => ({ ...d, slambook: { ...d.slambook, touched: true, items } });
/** A new page shape keeps a hand-made layout, and moves it with the page's height. */
export function setPageFormat(d: Doc, format: Doc['slambook']['format']): Doc {
  const next = { ...d, slambook: { ...d.slambook, format } }, k = pageHeight(next) / pageHeight(d);
  return relayout({ ...next, slambook: { ...next.slambook, items: next.slambook.items.map((i) => ({ ...i, y: i.y * k })) } });
}

// ---------- mixed media ----------
/** Takes photos out of the picture. When none is left it starts again by itself. */
function unmix(m: MixedDoc, gone: Set<string>): MixedDoc {
  const photos = m.photos?.filter((id) => !gone.has(id)) ?? null, items = m.items.filter((i) => !('photoId' in i) || !gone.has(i.photoId));
  return m.touched && items.some((i) => i.kind === 'photo') ? { ...m, photos, items } : { ...m, photos: photos?.length ? photos : null, touched: false, items: [] };
}
const mix = (d: Doc, change: Partial<MixedDoc>): Doc => ({ ...d, mixed: { ...d.mixed, ...change } });
/** Lays the picture out again with the photos that are in it now. */
const remix = (d: Doc, change: Partial<MixedDoc>): Doc => { const on = mixPhotos(d).map((p) => p.id); return mix(d, { photos: d.mixed.touched && on.length ? on : d.mixed.photos, touched: false, items: [], ...change }); };
export const shuffleMix = (d: Doc): Doc => remix(d, { seed: d.mixed.seed + 1 });
export const styleMix = (d: Doc, style: MixStyle): Doc => remix(d, { style });
/** New colours never move anything. */
export const matchMix = (d: Doc, match: boolean): Doc => mix(d, { match });
/** The first change by hand keeps every piece where it is, and from then on nothing is laid out by itself. */
export const setMix = (d: Doc, items: MixItem[]): Doc => mix(d, { touched: true, items });
export const patchMix = (d: Doc, id: string, change: Partial<MixItem>): Doc => setMix(d, mixItems(d).map((i) => (i.id === id ? ({ ...i, ...change } as MixItem) : i)));
/** A picture made by hand gets the photo as one more piece. Otherwise it is laid out again with it. */
export function mixIn(d: Doc, photoId: string): Doc {
  const H = 1000 / pageRatio(d.mixed.format), n = d.mixed.items.length;
  if (!d.mixed.touched) return mix(d, { photos: [...mixPhotos(d).map((p) => p.id), photoId] });
  return setMix(d, [...mixItems(d), { id: uid(), kind: 'photo', photoId, cut: 'torn', print: 'none', shape: 'orig', colour: 'c3', seed: n + 1, size: 380, rotation: n % 2 ? 0.05 : -0.05, x: 400 + (n % 3) * 100, y: H / 2 }]);
}
/** A hand-made picture keeps its layout in a new shape, and moves with the height. */
export function setMixFormat(d: Doc, format: FormatId): Doc {
  const k = pageRatio(d.mixed.format) / pageRatio(format);
  return mix(d, { format, items: d.mixed.items.map((i) => ({ ...i, y: i.y * k })) });
}

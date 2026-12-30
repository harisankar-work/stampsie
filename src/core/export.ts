import { context, free, make } from './canvas';
import { backOf, drawBack, drawBackMark, drawBackStamp, edgeColours, markAt, paintBack, planBack, type BackPlan } from './cardback';
import { collectionBase, collectionCell, collectionLayout, collectionTop } from './collection';
import { printed } from './colour';
import { cropMath } from './crop';
import { drawDoodle, type Doodle } from './doodle';
import { tableColour, type Sides } from './film';
import { aspect, cardSides, font, FONTS, pageRatio, sizeAt } from './formats';
import { drawMixItem, mixBase, mixColours, mixHeight, mixItems, pieceLook } from './mixed';
import { drawStampItem, drawSticker, drawTextItem, pageBase, schemeOf } from './slambook';
import { photoBox, renderStamp } from './stamp';
import type { CardShape, Doc, Drawable, FontId, Look, Photo, Size, SizeId, Tone } from './types';

/** The largest canvas area to trust. iOS fails without a useful error above its limit. */
export function areaLimit(): number {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1)) return 16.7e6;
  return /Android/.test(ua) ? 36e6 : 64e6;
}
const largest = (ratio: number, area: number) => Math.floor(Math.min(Math.sqrt(area * ratio), 16000, 16000 * ratio));

/** The look for one download. Words can be left out without changing the saved design. */
export const lookFor = (l: Look, noWords: boolean): Look => (noWords ? { ...l, showName: false, showValue: false, showCaption: false, postmark: false } : l);

/** Output width at which one photo pixel equals one output pixel. */
export function nativeWidth(look: Look, crop: Photo['crop'], photo: Size) {
  const b = photoBox(look, 1000, 1000 / aspect(look, crop, photo));
  return 1000 / cropMath(crop, photo, b.w, b.h).scale;
}
export function stampSize(look: Look, crop: Photo['crop'], photo: Size, size: SizeId, area: number): Size {
  const r = aspect(look, crop, photo), wanted = size === 'max' ? Math.max(1080, Math.round(nativeWidth(look, crop, photo))) : Number(size);
  return sizeAt(Math.min(wanted, largest(r, area)), r);
}
export const pageSize = (ratio: number, size: SizeId, area: number): Size => sizeAt(Math.min(size === 'max' ? Infinity : Number(size), largest(ratio, area)), ratio);

/** Canvas text silently uses a fallback font until the real one has loaded. */
export async function loadFonts(used: Iterable<FontId>, sample = 'Aa') {
  await Promise.all([...new Set(used)].filter((f) => f in FONTS).map((f) => document.fonts.load(font(f, 40), sample || 'Aa').catch(() => [])));
}

/** Opens a photo with at least the detail needed for a stamp `width` pixels wide. */
export type Source = (p: Photo, look: Look, width: number) => Promise<{ image: Drawable; close: () => void }>;

export async function makeStamp(p: Photo, look: Look, width: number, source: Source, background: string): Promise<HTMLCanvasElement> {
  const { image, close } = await source(p, look, width);
  try {
    const cv = renderStamp(image, look, p.crop, width, p.id);
    if (background !== 'transparent') { const x = context(cv); x.globalCompositeOperation = 'destination-over'; x.fillStyle = background; x.fillRect(0, 0, cv.width, cv.height); }
    return cv;
  } finally { close(); }
}

/** The colours on the slambook page, one for each stamp. An empty page goes by the whole collection. */
export const pageTones = (doc: Pick<Doc, 'photos' | 'slambook'>): Tone[] => {
  const on = doc.slambook.items.flatMap((i) => (i.kind === 'stamp' ? doc.photos.filter((p) => p.id === i.photoId) : []));
  return (on.length ? on : doc.photos).map(printed);
};
export async function makeSlambook(doc: Doc, width: number, source: Source, noWords: boolean): Promise<HTMLCanvasElement> {
  const { slambook: s } = doc, size = sizeAt(width, pageRatio(s.format)), cv = make(size.width, size.height), x = context(cv), k = width / 1000, scheme = schemeOf(s.theme, pageTones(doc));
  x.scale(k, k); pageBase(x, s.theme, 1000 / pageRatio(s.format), scheme);
  for (const it of s.items) {
    if (noWords && (it.kind === 'text' || (it.kind === 'sticker' && it.sticker === 'mark'))) continue;
    const p = it.kind === 'stamp' ? doc.photos.find((p) => p.id === it.photoId) : undefined;
    const look = p && lookFor(p.look, noWords), stamp = p && look && await makeStamp(p, look, Math.max(16, Math.round(it.size * k)), source, 'transparent');
    x.save(); x.translate(it.x, it.y); x.rotate(it.rotation);
    if (it.kind === 'text') drawTextItem(x, it);
    else if (it.kind === 'sticker') drawSticker(x, it);
    else if (stamp && look) { drawStampItem(x, it, stamp, s.stick, look.edge === 'round', s.theme, scheme); free(stamp); }
    x.restore();
  }
  return cv;
}

export async function makeMixed(doc: Doc, width: number, source: Source, noWords: boolean): Promise<HTMLCanvasElement> {
  const { mixed: m } = doc, size = sizeAt(width, pageRatio(m.format)), cv = make(size.width, size.height), x = context(cv), k = width / 1000, pal = mixColours(doc);
  x.scale(k, k); mixBase(x, m.style, 1000 / pageRatio(m.format), pal);
  for (const it of mixItems(doc)) {
    const p = 'photoId' in it ? doc.photos.find((p) => p.id === it.photoId) : undefined;
    const pic = p && await makeStamp(p, it.kind === 'photo' ? pieceLook(p, it, pal) : lookFor(p.look, noWords), Math.max(16, Math.round(it.size * k)), source, 'transparent');
    x.save(); x.translate(it.x, it.y); x.rotate(it.rotation); drawMixItem(x, it, mixHeight(it, p), pal, pic); x.restore();
    if (pic) free(pic);
  }
  return cv;
}

/** The size names the shorter side. A postcard is made of shapes, so every size is equally sharp. */
export function postcardSize(shape: CardShape, size: SizeId, area: number): Size {
  const [a, b] = cardSides(shape), short = Math.min(a, b), unit = Math.floor(Math.min((size === 'max' ? 4000 : Number(size)) / short, largest(a / b, area) / a));
  return { width: a * unit, height: b * unit };
}
export function makePostcard(drawing: Doodle, size: Size): HTMLCanvasElement {
  const cv = make(size.width, size.height), x = context(cv);
  x.scale(size.width / 1000, size.height / drawing.height); drawDoodle(x, drawing);
  return cv;
}

/** In a mint sheet every stamp has the first one's shape and a straight edge, because the holes are drawn between them. */
export const collectionLook = (doc: Doc, p: Photo): Look => doc.collection.mode === 'sheet' ? { ...p.look, edge: 'cut', format: doc.photos[0]!.look.format === 'orig' ? 'p45' : doc.photos[0]!.look.format } : p.look;
export function layoutCollection(doc: Doc, noWords = false) {
  const o = noWords ? { ...doc.collection, title: '', names: false } : doc.collection;
  return { o, L: collectionLayout(o, doc.photos.map((p) => aspect(collectionLook(doc, p), p.crop, p)), o.format === 'auto' ? null : pageRatio(o.format)) };
}
export async function makeCollection(doc: Doc, width: number, source: Source, noWords: boolean): Promise<HTMLCanvasElement> {
  const { o, L } = layoutCollection(doc, noWords), cv = make(width, (width * L.H) / 1000), x = context(cv), k = width / 1000;
  x.scale(k, k); collectionBase(x, o, L);
  for (const [i, p] of doc.photos.entries()) {
    const c = L.cells[i]!, stamp = await makeStamp(p, lookFor(collectionLook(doc, p), noWords), Math.max(16, Math.round(c.w * k)), source, 'transparent');
    x.save(); x.translate(c.x, c.y); collectionCell(x, o, c, stamp, p.look.caption); x.restore(); free(stamp);
  }
  collectionTop(x, o, L);
  return cv;
}
/** The back of the card. `on` is the photo whose stamp goes on it, and `real` its true pixels. */
export async function makeCardBack(p: Photo, on: Photo, real: Size, drawing: Doodle, size: Size, source: Source): Promise<HTMLCanvasElement> {
  const plan = planBack(size.width / size.height, aspect(on.look, on.crop, real)), stamp = await backStamp(plan, on, size, source), cv = make(size.width, size.height);
  paintBack(context(cv), size, plan, backOf(p), edgeColours(drawing), stamp); free(stamp);
  return cv;
}
const backStamp = (plan: BackPlan, on: Photo, size: Size, source: Source) => makeStamp(on, on.look, Math.max(16, Math.round((plan.stamp.w * size.width) / plan.W)), source, 'transparent');
/** Every part of the card on its own, for the film. */
export async function makeSides(p: Photo, on: Photo, real: Size, drawing: Doodle, size: Size, source: Source): Promise<Sides> {
  const plan = planBack(size.width / size.height, aspect(on.look, on.crop, real)), b = backOf(p), colours = edgeColours(drawing), stamp = await backStamp(plan, on, size, source), k = size.width / plan.W, m = markAt(plan, b);
  const layer = (draw: (x: CanvasRenderingContext2D) => void) => { const c = make(size.width, size.height), x = context(c); x.scale(k, size.height / plan.H); draw(x); return c; };
  const sides: Sides = {
    front: makePostcard(drawing, size), base: layer((x) => drawBack(x, plan, b, colours)), stamp: layer((x) => drawBackStamp(x, plan, b, stamp)), mark: b.mark ? layer((x) => drawBackMark(x, plan, b)) : null,
    stampAt: [(plan.stamp.x + plan.stamp.w / 2) * k, (plan.stamp.y + plan.stamp.h / 2) * k], markAt: [m.x * k, m.y * k], tint: tableColour(colours[0]),
  };
  free(stamp); return sides;
}

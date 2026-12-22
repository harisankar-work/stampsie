/** The landing page. The page itself is plain HTML; this draws its pictures with the app's own code and runs the puncher. */
import { loadFonts, makeCollection, makeSlambook, type Source } from '../core/export';
import { aspect, DEFAULT_CROP, DEFAULT_LOOK, FILTERS, FONTS } from '../core/formats';
import { renderStamp } from '../core/stamp';
import type { FontId, Look, Photo } from '../core/types';
import { playStage, registerStage, skip } from '../motion/ceremony';
import { layPuncher } from '../motion/lay';
import { addPhoto, emptyDoc } from '../state/doc';
import { prepare } from '../state/media';
import { sampleBlob, samplePhotos } from '../state/samples';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, dpr = () => Math.min(2.5, devicePixelRatio || 1);
const photos = samplePhotos(), pictures = new Map<string, HTMLCanvasElement>();
const pictureOf = (p: Photo) => pictures.get(p.blob)!;
const show = (to: HTMLCanvasElement, from: HTMLCanvasElement) => { to.width = from.width; to.height = from.height; to.getContext('2d')!.drawImage(from, 0, 0); };

// ---------- the ink ----------
const INK: Record<string, string> = { crimson: '#a3142a', blue: '#1d3f94', green: '#1c5b3f', black: '#26222b' };
let ink = INK.crimson!;
const printed = (): Look => ({ ...DEFAULT_LOOK, layout: 'bleed', edge: 'fine', filter: 'dots', ink });

// ---------- the puncher: a colour picture goes in, a stamp in one ink comes out ----------
const counter = $('counter'), card = $('card'), stamp = $<HTMLCanvasElement>('stamp'), button = $<HTMLButtonElement>('next');
let at = -1, size = { w: 0, h: 0 }, turn: Promise<unknown> = Promise.resolve();

function fit() {
  const p = photos[at];
  if (!p) return;
  const r = aspect(printed(), p.crop, p), w = Math.floor(Math.min(counter.clientWidth - 48, (counter.clientHeight - 56) * r));
  if (w < 40) return;   // a hidden or closing window has no room
  size = { w, h: w / r };
  Object.assign(card.style, { width: `${w}px`, height: `${w / r}px` });
  show(stamp, renderStamp(pictureOf(p), printed(), p.crop, w * dpr(), p.id));
}
registerStage(async () => {
  const p = photos[at]!, { w, h } = size, scene = $('scene'), print = $<HTMLCanvasElement>('print');
  const laid = layPuncher({ look: { ...printed(), filter: 'none' }, crop: p.crop, image: pictureOf(p), w, h, room: { w: counter.clientWidth, h: counter.clientHeight }, scene, print, die: $<HTMLCanvasElement>('die'), dpr: dpr() });
  return { ...laid, box: card, scene, print, punch: $('punch'), lever: $('lever'), stamp, width: w, height: h };
});
/** A press never waits: it finishes the stamp being made and starts the next. */
function next() {
  skip();
  turn = turn.then(async () => {
    const p = photos[at = (at + 1) % photos.length]!;
    fit(); card.setAttribute('aria-label', `Stamp of ${p.name}`);
    await playStage(p.id, 2600);
    $('count').textContent = `Stamp of ${p.name} punched`;
  });
}

// ---------- photo against print ----------
const BOAT = { ...DEFAULT_LOOK, format: 'land', layout: 'bleed' } satisfies Look;
function drawWipe() {
  const wide = Math.min(2000, $('wipe').clientWidth * dpr()), boat = photos[1]!;
  show($<HTMLCanvasElement>('before'), renderStamp(pictureOf(boat), BOAT, DEFAULT_CROP, wide, 'wipe'));
  show($<HTMLCanvasElement>('after'), renderStamp(pictureOf(boat), { ...BOAT, filter: 'dots', ink }, DEFAULT_CROP, wide, 'wipe'));
}
const slide = $<HTMLInputElement>('slide');
const wipe = () => $('wipe').style.setProperty('--at', `${slide.value}%`);
/** The line crosses once as the stamp comes into view, unless someone takes hold of it. */
function sweep() {
  let from = 0, held = false;
  slide.addEventListener('pointerdown', () => { held = true; }, { once: true }); slide.addEventListener('keydown', () => { held = true; }, { once: true });
  const step = (t: number) => {
    from ||= t;
    const k = Math.min(1, (t - from) / 1600), e = 1 - (1 - k) ** 3;
    if (held) return;
    slide.value = String(100 - 50 * e); wipe();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------- the pictures further down ----------
const source: Source = async (p) => ({ image: pictureOf(p), close: () => {} });
async function drawRest() {
  const doc = photos.reduce(addPhoto, emptyDoc()), wide = Math.round(Math.min(1600, 720 * dpr()));
  show($<HTMLCanvasElement>('book'), await makeSlambook(doc, wide, source, false));
  show($<HTMLCanvasElement>('set'), await makeCollection({ ...doc, collection: { ...doc.collection, title: 'Our year so far', columns: 3 } }, wide, source, false));
  const flower = photos[5]!;
  $('looks').replaceChildren(...FILTERS.map(([filter, name]) => {
    const li = document.createElement('li'), c = renderStamp(pictureOf(flower), { ...DEFAULT_LOOK, filter, contrast: filter === 'engrave' ? 30 : 0 }, DEFAULT_CROP, 300 * dpr(), `look-${filter}`);
    c.setAttribute('aria-hidden', 'true'); li.append(c, name);
    return li;
  }));
}

// ---------- things that move once, as they come into view ----------
function watch(all: Iterable<Element>, margin: string, then: (e: Element) => void) {
  const eye = new IntersectionObserver((seen) => { for (const e of seen) if (e.isIntersecting || e.boundingClientRect.top < 0) { then(e.target); eye.unobserve(e.target); } }, { rootMargin: margin });
  for (const e of all) eye.observe(e);
}
if (!calm) {
  document.documentElement.classList.add('moves');
  watch(document.querySelectorAll('.rise'), '0px 0px -8% 0px', (e) => e.classList.add('in'));
}

await Promise.all([loadFonts(Object.keys(FONTS) as FontId[]), ...photos.map(async (p) => pictures.set(p.blob, (await prepare(sampleBlob(p.blob))).preview))]);
button.addEventListener('click', next);
slide.addEventListener('input', wipe);
$('inks').addEventListener('change', (e) => {
  const id = (e.target as HTMLInputElement).value;
  ink = INK[id]!; document.documentElement.dataset.ink = id;
  skip(); void turn.then(() => { fit(); drawWipe(); });
});
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; skip(); void turn.then(() => { fit(); drawWipe(); }); } });
$('inks').querySelector<HTMLInputElement>('[value=crimson]')!.checked = true;   // some browsers bring back the last choice
wipe(); next(); drawWipe();
if (!calm) watch([$('wipe')], '0px 0px -35% 0px', sweep);
await drawRest();

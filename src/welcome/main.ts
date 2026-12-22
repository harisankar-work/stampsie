/** The landing page. The page itself is plain HTML; this draws its pictures with the app's own code and runs the puncher. */
import { make } from '../core/canvas';
import { loadFonts, makeCollection, makeSlambook, type Source } from '../core/export';
import { aspect, DEFAULT_CROP, DEFAULT_LOOK, FONTS } from '../core/formats';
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

// ---------- the puncher ----------
const counter = $('counter'), card = $('card'), stamp = $<HTMLCanvasElement>('stamp'), button = $<HTMLButtonElement>('next');
let at = -1, size = { w: 0, h: 0 }, turn: Promise<unknown> = Promise.resolve();
const seen = new Set<number>();

function fit() {
  const p = photos[at];
  if (!p) return;
  const r = aspect(p.look, p.crop, p), w = Math.floor(Math.min(counter.clientWidth - 80, (counter.clientHeight - 56) * r));
  if (w < 40) return;   // a hidden or closing window has no room
  size = { w, h: w / r };
  Object.assign(card.style, { width: `${w}px`, height: `${w / r}px` });
  show(stamp, renderStamp(pictureOf(p), p.look, p.crop, w * dpr(), p.id));
}
registerStage(async () => {
  const p = photos[at]!, { w, h } = size, scene = $('scene'), print = $<HTMLCanvasElement>('print');
  const laid = layPuncher({ look: p.look, crop: p.crop, image: pictureOf(p), w, h, room: { w: counter.clientWidth, h: counter.clientHeight }, scene, print, die: $<HTMLCanvasElement>('die'), dpr: dpr() });
  return { ...laid, box: card, scene, print, punch: $('punch'), lever: $('lever'), stamp, width: w, height: h };
});
function collect(i: number) {
  const p = photos[i]!, slot = $('slots').children[i]!, c = make(1, 1);
  show(c, renderStamp(pictureOf(p), p.look, p.crop, 72 * dpr(), p.id));
  slot.replaceChildren(c); seen.add(i);
  if (!calm) c.animate([{ transform: 'translateY(-24px) rotate(-6deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(.22,1,.36,1)' });
  const all = seen.size === photos.length;
  $('count').textContent = all ? 'All six collected. Now try your own.' : `${seen.size} of ${photos.length} collected`;
  button.textContent = all ? 'Punch them again' : 'Punch the next one';
}
/** Each picture shows faintly in its place until its stamp lands there. */
function lineUp() {
  seen.clear();
  photos.forEach((p, i) => {
    const from = pictureOf(p), c = make(Math.round(72 * dpr()), Math.round(72 * dpr() * from.height / from.width));
    c.className = 'wait'; c.getContext('2d')!.drawImage(from, 0, 0, c.width, c.height);
    $('slots').children[i]!.replaceChildren(c);
  });
}
/** A press never waits: it finishes the stamp being made and starts the next. */
function next() {
  skip();
  turn = turn.then(async () => {
    const i = at = (at + 1) % photos.length;
    if (!i && seen.size === photos.length) lineUp();
    fit(); card.setAttribute('aria-label', `Stamp of ${photos[i]!.name}`);
    await playStage(photos[i]!.id, 2600);
    collect(i);
  });
}

// ---------- the pictures further down ----------
const source: Source = async (p) => ({ image: pictureOf(p), close: () => {} });
const LOOKS: Partial<Look>[] = [
  { layout: 'classic', showValue: true, value: '20', showCaption: true, caption: 'Low tide', ink: '#0d6c74' },
  { layout: 'bleed', edge: 'fine', filter: 'dots', ink: '#a3142a' },
  { layout: 'frame', ink: '#1d3f94', showCaption: true, caption: 'Low tide', font: 'yatra' },
  { layout: 'air', edge: 'scallop', filter: 'vintage', postmark: true, place: 'HARBOUR', date: 'MAY 2026' },
  { layout: 'classic', edge: 'round', filter: 'engrave', ink: '#1c5b3f', paper: '#fbf3df', contrast: 30 },
];
async function drawRest() {
  const doc = photos.reduce(addPhoto, emptyDoc()), wide = Math.round(Math.min(1600, 720 * dpr())), boat = photos[1]!;
  show($<HTMLCanvasElement>('book'), await makeSlambook(doc, wide, source, false));
  show($<HTMLCanvasElement>('set'), await makeCollection({ ...doc, collection: { ...doc.collection, title: 'Our year so far', columns: 3 } }, wide, source, false));
  $('fan').replaceChildren(...[5, 3, 0].map((i) => { const p = photos[i]!; return renderStamp(pictureOf(p), p.look, p.crop, 240 * dpr(), p.id); }));
  $('looks').replaceChildren(...LOOKS.map((l, i) => {
    const li = document.createElement('li'); li.append(renderStamp(pictureOf(boat), { ...DEFAULT_LOOK, ...l }, DEFAULT_CROP, 260 * dpr(), `look-${i}`));
    return li;
  }));
}

// ---------- things that move once, as they come into view ----------
function watch(all: Iterable<Element>, margin: string) {
  const eye = new IntersectionObserver((seen) => { for (const e of seen) if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add('in'); eye.unobserve(e.target); } }, { rootMargin: margin });
  for (const e of all) eye.observe(e);
}
if (!calm) {
  document.documentElement.classList.add('moves');
  const line = $('line');
  line.replaceChildren(...line.textContent!.split(' ').flatMap((w, i) => { const s = document.createElement('span'); s.textContent = w; s.style.transitionDelay = `${(i % 5) * 60}ms`; return [s, ' ']; }));
  watch(line.children, '0px 0px -30% 0px'); watch(document.querySelectorAll('.rise'), '0px 0px -8% 0px');
}

await Promise.all([loadFonts(Object.keys(FONTS) as FontId[]), ...photos.map(async (p) => pictures.set(p.blob, (await prepare(sampleBlob(p.blob))).preview))]);
lineUp();
button.addEventListener('click', next);
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; skip(); void turn.then(fit); } });
next();
await drawRest();

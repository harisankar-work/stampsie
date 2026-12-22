/** The landing page. The page itself is plain HTML; this draws its pictures with the app's own code and runs the stock book. */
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

// ---------- the stamps in the book ----------
const [BEACH, BOAT, CHURCH, CHAI, HILLS, FLOWER] = [0, 1, 2, 3, 4, 5] as const;
interface Pocket { photo: Photo; look: Look; button: HTMLButtonElement; small: HTMLCanvasElement }
const as = (n: number, look: Partial<Look> = {}): [Photo, Look] => [photos[n]!, { ...DEFAULT_LOOK, ...look }];
/** A number is a pocket that starts empty and waits for that picture to be punched. */
const ROWS: (number | [Photo, Look])[][] = [
  [
    as(CHAI, { layout: 'bleed', showValue: true, value: '15', font: 'oswald' }),
    as(BOAT, { layout: 'frame', ink: '#1d3f94', showCaption: true, caption: 'Low tide', font: 'yatra' }),
    as(HILLS, photos[HILLS]!.look),
    as(BOAT, { edge: 'round', filter: 'engrave', contrast: 30, ink: '#1c5b3f', paper: '#fbf3df' }),
    as(FLOWER, { ...photos[FLOWER]!.look, showValue: false }),
    BEACH, BOAT, CHURCH,
    as(CHAI, { filter: 'mono', edge: 'scallop' }),
  ],
  [
    as(BOAT, { layout: 'air', filter: 'vintage', edge: 'scallop', postmark: true, place: 'HARBOUR', date: 'MAY 2026' }),
    as(CHURCH, { layout: 'bleed', edge: 'fine' }),
    as(FLOWER, { layout: 'bleed', filter: 'dots', ink: '#5a2a7a', edge: 'fine' }),
    as(BOAT, { showValue: true, showCaption: true, value: '20', caption: 'Low tide', ink: '#0d6c74' }),
    CHAI,
    as(BEACH, { edge: 'round', filter: 'vintage', paper: '#fbf3df' }),
    as(BOAT, { layout: 'bleed', edge: 'fine', filter: 'dots' }),
    HILLS, FLOWER,
  ],
];
const rows = [...document.querySelectorAll<HTMLElement>('.pages .row')], pockets: Pocket[] = [], waiting: number[] = [];
const render = (p: Pocket, width: number) => renderStamp(pictureOf(p.photo), p.look, p.photo.crop, width, p.photo.id);
ROWS.forEach((stamps, r) => stamps.forEach((s, c) => {
  const [photo, look] = typeof s === 'number' ? as(s, photos[s]!.look) : s, small = document.createElement('canvas'), button = document.createElement('button'), i = pockets.length;
  if (typeof s === 'number') { waiting[s] = i; button.classList.add('out'); }
  button.type = 'button'; button.tabIndex = c ? -1 : 0; button.append(small); rows[r]!.append(button);
  button.addEventListener('click', () => { if (!button.classList.contains('out')) take(i, false); });
  pockets.push({ photo, look, button, small });
}));
function label(p: Pocket) {
  const out = p.button.classList.contains('out');
  p.button.setAttribute('aria-disabled', String(out)); p.button.setAttribute('aria-label', out ? 'Empty pocket' : `Pick up the stamp of ${p.photo.name}`);
}
/** One stop for the Tab key in each row; the arrow keys move along it. */
for (const row of rows) row.addEventListener('keydown', (e) => {
  const all = [...row.children] as HTMLElement[], from = all.indexOf(document.activeElement as HTMLElement);
  const to = { ArrowRight: from + 1, ArrowLeft: from - 1, Home: 0, End: all.length - 1 }[e.key], next = to === undefined ? undefined : all[to];
  if (!next) return;
  e.preventDefault(); for (const b of all) b.tabIndex = b === next ? 0 : -1;
  next.focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' });
});

// ---------- the stamp in hand ----------
const counter = $('counter'), card = $('card'), stamp = $<HTMLCanvasElement>('stamp');
let at = -1, size = { w: 0, h: 0 }, turn: Promise<unknown> = Promise.resolve();
const flights = new Set<Animation>();

function fit() {
  const p = pockets[at];
  if (!p) return;
  const r = aspect(p.look, p.photo.crop, p.photo), w = Math.floor(Math.min(counter.clientWidth - 48, (counter.clientHeight - 48) * r));
  if (w < 40) return;   // a hidden or closing window has no room
  size = { w, h: w / r };
  Object.assign(card.style, { width: `${w}px`, height: `${w / r}px` });
  show(stamp, render(p, w * dpr()));
}
registerStage(async () => {
  const p = pockets[at]!, { w, h } = size, scene = $('scene'), print = $<HTMLCanvasElement>('print');
  const laid = layPuncher({ look: p.look, crop: p.photo.crop, image: pictureOf(p.photo), w, h, room: { w: counter.clientWidth, h: counter.clientHeight }, scene, print, die: $<HTMLCanvasElement>('die'), dpr: dpr() });
  return { ...laid, box: card, scene, print, punch: $('punch'), lever: $('lever'), stamp, width: w, height: h };
});

/** A copy of the stamp in hand flies between the hand and its pocket. `slid` is how far the row is about to scroll. */
async function fly(p: Pocket, home: boolean, slid = 0) {
  if (calm || document.hidden) return;
  const big = card.getBoundingClientRect(), to = p.small.getBoundingClientRect(), { w, h } = size, ghost = document.createElement('canvas');
  show(ghost, stamp); ghost.className = 'ghost';
  const x = big.left + big.width / 2, y = big.top + big.height / 2, dx = to.left + to.width / 2 - x - slid, dy = to.top + to.height / 2 - y, s = to.width / w;
  Object.assign(ghost.style, { width: `${w}px`, height: `${h}px`, left: `${x - w / 2 + scrollX}px`, top: `${y - h / 2 + scrollY}px` });
  document.body.append(ghost);
  const hand = { transform: 'rotate(-5deg)' }, over = { transform: `translate(${dx}px,${dy - 90 * s - 30}px) scale(${s * 1.15}) rotate(3deg)`, offset: home ? .72 : .28 }, pocket = { transform: `translate(${dx}px,${dy}px) scale(${s})` };
  const a = ghost.animate(home ? [hand, over, pocket] : [pocket, over, hand], { duration: home ? 620 : 560, easing: 'cubic-bezier(.3, .7, .2, 1)', fill: 'both' });
  flights.add(a); await a.finished.catch(() => {}); flights.delete(a); ghost.remove();
}
function putBack(i: number, slid: number) {
  const p = pockets[i]!;
  void fly(p, true, slid).then(() => { if (at !== i) { p.button.classList.remove('out'); label(p); } });
}
/** A press never waits: it finishes whatever is moving, then puts this stamp back and takes the next. */
function take(i: number, punch: boolean) {
  skip(); for (const a of flights) a.finish();
  turn = turn.then(async () => {
    const old = at, p = pockets[i]!;
    let slid = 0;
    if (punch) {   // keep the pocket it will go to in sight
      const row = p.button.parentElement!, left = Math.max(0, Math.min(row.scrollWidth - row.clientWidth, p.button.offsetLeft - row.clientWidth / 2 + p.button.offsetWidth / 2));
      if (old >= 0 && pockets[old]!.button.parentElement === row) slid = left - row.scrollLeft;
      if (old >= 0) row.scrollTo({ left, behavior: calm ? 'auto' : 'smooth' });
    }
    at = i;
    if (old >= 0 && old !== i) putBack(old, slid);
    p.button.classList.add('out'); label(p); fit();
    card.setAttribute('aria-label', `Stamp of ${p.photo.name}`);
    if (punch) await playStage(p.photo.id, 2600);
    else { card.style.visibility = 'hidden'; await fly(p, false); card.style.visibility = ''; }
    $('count').textContent = `Stamp of ${p.photo.name} ${punch ? 'punched' : 'picked up'}`;
  });
}
let made = -1;
const next = () => take(waiting[made = (made + 1) % waiting.length]!, true);

function fillPockets() {
  const wide = pockets[0]!.button.clientWidth * dpr();
  for (const p of pockets) { show(p.small, render(p, wide)); label(p); }
}

// ---------- the pictures further down ----------
const source: Source = async (p) => ({ image: pictureOf(p), close: () => {} });
async function drawRest() {
  const doc = photos.reduce(addPhoto, emptyDoc()), wide = Math.round(Math.min(1600, 720 * dpr()));
  $('end').replaceChildren(document.createElement('i'), ...[1, 2, 4, 9, 10, 12, 14, 3].map((i) => { const c = document.createElement('canvas'); show(c, pockets[i]!.small); return c; }));
  show($<HTMLCanvasElement>('book'), await makeSlambook(doc, wide, source, false));
  const pages = [['stock', 'Stock book', 'Our year so far'], ['album', 'Album page', 'Ten days in Goa'], ['sheet', 'Mint sheet', '']] as const;
  for (const [mode, name, title] of pages) {
    const li = document.createElement('li'), c = await makeCollection({ ...doc, collection: { ...doc.collection, mode, title, columns: 2 } }, Math.round(420 * dpr()), source, false);
    c.setAttribute('aria-hidden', 'true'); li.append(c, name); $('set').append(li);
  }
  const flower = photos[FLOWER]!;
  $('looks').replaceChildren(...FILTERS.map(([filter, name]) => {
    const li = document.createElement('li'), c = renderStamp(pictureOf(flower), { ...DEFAULT_LOOK, filter, contrast: filter === 'engrave' ? 30 : 0 }, DEFAULT_CROP, 220 * dpr(), `look-${filter}`);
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
fillPockets();
$('next').addEventListener('click', next);
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; skip(); void turn.then(() => { fit(); fillPockets(); }); } });
next();
await drawRest();

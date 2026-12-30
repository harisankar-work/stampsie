/** The landing page. The page itself is plain HTML; this draws its pictures with the app's own code and runs the stock book. */
import { loadFonts, makeCollection, makeMixed, makeSlambook, type Source } from '../core/export';
import type { Doodle } from '../core/doodle';
import { aspect, cardCrop, DEFAULT_CROP, DEFAULT_LOOK, FILTERS, FONTS, MIXES } from '../core/formats';
import { renderStamp } from '../core/stamp';
import type { Doc, FontId, Look, Photo } from '../core/types';
import { leverAt, playPunch, registerStage, skip } from '../motion/ceremony';
import { layPuncher } from '../motion/lay';
import { holdLever, pressable } from '../motion/press';
import { PrintPress } from '../motion/printing';
import { addPhoto, emptyDoc, matchMix, shuffleMix, styleMix } from '../state/doc';
import { traceFor } from '../state/doodles';
import { prepare } from '../state/media';
import { sampleBlob, samplePhotos } from '../state/samples';
import { flipTheme, isDark, onTheme } from '../theme';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, dpr = () => Math.min(2.5, devicePixelRatio || 1);
const theme = $('theme'), named = () => { theme.setAttribute('aria-pressed', String(isDark())); theme.title = isDark() ? 'Switch to light' : 'Switch to dark'; };
named(); onTheme(named); theme.addEventListener('click', flipTheme);
const photos = samplePhotos(), pictures = new Map<string, HTMLCanvasElement>();
const pictureOf = (p: Photo) => pictures.get(p.blob)!;
const show = (to: HTMLCanvasElement, from: HTMLCanvasElement) => { to.width = from.width; to.height = from.height; to.getContext('2d')!.drawImage(from, 0, 0); };

// ---------- the stamps in the book ----------
const [BEACH, BOAT, CHURCH, CHAI, HILLS, FLOWER] = [0, 1, 2, 3, 4, 5] as const;
/** `shown` is the stamp seen in the pocket. It changes only when a newly punched one lands on it, so a pocket is never empty. */
interface Pocket { photo: Photo; look: Look; shown: [Photo, Look]; button: HTMLButtonElement; small: HTMLCanvasElement }
const as = (n: number, look: Partial<Look> = {}): [Photo, Look] => [photos[n]!, { ...DEFAULT_LOOK, ...look }];
/** What lies in the pocket of each picture until that picture is punched. */
const BEFORE = [
  as(CHURCH, { edge: 'fine', filter: 'mono' }), as(CHAI, { edge: 'round', filter: 'vintage' }), as(BEACH, { layout: 'bleed', edge: 'fine' }),
  as(HILLS, { layout: 'bleed', edge: 'scallop' }), as(CHURCH, { edge: 'round', filter: 'engrave', contrast: 30, ink: '#1d3f94' }), as(BEACH, { layout: 'air' }),
];
/** A number is the pocket that picture goes to once it is punched. */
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
const rows = [...document.querySelectorAll<HTMLElement>('.pages .row')], pockets: Pocket[] = [], queue: number[] = [];
const render = (p: Pick<Pocket, 'photo' | 'look'>, width: number) => renderStamp(pictureOf(p.photo), p.look, p.photo.crop, width, p.photo.id);
ROWS.forEach((stamps, r) => stamps.forEach((s, c) => {
  const shown = typeof s === 'number' ? BEFORE[s]! : s, [photo, look] = shown, small = document.createElement('canvas'), button = document.createElement('button'), i = pockets.length;
  if (typeof s === 'number') queue[s] = i;
  button.type = 'button'; button.tabIndex = c ? -1 : 0; button.append(small); rows[r]!.append(button);
  button.addEventListener('click', () => { if (!button.classList.contains('out')) take(i); });
  pockets.push({ photo, look, shown, button, small });
}));
function label(p: Pocket) {
  const out = p.button.classList.contains('out');
  p.button.setAttribute('aria-disabled', String(out)); p.button.setAttribute('aria-label', out ? 'Pocket of the stamp in hand' : `Pick up the stamp of ${p.photo.name}`);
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
const scene = $('scene'), print = $<HTMLCanvasElement>('print'), arm = $('lever'), press = $('press');
const lay = () => {
  const p = pockets[at]!;
  return layPuncher({ look: p.look, crop: p.photo.crop, image: pictureOf(p.photo), w: size.w, h: size.h, room: { w: counter.clientWidth, h: counter.clientHeight }, scene, print, die: $<HTMLCanvasElement>('die'), dpr: dpr(), most: 0.75 });
};
registerStage(async () => ({ ...lay(), box: card, scene, print, punch: $('punch'), lever: arm, stamp, width: size.w, height: size.h }));
/** `waiting`: a picture lies under the open puncher. Otherwise a finished stamp is in hand. */
let waiting = false, punching = false;
function wait(on: boolean) {
  waiting = on; counter.classList.toggle('bench', on); scene.hidden = !on; stamp.style.visibility = on ? 'hidden' : ''; arm.style.transform = '';
  press.textContent = on ? 'Punch' : 'Next picture';
}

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
  const back: Pocket['shown'] = [p.photo, p.look];
  void fly(p, true, slid).then(() => { if (p.shown[0] !== back[0] || p.shown[1] !== back[1]) { p.shown = back; show(p.small, render(p, p.button.clientWidth * dpr())); } if (at !== i) { p.button.classList.remove('out'); label(p); } });
}
/** A press never waits: it finishes whatever is moving, and then does its own work. */
function then(work: () => Promise<void> | void) { skip(); for (const a of flights) a.finish(); turn = turn.then(work); }
/** Puts the stamp in hand back in its pocket. `slid` is how far the row is about to scroll. */
function clear(slid = 0) { if (at >= 0 && !waiting) putBack(at, slid); }

/** Picks a stamp up out of the book. A picture still under the puncher waits for its next turn. */
const take = (i: number) => then(async () => {
  const p = pockets[i]!;
  if (at === i && !waiting) return;
  clear();
  if (waiting) { const q = pockets[at]!; turned--; [q.photo, q.look] = q.shown; q.button.classList.remove('out'); label(q); }
  at = i; p.button.classList.add('out'); label(p); fit(); wait(false);
  card.setAttribute('aria-label', `Stamp of ${p.photo.name}`);
  card.style.visibility = 'hidden'; await fly(p, false); card.style.visibility = '';
  $('count').textContent = `Stamp of ${p.photo.name} picked up`;
});
/** Lays the next picture under the puncher. */
let turned = -1;
function next() {
  const i = queue[turned = (turned + 1) % queue.length]!, p = pockets[i]!, row = p.button.parentElement!;
  // Keep the pocket it will go to in sight. On a laptop the top row slides all the way out from under the puncher.
  const end = row.scrollWidth - row.clientWidth, under = parseFloat(getComputedStyle(row).paddingRight) > innerWidth / 3;
  const left = under ? end : Math.max(0, Math.min(end, p.button.offsetLeft - row.clientWidth / 2 + p.button.offsetWidth / 2)), first = at < 0;
  clear(!first && pockets[at]!.button.parentElement === row ? left - row.scrollLeft : 0);
  if (!first) row.scrollTo({ left, behavior: calm ? 'auto' : 'smooth' });
  p.photo = photos[turned]!; p.look = p.photo.look;
  at = i; p.button.classList.add('out'); label(p); fit(); lay(); wait(true);
  card.setAttribute('aria-label', `${p.photo.name}, waiting under the puncher`);
  if (!first) $('count').textContent = `${p.photo.name} is under the puncher`;
  if (!calm && !first) card.animate([{ transform: 'translateY(-36px) rotate(-4deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
async function punch() {
  const p = pockets[at]!, from = calm ? 90 : leverAt(arm), seen = $('counter').closest('.hero')!.querySelectorAll<HTMLElement>('.row button:not(.out) canvas');
  const hop = [...seen].filter((c) => { const b = c.getBoundingClientRect(); return b.right > 0 && b.left < innerWidth && b.top < innerHeight; }).slice(0, 14);
  punching = true; waiting = false; counter.classList.remove('bench'); arm.style.transform = '';
  await playPunch(p.photo.id, from, hop);
  punching = false; wait(false);
  card.setAttribute('aria-label', `Stamp of ${p.photo.name}`);
  $('count').textContent = `Stamp of ${p.photo.name} punched`;
}

/** Lets the browser answer a press before the next picture is drawn. */
const breathe = () => new Promise((r) => setTimeout(r));
let filling = 0, filled: Promise<void>;
const fillPockets = () => (filled = fill(++filling));
async function fill(mine: number): Promise<void> {
  const wide = pockets[0]!.button.clientWidth * dpr();
  for (const p of pockets) {
    await breathe();
    if (mine !== filling) return filled;   // a newer size took over
    show(p.small, render({ photo: p.shown[0], look: p.shown[1] }, wide)); p.small.dataset.drawn = '';
  }
}

// ---------- the pictures further down ----------
const source: Source = async (p) => { await breathe(); return { image: pictureOf(p), close: () => {} }; };
const doc = photos.reduce(addPhoto, emptyDoc());
async function drawBook() {
  $('end').replaceChildren(...[0, 1, 2, 4, 9, 10, 12, 14, 3].map((i) => { const c = document.createElement('canvas'); show(c, pockets[i]!.small); return c; }));
  show($<HTMLCanvasElement>('book'), await makeSlambook(doc, Math.round(Math.min(1600, 720 * dpr())), source, false));
  const flower = photos[FLOWER]!;
  for (const [filter, name] of FILTERS) {
    await breathe();
    const li = document.createElement('li'), c = renderStamp(pictureOf(flower), { ...DEFAULT_LOOK, filter, contrast: filter === 'engrave' ? 30 : 0 }, DEFAULT_CROP, 220 * dpr(), `look-${filter}`);
    c.setAttribute('aria-hidden', 'true'); li.append(c, name); $('looks').append(li);
  }
}
async function drawSet() {
  const pages = [['stock', 'Stock book', 'Our year so far'], ['album', 'Album page', 'Ten days in Goa'], ['sheet', 'Mint sheet', '']] as const;
  for (const [mode, name, title] of pages) {
    const li = document.createElement('li'), c = await makeCollection({ ...doc, collection: { ...doc.collection, mode, title, columns: 2 } }, Math.round(420 * dpr()), source, false);
    c.setAttribute('aria-hidden', 'true'); li.append(c, name); $('set').append(li);
  }
}

// ---------- the postcard ----------
const mail = $('mail'), tints = [...$('tints').children] as HTMLButtonElement[], printer = new PrintPress(mail);
let tint: Doc['postcard']['colours'] = 'pop', drawing: Doodle | null = null, seen = calm;
const room = () => { const w = mail.parentElement!.clientWidth; printer.resize(w, (w * 4) / 3); };
/** The first print waits until the press can be seen. A new colour is one pull over the last print. */
function firstPrint() { if (seen && drawing) { if (!calm) printer.wait(); void printer.print(drawing, true); } }
async function drawMail() {
  const boat = photos[BOAT]!, want = tint, d = await traceFor(boat, pictureOf(boat), { ...emptyDoc().postcard, colours: want }), first = !drawing;
  if (want !== tint) return;
  drawing = d; mail.dataset.drawn = want;
  if (first) { room(); printer.lay(pictureOf(boat), cardCrop(boat)); firstPrint(); } else if (seen) void printer.print(d, false);
}
for (const b of tints) b.addEventListener('click', () => {
  tint = b.dataset.tint as typeof tint; for (const o of tints) o.setAttribute('aria-pressed', String(o === b));
  if (pictures.has(photos[BOAT]!.blob)) void drawMail();
});

// ---------- the collage ----------
const mix = $<HTMLCanvasElement>('mix'), again = $<HTMLButtonElement>('again');
/** In the styles' own colours, which tell them apart better than colours taken from the same four pictures. */
let collage = matchMix(photos.reduce(addPhoto, emptyDoc()), false), mixing = 0;
const styleName = () => MIXES.find(([id]) => id === collage.mixed.style)![1];
async function drawMix() {
  const mine = ++mixing, c = await makeMixed(collage, Math.round(Math.min(1400, mix.clientWidth * dpr())), source, false);
  if (mine !== mixing) return;   // another press came first
  show(mix, c); mix.dataset.drawn = `${collage.mixed.style} ${collage.mixed.seed}`; mix.setAttribute('aria-label', `A collage of four photos, in the ${styleName()} style`);
}
/** Nothing waits for the pictures: a press before they are ready is drawn when they are. */
async function remix(next: Doc) {
  collage = next;
  for (const b of $('mixes').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.mix === next.mixed.style));
  if (photos.some((p) => !pictures.has(p.blob))) return;
  await drawMix();
  if (collage !== next) return;
  $('count').textContent = `New collage, ${styleName()}`;
  if (!calm) mix.animate([{ transform: 'scale(.97) rotate(-1.5deg)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.22, 1, .36, 1)' });
}
for (const [id, name] of MIXES) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.mix = id; b.textContent = name; b.setAttribute('aria-pressed', String(id === collage.mixed.style));
  b.addEventListener('click', () => void remix(styleMix(collage, id))); $('mixes').append(b);
}
again.addEventListener('click', () => void remix(shuffleMix(collage)));

// ---------- things that move once, as they come into view ----------
function watch(all: Iterable<Element>, margin: string, then: (e: Element) => void) {
  const eye = new IntersectionObserver((seen) => { for (const e of seen) if (e.isIntersecting || e.boundingClientRect.top < 0) { then(e.target); eye.unobserve(e.target); } }, { rootMargin: margin });
  for (const e of all) eye.observe(e);
}
if (!calm) {
  document.documentElement.classList.add('moves');
  watch(document.querySelectorAll('.rise'), '0px 0px -8% 0px', (e) => e.classList.add('in'));
  watch([mail], '0px 0px -30% 0px', () => { seen = true; firstPrint(); });
}

await Promise.all([loadFonts(Object.keys(FONTS) as FontId[]), ...photos.map(async (p) => pictures.set(p.blob, (await prepare(sampleBlob(p.blob))).preview))]);
pockets.forEach(label);
pressable(press, (down) => { if (waiting && !calm) holdLever(arm, down); }, () => { if (punching) skip(); else then(() => (waiting ? punch() : next())); });
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; skip(); if (drawing) room(); void turn.then(() => { fit(); if (waiting) { lay(); stamp.style.visibility = 'hidden'; } void fillPockets(); }); } });
next();
await fillPockets();
// From the top of the page down, so the next picture is ready before anybody scrolls to it.
await drawBook();
await drawMail();
await drawMix();
await drawSet();

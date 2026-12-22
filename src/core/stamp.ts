import { context, free, make, resized } from './canvas';
import { drawCrop } from './crop';
import { arcText, fit, hash, isDark, rng, stripes } from './draw';
import { edgeMask } from './edges';
import { aspect, font } from './formats';
import { grade, isPlain } from './grade';
import type { Crop, Drawable, Look } from './types';

type Ctx = CanvasRenderingContext2D;
export interface Box { x: number; y: number; w: number; h: number; oval?: boolean; arch?: boolean }

/** The words to print. Each is the person's choice, and one that is on but empty takes no room. */
export function wordsOn(l: Look) {
  const name = l.showName ? l.country.trim() : '', value = l.showValue ? l.value.trim() : '', caption = l.showCaption ? l.caption.trim() : '';
  return { name, value, caption, any: !!(name || value || caption) };
}
export type Word = 'caption' | 'value' | 'country';
export interface WordBox { word: Word; x: number; y: number; w: number; h: number }
/** Where each printed word lands on a stamp of this size, found by the same code that prints them. */
export function wordBoxes(l: Look, W: number, H: number): WordBox[] {
  const found: WordBox[] = [], S = Math.min(W, H);
  if (wordsOn(l).any) lettering(context(make(1, 1)), l, photoBox(l, W, H), W, H, S, S * 0.075, false, found);
  return found;
}
/** Where the photo sits inside a W by H stamp. It grows into the space of words that are off. */
export function photoBox(l: Look, W: number, H: number): Box {
  const S = Math.min(W, H), m = S * 0.075, on = wordsOn(l), bare = !on.any;
  if (l.edge === 'round') { const k = l.layout === 'bleed' ? 0 : S * (bare ? 0.095 : 0.155); return { x: k, y: k, w: W - 2 * k, h: H - 2 * k, oval: true }; }
  if (l.layout === 'bleed') return { x: 0, y: 0, w: W, h: H };
  if (l.layout === 'frame') {
    const k = m + S * 0.055;
    const top = on.name ? S * 0.1 : 0, low = on.value || on.caption ? S * 0.13 : 0;
    return { x: k, y: k + top, w: W - 2 * k, h: H - 2 * k - top - low, arch: true };
  }
  if (l.layout === 'air') { const k = m + S * 0.05; return { x: k, y: k, w: W - 2 * k, h: H - 2 * k - (bare ? 0 : S * 0.125) }; }
  if (l.layout === 'modern' && !bare) return { x: m + S * 0.1, y: m, w: W - 2 * m - S * 0.1, h: H - 2 * m };
  return { x: m, y: m, w: W - 2 * m, h: H - 2 * m - (bare ? 0 : S * 0.15) };
}

export function boxPath(x: Ctx, b: Box) {
  x.beginPath();
  if (b.oval) x.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, 7);
  else if (b.arch) {
    const k = Math.min(b.h * 0.3, b.w * 0.3);
    x.moveTo(b.x, b.y + b.h); x.lineTo(b.x, b.y + k);
    x.quadraticCurveTo(b.x, b.y, b.x + b.w / 2, b.y); x.quadraticCurveTo(b.x + b.w, b.y, b.x + b.w, b.y + k);
    x.lineTo(b.x + b.w, b.y + b.h); x.closePath();
  } else x.rect(b.x, b.y, b.w, b.h);
}

export function postmark(x: Ctx, R: number, place: string, date: string, colour = '#1b1a24') {
  x.strokeStyle = x.fillStyle = colour; x.lineWidth = R * 0.055;
  for (const k of [1, 0.62]) { x.beginPath(); x.arc(0, 0, R * k, 0, 7); x.stroke(); }
  x.textBaseline = 'middle';
  const t = place.toUpperCase();
  fit(x, t, 'oswald', R * 0.27, R * 2.1); arcText(x, t, 0, 0, R * 0.81, -Math.PI / 2, true);
  x.font = font('oswald', R * 0.2); arcText(x, '★ ★ ★', 0, 0, R * 0.81, Math.PI / 2, false);
  x.textAlign = 'center'; fit(x, date, 'oswald', R * 0.3, R * 1.02); x.fillText(date, 0, R * 0.02);
  x.lineWidth = R * 0.06;
  for (let i = -2; i <= 2; i++) {
    x.beginPath();
    for (let k = 0; k <= 24; k++) { const a = R * 1.06 + k * R * 0.1, b = i * R * 0.3 + Math.sin(k * 0.62) * R * 0.08; if (k) x.lineTo(a, b); else x.moveTo(a, b); }
    x.stroke();
  }
}

/** Lets the screen keep the finished picture of a stamp, so a new letter in its caption does not print the photo again. */
export type Keep = (key: string, print: () => HTMLCanvasElement) => HTMLCanvasElement;

/** Fine screens turn to zigzags when drawn small, so those are drawn at 720 px and shrunk. */
export function renderStamp(im: Drawable, look: Look, crop: Crop, width: number, seed: string, keep?: Keep): HTMLCanvasElement {
  if ((look.filter === 'engrave' || look.filter === 'dots') && width < 720) {
    const big = draw(im, look, crop, 720, seed, keep), small = resized(big, width, (width * big.height) / big.width);
    free(big);
    return small;
  }
  return draw(im, look, crop, width, seed, keep);
}

function draw(im: Drawable, l: Look, crop: Crop, width: number, seed: string, keep?: Keep): HTMLCanvasElement {
  const W = Math.round(width), H = Math.round(W / aspect(l, crop, im)), S = Math.min(W, H), out = make(W, H), x = context(out);
  const b = photoBox(l, W, H), dark = isDark(l.paper), m = S * 0.075;
  x.fillStyle = l.paper; x.fillRect(0, 0, W, H);
  if (l.layout === 'frame') {
    x.fillStyle = l.ink;
    if (b.oval) { x.beginPath(); x.ellipse(W / 2, H / 2, W / 2 - S * 0.05, H / 2 - S * 0.05, 0, 0, 7); x.fill(); }
    else {
      x.fillRect(m, m, W - 2 * m, H - 2 * m);
      x.strokeStyle = l.paper; x.lineWidth = S * 0.005; x.strokeRect(m + S * 0.018, m + S * 0.018, W - 2 * m - S * 0.036, H - 2 * m - S * 0.036);
    }
  }
  if (l.layout === 'air' && !b.oval) {
    const t = S * 0.032;
    x.save(); x.beginPath(); x.rect(m, m, W - 2 * m, H - 2 * m); x.rect(m + t, m + t, W - 2 * m - 2 * t, H - 2 * m - 2 * t); x.clip('evenodd');
    stripes(x, W, H, S * 0.06, [l.ink, l.paper, '#1d4fa8', l.paper]);
    x.restore();
  }
  const print = () => {
    const c = make(b.w, b.h);
    drawCrop(context(c, { willReadFrequently: !isPlain(l) }), crop, im, c.width, c.height);
    grade(c, l, S);
    return c;
  };
  const ph = keep ? keep(JSON.stringify([b.w, b.h, S, crop, l.filter, l.light, l.contrast, l.saturation, l.sharpness, l.ink, l.paper]), print) : print();
  x.save(); boxPath(x, b); x.clip(); x.drawImage(ph, b.x, b.y, b.w, b.h); x.restore();
  if (!keep) free(ph);
  if (l.layout === 'frame') { boxPath(x, b); x.strokeStyle = l.paper; x.lineWidth = S * 0.012; x.stroke(); }
  if (wordsOn(l).any) lettering(x, l, b, W, H, S, m, dark);
  if (l.postmark) {
    const r = rng(hash(seed));
    x.save(); x.globalAlpha = 0.78; x.globalCompositeOperation = 'multiply';
    x.translate(S * (0.17 + r() * 0.06) + S * 0.08, S * (0.2 + r() * 0.07) + S * 0.06); x.rotate(-0.35 + r() * 0.5);
    postmark(x, S * 0.2, l.place, l.date); x.restore();
  }
  x.globalCompositeOperation = 'destination-in'; x.drawImage(edgeMask(l.edge, W, H), 0, 0); x.globalCompositeOperation = 'source-over';
  return out;
}

function lettering(x: Ctx, l: Look, b: Box, W: number, H: number, S: number, m: number, dark: boolean, found?: WordBox[]) {
  const { value: val, name: ctry, caption: cap } = wordsOn(l), F = l.font, text = dark ? '#fff' : l.ink;
  const put = (word: Word, t: string, px: number, py: number) => {
    x.fillText(t, px, py);
    if (!found || !t) return;
    const k = x.measureText(t), T = x.getTransform(), xs: number[] = [], ys: number[] = [];
    for (const a of [px - k.actualBoundingBoxLeft, px + k.actualBoundingBoxRight]) for (const b of [py - k.actualBoundingBoxAscent, py + k.actualBoundingBoxDescent]) { xs.push(a * T.a + b * T.c + T.e); ys.push(a * T.b + b * T.d + T.f); }
    const left = Math.min(...xs), top = Math.min(...ys);
    found.push({ word, x: left, y: top, w: Math.max(...xs) - left, h: Math.max(...ys) - top });
  };
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = text;
  if (b.oval) {
    const r = S / 2 - S * 0.1;
    x.fillStyle = l.layout === 'bleed' ? '#fff' : l.layout === 'frame' ? l.paper : text; x.textBaseline = 'middle';
    if (l.layout === 'bleed') { x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = S * 0.02; }
    if (Math.abs(W - H) < 3) {
      fit(x, ctry, F, S * 0.075, S * 1.05); arcText(x, ctry, W / 2, H / 2, r, -Math.PI / 2, true);
      if (ctry) found?.push({ word: 'country', x: W * 0.25, y: S * 0.04, w: W * 0.5, h: S * 0.15 });
      const low = [cap, val].filter(Boolean).join('   ');
      fit(x, low, F, S * 0.068, S * 1.05); arcText(x, low, W / 2, H / 2, r, Math.PI / 2, false);
      if (low) found?.push({ word: cap ? 'caption' : 'value', x: W * 0.25, y: H - S * 0.19, w: W * 0.5, h: S * 0.15 });
    } else {
      x.textAlign = 'center';
      // With no name, a number beside a caption moves up to the free top, so neither has to shrink.
      const top = ctry || (cap && val);
      fit(x, top, F, S * 0.07, W * 0.34); put(ctry ? 'country' : 'value', top, W / 2, S * 0.102);
      const low = [cap, ctry || !cap ? val : ''].filter(Boolean).join('   ');
      fit(x, low, F, S * (cap ? 0.06 : 0.08), W * (cap ? 0.45 : 0.3)); put(cap ? 'caption' : 'value', low, W / 2, H - S * 0.1);
    }
    x.shadowBlur = 0; x.shadowColor = 'transparent';
  } else if (l.layout === 'bleed') {
    if (ctry || cap) {
      const g = x.createLinearGradient(0, H - S * 0.42, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.62)');
      x.fillStyle = g; x.fillRect(0, H - S * 0.42, W, S * 0.42);
    }
    x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = S * 0.025;
    x.textAlign = 'right'; fit(x, val, F, S * 0.19, W * 0.5); put('value', val, W - m * 1.2, m * 1.1 + S * 0.145);
    x.textAlign = 'left'; fit(x, ctry, F, S * 0.088, W - m * 2.6); put('country', ctry, m * 1.3, H - m * 1.25 - (cap ? S * 0.065 : 0));
    fit(x, cap, F, S * (ctry ? 0.052 : 0.07), W - m * 2.6); put('caption', cap, m * 1.3, H - m * 1.25);
    x.shadowBlur = 0; x.shadowColor = 'transparent';
  } else if (l.layout === 'frame') {
    x.fillStyle = l.paper; x.textAlign = 'center'; x.textBaseline = 'middle';
    fit(x, ctry, F, S * 0.078, W - 2 * m - S * 0.12); put('country', ctry, W / 2, m + S * 0.1);
    const by = b.y + b.h + S * 0.072, bw = val ? S * 0.15 : 0;
    if (val) for (const k of [m + S * 0.035, W - m - S * 0.035 - bw]) {
      x.fillStyle = l.paper; x.fillRect(k, by - S * 0.046, bw, S * 0.092);
      x.fillStyle = text; fit(x, val, F, S * 0.078, bw * 0.84); put('value', val, k + bw / 2, by + S * 0.004);
    }
    x.fillStyle = l.paper; fit(x, cap, F, S * 0.06, W - 2 * m - 2 * bw - S * 0.12); put('caption', cap, W / 2, by + S * 0.004);
  } else if (l.layout === 'modern') {
    x.textBaseline = 'middle'; x.save(); x.translate(m + S * 0.042, H - m); x.rotate(-Math.PI / 2);
    fit(x, ctry, F, S * 0.07, b.h * 0.52);
    const w = x.measureText(ctry).width;
    put('country', ctry, 0, 0); fit(x, cap, F, S * (ctry ? 0.044 : 0.058), Math.max(1, b.h - w - S * 0.3)); put('caption', cap, ctry ? w + S * 0.04 : 0, 0);
    x.textAlign = 'right'; fit(x, val, F, S * 0.1, S * 0.2); put('value', val, b.h, 0); x.restore();
  } else {
    const by = b.y + b.h, bh = H - m - (l.layout === 'air' ? S * 0.035 : 0) - by;
    x.textBaseline = 'middle'; x.textAlign = 'right'; fit(x, val, F, S * 0.12, b.w * 0.32);
    const vw = x.measureText(val).width, mw = b.w - vw - S * 0.04;
    put('value', val, b.x + b.w, by + bh * 0.58);
    x.textAlign = 'left'; fit(x, ctry, F, S * 0.068, mw); put('country', ctry, b.x, by + bh * (cap ? 0.42 : 0.58));
    fit(x, cap, F, S * (ctry ? 0.044 : 0.058), mw); put('caption', cap, b.x, by + bh * (ctry ? 0.82 : 0.58));
  }
}

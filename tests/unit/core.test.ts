import { filmLength, filmSize } from '../../src/core/film';
import { mp4 } from '../../src/core/mp4';
import { planBack, wrap } from '../../src/core/cardback';
import { doodle, rasterFor, vote } from '../../src/core/doodle';
import { penSize } from '../../src/pen/model';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { collectionLayout } from '../../src/core/collection';
import { cropMath, panCrop, zoomCrop } from '../../src/core/crop';
import { rgb, rng } from '../../src/core/draw';
import { nativeWidth, pageSize, postcardSize, stampSize } from '../../src/core/export';
import { DEFAULT_CROP, DEFAULT_LOOK, FORMATS } from '../../src/core/formats';
import { punchLayout } from '../../src/core/punch';
import { autoLayout } from '../../src/core/arrange';
import { lch, schemeFor, toLch, toneOf, type Matched } from '../../src/core/colour';
import { CARDS, MATCHED, PENS } from '../../src/core/formats';
import type { Crop, FormatId, StampItem } from '../../src/core/types';
import { zip } from '../../src/core/zip';
import { emptyDoc } from '../../src/state/doc';
import { upscalePlan } from '../../src/upscale/plan';

const r = rng(42);
/** Is every corner of the window inside the photo? Works backwards through drawCrop's transforms. */
function covered(c: Crop, photo: { width: number; height: number }, w: number, h: number) {
  const { scale, slackX, slackY } = cropMath(c, photo, w, h), a = (-c.angle * Math.PI) / 180, t = c.quarterTurns % 2;
  const iw = (t ? photo.height : photo.width) * scale, ih = (t ? photo.width : photo.height) * scale;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([sx, sy]) => {
    const x = (sx! * w) / 2, y = (sy! * h) / 2, u = x * Math.cos(a) - y * Math.sin(a) - c.x * slackX, v = x * Math.sin(a) + y * Math.cos(a) - c.y * slackY;
    return Math.abs(u) <= iw / 2 + 1e-6 && Math.abs(v) <= ih / 2 + 1e-6;
  });
}

describe('crop', () => {
  it('always covers the window (CROP-2)', () => {
    for (let i = 0; i < 5000; i++) {
      const c: Crop = { zoom: 1 + r() * 3, x: r() * 2 - 1, y: r() * 2 - 1, quarterTurns: Math.floor(r() * 4) as Crop['quarterTurns'], angle: [-20, 0, 20, r() * 40 - 20][i % 4]!, flip: r() < 0.5 };
      const photo = { width: 50 + r() * 6000, height: 50 + r() * 6000 }, w = 50 + r() * 2000, h = 50 + r() * 2000;
      expect(covered(c, photo, w, h)).toBe(true);
      const p = zoomCrop(panCrop(c, photo, w, h, r() * 900 - 450, r() * 900 - 450), photo, w, h, r() * 6);
      expect(covered(p, photo, w, h)).toBe(true);
      expect(p.zoom >= 1 && p.zoom <= 4).toBe(true);
    }
  });
  it('follows the pointer one to one', () => {
    const c = { ...DEFAULT_CROP, zoom: 3, angle: 12 }, photo = { width: 1000, height: 800 }, a = cropMath(c, photo, 300, 300), p = panCrop(c, photo, 300, 300, 10, 0);
    expect(Math.hypot((p.x - c.x) * a.slackX, (p.y - c.y) * a.slackY)).toBeCloseTo(10);
  });
});

describe('sizes', () => {
  const hd: Record<Exclude<FormatId, 'orig'>, [number, number]> = { p34: [1080, 1440], p45: [1080, 1350], sq: [1080, 1080], land: [1080, 566], story: [1080, 1920], cover: [1080, 1682], prof: [1080, 1080] };
  it.each(Object.entries(hd))('%s is exact in HD (CROP-1)', (format, [width, height]) => {
    expect(stampSize({ ...DEFAULT_LOOK, format: format as FormatId }, DEFAULT_CROP, { width: 4000, height: 3000 }, '1080', 64e6)).toEqual({ width, height });
  });
  it('limits uncropped photos to 0.4 to 2.5', () => {
    const size = (width: number, height: number) => stampSize({ ...DEFAULT_LOOK, format: 'orig' }, DEFAULT_CROP, { width, height }, '1080', 64e6);
    expect(size(9000, 1000)).toEqual({ width: 1080, height: 432 });
    expect(size(1000, 9000)).toEqual({ width: 1080, height: 2700 });
    expect(size(4000, 3000)).toEqual({ width: 1080, height: 810 });
  });
  it('Max is one photo pixel to one output pixel, at least 1080, within the device limit', () => {
    const look = { ...DEFAULT_LOOK, layout: 'bleed' as const, format: 'sq' as const };
    expect(nativeWidth(look, DEFAULT_CROP, { width: 3000, height: 3000 })).toBeCloseTo(3000);
    expect(stampSize(look, DEFAULT_CROP, { width: 3000, height: 3000 }, 'max', 64e6).width).toBe(3000);
    expect(stampSize(look, DEFAULT_CROP, { width: 300, height: 300 }, 'max', 64e6).width).toBe(1080);
    for (const f of FORMATS) { const s = pageSize(f.ratio || 0.8, 'max', 16.7e6); expect(s.width * s.height).toBeLessThanOrEqual(16.72e6); }
  });
});

describe('automatic layout (SLB-1)', () => {
  const stamps = (n: number): StampItem[] => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, kind: 'stamp', photoId: `p${i}`, x: 0, y: 0, size: 1, rotation: 0 }));
  it('keeps 1 to 30 stamps on every page shape', () => {
    for (const ratio of [0.8, 0.75, 1, 1080 / 566, 9 / 16]) for (let n = 1; n <= 30; n++) for (const mixed of [false, true]) {
      const H = 1000 / ratio, ar = (i: StampItem) => (mixed ? [0.8, 1.9, 0.5625, 1][Number(i.id.slice(1)) % 4]! : 0.8);
      for (const s of autoLayout(stamps(n), ar, H, n)) {
        expect(s.x - s.size / 2).toBeGreaterThanOrEqual(0); expect(s.x + s.size / 2).toBeLessThanOrEqual(1000);
        expect(s.y - s.size / ar(s) / 2).toBeGreaterThanOrEqual(-1); expect(s.y + s.size / ar(s) / 2).toBeLessThanOrEqual(H + 1);
      }
    }
  });
  it('keeps every arrangement on the page, and only a pile overlaps (SLB-1)', () => {
    for (const arrange of ['scrap', 'feature', 'mosaic', 'rows', 'pile'] as const) for (const H of [530, 1000, 1250, 1778]) for (const n of [1, 2, 3, 5, 9, 16, 30, 60]) for (const mixed of [false, true]) {
      const ar = (s: StampItem) => (mixed ? [0.8, 1, 1.9, 0.5625][Number(s.id.replace(/\D/g, '')) % 4]! : 0.8), out = autoLayout(stamps(n), ar, H, n, { arrange, top: 130, bottom: 80 });
      const boxes = out.map((s) => { const h = s.size / ar(s), c = Math.cos(s.rotation), t = Math.abs(Math.sin(s.rotation)); return { x: s.x, y: s.y, w: s.size * c + h * t, h: h * c + s.size * t }; });
      expect(out.map((s) => s.id)).toEqual(stamps(n).map((s) => s.id));
      for (const b of boxes) { expect(b.w).toBeGreaterThan(20); expect(b.x - b.w / 2).toBeGreaterThan(0); expect(b.x + b.w / 2).toBeLessThan(1000); expect(b.y - b.h / 2).toBeGreaterThan(0); expect(b.y + b.h / 2).toBeLessThan(H); }
      if (arrange !== 'pile') boxes.forEach((a, i) => boxes.slice(0, i).forEach((b) => expect(Math.min((a.w + b.w) / 2 - Math.abs(a.x - b.x), (a.h + b.h) / 2 - Math.abs(a.y - b.y)), `${arrange} ${H} ${n} ${mixed}`).toBeLessThan(1)));
    }
  });
  it('keeps two copies of a picture apart and leads with a strong one', () => {
    for (let seed = 1; seed < 12; seed++) {
      const all = stamps(12), out = autoLayout(all, () => 0.8, 1250, seed, { alike: (a, b) => (new Set([a, b]).size === 2 && [a, b].every((s) => s === all[0] || s === all[1]) ? 6 : 0), strong: (s) => (s === all[5] ? 1 : 0) });
      expect(Math.hypot(out[0]!.x - out[1]!.x, out[0]!.y - out[1]!.y)).toBeGreaterThan((out[0]!.size + out[1]!.size) * 0.9);
      expect(out[5]!.size).toBeGreaterThan(Math.max(...out.map((s) => s.size)) * 0.999);
    }
  });
  it('gives the same page for the same seed', () => {
    expect(autoLayout(stamps(9), () => 0.8, 1250, 5)).toEqual(autoLayout(stamps(9), () => 0.8, 1250, 5));
    expect(autoLayout(stamps(9), () => 0.8, 1250, 5)).not.toEqual(autoLayout(stamps(9), () => 0.8, 1250, 6));
  });
});

it('collections stay on the page in every mode (COL-2)', () => {
  for (const mode of ['stock', 'album', 'sheet', 'wall'] as const) for (const fixed of [null, 0.8, 1080 / 566]) for (const columns of [0, 2, 6]) for (const n of [1, 5, 12, 30]) {
    const L = collectionLayout({ ...emptyDoc().collection, mode, columns, names: true }, Array(n).fill(0.8), fixed);
    for (const c of L.cells) { expect(c.x - c.w / 2).toBeGreaterThanOrEqual(-1); expect(c.x + c.w / 2).toBeLessThanOrEqual(1001); expect(c.w).toBeGreaterThan(0); if (!fixed || columns !== 2) expect(c.y + c.h / 2).toBeLessThanOrEqual(L.H + 1); }
  }
});

it('upscale plans respect the limit and mark small gains (UP-1)', () => {
  for (let i = 0; i < 2000; i++) for (const mode of ['2x', '4x', 'blur'] as const) {
    const p = upscalePlan(mode, { width: 20 + r() * 8000, height: 20 + r() * 8000 }, 12e6);
    expect(p.ow * p.oh).toBeLessThanOrEqual(12e6);
  }
  expect(upscalePlan('4x', { width: 4000, height: 3000 }, 12e6).useful).toBe(false);
  expect(upscalePlan('2x', { width: 600, height: 800 }, 12e6)).toMatchObject({ ow: 1200, oh: 1600, useful: true });
});

it('ZIP opens in a standard tool, with Hindi and Malayalam names', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zip-')), at = join(dir, 'a.zip'), names = ['01 डाक.png', '02 കൊച്ചി.png', '03 plain.png'];
  writeFileSync(at, Buffer.from(await (await zip(names.map((name, i) => ({ name, blob: new Blob([`file ${i}`]) })))).arrayBuffer()));
  const out = execFileSync('python3', ['-I', '-c', 'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps({n:z.read(n).decode() for n in z.namelist()}))', at]).toString();
  expect(JSON.parse(out)).toEqual({ [names[0]!]: 'file 0', [names[1]!]: 'file 1', [names[2]!]: 'file 2' });
  expect(execFileSync('unzip', ['-t', at]).toString()).toContain('No errors');
});

describe('punch', () => {
  const photo = { width: 1600, height: 900 }, w = 300, h = 375;
  it.each([[{}], [{ angle: 14, zoom: 1.4 }], [{ zoom: 4, x: 1, y: -1 }], [{ quarterTurns: 1 as const, angle: -20 }]])('leaves paper round the hole and covers the print: %j', (c: Partial<Crop>) => {
    const { paper: p, body: b } = punchLayout(DEFAULT_LOOK, { ...DEFAULT_CROP, ...c }, photo, w, h), cs = Math.cos(p.angle), sn = Math.sin(p.angle);
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]] as const) {
      const u = (x - p.cx) * cs + (y - p.cy) * sn, v = -(x - p.cx) * sn + (y - p.cy) * cs;
      expect(u).toBeGreaterThan(p.x); expect(u).toBeLessThan(p.x + p.w); expect(v).toBeGreaterThan(p.y); expect(v).toBeLessThan(p.y + p.h);
    }
    for (const [u, v] of [[p.x, p.y], [p.x + p.w, p.y], [p.x, p.y + p.h], [p.x + p.w, p.y + p.h]] as const) {
      const x = p.cx + u * cs - v * sn, y = p.cy + u * sn + v * cs;
      expect(x).toBeGreaterThan(b.x); expect(x).toBeLessThan(b.x + b.w); expect(y).toBeGreaterThan(b.y); expect(y).toBeLessThan(b.y + b.h);
    }
  });
});

describe('page colours', () => {
  const tone = (r: number, g: number, b: number) => toneOf(new Uint8ClampedArray([r, g, b, 255]));
  const hue = (hex: string) => toLch(...rgb(hex))[2], apart = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
  it('come from the photos: the same hue, or the one across the wheel', () => {
    for (const [r, g, b] of [[230, 120, 30], [40, 90, 200], [60, 150, 70], [200, 40, 90]] as const) {
      const t = tone(r, g, b), h = toLch(r, g, b)[2];
      expect(apart(hue(schemeFor('deep', [t]).base), h)).toBeLessThan(25); expect(apart(hue(schemeFor('opposite', [t]).base), h)).toBeGreaterThan(150);
    }
  });
  it('always leave the writing easy to read', () => {
    const light = (hex: string) => { const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    for (const [theme] of MATCHED) for (let i = 0; i <= 24; i++) {
      const [r, g, b] = i === 24 ? [128, 128, 128] as const : rgb(lch(0.65, 0.2, i * 15)), s = schemeFor(theme as Matched, [tone(r, g, b)]), pen = light(PENS[theme]);
      for (const page of [s.base, s.deep, s.glow]) { const l = light(page); expect((Math.max(pen, l) + 0.05) / (Math.min(pen, l) + 0.05), `${theme} ${page}`).toBeGreaterThan(4.5); }
    }
  });
});

describe('doodle', () => {
  // A dark house on a light sky that slowly changes.
  const px = new Uint8ClampedArray(600 * 400 * 4);
  for (let y = 0; y < 400; y++) for (let x = 0; x < 600; x++) { const house = x > 200 && x < 400 && y > 180, c = house ? [150, 40, 30] : [150 + y * 0.15, 190 + y * 0.1, 220]; px.set([...c, 255], (y * 600 + x) * 4); }
  const size = rasterFor(1.5), options = { colours: 'pop', detail: 1, wobble: 1, marks: true, seed: 4 } as const;
  it('gives the same drawing for the same photo and seed, and another for a new seed (CARD-5)', { timeout: 20_000 }, () => {
    const a = JSON.stringify(doodle(px, size, options)); expect(JSON.stringify(doodle(px, size, options))).toBe(a); expect(JSON.stringify(doodle(px, size, { ...options, seed: 5 }))).not.toBe(a);
  });
  it('keeps a changing sky as one shape and the house as another', () => {
    const d = doodle(px, size, options); expect(d.fills.length).toBe(2); expect(d.fills[0]!.c).not.toBe(d.fills[1]!.c); expect(d.lines.length).toBeGreaterThan(3);
  });
  it('uses the lines of the pen network when it has them', () => {
    const ink = new Uint8Array(576 * 384); for (let y = 100; y < 300; y++) for (let x = 100; x < 104; x++) ink[y * 576 + x] = 220;
    const d = doodle(px, size, options, { ink, width: 576, height: 384 }), line = d.blobs.find((b) => Math.abs(b[0]! - 177) < 30)!; expect(line).toBeDefined();
    const ys = line.filter((_, i) => i % 2); expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(300); expect(d.lines.every((l) => l.p.length < 14)).toBe(true);
  });
  it('fills every postcard shape', { timeout: 20_000 }, () => {
    expect(size).toEqual({ width: 600, height: 400 });
    for (const { id, ratio, sides: [a, b] } of CARDS) {
      const r = rasterFor(ratio), d = doodle(new Uint8ClampedArray(r.width * r.height * 4).fill(90), r, options), out = postcardSize(id, '1080', 1e9), pen = penSize(ratio);
      expect(Math.abs(d.height - 1000 / ratio)).toBeLessThan(4); expect(Math.min(out.width, out.height)).toBe(1080); expect(out.width * b).toBe(out.height * a);
      expect([pen.width % 64, pen.height % 64]).toEqual([0, 0]); expect(Math.abs(pen.width / pen.height / ratio - 1)).toBeLessThan(0.02);
    }
  });
  it('cleans the edges of every colour, also the last ones', () => {
    // A speck of each colour, on a field of another, takes the colour round it.
    const W = 12, clean = (field: number, speck: number) => { const l = new Uint8Array(W * W).fill(field); l[5 * W + 5] = speck; return [...new Set(vote(l, W, W, 2))]; };
    for (let i = 0; i < 18; i++) { expect(clean(i, (i + 1) % 18)).toEqual([i]); expect(clean(0, 17)).toEqual([0]); }
  });
  it('manages a plain picture', () => { const d = doodle(new Uint8ClampedArray(600 * 400 * 4).fill(128), size, options); expect(d.fills.length).toBe(1); expect(d.blobs.length).toBe(0); });
});

describe('back of the postcard', () => {
  it('keeps every part on the card and apart, in every shape and for every stamp', () => {
    for (const { sides: [a, b] } of CARDS) for (const ratio of [0.56, 0.75, 1, 1.5, 2.6]) {
      const p = planBack(a / b, ratio), low = p.to.lines.at(-1)!;
      expect(p.W / p.H).toBeCloseTo(a / b); expect(p.stamp.w / p.stamp.h).toBeCloseTo(ratio);
      for (const r of [p.stamp, p.note]) { expect(Math.min(r.x, r.y)).toBeGreaterThan(40); expect(r.x + r.w).toBeLessThan(p.W - 40); expect(r.y + r.h).toBeLessThan(p.H - 40); }
      expect(low).toBeLessThan(p.H - 40); expect(p.to.x + p.to.w).toBeLessThan(p.W - 40);
      if (a < b) { expect(low).toBeLessThan(p.note.y); expect(p.stamp.y + p.stamp.h).toBeLessThan(p.note.y); expect(p.to.x + p.to.w).toBeLessThan(p.mark.x - p.mark.r); }
      else { expect(p.note.x + p.note.w).toBeLessThan(p.to.x); expect(p.stamp.y + p.stamp.h).toBeLessThan(p.to.lines[0]!); }
    }
  });
  it('breaks writing into lines that fit, and loses nothing', () => {
    const lines = wrap((s) => s.length, 'one two three\n\nabcdefghijklmnop end', 8);
    expect(lines).toEqual(['one two', 'three', '', 'abcdefgh', 'ijklmnop', 'end']);
  });
});

describe('flip video', () => {
  it('writes an index that points at the right bytes', () => {
    const frames = [5, 3, 4].map((n, i) => ({ data: new Uint8Array(n).fill(i + 1), key: i === 0, at: [0, 2, 1][i]! })), file = mp4(frames, 1080, 1920, 30, new Uint8Array([1, 2, 3]));
    const view = new DataView(file.buffer), find = (name: string) => { const at = new TextDecoder('latin1').decode(file).indexOf(name); expect(at).toBeGreaterThan(0); return at; };
    let at = 0; const names: string[] = []; while (at < file.length) { names.push(String.fromCharCode(...file.slice(at + 4, at + 8))); at += view.getUint32(at); }
    expect(at).toBe(file.length); expect(names).toEqual(['ftyp', 'moov', 'mdat']);
    expect(file.slice(view.getUint32(find('stco') + 12))).toEqual(new Uint8Array([1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3]));
    expect([0, 1, 2].map((i) => view.getInt32(find('ctts') + 16 + i * 8))).toEqual([0, 512, -512]);
  });
  it('has an even size in every shape and leaves time to read', () => {
    for (const { id, sides: [a, b] } of CARDS) { const s = filmSize(id, 1080); expect([s.width % 2, s.height % 2, Math.min(s.width, s.height)]).toEqual([0, 0, 1080]); expect(s.width / s.height).toBeCloseTo(a / b, 2); }
    expect(filmLength('')).toBe(6); expect(filmLength('a'.repeat(160))).toBeGreaterThan(14); expect(filmLength('a'.repeat(400))).toBeLessThan(22);
  });
});

import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { collectionLayout } from '../../src/core/collection';
import { cropMath, panCrop, zoomCrop } from '../../src/core/crop';
import { rng } from '../../src/core/draw';
import { nativeWidth, pageSize, stampSize } from '../../src/core/export';
import { DEFAULT_CROP, DEFAULT_LOOK, FORMATS } from '../../src/core/formats';
import { punchLayout } from '../../src/core/punch';
import { autoLayout } from '../../src/core/slambook';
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

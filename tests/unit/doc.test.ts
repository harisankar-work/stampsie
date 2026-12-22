import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CROP, DEFAULT_LOOK } from '../../src/core/formats';
import type { Photo } from '../../src/core/types';
import { addPhoto, emptyDoc, lookEverywhere, lookForNew, migrate, patchItem, patchPhoto, relayout, removePhotos, setPageFormat, shuffle } from '../../src/state/doc';
import { History } from '../../src/state/history';
import { samplePhotos } from '../../src/state/samples';

const photo = (id: string, extra: Partial<Photo> = {}): Photo => ({ id, name: `${id}.jpg`, blob: id, width: 1200, height: 1500, look: DEFAULT_LOOK, crop: DEFAULT_CROP, sample: false, ...extra });
const three = ['a', 'b', 'c'].map((i) => photo(i)).reduce(addPhoto, emptyDoc());

describe('document', () => {
  it('drops every sample on the first real photo (IMP-4)', () => {
    const d = addPhoto(samplePhotos().reduce(addPhoto, emptyDoc()), photo('mine'));
    expect(d.photos.map((p) => p.id)).toEqual(['mine']);
    expect(d.slambook.items.filter((i) => i.kind === 'stamp')).toHaveLength(1);
  });
  it('new photos copy the look but not the caption (IMP-5), and never a sample', () => {
    const look = { ...DEFAULT_LOOK, layout: 'air' as const, showCaption: true, caption: 'Mine' };
    expect(lookForNew(photo('a', { look }))).toEqual({ ...look, caption: '' });
    expect(lookForNew(photo('a', { look, sample: true }))).toEqual(DEFAULT_LOOK);
    expect(DEFAULT_LOOK).toMatchObject({ showName: false, showValue: false, showCaption: false });
  });
  it('opens saves from when one switch covered all the words (STY-5)', () => {
    const { showName: _a, showValue: _b, showCaption: _c, ...old } = DEFAULT_LOOK, open = (look: object) => migrate({ version: 1, photos: [{ ...photo('a'), look }] })!.photos[0]!.look;
    expect(open({ ...old, words: true })).toEqual({ ...DEFAULT_LOOK, showName: true, showValue: true, showCaption: true });
    expect(open({ ...old, words: false })).toEqual(DEFAULT_LOOK);
    expect(open({ ...DEFAULT_LOOK, showValue: true })).toEqual({ ...DEFAULT_LOOK, showValue: true });
  });
  it('one look on every stamp leaves captions and values alone (STY-7)', () => {
    const d = patchPhoto(three, 'b', { look: { ...DEFAULT_LOOK, caption: 'Bee', value: '9' } });
    expect(lookEverywhere(d, { ...DEFAULT_LOOK, ink: '#000000', caption: 'x', value: 'y' }).photos[1]!.look).toMatchObject({ ink: '#000000', caption: 'Bee', value: '9' });
  });
  it('never moves a hand-made layout (SLB-6)', () => {
    const id = three.slambook.items.find((i) => i.kind === 'stamp')!.id, moved = patchItem(three, id, { x: 111, y: 222 });
    for (const next of [addPhoto(moved, photo('d')), patchPhoto(moved, 'b', { look: { ...DEFAULT_LOOK, format: 'land' } }), relayout(moved)]) expect(next.slambook.items.slice(0, moved.slambook.items.length)).toEqual(moved.slambook.items);
    expect(addPhoto(moved, photo('d')).slambook.items).toHaveLength(moved.slambook.items.length + 1);
  });
  it('lays out again while nothing has been moved, and Shuffle keeps writing (SLB-5)', () => {
    expect(['d', 'e', 'f'].map((i) => photo(i)).reduce(addPhoto, three).slambook.items[2]).not.toEqual(three.slambook.items[2]);
    const s = shuffle(patchItem(three, 'title', { x: 300 }));
    expect(s.slambook.items.filter((i) => i.kind === 'text')).toEqual(patchItem(three, 'title', { x: 300 }).slambook.items.filter((i) => i.kind === 'text'));
    expect(s.slambook.items[2]).not.toEqual(three.slambook.items[2]);
  });
  it('a new page shape keeps items on the page', () => {
    for (const i of setPageFormat(patchItem(three, 'title', { x: 300 }), 'land').slambook.items) expect(i.y).toBeLessThan(566 / 1.08 + 1);
  });
  it('opens an older saved document', () => {
    const old = JSON.parse(JSON.stringify(three)); delete old.collection.names; delete old.export; delete old.photos[0].look.sharpness;
    const d = migrate(old)!;
    expect(d.collection.names).toBe(false); expect(d.export.type).toBe('png'); expect(d.photos[0]!.look.sharpness).toBe(0);
    expect(migrate(null)).toBeNull(); expect(migrate({ version: 9, photos: [] })).toBeNull();
  });
  it('survives JSON', () => expect(JSON.parse(JSON.stringify(three))).toEqual(three));
});

describe('undo (SAV-2)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  it('makes one drag one step', () => {
    const h = new History(three);
    let d = three;
    for (let x = 0; x < 40; x++) { d = patchItem(d, 'title', { x }); h.push(d); vi.advanceTimersByTime(16); }
    vi.advanceTimersByTime(400);
    expect(h.undo()).toBe(three); expect(h.undo()).toBeNull();
  });
  it('brings back a removed photo, even straight away', () => {
    const h = new History(three); h.push(removePhotos(three, (p) => p.id === 'b'));
    expect(h.undo()!.photos.map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });
  it('keeps at least 50 steps, and an import is one', () => {
    const h = new History(0);
    for (let i = 1; i <= 60; i++) { h.push(i); vi.advanceTimersByTime(400); }
    h.hold(true); for (let i = 61; i < 70; i++) { h.push(i); vi.advanceTimersByTime(1000); } h.hold(false);
    expect(h.undo()).toBe(60);
    for (let i = 59; i >= 10; i--) expect(h.undo()).toBe(i);
  });
});

import { useDeferredValue, useEffect, useRef, useState, type ReactNode } from 'react';
import { clamp, CUTS, FILTERS, MARKS, MIXES, pageRatio, PATTERNS, STROKES } from '../core/formats';
import { autoMix, colourOf, drawMixItem, mixBase, mixColours, mixHeight, mixItems, mixPhotos, paletteOf, pieceLook, type Palette } from '../core/mixed';
import { printed } from '../core/colour';
import type { FormatId, MixItem, MixStyle, Photo } from '../core/types';
import { sound } from '../motion/sound';
import { openCrop } from '../state/actions';
import { matchMix, patchMix, setMix, setMixFormat, shuffleMix, styleMix, uid } from '../state/doc';
import { stampFor } from '../state/media';
import { edit, set, useApp } from '../state/store';
import { formatOptions } from './Controls';
import { Choices, Group, Icon, Paint, Swatches, Toggle, Tool } from './kit';
import { Movable } from './Movable';
import { usePageScale } from './Slambook';

const LIMITS = [50, 1500] as const;
const sized = (size: number) => clamp(size, ...LIMITS);
const named = <T extends string>(list: [T, string][], id: T) => list.find(([i]) => i === id)![1];
const nameOf = (it: MixItem, p?: Photo) => it.kind === 'photo' ? `Photo, ${p?.name ?? ''}` : it.kind === 'stamp' ? `Stamp, ${p?.name ?? ''}` : it.kind === 'paper' ? `Paper, ${named(PATTERNS, it.pattern).toLowerCase()}` : it.kind === 'paint' ? `Paint, ${named(STROKES, it.stroke).toLowerCase()}` : it.kind === 'ink' ? `Ink, ${named(MARKS, it.mark).toLowerCase()}` : 'Tape';
const photoOf = (photos: Photo[], it: MixItem) => ('photoId' in it ? photos.find((p) => p.id === it.photoId) : undefined);
const change = (it: MixItem, c: Partial<MixItem>) => edit((d) => patchMix(d, it.id, c));
const takeOff = (id: string) => { set({ item: null }); edit((d) => setMix(d, mixItems(d).filter((i) => i.id !== id))); };
/** What a piece shows at this many pixels a unit: the printed photo or the finished stamp. */
const picture = (it: MixItem, p: Photo | undefined, pal: Palette, px: number) => (p ? stampFor(p, it.kind === 'photo' ? pieceLook(p, it, pal) : p.look, it.size * px) : null);

export function Mixed() {
  const mixed = useApp((s) => s.doc.mixed), photos = useApp((s) => s.doc.photos), selected = useApp((s) => s.item), tick = useApp((s) => s.mediaTick);
  const area = useRef<HTMLDivElement>(null), [frame, setFrame] = useState<HTMLElement | null>(null), ratio = pageRatio(mixed.format), H = 1000 / ratio, k = usePageScale(area, ratio, true);
  const doc = { photos, mixed }, items = mixItems(doc), pal = mixColours(doc), look = JSON.stringify(pal), seen = new Set<string>(), it = items.find((i) => i.id === selected);
  return (
    <>
      <div className="stage pages" ref={area} onPointerDown={(e) => { if (!(e.target as Element).closest('.item, .frame')) set({ item: null }); }}>
        <div className="page mixed-page" style={{ width: 1000 * k, height: H * k }} role="group" aria-label="Mixed media picture">
          <Paint w={1000} h={H} k={k} deps={[mixed.style, look]} draw={(x) => { x.translate(-500, -H / 2); mixBase(x, mixed.style, H, pal); }} />
          {items.map((i) => {
            const p = photoOf(photos, i), h = mixHeight(i, p), first = i.kind === 'photo' && !seen.has(i.photoId);
            if (first) seen.add(i.photoId);
            return (
              <Movable key={i.id} at={i} w={i.size} h={h} k={k} H={H} limits={LIMITS} on={i.id === selected} className={`mix-${i.kind}`} label={nameOf(i, p)} glide={first ? i.photoId : undefined} frame={frame} tapFirst
                onPick={() => set({ item: i.id, ...(p && { selected: p.id }) })} onChange={(c) => change(i, c)} onRemove={() => takeOff(i.id)} onOpen={() => { if (p) openCrop(p.id); }}>
                <Paint w={i.size} h={h} pad={44} k={k} deps={[JSON.stringify({ ...i, x: 0, y: 0, rotation: 0 }), p, look, tick]} draw={(x, px) => drawMixItem(x, i, h, pal, picture(i, p, pal, px))} />
              </Movable>
            );
          })}
          <div className="frames" ref={setFrame} />
          {!photos.length && <p className="none">Add photos to make a picture.</p>}
        </div>
      </div>
      <PieceTools it={it} items={items} photo={it && photoOf(photos, it)} />
    </>
  );
}

function PieceTools({ it, items, photo }: { it: MixItem | undefined; items: MixItem[]; photo?: Photo }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollTo({ left: 0 }); }, [it?.id]);
  if (!it) return <p className="tools idle">{items.length ? 'Press any piece to move or change it, or Shuffle for a new picture.' : 'Nothing here yet.'}</p>;
  const rest = items.filter((i) => i.id !== it.id), order = (next: MixItem[]) => edit((d) => setMix(d, next));
  const copy = () => { const id = uid(); order([...items, { ...it, id, x: clamp(it.x + 40, 0, 1000), y: it.y + 40 }]); set({ item: id }); sound('stick'); };
  return (
    <div className="tools" role="toolbar" aria-label="Selected piece" ref={ref}>
      {photo && <Tool icon="crop" label="Crop" onClick={() => openCrop(photo.id)} />}
      <Tool icon="smaller" label="Smaller" onClick={() => change(it, { size: sized(it.size / 1.12) })} />
      <Tool icon="bigger" label="Bigger" onClick={() => change(it, { size: sized(it.size * 1.12) })} />
      <Tool icon="tiltl" label="Tilt left" onClick={() => change(it, { rotation: it.rotation - 0.07 })} />
      <Tool icon="tiltr" label="Tilt right" onClick={() => change(it, { rotation: it.rotation + 0.07 })} />
      <Tool icon="front" label="To front" disabled={items.at(-1)?.id === it.id} onClick={() => order([...rest, it])} />
      <Tool icon="back" label="To back" disabled={items[0]?.id === it.id} onClick={() => order([it, ...rest])} />
      <Tool icon="copy" label="Copy" onClick={copy} />
      <Tool icon="off" label="Take off" onClick={() => takeOff(it.id)} />
    </div>
  );
}

const TONES = ['Strong', 'Second', 'Light', 'Dark', 'Between'];
const options = <T extends string>(list: [T, string][]) => list.map(([id, name]) => ({ id, name }));

/** What can be changed about the chosen piece. */
function PieceControls({ it, pal }: { it: MixItem; pal: Palette }) {
  const inked = it.kind !== 'stamp' && (it.kind !== 'photo' || it.print === 'ink' || it.print === 'engrave' || it.print === 'dots');
  // A picture's own colour is kept by its place, so that it follows a new style.
  const paint = (c: string) => { const i = pal.c.indexOf(c); change(it, { colour: i < 0 ? c : `c${i}` }); };
  const group: ReactNode = it.kind === 'photo' ? <>
    <Group title="Cut"><Choices label="Cut" options={options(CUTS)} value={it.cut} onChange={(cut) => change(it, { cut, ...(cut === 'circle' && { shape: 'sq' }) })} /></Group>
    <Group title="Print"><Choices label="Print" options={options(FILTERS)} value={it.print} onChange={(print) => change(it, { print })} /></Group>
    <Group title="Piece shape"><Choices label="Piece shape" options={([['orig', 'Whole photo'], ['p45', 'Tall'], ['sq', 'Square'], ['land', 'Wide']] as [FormatId, string][]).map(([id, name]) => ({ id, name }))} value={it.shape} onChange={(shape) => change(it, { shape })} /></Group>
  </> : it.kind === 'paper' ? <>
    <Group title="Paper"><Choices label="Paper" options={options(PATTERNS)} value={it.pattern} onChange={(pattern) => change(it, { pattern })} /></Group>
    <Toggle label="Torn edges" on={it.torn} onChange={(torn) => change(it, { torn })} />
  </> : it.kind === 'paint' ? <Group title="Paint"><Choices label="Paint" options={options(STROKES)} value={it.stroke} onChange={(stroke) => change(it, { stroke })} /></Group>
    : it.kind === 'ink' ? <Group title="Ink mark"><Choices label="Ink mark" options={options(MARKS)} value={it.mark} onChange={(mark) => change(it, { mark })} /></Group> : null;
  return <>{group}{inked && <Group title="Colour of this piece"><Swatches label="Colour of this piece" options={pal.c.map((c, i) => [c, TONES[i]!])} value={colourOf(it.colour, pal)} onChange={paint} /></Group>}</>;
}

export function MixedControls() {
  const mixed = useApp((s) => s.doc.mixed), photos = useApp((s) => s.doc.photos), id = useApp((s) => s.item), chosen = useApp((s) => s.selected), tick = useApp((s) => s.mediaTick);
  const doc = { photos, mixed }, items = mixItems(doc), pal = mixColours(doc), it = items.find((i) => i.id === id), H = 1000 / pageRatio(mixed.format), used = mixPhotos(doc), slow = useDeferredValue(JSON.stringify([used.map((p) => [p.id, p.crop, p.look]), mixed.match, tick]));
  const add = (one: Partial<MixItem> & { kind: MixItem['kind'] }) => {
    const id = uid();
    edit((d) => setMix(d, [...mixItems(d), { id, colour: 'c0', seed: Math.floor(Math.random() * 1e6), x: 380 + Math.random() * 240, y: H * (0.4 + Math.random() * 0.2), size: 320, rotation: (Math.random() - 0.5) * 0.3, ...one } as MixItem]));
    set({ item: id }); sound('stick');
  };
  const any = <T,>(list: [T, string][]) => list[Math.floor(Math.random() * list.length)]![0], stamp = photos.find((p) => p.id === chosen) ?? photos[0];
  const pieces: [string, Partial<MixItem> & { kind: MixItem['kind'] }, () => Partial<MixItem>][] = [
    ['Paper', { kind: 'paper', pattern: 'grid', torn: true, tall: 0.9, colour: 'c1' }, () => ({ pattern: any(PATTERNS), colour: `c${Math.floor(Math.random() * 5)}` })],
    ['Paint', { kind: 'paint', stroke: 'brush', colour: 'c0' }, () => ({ stroke: any(STROKES), size: 420 })],
    ['Tape', { kind: 'tape', colour: 'c1' }, () => ({ size: 170 })],
    ['Ink mark', { kind: 'ink', mark: 'rays', colour: 'c3' }, () => ({ mark: any(MARKS), size: 200 })],
    ...(stamp ? [['Stamp', { kind: 'stamp', photoId: stamp.id }, () => ({ size: 220 })] as [string, Partial<MixItem> & { kind: MixItem['kind'] }, () => Partial<MixItem>]] : []),
  ];
  return (
    <div className="panel">
      {it && <PieceControls it={it} pal={pal} />}
      <button type="button" className="main" disabled={!photos.length} onClick={() => { set({ item: null }); edit(shuffleMix); sound('stick'); }}><Icon name="shuffle" />Shuffle</button>
      <Group title="Style"><Choices kind="cards" label="Style" value={mixed.style} onChange={(style) => { set({ item: null }); edit((d) => styleMix(d, style)); sound('stick'); }} options={MIXES.map(([style, name]) => ({ id: style, name, art: <Mini style={style} photos={used} match={mixed.match} look={slow} /> }))} /></Group>
      <Toggle label="Colours from your photos" note="Off uses the style's own colours" on={mixed.match} onChange={(match) => edit((d) => matchMix(d, match))} />
      <Group title="Add a piece">
        <div className="stickers pieces">
          {pieces.map(([name, one, more]) => {
            const small = { id: '', x: 0, y: 0, size: 300, rotation: 0, seed: 5, colour: 'c0', ...one } as MixItem, p = photoOf(photos, small), h = mixHeight(small, p);
            return <button key={name} type="button" onClick={() => add({ ...one, ...more() })}><span className="mini tiny"><Paint w={300} h={300} pad={20} k={40 / 340} deps={[JSON.stringify(pal), p, tick]} draw={(x, px) => drawMixItem(x, small, h, pal, picture(small, p, pal, px))} /></span><span>{name}</span></button>;
          })}
        </div>
      </Group>
      <Group title="Shape"><Choices label="Page shape" options={formatOptions(false)} value={mixed.format} onChange={(f) => edit((d) => setMixFormat(d, f))} /></Group>
    </div>
  );
}
/** The style on the person's own photos, small. Fine screens would not show at this size, so they are left as one ink. */
function Mini({ style, photos, match, look }: { style: MixStyle; photos: Photo[]; match: boolean; look: string }) {
  return (
    <span className="mini"><Paint w={1000} h={1000} k={0.074} deps={[style, look]} draw={(x, px) => {
      const pal = paletteOf(style, match, photos.map(printed));
      x.translate(-500, -500); mixBase(x, style, 1000, pal);
      for (const i of autoMix(style, photos, 1000, 1)) {
        const it: MixItem = i.kind === 'photo' && (i.print === 'dots' || i.print === 'engrave') ? { ...i, print: 'ink' } : i, p = photoOf(photos, it);
        x.save(); x.translate(it.x, it.y); x.rotate(it.rotation); drawMixItem(x, it, mixHeight(it, p), pal, picture(it, p, pal, px)); x.restore();
      }
    }} /></span>
  );
}

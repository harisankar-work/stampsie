import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { pageTones } from '../core/export';
import { ARRANGES, COLLECTIONS, EDGES, FILTERS, font, FONT_NAMES, FORMATS, INKS, LAYOUTS, MATCHED, PAPERS, pageRatio, PEN_COLOURS, PENS, STICKERS, STICKS, THEMES, WALLS } from '../core/formats';
import { drawSticker, pageBase, schemeOf } from '../core/slambook';
import type { ArrangeId, CollectionDoc, FontId, FormatId, Item, Look, Photo, StickerItem, ThemeId } from '../core/types';
import { sound } from '../motion/sound';
import { fontsFor, needsUpscale, openCrop, stopUpscale, upscalePhotos } from '../state/actions';
import { arrangeAs, lookEverywhere, patchPhoto, setItems, setPageFormat, shuffle, stickAll, uid } from '../state/doc';
import { mediaOf, originalOf } from '../state/media';
import { current, edit, go, say, set, setLook, useApp, type Tab } from '../state/store';
import { warmUp } from '../upscale/model';
import { upscaleArea, upscalePlan, type UpscaleMode } from '../upscale/plan';
import { Choices, Field, Group, Icon, Paint, showSettings, Slider, Swatches, Toggle } from './kit';
import { nudge } from './Slambook';
import { StampPic } from './StampPic';

export const shape = (r: number, round = false) => { const w = r >= 1 ? 26 : 26 * r, h = r >= 1 ? 26 / r : 26; return <i className="shape" aria-hidden="true"><b style={{ width: w, height: h, borderRadius: round ? '50%' : 2 }} /></i>; };
export const formatOptions = (uncropped: boolean) => FORMATS.filter((f) => uncropped || (f.id !== 'orig' && f.id !== 'prof')).map((f) => ({ id: f.id, name: f.name, art: shape(f.ratio || 1.3, f.id === 'prof') }));

/** The profile circle needs a round edge; leaving it goes back to perforations. */
export const formatChange = (l: Look, format: FormatId): Partial<Look> => ({ format, ...(format === 'prof' ? { edge: 'round' as const } : l.format === 'prof' && l.edge === 'round' ? { edge: 'perf' as const } : {}) });

const TABS: [Tab, string][] = [['crop', 'Crop'], ['design', 'Design'], ['words', 'Words'], ['print', 'Print & colour'], ['upscale', 'Upscale']];
export function StampControls() {
  const photo = useApp(current), tab = useApp((s) => s.tab), card = useApp((s) => s.designing?.stamp === s.selected);
  if (!photo) return null;
  return (
    <>
      {card && <button type="button" className="main to-card" onClick={() => go('postcard')}><Icon name="left" />Back to the postcard</button>}
      <div className="tabs" role="tablist" aria-label="Stamp settings" onKeyDown={(e) => {
        const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, at = TABS.findIndex(([t]) => t === tab), next = TABS[(at + by + TABS.length) % TABS.length]!;
        if (by) { set({ tab: next[0] }); document.getElementById(`tab-${next[0]}`)?.focus(); }
      }}>
        {TABS.map(([id, name]) => <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={id === tab} aria-controls="panel" tabIndex={id === tab ? 0 : -1} onClick={(e) => { const b = e.currentTarget, row = b.parentElement!; set({ tab: id }); row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); showSettings(); }}>{name}</button>)}
      </div>
      <div id="panel" className="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} key={tab}>
        {tab === 'crop' ? <CropTab p={photo} /> : tab === 'design' ? <Design p={photo} /> : tab === 'words' ? <Words p={photo} /> : tab === 'print' ? <Print p={photo} /> : <Upscale p={photo} />}
      </div>
    </>
  );
}
/** Beside the puncher: which die to put in it. */
export function PunchControls() {
  const photo = useApp(current);
  if (!photo) return null;
  return (
    <div className="panel dies">
      <Group title="Choose an edge"><LookCards p={photo} field="edge" options={EDGES} label="Edge" /></Group>
      <button type="button" className="quiet" onClick={() => openCrop(photo.id)}><Icon name="crop" />Shape and turn</button>
    </div>
  );
}
function CropTab({ p }: { p: Photo }) {
  return (
    <>
      <button type="button" className="quiet" onClick={() => openCrop(p.id)}><Icon name="crop" />Crop this photo</button>
      <Group title="Shape"><Choices label="Shape" options={formatOptions(true)} value={p.look.format} onChange={(f) => setLook(formatChange(p.look, f))} /></Group>
      <p className="hint-text">The full photo is always kept, so you can crop again at any time.</p>
    </>
  );
}
/** Every option is shown on the person's own photo. */
function LookCards<K extends 'layout' | 'edge' | 'filter'>({ p, field, options, label }: { p: Photo; field: K; options: [Look[K], string][]; label: string }) {
  const slow = useDeferredValue(p);
  return <Choices kind="cards" label={label} value={p.look[field]} onChange={(v) => setLook({ [field]: v })} options={options.map(([id, name]) => ({ id, name, art: <StampPic photo={slow} look={{ ...slow.look, [field]: id }} boxW={74} boxH={86} /> }))} />;
}
const Everywhere = ({ p }: { p: Photo }) => <button type="button" className="quiet" onClick={() => { edit((d) => lookEverywhere(d, p.look)); say('Every stamp now has this look.'); }}>Use this look on every stamp</button>;

function Design({ p }: { p: Photo }) {
  return (
    <>
      <Group title="Layout"><LookCards p={p} field="layout" options={LAYOUTS} label="Layout" /></Group>
      <Group title="Edge"><LookCards p={p} field="edge" options={EDGES} label="Edge" /></Group>
      <Group title="Ink"><Swatches label="Ink" options={INKS} value={p.look.ink} onChange={(ink) => setLook({ ink })} /></Group>
      <Group title="Paper"><Swatches label="Paper" options={PAPERS} value={p.look.paper} onChange={(paper) => setLook({ paper })} /></Group>
      <Everywhere p={p} />
    </>
  );
}
/** These faces are drawn small, so their names are set larger to be read. */
const SMALL: Partial<Record<FontId, string>> = { caveat: '1.3rem', gochi: '1.2rem', scrawl: '1.35rem', kalam: '1.1rem' };
export const fontOptions = FONT_NAMES.map(([id, name]) => ({ id, name, style: { fontFamily: font(id, 1).slice(4), fontSize: SMALL[id] } }));
function Words({ p }: { p: Photo }) {
  const l = p.look, change = (c: Partial<Look>) => { setLook(c); void fontsFor(); };
  return (
    <>
      <p className="hint-text">Everything here is optional. The photo fills the space of anything you leave off.</p>
      <Toggle label="Caption" on={l.showCaption} onChange={(showCaption) => change({ showCaption })} />
      {l.showCaption && <Field plain label="Caption text" value={l.caption} onChange={(caption) => change({ caption })} placeholder="Goa, with everyone" />}
      <Toggle label="Number" on={l.showValue} onChange={(showValue) => change({ showValue })} />
      {l.showValue && <Field plain label="Number to print" value={l.value} onChange={(value) => change({ value })} max={6} />}
      <Toggle label="Name" note="Like the country on a real stamp" on={l.showName} onChange={(showName) => change({ showName })} />
      {l.showName && <Field plain label="Name to print" value={l.country} onChange={(country) => change({ country })} max={24} />}
      {(l.showCaption || l.showValue || l.showName) && <Group title="Lettering"><Choices label="Lettering" options={fontOptions} value={l.font} onChange={(f) => change({ font: f })} /></Group>}
      <Toggle label="Postmark" on={l.postmark} onChange={(postmark) => change({ postmark, ...(postmark && !l.date ? { date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase() } : {}) })} />
      {l.postmark && <div className="pair"><Field label="Place" value={l.place} onChange={(place) => change({ place })} max={20} placeholder="KOCHI" /><Field label="Date" value={l.date} onChange={(date) => change({ date })} max={14} /></div>}
    </>
  );
}
const SLIDERS = [['light', 'Light'], ['contrast', 'Contrast'], ['saturation', 'Colour'], ['sharpness', 'Sharpness']] as const;
function Print({ p }: { p: Photo }) {
  const l = p.look, touched = SLIDERS.some(([k]) => l[k]);
  return (
    <>
      <Group title="Print style"><LookCards p={p} field="filter" options={FILTERS} label="Print style" /></Group>
      <Group title="Light and colour">
        {SLIDERS.map(([k, name]) => <Slider key={k} label={name} min={k === 'sharpness' ? 0 : -60} max={60} value={l[k]} onChange={(v) => setLook({ [k]: v })} />)}
        <button type="button" className="quiet" disabled={!touched} onClick={() => setLook({ light: 0, contrast: 0, saturation: 0, sharpness: 0 })}>Reset light and colour</button>
      </Group>
      <Everywhere p={p} />
    </>
  );
}

const MODES: [UpscaleMode, string][] = [['2x', '2x'], ['4x', '4x'], ['blur', 'Fix a blurry photo']];
const clock = (s: number) => (s < 1.5 ? 'nearly done' : s < 60 ? `about ${Math.ceil(s)} seconds left` : `about ${Math.ceil(s / 60)} minutes left`);
function Upscale({ p }: { p: Photo }) {
  const job = useApp((s) => s.upscaling), photos = useApp((s) => s.doc.photos), [mode, setMode] = useState<UpscaleMode>('2x');
  const plan = upscalePlan(mode, p, upscaleArea()), [weak, setWeak] = useState<string[]>([]);
  useEffect(() => { warmUp(); }, []);
  useEffect(() => { const t = setTimeout(() => setWeak(photos.filter(needsUpscale).map((q) => q.id)), 300); return () => clearTimeout(t); }, [photos]);
  if (job) return (
    <div className="job" role="status">
      <p>{job.total > 1 ? `Photo ${job.index + 1} of ${job.total}: ${job.name}` : `Upscaling ${job.name}`}</p>
      <progress value={job.share} max={1} aria-label="Upscaling" />
      <p className="hint-text">{job.left === null ? 'Getting the upscaler ready' : clock(job.left)}</p>
      <button type="button" className="quiet" onClick={stopUpscale}>Stop</button>
    </div>
  );
  return (
    <>
      {p.upscaled && originalOf(p) && mediaOf(p) && <><Compare p={p} /><button type="button" className="quiet" onClick={() => edit((d) => patchPhoto(d, p.id, { upscaled: undefined }))}>Back to original</button></>}
      <Group title="Make it bigger"><Choices label="Upscale" options={MODES.map(([id, name]) => ({ id, name }))} value={mode} onChange={setMode} /></Group>
      <p>From {p.width} x {p.height} to <strong>{plan.ow} x {plan.oh}</strong> pixels.</p>
      <button type="button" className="main" disabled={!plan.useful || p.sample} onClick={() => void upscalePhotos([p.id], mode)}><Icon name="upscale" />Upscale photo</button>
      {p.sample ? <p className="hint-text">This is a sample. Add your own photo to upscale it.</p> : !plan.useful && <p className="hint-text">This photo is already as large as this device can handle.</p>}
      {weak.length > 1 && <button type="button" className="quiet" onClick={() => void upscalePhotos(weak, 'auto')}>Upscale all {weak.length} small or soft photos</button>}
      <p className="hint-text">Upscaling makes small photos moderately crisper. It cannot recover a missed focus or heavy motion blur. It runs on this device.</p>
    </>
  );
}
/** The middle of the photo, close up, before and after. */
function Compare({ p }: { p: Photo }) {
  const [at, setAt] = useState(50), a = useRef<HTMLCanvasElement>(null), b = useRef<HTMLCanvasElement>(null), tick = useApp((s) => s.mediaTick);
  useEffect(() => {
    for (const [ref, m] of [[a, originalOf(p)], [b, mediaOf(p)]] as const) {
      const c = ref.current;
      if (!c || !m) continue;
      const im = m.preview, w = im.width * 0.4, h = Math.min(im.height, w * 0.7);
      c.width = 720; c.height = 504;
      const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(im, (im.width - w) / 2, (im.height - h) / 2, w, h, 0, 0, 720, 504);
    }
  }, [p, tick]);
  return (
    <div className="compare" style={{ '--at': `${at}%` } as React.CSSProperties}>
      <canvas ref={a} aria-hidden="true" /><canvas ref={b} aria-hidden="true" className="after" /><i aria-hidden="true" />
      <span>Before</span><span>After</span>
      <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label="Compare before and after" />
    </div>
  );
}

// ---------- slambook ----------
function add(it: Item) { edit((d) => setItems(d, [...d.slambook.items, it])); set({ item: it.id }); sound('stick'); }
const middle = (format: FormatId) => ({ x: 420 + Math.random() * 160, y: (500 / pageRatio(format)) * (0.85 + Math.random() * 0.3) });

export function SlambookControls() {
  const s = useApp((a) => a.doc.slambook), id = useApp((a) => a.item), it = s.items.find((i) => i.id === id), pen = PENS[s.theme], photos = useApp((a) => a.doc.photos), tones = pageTones({ photos, slambook: s });
  // Writing in the old page's pen takes the new page's pen. A colour picked by hand stays.
  const turn = (theme: ThemeId) => edit((d) => ({ ...d, slambook: { ...d.slambook, theme, items: d.slambook.items.map((i) => (i.kind === 'text' && i.colour === PENS[d.slambook.theme] ? { ...i, colour: PENS[theme] } : i)) } }));
  const mini = ([id, name]: [ThemeId, string]) => { const scheme = schemeOf(id, tones); return { id, name, art: <span className="mini"><Paint w={1000} h={1000} k={0.074} deps={[JSON.stringify(scheme)]} draw={(x) => { x.translate(-500, -500); pageBase(x, id, 1000, scheme); }} /></span> }; };
  return (
    <div className="panel">
      {it?.kind === 'text' && (
        <Group title="Writing">
          <textarea id="writing" aria-label="Writing" rows={2} maxLength={200} value={it.text} onChange={(e) => { nudge(it, { text: e.target.value }); void fontsFor(); }} />
          <Choices label="Pen" options={fontOptions} value={it.font} onChange={(f) => { nudge(it, { font: f }); void fontsFor(); }} />
          <Swatches label="Pen colour" options={PEN_COLOURS} value={it.colour} onChange={(colour) => nudge(it, { colour })} />
        </Group>
      )}
      {it?.kind === 'stamp' && <Group title="This stamp"><Choices label="This stamp is stuck with" options={STICKS.map(([id, name]) => ({ id, name }))} value={it.stick ?? s.stick} onChange={(stick) => { nudge(it, { stick }); sound('stick'); }} /></Group>}
      {it?.kind === 'sticker' && (
        <Group title="Sticker">
          {it.sticker === 'mark' && <div className="pair"><Field label="Place" value={it.place ?? ''} onChange={(place) => nudge(it, { place })} max={20} /><Field label="Date" value={it.date ?? ''} onChange={(date) => nudge(it, { date })} max={14} /></div>}
          {it.sticker !== 'smile' && <Swatches label="Sticker colour" options={PEN_COLOURS} value={it.colour} onChange={(colour) => nudge(it, { colour })} />}
        </Group>
      )}
      <div className="pair">
        <button type="button" className="quiet" onClick={() => { edit(shuffle); sound('stick'); }}><Icon name="shuffle" />Shuffle</button>
        <button type="button" className="quiet" onClick={() => { add({ id: uid(), kind: 'text', text: 'Write here', font: 'caveat', colour: pen, size: 60, rotation: -0.04, ...middle(s.format) }); requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('#writing')?.select()); }}><Icon name="text" />Add writing</button>
      </div>
      <Group title="Arrange"><Choices label="Arrange" options={ARRANGES.map(([id, name]) => ({ id, name }))} value={s.touched ? ('' as ArrangeId) : s.arrange} onChange={(a) => { edit((d) => arrangeAs(d, a)); sound('stick'); }} /></Group>
      <Group title="Matched to your photos"><Choices kind="cards" label="Matched pages" value={s.theme} onChange={turn} options={MATCHED.map(mini)} /></Group>
      <Group title="More pages"><Choices kind="cards" label="Page" value={s.theme} onChange={turn} options={THEMES.map(mini)} /></Group>
      <Group title="Every stamp stuck with"><Choices label="Stuck with" options={STICKS.map(([id, name]) => ({ id, name }))} value={s.stick} onChange={(stick) => { edit((d) => stickAll(d, stick)); sound('stick'); }} /></Group>
      <Group title="Stickers">
        <div className="stickers">
          {STICKERS.map(([id, name]) => {
            const one: StickerItem = { id: '', kind: 'sticker', sticker: id, colour: '#d7262e', size: 130, rotation: 0, x: 0, y: 0, ...(id === 'mark' && { place: 'KOCHI', date: '2026', colour: '#26222b', size: 260 }) };
            return <button key={id} type="button" aria-label={`Add ${name.toLowerCase()}`} title={name} onClick={() => add({ ...one, id: uid(), rotation: (Math.random() - 0.5) * 0.4, ...middle(s.format) })}><span className="mini tiny"><Paint w={one.size} h={one.size} k={40 / one.size} deps={[]} draw={(x) => drawSticker(x, one)} /></span></button>;
          })}
        </div>
      </Group>
      <Group title="Shape"><Choices label="Page shape" options={formatOptions(false)} value={s.format} onChange={(f) => edit((d) => setPageFormat(d, f))} /></Group>
    </div>
  );
}

// ---------- collection ----------
export function CollectionControls() {
  const o = useApp((s) => s.doc.collection), change = (c: Partial<CollectionDoc>) => edit((d) => ({ ...d, collection: { ...d.collection, ...c } }));
  return (
    <div className="panel">
      <Group title="Show as"><Choices label="Show as" options={COLLECTIONS.map(([id, name]) => ({ id, name }))} value={o.mode} onChange={(mode) => change({ mode })} /></Group>
      {o.mode === 'wall' && <Group title="Wall"><Swatches label="Wall colour" options={WALLS} value={o.background} onChange={(background) => change({ background })} /></Group>}
      <Field label="Title" value={o.title} onChange={(title) => { change({ title }); void fontsFor(); }} placeholder="No title" />
      {o.mode === 'album' && <Toggle label="Captions under stamps" note="Uses each caption, even one left off its stamp" on={o.names} onChange={(names) => change({ names })} />}
      <Group title="Stamps in a row"><Choices label="Stamps in a row" options={[0, 1, 2, 3, 4, 5, 6].map((n) => ({ id: n, name: n ? String(n) : 'Automatic' }))} value={o.columns} onChange={(columns) => change({ columns })} /></Group>
      <Group title="Shape"><Choices label="Page shape" options={[{ id: 'auto' as const, name: 'As tall as needed' }, ...formatOptions(false)]} value={o.format} onChange={(format) => change({ format })} /></Group>
    </div>
  );
}

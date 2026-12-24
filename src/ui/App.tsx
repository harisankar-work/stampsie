import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { NAME } from '../name';
import { setSound, soundOn } from '../motion/sound';
import { saveNow, fontsFor, importFiles, start } from '../state/actions';
import { app, go, set, undo, useApp, type View } from '../state/store';
import { Collection } from './Collection';
import { CollectionControls, PunchControls, SlambookControls, StampControls } from './Controls';
import { CropDialog } from './CropDialog';
import { DownloadDialog } from './DownloadDialog';
import { flipTheme, isDark, onTheme } from '../theme';
import { Icon } from './kit';
import { imagesIn, pickFiles } from './pick';
import { Postcard, PostcardControls } from './Postcard';
import { Slambook } from './Slambook';
import { Stage } from './Stage';
import { Tray } from './Tray';

const VIEWS: [View, string][] = [['stamps', 'Stamps'], ['slambook', 'Slambook'], ['collection', 'Collection'], ['postcard', 'Postcard']];

export function App() {
  const view = useApp((s) => s.view), lining = useApp((s) => s.view === 'stamps' && s.step === 'punch' && !s.importing), dialog = useApp((s) => s.dialog), hasPhoto = useApp((s) => s.doc.photos.some((p) => p.id === s.selected)), [over, setOver] = useState(false);
  useEffect(() => {
    void start();
    document.fonts.addEventListener('loadingdone', () => void fontsFor(), { once: true });
    const depth = { n: 0 }, files = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
    const enter = (e: DragEvent) => { if (files(e)) { depth.n++; setOver(true); } };
    const leave = (e: DragEvent) => { if (files(e) && --depth.n <= 0) { depth.n = 0; setOver(false); } };
    const hold = (e: DragEvent) => { if (files(e)) e.preventDefault(); };
    const drop = (e: DragEvent) => { if (!files(e)) return; e.preventDefault(); depth.n = 0; setOver(false); void importFiles(imagesIn(e.dataTransfer)); };
    const paste = (e: ClipboardEvent) => { const f = imagesIn(e.clipboardData); if (f.length) { e.preventDefault(); void importFiles(f); } };
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !(e.target as Element).matches('input[type=text], textarea') && !app().dialog) { e.preventDefault(); undo(); }
    };
    const all = { dragenter: enter, dragleave: leave, dragover: hold, drop, paste, keydown: key } as Record<string, (e: never) => void>;
    for (const [n, f] of Object.entries(all)) addEventListener(n, f as unknown as EventListener);
    return () => { for (const [n, f] of Object.entries(all)) removeEventListener(n, f as unknown as EventListener); };
  }, []);
  return (
    <div className={`app ${view} ${lining ? 'lining' : ''}`}>
      <Header view={view} />
      <main>
        <h2 className="sr">{VIEWS.find(([v]) => v === view)![1]}</h2>
        <div className="counter">{view === 'stamps' ? <Stage /> : view === 'slambook' ? <Slambook /> : view === 'collection' ? <Collection /> : <Postcard />}{view !== 'collection' && <Tray />}</div>
        <aside className="controls" aria-label="Settings">{lining ? <PunchControls /> : view === 'stamps' ? <StampControls /> : view === 'slambook' ? <SlambookControls /> : view === 'collection' ? <CollectionControls /> : <PostcardControls />}</aside>
      </main>
      <div className="bar"><Buttons /></div>
      <input id="picker" type="file" accept="image/*,.heic,.heif" multiple hidden onChange={(e) => { void importFiles(e.target.files ?? []); e.target.value = ''; }} />
      {dialog === 'crop' && hasPhoto && <CropDialog />}
      {dialog === 'download' && <DownloadDialog />}
      {over && <div className="drop" aria-hidden="true"><p>Drop your photos to stamp them</p></div>}
      <Message />
    </div>
  );
}
function Buttons() {
  const busy = useApp((s) => !!s.importing || !s.ready || !s.doc.photos.length), own = useApp((s) => s.doc.photos.some((p) => !p.sample));
  // Until there is a photo of their own, adding one is the main thing to do.
  return (
    <>
      <button type="button" className={own ? 'white' : 'gold'} onClick={pickFiles}><Icon name="plus" />Add photos</button>
      <button type="button" className={own ? 'gold' : 'white'} disabled={busy} onClick={() => set({ dialog: 'download' })}><Icon name="down" />Download</button>
    </>
  );
}
/** The name leads to the landing page. The last change is saved first, and it only asks when leaving would lose something. */
async function leave(e: React.MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;   // a new tab leaves nothing behind
  e.preventDefault();
  await saveNow();
  const { importing, upscaling, unsaved, doc } = app();
  const why = importing ? 'Your photos are still being added.' : upscaling ? 'A photo is still being upscaled.' : unsaved && doc.photos.some((p) => !p.sample) ? 'This browser could not save your work.' : '';
  if (!why || confirm(`${why} Leave anyway?`)) location.assign('/');
}
function Header({ view }: { view: View }) {
  const canUndo = useApp((s) => s.canUndo && !s.importing), importing = useApp((s) => !!s.importing), [on, setOn] = useState(soundOn), dark = useSyncExternalStore(onTheme, isDark), at = VIEWS.findIndex(([v]) => v === view);
  return (
    <header>
      <h1><a href="/" aria-label={`${NAME}, home page`} onClick={leave}>{NAME}</a></h1>
      <nav aria-label="Views" style={{ '--at': at } as React.CSSProperties}>
        {VIEWS.map(([v, n]) => <button key={v} type="button" aria-current={v === view ? 'page' : undefined} disabled={importing && v !== view} onClick={() => go(v)}>{n}</button>)}
      </nav>
      <div className="head-tools">
        <button type="button" className="round" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={undo}><Icon name="undo" /></button>
        <button type="button" className="round" aria-label="Sound" aria-pressed={on} title={on ? 'Sound is on' : 'Sound is off'} onClick={() => { setSound(!on); setOn(!on); }}><Icon name={on ? 'sound' : 'mute'} /></button>
        <button type="button" className="round" aria-label="Dark mode" aria-pressed={dark} title={dark ? 'Switch to light' : 'Switch to dark'} onClick={flipTheme}><Icon name={dark ? 'sun' : 'moon'} /></button>
        <div className="wide"><Buttons /></div>
      </div>
    </header>
  );
}
function Message() {
  const m = useApp((s) => s.message), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { clearTimeout(timer.current); if (m) timer.current = setTimeout(() => set({ message: null }), 4000 + m.text.length * 45); }, [m]);
  return <div className="messages" role="status">{m && <p key={m.id}>{m.text}<button type="button" aria-label="Close message" onClick={() => set({ message: null })}><Icon name="off" /></button></p>}</div>;
}

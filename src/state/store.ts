import { flushSync } from 'react-dom';
import { create } from 'zustand';
import type { Doc, Look, Photo } from '../core/types';
import { glide } from '../motion/glide';
import { mixItems } from '../core/mixed';
import { emptyDoc, patchPhoto } from './doc';
import { History } from './history';

export type View = 'stamps' | 'slambook' | 'collection' | 'postcard' | 'mixed';
/** Making a stamp has two steps: line the photo up under the puncher, then finish the stamp that came out. */
export type Step = 'punch' | 'finish';
export type Tab = 'crop' | 'design' | 'words' | 'print' | 'upscale';
export interface Progress { photoId: string; name: string; share: number; left: number | null; index: number; total: number }

/** `doc` is saved and undoable. Everything else is screen state: neither saved nor undone. */
interface App {
  doc: Doc;
  ready: boolean;
  mediaTick: number;          // goes up when previews or fonts arrive, so pictures are drawn again
  view: View; step: Step; tab: Tab;
  selected: string | null; item: string | null;
  side: 'front' | 'back';     // of the postcard
  dialog: 'crop' | 'download' | null;
  cropping: string | null;    // a photo to crop that is not the selected one
  designing: { card: string; stamp: string } | null; // a card's stamp that is being changed in Stamps
  importing: { done: number; total: number } | null;
  upscaling: Progress | null;
  canUndo: boolean; unsaved: boolean;
  message: { text: string; id: number } | null;
}
export const useApp = create<App>(() => ({
  doc: emptyDoc(), ready: false, mediaTick: 0, view: 'stamps', step: 'punch', tab: 'design', selected: null, item: null, side: 'front', dialog: null, cropping: null, designing: null,
  importing: null, upscaling: null, canUndo: false, unsaved: false, message: null,
}));
export const app = () => useApp.getState();
export const set = (change: Partial<App>) => useApp.setState(change);
export const redraw = () => set({ mediaTick: app().mediaTick + 1 });

export const history = new History<Doc>(app().doc, (canUndo) => { if (canUndo !== app().canUndo) set({ canUndo }); });
export function edit(change: (d: Doc) => Doc) {
  const doc = change(app().doc);
  if (doc === app().doc) return;
  set({ doc });
  history.push(doc);
}
export function undo() {
  if (app().importing) return;
  const doc = history.undo();
  if (!doc) return;
  const { selected, item } = app();
  set({
    doc, selected: doc.photos.some((p) => p.id === selected) ? selected : (doc.photos.at(-1)?.id ?? null),
    item: doc.slambook.items.some((i) => i.id === item) || mixItems(doc).some((i) => i.id === item) ? item : null,
  });
}
let n = 0;
export const say = (text: string) => set({ message: { text, id: ++n } });

export const current = (s: App): Photo | undefined => s.doc.photos.find((p) => p.id === s.selected);
export function setLook(change: Partial<Look>) {
  const p = current(app());
  if (p) edit((d) => patchPhoto(d, p.id, { look: { ...p.look, ...change } }));
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Goes to the puncher or to the finished stamp, and lets the stamp glide to its new place. */
export function goStep(step: Step) {
  const swap = () => flushSync(() => set({ step }));
  if (calm() || document.hidden) swap(); else glide(swap);
}
/** Changes view and lets each stamp glide to its place in the next one. */
export function go(view: View) {
  if (view === app().view) return;
  // Back from changing the stamp of a card, that card is on the desk again.
  const { designing: d, selected, doc } = app(), card = view === 'postcard' && d && selected === d.stamp && doc.photos.some((p) => p.id === d.card) ? { selected: d.card } : {};
  const swap = () => flushSync(() => set({ view, item: null, designing: null, ...card }));
  if (calm() || document.hidden) swap(); else glide(swap);
}
/** Opens a card's stamp in Stamps, with everything that can be changed there. */
export function designStamp(card: string, stamp: string) {
  const swap = () => flushSync(() => set({ view: 'stamps', step: 'finish', tab: 'design', selected: stamp, item: null, designing: { card, stamp } }));
  if (calm() || document.hidden) swap(); else glide(swap);
}

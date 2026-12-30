import { app, go, set, useApp, type View } from './store';

/** What the browser's Back button returns to: a view, and whether a sheet was open over it. */
interface Entry { view: View; sheet: boolean }
const VIEWS: readonly View[] = ['stamps', 'slambook', 'collection', 'postcard', 'mixed'];
const read = (state: unknown): Entry => {
  const s = state as Partial<Entry> | null;
  return { view: VIEWS.includes(s?.view as View) ? s!.view! : 'stamps', sheet: s?.sheet === true };
};
let entry: Entry = { view: 'stamps', sheet: false }, leaving = false;

/** Makes the browser's history follow the screen. A sheet closed by its own button takes its step out again. */
function follow() {
  if (leaving) return;
  const { view, dialog } = app(), sheet = !!dialog;
  if (entry.sheet && !sheet) { leaving = true; window.history.back(); return; }
  if (entry.view === view && entry.sheet === sheet) return;
  if (entry.view !== view) { entry = { view, sheet: false }; window.history.pushState(entry, ''); }
  if (sheet) { entry = { view, sheet: true }; window.history.pushState(entry, ''); }
}
/** Back closes an open sheet first, then returns to the view before. After a reload the same view opens again. */
export function startNav() {
  const here = read(window.history.state);
  entry = here;
  if (here.view !== app().view) set({ view: here.view });
  addEventListener('popstate', (e) => {
    entry = read(e.state);
    if (leaving) leaving = false;
    else {
      if (app().dialog) set({ dialog: null, cropping: null });
      if (entry.view !== app().view && !app().importing) go(entry.view);
    }
    follow();
  });
  useApp.subscribe((s, before) => { if (s.view !== before.view || s.dialog !== before.dialog) follow(); });
  follow();
}

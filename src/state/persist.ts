import { openDB, type IDBPDatabase } from 'idb';
import type { Doc } from '../core/types';
import { migrate } from './doc';

let db: Promise<IDBPDatabase> | null = null;
/** 'daakbook' is the site's first name. Browsers keep saved work under it, so it must never change. The sound and theme settings do the same. */
const open = () => (db ??= openDB('daakbook', 1, { upgrade(d) { d.createObjectStore('doc'); d.createObjectStore('blobs'); } }));
let writing: Promise<unknown> = Promise.resolve();

export async function saveBlob(key: string, blob: Blob) {
  const job = (async () => { await (await open()).put('blobs', blob, key); })();
  writing = Promise.allSettled([writing, job]);
  return job;
}
/** Waits for blobs first, so a saved document never points at a photo that is not there. */
export async function saveDoc(doc: Doc) { await writing; await (await open()).put('doc', doc, 'main'); }

export async function loadDoc(): Promise<{ doc: Doc; blobs: Map<string, Blob> } | null> {
  const d = await open(), doc = migrate(await d.get('doc', 'main'));
  if (!doc) return null;
  const wanted = new Set(doc.photos.flatMap((p) => (p.upscaled ? [p.blob, p.upscaled] : [p.blob]))), blobs = new Map<string, Blob>();
  for (const key of (await d.getAllKeys('blobs')) as string[]) {
    // Photos that were removed are out of undo's reach after a reload.
    if (!wanted.has(key)) await d.delete('blobs', key);
    else blobs.set(key, await d.get('blobs', key));
  }
  const ids = new Set(doc.photos.filter((p) => !blobs.has(p.blob)).map((p) => p.id));
  return {
    blobs,
    doc: !ids.size ? doc : { ...doc, photos: doc.photos.filter((p) => !ids.has(p.id)), slambook: { ...doc.slambook, items: doc.slambook.items.filter((i) => i.kind !== 'stamp' || !ids.has(i.photoId)) } },
  };
}

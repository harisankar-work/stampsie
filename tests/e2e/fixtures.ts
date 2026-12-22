import type { Browser } from '@playwright/test';

export interface FileLike { name: string; mimeType: string; buffer: Buffer }
/** Draws test photos in the browser, so no personal photos are kept in the project. */
export async function photo(browser: Browser, name: string, w: number, h: number, hue = 200, kind: 'jpeg' | 'png' = 'jpeg'): Promise<FileLike> {
  const page = await browser.newPage();
  const data = await page.evaluate(([w, h, hue, kind]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, `hsl(${hue} 80% 70%)`); g.addColorStop(1, `hsl(${hue + 60} 70% 35%)`); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = `hsl(${hue + 180} 80% 60%)`; x.beginPath(); x.arc(w * 0.62, h * 0.38, Math.min(w, h) * 0.22, 0, 7); x.fill();
    x.fillStyle = '#ffffffcc'; for (let i = 0; i < 14; i++) x.fillRect((i * w) / 14, h * 0.7, w / 30, h * 0.2);
    x.fillStyle = '#f00'; x.fillRect(0, 0, w * 0.12, h * 0.12);   // marks the top left
    return c.toDataURL(`image/${kind}`, 0.9).split(',')[1]!;
  }, [w, h, hue, kind] as const);
  await page.close();
  return { name, mimeType: `image/${kind}`, buffer: Buffer.from(data, 'base64') };
}
/** Adds EXIF data to a JPG: an orientation, and a GPS block that must never reach an export. */
export function withExif(file: FileLike, orientation: number): FileLike {
  const t = Buffer.alloc(8 + 2 + 24 + 4 + 2 + 12 + 4);
  t.write('II', 0); t.writeUInt16LE(42, 2); t.writeUInt32LE(8, 4); t.writeUInt16LE(2, 8);
  t.writeUInt16LE(0x0112, 10); t.writeUInt16LE(3, 12); t.writeUInt32LE(1, 14); t.writeUInt16LE(orientation, 18);
  t.writeUInt16LE(0x8825, 22); t.writeUInt16LE(4, 24); t.writeUInt32LE(1, 26); t.writeUInt32LE(38, 30);
  t.writeUInt16LE(1, 38); t.writeUInt16LE(1, 40); t.writeUInt16LE(2, 42); t.writeUInt32LE(2, 44); t.write('N\0', 48);
  const body = Buffer.concat([Buffer.from('Exif\0\0'), t]), head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return { ...file, buffer: Buffer.concat([file.buffer.subarray(0, 2), head, body, file.buffer.subarray(2)]) };
}

const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
export function crc32(d: Uint8Array) { let c = ~0; for (let i = 0; i < d.length; i++) c = table[(c ^ d[i]!) & 255]! ^ (c >>> 8); return ~c >>> 0; }

/** Writes a ZIP without compression: pictures are already compressed. */
export async function zip(files: { name: string; blob: Blob }[], when = new Date()): Promise<Blob> {
  const parts: BlobPart[] = [], central: BlobPart[] = [];
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  let at = 0, centralSize = 0;
  for (const { name, blob } of files) {
    const data = new Uint8Array(await blob.arrayBuffer()), n = new TextEncoder().encode(name), shared = new DataView(new ArrayBuffer(26));
    shared.setUint16(0, 20, true); shared.setUint16(2, 0x0800, true); shared.setUint16(6, time, true); shared.setUint16(8, date, true);
    shared.setUint32(10, crc32(data), true); shared.setUint32(14, data.length, true); shared.setUint32(18, data.length, true); shared.setUint16(22, n.length, true);
    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, at, true);
    parts.push(new Uint8Array([0x50, 0x4b, 3, 4]), shared.buffer as ArrayBuffer, n, blob);
    central.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), shared.buffer as ArrayBuffer, tail.buffer as ArrayBuffer, n);
    at += 30 + n.length + data.length; centralSize += 46 + n.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, centralSize, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...central, end.buffer as ArrayBuffer], { type: 'application/zip' });
}

/** The smallest MP4 file that holds one H.264 film. The index comes first, so a player can start before it has the whole file. */
export interface Frame { data: Uint8Array; key: boolean; /** When it is shown, counted in frames. */ at: number }
type Part = Uint8Array | number[];
const u16 = (n: number) => [(n >> 8) & 255, n & 255], u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255], text = (s: string) => [...s].map((c) => c.charCodeAt(0)), none = (n: number) => Array.from({ length: n }, () => 0);
function join(parts: Part[]): Uint8Array { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; }
const box = (name: string, ...parts: Part[]) => { const inside = join(parts); return join([u32(inside.length + 8), text(name), inside]); };
const full = (name: string, version: number, flags: number, ...parts: Part[]) => box(name, [version, 0, 0, flags], ...parts);
const same = [...u32(0x10000), ...none(12), ...u32(0x10000), ...none(12), ...u32(0x40000000)];

/** `frames` are in the order the encoder gave them. `avcc` is the encoder's own description of the stream. */
export function mp4(frames: Frame[], width: number, height: number, fps: number, avcc: Uint8Array): Uint8Array {
  const TICK = 512, scale = fps * TICK, n = frames.length, long = n * TICK, ms = Math.round((n / fps) * 1000), mixed = frames.some((f, i) => f.at !== i);
  const keys = frames.flatMap((f, i) => (f.key ? u32(i + 1) : []));
  const entry = box('avc1', none(6), u16(1), none(16), u16(width), u16(height), u32(0x480000), u32(0x480000), u32(0), u16(1), none(32), u16(24), [255, 255], box('avcC', avcc));
  const head = (first: number) => box('moov',
    full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(ms), u32(0x10000), u16(0x100), none(10), same, none(24), u32(2)),
    box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(ms), none(8), u16(0), u16(0), u16(0), u16(0), same, u32(width * 65536), u32(height * 65536)),
      box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(scale), u32(long), u16(0x55c4), u16(0)), full('hdlr', 0, 0, u32(0), text('vide'), none(12), text('Video\0')),
        box('minf', full('vmhd', 0, 1, none(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl', full('stsd', 0, 0, u32(1), entry), full('stts', 0, 0, u32(1), u32(n), u32(TICK)),
            ...(mixed ? [full('ctts', 1, 0, u32(n), frames.flatMap((f, i) => [...u32(1), ...u32((f.at - i) * TICK)]))] : []),
            full('stss', 0, 0, u32(keys.length / 4), keys), full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)),
            full('stsz', 0, 0, u32(0), u32(n), frames.flatMap((f) => u32(f.data.length))), full('stco', 0, 0, u32(1), u32(first)))))));
  const type = box('ftyp', text('isom'), u32(0x200), text('isomiso2avc1mp41')), size = frames.reduce((a, f) => a + f.data.length, 0), at = type.length + head(0).length + 8;
  return join([type, head(at), u32(size + 8), text('mdat'), ...frames.map((f) => f.data)]);
}

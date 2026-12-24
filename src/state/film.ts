import { context, free, make } from '../core/canvas';
import { drawFilm, FPS, type Sides } from '../core/film';
import { mp4, type Frame } from '../core/mp4';
import type { Size } from '../core/types';

const config = (codec: string, s: Size): VideoEncoderConfig => ({ codec, width: s.width, height: s.height, framerate: FPS, bitrate: 8_000_000, avc: { format: 'avc' } });
/** The first size and kind of H.264 this browser can write, or nothing. Every phone and chat app can play H.264. */
export async function filmFor(sizes: Size[]): Promise<{ size: Size; config: VideoEncoderConfig } | null> {
  if (!('VideoEncoder' in window)) return null;
  for (const size of sizes) for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42e01f']) {
    const c = config(codec, size); try { if ((await VideoEncoder.isConfigSupported(c)).supported) return { size, config: c }; } catch { /* not this one */ }
  }
  return null;
}
/** Makes the film on the device, picture by picture, so a slow phone takes longer but never drops one. `stop` ends it early. */
export async function makeFilm(s: Sides, how: { size: Size; config: VideoEncoderConfig }, seconds: number, tell: (share: number) => void, stop: () => boolean): Promise<Blob | null> {
  const { size } = how, cv = make(size.width, size.height), x = context(cv, { alpha: false }), n = Math.round(seconds * FPS), frames: Frame[] = [];
  let about: Uint8Array | null = null, wrong: Error | null = null;
  const encoder = new VideoEncoder({
    output: (c, more) => {
      const d = more?.decoderConfig?.description; if (d) about = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer) : new Uint8Array(d as ArrayBuffer).slice();
      const data = new Uint8Array(c.byteLength); c.copyTo(data); frames.push({ data, key: c.type === 'key', at: Math.round((c.timestamp * FPS) / 1e6) });
    },
    error: (e) => { wrong = e; },
  });
  try {
    encoder.configure(how.config);
    for (let i = 0; i < n; i++) {
      if (wrong) throw wrong;
      if (stop()) return null;
      drawFilm(x, size, s, i / FPS);
      const f = new VideoFrame(cv, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); encoder.encode(f, { keyFrame: i % (FPS * 2) === 0 }); f.close();
      if (i % 6 === 0) { tell(i / n); await new Promise((r) => setTimeout(r)); }
      while (encoder.encodeQueueSize > 8 && !wrong) await new Promise((r) => setTimeout(r, 4));
    }
    await encoder.flush();
    if (wrong) throw wrong;
    if (!about || frames.length !== n) throw new Error('incomplete');
    return new Blob([mp4(frames, size.width, size.height, FPS, about) as Uint8Array<ArrayBuffer>], { type: 'video/mp4' });
  } finally { if (encoder.state !== 'closed') encoder.close(); free(cv); }
}

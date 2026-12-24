import type { Tensor, Tensor3D, Tensor4D } from '@tensorflow/tfjs';
import { loadTf } from '../upscale/model';

/** The pen network looks at a picture of this size, the same 3:2 shape as half a postcard. */
export const PEN = { width: 576, height: 384 };
/** Height, width, in and out of every layer, in the order of public/models/pen.bin (see tools/pen-model.py). */
const SHAPES: [number, number, number, number][] = [[7, 7, 3, 64], [3, 3, 64, 128], [3, 3, 128, 256], ...Array.from({ length: 6 }, (): [number, number, number, number] => [3, 3, 256, 256]), [3, 3, 128, 256], [3, 3, 64, 128], [7, 7, 64, 1]];
const isUp = (i: number) => i === 9 || i === 10;
type Tf = Awaited<ReturnType<typeof loadTf>>;
type Layer = { w: Tensor4D; b: Tensor };
let net: Promise<Layer[]> | null = null;

async function load(tf: Tf): Promise<Layer[]> {
  const r = await fetch(`${import.meta.env.BASE_URL}models/pen.bin`);
  if (!r.ok) throw new Error('model');
  const file = await r.arrayBuffer(); let at = 0;
  return SHAPES.map((shape, i) => {
    const n = isUp(i) ? shape[2] : shape[3], size = shape[0] * shape[1] * shape[2] * shape[3];
    const scale = new Float32Array(file, at, n), bias = new Float32Array(file, at + n * 4, n), q = new Int8Array(file, at + n * 8, size), w = new Float32Array(size), last = shape[3];
    for (let k = 0; k < size; k++) w[k] = q[k]! * scale[isUp(i) ? Math.floor(k / last) % n : k % n]!;
    at += n * 8 + Math.ceil(size / 4) * 4;
    return { w: tf.keep(tf.tensor4d(w, shape)), b: tf.keep(tf.tensor1d(bias)) };
  });
}

/** Draws the picture as pen lines. Every value is how dark the ink is, from 0 to 255. Informative Drawings (Chan and others, 2022). */
export async function penLines(px: Uint8ClampedArray, size = PEN): Promise<Uint8Array> {
  await warmPen();
  const tf = await loadTf(), layers = await net!, { width: W, height: H } = size;
  const f = new Float32Array(W * H * 3); for (let i = 0, k = 0; k < f.length; i += 4) { f[k++] = px[i]! / 255; f[k++] = px[i + 1]! / 255; f[k++] = px[i + 2]! / 255; }
  // The usual way of running a convolution needs one texture too big for most phones, so it is turned off for this network.
  const env = tf.env(), before = env.getBool('WEBGL_CONV_IM2COL');
  env.set('WEBGL_CONV_IM2COL', false);
  let out: Tensor3D;
  try { out = tf.tidy(() => {
    const norm = (x: Tensor) => { const m = tf.moments(x, [1, 2], true); return x.sub(m.mean).div(m.variance.add(1e-5).sqrt()) as Tensor4D; };
    const mirror = (x: Tensor, p: number) => tf.mirrorPad(x as Tensor4D, [[0, 0], [p, p], [p, p], [0, 0]], 'reflect') as Tensor4D;
    const conv = (x: Tensor, i: number, stride = 1) => tf.conv2d(x as Tensor4D, layers[i]!.w, stride, stride > 1 ? 1 : 'valid', 'NHWC', 1, stride > 1 ? 'floor' : undefined).add(layers[i]!.b) as Tensor4D;
    const up = (x: Tensor, i: number) => { const [, h, w] = x.shape as [number, number, number, number], c = SHAPES[i]![2]; return tf.conv2dTranspose(x as Tensor4D, layers[i]!.w, [1, h * 2 + 1, w * 2 + 1, c], 2, 'valid').slice([0, 1, 1, 0], [1, h * 2, w * 2, c]).add(layers[i]!.b) as Tensor4D; };
    // Each step frees the one before it, so that a phone never holds more than two or three.
    const next = (x: Tensor, step: (x: Tensor) => Tensor) => { const y = tf.tidy(() => step(x)); x.dispose(); return y; };
    let x: Tensor = tf.tensor4d(f, [1, H, W, 3]);
    x = next(x, (v) => conv(mirror(v, 3), 0)); x = next(x, (v) => norm(v).relu());
    for (const i of [1, 2]) x = next(x, (v) => norm(conv(v, i, 2)).relu());
    for (let b = 0; b < 3; b++) x = next(x, (v) => v.add(norm(conv(mirror(norm(conv(mirror(v, 1), 3 + b * 2)).relu(), 1), 4 + b * 2))));
    for (const i of [9, 10]) { x = next(x, (v) => up(v, i)); x = next(x, (v) => norm(v).relu()); }
    return next(x, (v) => conv(mirror(v, 3), 11).sigmoid().squeeze([0, 3])) as Tensor3D;
  }); } finally { env.set('WEBGL_CONV_IM2COL', before); }
  try { const d = await out.data(), ink = new Uint8Array(W * H); for (let i = 0; i < ink.length; i++) { if (!(d[i]! >= 0)) throw new Error('pen'); ink[i] = Math.round(255 * (1 - d[i]!)); } return ink; } finally { out.dispose(); }
}
/** Loads the network on its own, so that a slow connection is not taken for a slow device. */
export const warmPen = async () => { const tf = await loadTf(); await (net ??= load(tf).catch((e) => { net = null; throw e; })); };

import type { LayersModel } from '@tensorflow/tfjs';

type Tf = typeof import('@tensorflow/tfjs');
let library: Promise<Tf> | null = null;
const nets = new Map<string, Promise<LayersModel>>();

/** Loaded only when Upscale is opened. WebGL only: WebGPU in tfjs 4.22 gives wrong pixels with these models. */
export const loadTf = () => (library ??= (async () => {
  const tf = await import('@tensorflow/tfjs');
  tf.env().set('WEBGL_DELETE_TEXTURE_THRESHOLD', 15e7);
  if (!(await tf.setBackend('webgl'))) throw new Error('no-gpu');
  await tf.ready();
  return tf;
})().catch((e) => { library = null; throw e; }));

export function loadNet(scale: 2 | 4): Promise<LayersModel> {
  const name = `slim-x${scale}`;
  let net = nets.get(name);
  if (!net) {
    net = fetchNet(name).catch((e) => { nets.delete(name); throw e; });
    nets.set(name, net);
  }
  return net;
}
async function fetchNet(name: string) {
  const tf = await loadTf(), r = await fetch(`${import.meta.env.BASE_URL}models/${name}.json`);
  if (!r.ok) throw new Error('model');
  const j = await r.json(), bin = atob(j.data), u = new Uint8Array(bin.length);
  for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
  return tf.loadLayersModel(tf.io.fromMemory({ modelTopology: j.modelTopology, weightSpecs: j.weightSpecs, weightData: u.buffer }));
}
/** Gets the upscaler ready in the background, so the first press does not wait for it. */
export const warmUp = () => { void Promise.all([loadNet(4), loadNet(2)]).catch(() => {}); };

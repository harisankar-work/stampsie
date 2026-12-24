/** The sizes of picture the pen network looks at. Both sides must divide by 64. */
const SIZES = [[320, 576], [384, 512], [448, 448], [512, 384], [576, 384]] as const;
/** The size nearest to a shape. */
export function penSize(ratio: number) { const off = ([w, h]: readonly [number, number]) => Math.abs(Math.log(w / h / ratio)), [width, height] = SIZES.reduce((a, b) => (off(b) < off(a) ? b : a)); return { width, height }; }

/**
 * Runs the pen network straight on the graphics chip. A general library handles one number at a time here;
 * these shaders handle sixteen, which is many times faster and needs no library to be downloaded.
 *
 * A layer's channels are packed four to a pixel, and those pixel tiles lie side by side in one texture.
 */
interface Tiles { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number; n: number; cols: number }
type Kind = 'plain' | 'down' | 'up';
/** Kernel size, channels in and out, and kind of every layer, in the order of public/models/pen.bin (see tools/pen-model.py). */
const LAYERS: [number, number, number, Kind][] = [[7, 3, 64, 'plain'], [3, 64, 128, 'down'], [3, 128, 256, 'down'], ...Array.from({ length: 6 }, (): [number, number, number, Kind] => [3, 256, 256, 'plain']), [3, 256, 128, 'up'], [3, 128, 64, 'up'], [7, 64, 1, 'plain']];
/** The most 4x4 blocks of weights one draw may use. Every device allows 16 kB, which is 256. */
const MOST = 252;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D X; uniform ivec2 size; uniform int cols; uniform ivec2 at;
vec4 get(int n, ivec2 p) { return texelFetch(X, p + size * ivec2(n % cols, n / cols), 0); }
`;
const TAPS: Record<Kind, string> = {
  // The picture is mirrored past its edges.
  plain: `for (int j = 0; j < K; j++) for (int i = 0; i < K; i++) { ivec2 q = abs(p + ivec2(i, j) - K / 2); q = size - 1 - abs(size - 1 - q); int k = j * K + i; for (int n = 0; n < count; n++) s += W[n * K * K + k] * get(first + n, q); }`,
  down: `for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) { ivec2 q = p * 2 + ivec2(i, j) - 1; if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, size))) continue; int k = j * 3 + i; for (int n = 0; n < count; n++) s += W[n * 9 + k] * get(first + n, q); }`,
  up: `ivec2 odd = p & 1; for (int j = 0; j <= odd.y; j++) for (int i = 0; i <= odd.x; i++) { ivec2 k2 = ivec2(odd.x == 1 ? i * 2 : 1, odd.y == 1 ? j * 2 : 1), q = (p + 1 - k2) / 2; if (any(greaterThanEqual(q, size))) continue; int k = k2.y * 3 + k2.x; for (int n = 0; n < count; n++) s += W[n * 9 + k] * get(first + n, q); }`,
};
const convShader = (K: number, kind: Kind) => `${HEAD}#define K ${K}
layout(std140) uniform Weights { mat4 W[${MOST}]; }; uniform int first, count; uniform vec4 bias; out vec4 o;
void main() { ivec2 p = ivec2(gl_FragCoord.xy) - at; vec4 s = bias; ${TAPS[kind]} o = s; }`;
/** The mean, and the mean of the squares, of blocks of 16 x 16; then of the whole tile. */
const BLOCKS = `${HEAD}uniform int layer; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b;
void main() { ivec2 p = (ivec2(gl_FragCoord.xy) - at) * 16; a = b = vec4(0); for (int j = 0; j < 16; j++) for (int i = 0; i < 16; i++) { vec4 v = get(layer, p + ivec2(i, j)); a += v; b += v * v; } a /= 256.; b /= 256.; }`;
const WHOLE = `${HEAD}uniform sampler2D Y; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b;
void main() { int n = int(gl_FragCoord.x); ivec2 q = size * ivec2(n % cols, n / cols); vec4 m = vec4(0), s = vec4(0); for (int j = 0; j < size.y; j++) for (int i = 0; i < size.x; i++) { m += texelFetch(X, q + ivec2(i, j), 0); s += texelFetch(Y, q + ivec2(i, j), 0); } float c = float(size.x * size.y); m /= c; a = m; b = inversesqrt(max(s / c - m * m, 0.) + 1e-5); }`;
const NORM = `${HEAD}uniform sampler2D M, D, R; uniform int relu, add; out vec4 o;
void main() { ivec2 p = ivec2(gl_FragCoord.xy), c = p / size; int n = c.y * cols + c.x; o = (texelFetch(X, p, 0) - texelFetch(M, ivec2(n, 0), 0)) * texelFetch(D, ivec2(n, 0), 0); if (relu == 1) o = max(o, 0.); if (add == 1) o += texelFetch(R, p, 0); }`;
const LAST = `${HEAD}out vec4 o; void main() { o = vec4(1. - 1. / (1. + exp(-texelFetch(X, ivec2(gl_FragCoord.xy), 0).r))); }`;

type Layer = { weights: WebGLBuffer; step: number; per: number; bias: Float32Array };
interface Runner { gl: WebGL2RenderingContext; use: (source: string) => (name: string) => WebGLUniformLocation | null; layers: Layer[] }
let ready: Promise<Runner> | null = null;

async function start(): Promise<Runner> {
  const file = fetch(`${import.meta.env.BASE_URL}models/pen.bin`).then((r) => { if (!r.ok) throw new Error('model'); return r.arrayBuffer(); });
  file.catch(() => {});
  const gl = document.createElement('canvas').getContext('webgl2', { antialias: false, depth: false, alpha: true, powerPreference: 'high-performance' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('no-gpu');
  const shader = (type: number, source: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s); return s; };
  const corner = shader(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0, 1); }');
  const made = new Map<string, { p: WebGLProgram; at: Map<string, WebGLUniformLocation | null> }>();
  const program = (source: string) => {
    let m = made.get(source);
    if (!m) { const p = gl.createProgram()!; gl.attachShader(p, corner); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, source)); gl.linkProgram(p); m = { p, at: new Map() }; made.set(source, m); }
    return m;
  };
  // Asked for early, so the chip can prepare them while the network downloads.
  for (const s of [convShader(7, 'plain'), convShader(3, 'plain'), convShader(3, 'down'), convShader(3, 'up'), BLOCKS, WHOLE, NORM, LAST]) program(s);
  const use = (source: string) => { const m = program(source); gl.useProgram(m.p); return (name: string) => { if (!m.at.has(name)) m.at.set(name, gl.getUniformLocation(m.p, name)); return m.at.get(name)!; }; };
  const data = await file, align = gl.getParameter(gl.UNIFORM_BUFFER_OFFSET_ALIGNMENT) as number; let from = 0;
  const layers = LAYERS.map(([k, cin, cout, kind]): Layer => {
    const size = k * k * cin * cout, scale = new Float32Array(data, from, cout), bias = new Float32Array(data, from + cout * 4, cout), q = new Int8Array(data, from + cout * 8, size), up = kind === 'up';
    from += cout * 8 + Math.ceil(size / 4) * 4;
    const nin = Math.ceil(cin / 4), nout = Math.ceil(cout / 4), taps = k * k, per = Math.min(nin, Math.floor(MOST / taps)), step = Math.ceil((MOST * 64) / align) * align, draws = Math.ceil(nin / per), all = new Float32Array((nout * draws * step) / 4);
    for (let t = 0; t < taps; t++) for (let i = 0; i < cin; i++) for (let o = 0; o < cout; o++) {
      const n = i >> 2, draw = Math.floor(n / per);
      all[(((o >> 2) * draws + draw) * step) / 4 + ((n - draw * per) * taps + t) * 16 + (i & 3) * 4 + (o & 3)] = q[up ? (t * cout + o) * cin + i : (t * cin + i) * cout + o]! * scale[o]!;
    }
    const weights = gl.createBuffer()!; gl.bindBuffer(gl.UNIFORM_BUFFER, weights); gl.bufferData(gl.UNIFORM_BUFFER, all, gl.STATIC_DRAW);
    const four = new Float32Array(nout * 4); four.set(bias);
    return { weights, step, per, bias: four };
  });
  for (const { p } of made.values()) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`shader ${gl.getProgramInfoLog(p) ?? ''}`);
  return { gl, use, layers };
}
/** Loads the network on its own, so that a slow connection is not taken for a slow device. */
export const warmPen = async () => { await (ready ??= start().catch((e) => { ready = null; throw e; })); };

/** Draws the picture as pen lines. Every value is how dark the ink is, from 0 to 255. Informative Drawings (Chan and others, 2022). */
export async function penLines(px: Uint8ClampedArray, size: { width: number; height: number }): Promise<Uint8Array> {
  await warmPen();
  const { gl, use, layers } = await ready!, { width: W, height: H } = size, spare: Tiles[] = [];
  const tiles = (w: number, h: number, n: number, cols = Math.ceil(Math.sqrt(n)), kind: number = gl.RGBA16F): Tiles => {
    const i = spare.findIndex((s) => s.w === w && s.h === h && s.n === n && s.cols === cols); if (i >= 0) return spare.splice(i, 1)[0]!;
    const t = gl.createTexture()!, f = gl.createFramebuffer()!; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w * cols, h * Math.ceil(n / cols));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h, n, cols };
  };
  const bind = (unit: number, t: Tiles, place: WebGLUniformLocation | null) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(place, unit); };
  const source = (u: (n: string) => WebGLUniformLocation | null, x: Tiles) => { bind(0, x, u('X')); gl.uniform2i(u('size'), x.w, x.h); gl.uniform1i(u('cols'), x.cols); };
  /** Lets the chip finish, so that the page can still be used and no single job is too long. */
  const breathe = async () => {
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!; gl.flush();
    for (;;) { await new Promise((r) => setTimeout(r)); const at = gl.clientWaitSync(s, 0, 0); if (gl.isContextLost() || at === gl.WAIT_FAILED) throw new Error('lost'); if (at !== gl.TIMEOUT_EXPIRED) break; }
    gl.deleteSync(s);
  };
  const conv = async (x: Tiles, i: number) => {
    const [k, , cout, kind] = LAYERS[i]!, l = layers[i]!, n = Math.ceil(cout / 4), y = kind === 'down' ? tiles(x.w / 2, x.h / 2, n) : kind === 'up' ? tiles(x.w * 2, x.h * 2, n) : tiles(x.w, x.h, n), u = use(convShader(k, kind)), draws = Math.ceil(x.n / l.per);
    source(u, x); gl.bindFramebuffer(gl.FRAMEBUFFER, y.f); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.viewport(0, 0, y.w * y.cols, y.h * Math.ceil(n / y.cols)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (let o = 0; o < n; o++) {
      const ax = (o % y.cols) * y.w, ay = Math.floor(o / y.cols) * y.h; gl.viewport(ax, ay, y.w, y.h); gl.uniform2i(u('at'), ax, ay);
      for (let d = 0; d < draws; d++) {
        gl.bindBufferRange(gl.UNIFORM_BUFFER, 0, l.weights, (o * draws + d) * l.step, MOST * 64); gl.uniform1i(u('first'), d * l.per); gl.uniform1i(u('count'), Math.min(l.per, x.n - d * l.per));
        gl.uniform4fv(u('bias'), d ? [0, 0, 0, 0] : l.bias.subarray(o * 4, o * 4 + 4)); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
    gl.disable(gl.BLEND); await breathe(); return y;
  };
  /** Draws into two textures at once. */
  const pair = (a: Tiles, b: Tiles, draw: () => void) => { gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b.t, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); draw(); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, null, 0); };
  const norm = (x: Tiles, relu: boolean, add?: Tiles) => {
    const bw = x.w / 16, bh = x.h / 16, a = tiles(bw, bh, x.n, x.cols), b = tiles(bw, bh, x.n, x.cols), m = tiles(1, 1, x.n, x.n), d = tiles(1, 1, x.n, x.n), y = tiles(x.w, x.h, x.n);
    let u = use(BLOCKS); source(u, x);
    pair(a, b, () => { for (let o = 0; o < x.n; o++) { const ax = (o % x.cols) * bw, ay = Math.floor(o / x.cols) * bh; gl.viewport(ax, ay, bw, bh); gl.uniform2i(u('at'), ax, ay); gl.uniform1i(u('layer'), o); gl.drawArrays(gl.TRIANGLES, 0, 3); } });
    u = use(WHOLE); source(u, a); bind(1, b, u('Y')); pair(m, d, () => { gl.viewport(0, 0, x.n, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); });
    u = use(NORM); source(u, x); bind(1, m, u('M')); bind(2, d, u('D')); if (add) bind(3, add, u('R')); else gl.uniform1i(u('R'), 0); gl.uniform1i(u('relu'), relu ? 1 : 0); gl.uniform1i(u('add'), add ? 1 : 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, y.f); gl.viewport(0, 0, y.w * y.cols, y.h * Math.ceil(y.n / y.cols)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    spare.push(a, b, m, d, x); return y;
  };
  const used: Tiles[] = [];
  try {
    let x = tiles(W, H, 1, 1, gl.RGBA32F);
    { const f = new Float32Array(W * H * 4); for (let i = 0; i < f.length; i++) f[i] = i % 4 === 3 ? 0 : px[i]! / 255; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, x.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.FLOAT, f); }
    const layer = async (i: number) => { const y = await conv(x, i); if (i) spare.push(x); else used.push(x); x = norm(y, true); };
    for (const i of [0, 1, 2]) await layer(i);
    for (let b = 0; b < 3; b++) { const y = norm(await conv(x, 3 + b * 2), true), z = await conv(y, 4 + b * 2); spare.push(y); const sum = norm(z, false, x); spare.push(x); x = sum; }
    for (const i of [9, 10]) await layer(i);
    const last = await conv(x, 11), end = tiles(W, H, 1, 1, gl.RGBA8), u = use(LAST); used.push(x, last, end);
    source(u, last); gl.bindFramebuffer(gl.FRAMEBUFFER, end.f); gl.viewport(0, 0, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3); await breathe();
    const out = new Uint8Array(W * H * 4), ink = new Uint8Array(W * H); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, out);
    const wrong = gl.getError(); if (wrong) throw new Error(`gl ${wrong}`);
    for (let i = 0; i < ink.length; i++) ink[i] = out[i * 4]!;
    return ink;
  } catch (e) { if (gl.isContextLost()) ready = null; throw e; } finally { for (const s of new Set([...spare, ...used])) { gl.deleteTexture(s.t); gl.deleteFramebuffer(s.f); } }
}

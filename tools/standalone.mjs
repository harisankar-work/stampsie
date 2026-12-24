// Packs the app into one HTML file, models and fonts included, to try it without a server.
import { readFileSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const out = await build({ logLevel: 'error', build: { write: false, assetsInlineLimit: 1e8, rollupOptions: { output: { codeSplitting: false } } } });
const files = (Array.isArray(out) ? out[0] : out).output, text = (f) => (f.type === 'chunk' ? f.code : String(f.source));
const js = files.filter((f) => f.type === 'chunk' && f.isEntry), css = files.filter((f) => f.fileName.endsWith('.css')), page = text(files.find((f) => f.fileName === 'app/index.html'));
if (js.length !== 1) throw new Error('expected one script');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const models = Object.fromEntries(['slim-x2', 'slim-x4'].map((n) => [n, readFileSync(`public/models/${n}.json`, 'utf8')]));
const pen = readFileSync('public/models/pen.bin').toString('base64');
const shim = `const M=${JSON.stringify(models)},P='${pen}',F=window.fetch;window.fetch=(u,o)=>{if(/models\\/pen\\.bin/.test(String(u)))return Promise.resolve(new Response(Uint8Array.from(atob(P),c=>c.charCodeAt(0))));const m=/models\\/(slim-x[24])\\.json/.exec(String(u));return m?Promise.resolve(new Response(M[m[1]])):F(u,o)};`;
const html = page.replace('<script src="/theme.js"></script>', () => `<script>${safe(readFileSync('public/theme.js', 'utf8'))}</script>`).replace(/<script[^>]*src=[^>]*><\/script>/g, '').replace(/<link[^>]*(stylesheet|icon)[^>]*>/g, '')
  .replace('</head>', () => `<style>${css.map(text).join('')}</style></head>`)
  .replace('</body>', () => `<script>${safe(shim)}</script><script type="module">${safe(text(js[0]))}</script></body>`);
writeFileSync('dist/stampsie.html', html);
console.log('dist/stampsie.html', (html.length / 1e6).toFixed(1), 'MB');

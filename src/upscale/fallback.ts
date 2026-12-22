import { context, free, make, resized } from '../core/canvas';

export function unsharp(cv: HTMLCanvasElement, amount: number) {
  const W = cv.width, H = cv.height, s = resized(cv, W / 2, H / 2), low = make(W, H), g = context(cv), q = context(low);
  q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, W, H);
  for (let y = 0; y < H; y += 256) {
    const h = Math.min(256, H - y), a = g.getImageData(0, y, W, h), d = a.data, b = q.getImageData(0, y, W, h).data;
    for (let i = 0; i < d.length; i++) if (i % 4 < 3) d[i]! += (d[i]! - b[i]!) * amount;
    g.putImageData(a, 0, y);
  }
  free(low); free(s);
  return cv;
}

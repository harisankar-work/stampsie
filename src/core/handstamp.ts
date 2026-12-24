/** The wooden hand stamp, standing on 0,0. `u` is the shorter side of the card. The app and the film both draw it with this. */
export const HAND = { w: 0.27, h: 0.37 };
export function drawHand(x: CanvasRenderingContext2D, u: number) {
  const w = HAND.w * u, h = HAND.h * u, wood = (l: number, r: number) => { const g = x.createLinearGradient(l, 0, r, 0); [[0, '#7f5127'], [0.3, '#d9a865'], [0.63, '#b67c42'], [1, '#6e4a22']].forEach(([a, c]) => g.addColorStop(a as number, c as string)); return g; };
  x.save();
  x.shadowColor = 'rgba(20,35,63,.4)'; x.shadowBlur = 0.03 * u * x.getTransform().a; x.shadowOffsetY = 0.012 * u * x.getTransform().a;
  x.fillStyle = wood(-w / 2, w / 2); x.beginPath(); if ('roundRect' in x) x.roundRect(-w / 2, -h * 0.28, w, h * 0.28, [w * 0.09, w * 0.09, w * 0.04, w * 0.04]); else (x as CanvasRenderingContext2D).rect(-w / 2, -h * 0.28, w, h * 0.28); x.fill();
  x.shadowColor = 'transparent';
  x.save(); x.clip(); x.fillStyle = '#23292c'; x.fillRect(-w / 2, -h * 0.065, w, h * 0.065); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(-w / 2, -h * 0.28, w, h * 0.05); x.restore();
  x.fillStyle = wood(-w * 0.13, w * 0.13); x.fillRect(-w * 0.13, -h * 0.5, w * 0.26, h * 0.23);
  const g = x.createRadialGradient(-w * 0.09, -h * 0.83, 0, 0, -h * 0.67, h * 0.38);
  [[0, '#f8e2b8'], [0.36, '#d9a865'], [0.76, '#a8703a'], [1, '#7f5127']].forEach(([a, c]) => g.addColorStop(a as number, c as string));
  x.fillStyle = g; x.beginPath(); x.ellipse(0, -h * 0.67, w * 0.31, h * 0.33, 0, 0, 7); x.fill();
  x.restore();
}

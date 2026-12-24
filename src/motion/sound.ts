/** Sounds are made here, with no audio files. Nothing depends on hearing them. */
let audio: AudioContext | null = null, on = true;
try { on = localStorage.getItem('daakbook-sound') !== 'off'; } catch { /* storage blocked */ }
export const soundOn = () => on;
export function setSound(next: boolean) { on = next; try { localStorage.setItem('daakbook-sound', next ? 'on' : 'off'); } catch { /* storage blocked */ } }

const wake = () => { try { audio ??= new AudioContext(); if (audio.state !== 'running') audio.resume().catch(() => {}); } catch { /* no audio here */ } };
export function unlockSound() { for (const e of ['pointerup', 'keydown']) addEventListener(e, wake, { passive: true }); }

function noise(a: AudioContext, t: number, len: number, type: BiquadFilterType, freq: number, vol: number) {
  const b = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = b; f.type = type; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(a.destination); s.start(t);
}
function tone(a: AudioContext, t: number, from: number, to: number, len: number, vol: number) {
  const o = a.createOscillator(), g = a.createGain();
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + len);
}
export function sound(kind: 'thump' | 'peel' | 'stick' | 'pop' | 'pull') {
  // Until the first tap the browser forbids audio, so do not make a context then.
  if (!on || !audio || audio.state !== 'running') return;
  const a = audio, t = a.currentTime + 0.005;
  if (kind === 'thump') { tone(a, t, 170, 46, 0.2, 0.8); noise(a, t, 0.09, 'lowpass', 1500, 0.75); tone(a, t + 0.012, 420, 190, 0.05, 0.16); noise(a, t, 0.035, 'bandpass', 3400, 0.55); noise(a, t + 0.07, 0.03, 'bandpass', 2400, 0.4); }
  if (kind === 'peel') noise(a, t, 0.16, 'highpass', 2600, 0.16);
  if (kind === 'pull') { noise(a, t, 0.5, 'bandpass', 850, 0.3); noise(a, t, 0.4, 'highpass', 3800, 0.05); }
  if (kind === 'pop') { tone(a, t, 190, 620, 0.09, 0.4); noise(a, t, 0.04, 'bandpass', 1300, 0.25); }
  if (kind === 'stick') { noise(a, t, 0.05, 'bandpass', 2100, 0.5); tone(a, t, 240, 130, 0.06, 0.2); }
}

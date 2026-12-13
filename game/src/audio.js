// audio.js — tiny WebAudio synth: no files, mutable, created on first input.
let ctx = null;
let muted = false;
export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }
function ensureContext() {
  if (!ctx && typeof window !== 'undefined' && window.AudioContext) ctx = new window.AudioContext();
  if (ctx?.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => tone(300, 0.09, 'sine', 0.05, 420),
  hit: () => { tone(180, 0.14, 'square', 0.10, 70); tone(90, 0.18, 'sine', 0.14, 45); },
  crit: () => { tone(880, 0.16, 'sawtooth', 0.10, 220); tone(140, 0.22, 'square', 0.12, 60); },
  miss: () => tone(520, 0.16, 'sine', 0.07, 240),
  heal: () => { tone(523, 0.18, 'sine', 0.08); tone(784, 0.24, 'sine', 0.08, null, 0.09); },
  nova: () => { tone(120, 0.5, 'sawtooth', 0.14, 40); tone(1200, 0.3, 'triangle', 0.06, 300, 0.05); },
  volley: () => { tone(900, 0.25, 'sine', 0.06, 500); tone(700, 0.25, 'sine', 0.05, 420, 0.08); },
  hex: () => tone(340, 0.35, 'triangle', 0.09, 170),
  death: () => tone(220, 0.45, 'triangle', 0.11, 55),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.10, null, i * 0.13)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.10, null, i * 0.15)),
};

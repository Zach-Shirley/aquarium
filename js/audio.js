// Small synthesised sounds; no files. Everything respects the mute switch.
let ctx = null, out = null, muted = false, last = 0;
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.5; }
export const isMuted = () => muted;
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
}
function tone(freq, dur, type, vol, slide = 1, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
const gate = (ms) => { const n = performance.now(); if (n - last < ms) return false; last = n; return true; };
export const sfx = {
  coin() { if (!gate(60)) return; tone(988, 0.08, "square", 0.07); tone(1319, 0.16, "square", 0.07, 1, 0.07); },
  buy() { tone(440, 0.1, "triangle", 0.15, 1.5); tone(660, 0.14, "triangle", 0.12, 1.3, 0.08); },
  feed() { for (let i = 0; i < 4; i++) tone(500 + Math.random() * 400, 0.05, "sine", 0.08, 0.5, i * 0.05); },
  clean() { tone(300, 0.35, "sine", 0.12, 2.2); },
  born() { tone(784, 0.2, "sine", 0.1, 1.4); },
  dex() { [0, 4, 7, 12].forEach((s, i) => tone(523 * 2 ** (s / 12), 0.18, "triangle", 0.14, 1, i * 0.07)); },
  ach() { [0, 7, 12, 16, 19].forEach((s, i) => tone(392 * 2 ** (s / 12), 0.22, "triangle", 0.14, 1, i * 0.08)); },
  bad() { tone(200, 0.25, "sawtooth", 0.08, 0.6); },
  click() { tone(600, 0.05, "sine", 0.1, 1.2); },
};

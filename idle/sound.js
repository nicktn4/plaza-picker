/* A few small sounds made in code, for stars only. Browsers stay silent until the first click. */
const KEY = 'idle-party-rpg-sound'; let ac = null, out = null, humming = null, on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* stays on */ }
export const isOn = () => on;
export function setOn(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch (e) { /* only for this visit */ } if (!v) hush(); }
addEventListener('pointerdown', () => { if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = .2; const soft = ac.createDynamicsCompressor(); out.connect(soft); soft.connect(ac.destination); }, true);
const ready = () => on && ac?.state === 'running' && !document.hidden;
const hz = n => 440 * 2 ** ((n - 69) / 12);
function note(n, at, long, { type = 'triangle', vol = .5, to = null } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(hz(n), t); if (to !== null) o.frequency.exponentialRampToValueAtTime(hz(to), t + long);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + long); o.connect(g); g.connect(out); o.start(t); o.stop(t + long + .05); return o;
}
function hush() { try { humming?.stop(); } catch (e) { /* already over */ } humming = null; }
export function fall() { if (!ready()) return; note(96, 0, 1, { type: 'sine', vol: .3, to: 72 }); [84, 88, 91, 96].forEach((n, i) => note(n, 1 + i * .07, .6, { vol: .4 })); }
export function rise(long) { if (!ready()) return; hush(); humming = note(40, 0, long, { type: 'sawtooth', vol: .12, to: 64 }); }
export function tick(left) { if (ready()) note(76 + Math.round((1 - left) * 12), 0, .06, { type: 'square', vol: .1 }); }
export function step(k) { if (ready()) [60, 64, 67].forEach((n, i) => note(n + k * 3, i * .05, .5, { vol: .45 })); }
export function pop() { if (ready()) { note(52, 0, .25, { type: 'sine', vol: .35, to: 34 }); note(91 + Math.round(Math.random() * 9), .05, .35, { vol: .13 }); } }
const TUNE = [[0, 4, 7, 12], [0, 4, 7, 12, 16], [0, 4, 7, 12, 7, 12, 16, 19], [0, 4, 7, 12, 5, 9, 12, 17, 7, 11, 14, 19, 24], [0, 4, 7, 12, 5, 9, 12, 17, 7, 11, 14, 19, 12, 16, 19, 24, 19, 24, 28, 31]];
export function fanfare(look) { // longer and fuller for rarer looks
  hush(); if (!ready()) return; const t = TUNE[look], gap = .1; t.forEach((n, i) => { note(60 + n, i * gap, .34, { type: 'square', vol: .2 }); note(72 + n, i * gap, .4, { vol: .32 }); }); const end = t.length * gap, last = t[t.length - 1];
  [0, 4, 7, 12].slice(0, 2 + look).forEach(n => note(48 + n + (last >= 24 ? 12 : 0), end, 1 + look * .35, { vol: .36 })); note(36, 0, .5, { type: 'sine', vol: .7, to: 24 });
}

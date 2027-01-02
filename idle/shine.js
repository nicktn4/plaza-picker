/* Shiny heroes: recoloured sheets, outlines, glows and twinkles. Look 0 is the normal one, 1 to 4 are Rare to Mythic (looks.js). */
import { SHEETS } from './sheets.js';
import { LOOKS } from './looks.js';
import { TIERS } from './powers.js';

export const sheets = {};
export const image = src => { const i = new Image(); i.src = src; return i; };
for (const [id, set] of Object.entries(SHEETS)) { sheets[id] = {}; for (const [k, d] of Object.entries(set)) sheets[id][k] = { ...d, img: image(`sprites/${id}/${k}.webp`) }; }

const glows = {};
export function glowOf(rgb) {
  if (glows[rgb]) return glows[rgb]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, 1], [.25, .62], [.55, .2], [1, 0]]) r.addColorStop(at, `rgba(${rgb},${a})`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return glows[rgb] = c;
}
export const RGB = ['214,204,244', '111,182,255', '201,139,255', '255,179,71', '255,95,162'];
export const edgeOf = (look, t) => look === 4 ? `hsl(${t * 110 % 360} 100% 70%)` : look === 3 ? '#ffd76a' : TIERS[look].color;

/* ---- Recolouring ---- each sheet is changed once, the first time it is needed */
function repaint(img, { turn, sat, light, metal }) {
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const all = g.getImageData(0, 0, c.width, c.height), p = all.data;
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 8) continue; const r = p[i] / 255, e = p[i + 1] / 255, b = p[i + 2] / 255, hi = Math.max(r, e, b), lo = Math.min(r, e, b), d = hi - lo; let l = (hi + lo) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    let h = d ? (hi === r ? ((e - b) / d + 6) % 6 : hi === e ? (b - r) / d + 2 : (r - e) / d + 4) * 60 : 0;
    if (h > 7 && h < 41 && hi > .56 && d / hi > .17 && d / hi < .66) continue; // skin stays as it is
    if (s < .16 || l > .9) { if (metal === null || l < .2) { l = Math.min(1, l * (1 + (light - 1) * .5)); } else { h = metal; s = .62; l = Math.min(.9, l * .92); } }
    else { h = (h + turn + 360) % 360; s = Math.min(1, s * sat); l = Math.min(.96, l * light); }
    const q = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - q * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    p[i] = f(0); p[i + 1] = f(8); p[i + 2] = f(4);
  }
  g.putImageData(all, 0, 0); return c;
}
export function pictureOf(id, key, look) { // the sheet to draw from
  const d = sheets[id][key]; if (!look || !LOOKS[id]?.[look - 1] || !d.img.naturalWidth) return d.img;
  return (d.looks ??= {})[look] ??= repaint(d.img, LOOKS[id][look - 1]);
}
export async function warm(id, look) { if (look) for (const k of Object.keys(sheets[id])) { await sheets[id][k].img.decode().catch(() => {}); pictureOf(id, k, look); await new Promise(r => setTimeout(r, 30)); } } // ahead of time, one sheet at a time, so no fight stutters

/* ---- Sparkle ---- */
export function twinkle(c, x, y, r, color, a = 1) { // a four-pointed star
  c.save(); c.translate(x, y); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; c.fillStyle = color; c.beginPath();
  for (let i = 0; i < 8; i++) { const q = i % 2 ? r * .2 : r, w = i * Math.PI / 4; c.lineTo(Math.cos(w) * q, Math.sin(w) * q); } c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, r * .22, 0, 7); c.fill(); c.restore();
}
const COUNT = [0, 2, 4, 6, 9], hash = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
export function sparkles(c, x, y, size, look, t) { // around a hero standing at x, y
  for (let i = 0; i < COUNT[look]; i++) { const long = look === 1 ? 2.2 : 1.3, n = t / long + i / COUNT[look], turn = Math.floor(n), p = n - turn, k = turn * 31 + i * 7; twinkle(c, x + (hash(k) < .5 ? -1 : 1) * (15 + hash(k + 1) * 26) * size, y - (8 + hash(k + 3) * 104) * size, (5 + look * 1.6) * Math.sin(p * Math.PI) * size, look === 4 ? `hsl(${hash(k + 5) * 360} 100% 72%)` : edgeOf(look, t), Math.sin(p * Math.PI)); }
}
const scratch = document.createElement('canvas'), ink = scratch.getContext('2d'); scratch.width = scratch.height = 360;
/* One hero, drawn with feet at 0, 0 in the current transform, in sheet pixels. `dark` is a colour for a silhouette. */
export function body(c, id, key, frame, look, t, { dark = null } = {}) {
  const d = sheets[id][key], pic = pictureOf(id, key, look), [w, h] = d.cell, sx = frame % d.cols * w, sy = Math.floor(frame / d.cols) * h; if (!d.img.naturalWidth) return;
  const stain = color => { ink.globalCompositeOperation = 'source-over'; ink.clearRect(0, 0, w, h); ink.drawImage(pic, sx, sy, w, h, 0, 0, w, h); ink.globalCompositeOperation = 'source-in'; ink.fillStyle = color; ink.fillRect(0, 0, w, h); };
  if (dark) { stain(dark); c.drawImage(scratch, 0, 0, w, h, -d.anchor[0], -d.anchor[1], w, h); return; }
  if (look >= 2) { const e = look === 2 ? 2.6 : 4; stain(edgeOf(look, t)); for (const [x, y] of [[-e, 0], [e, 0], [0, -e], [0, e * .6]]) c.drawImage(scratch, 0, 0, w, h, x - d.anchor[0], y - d.anchor[1], w, h); }
  c.drawImage(pic, sx, sy, w, h, -d.anchor[0], -d.anchor[1], w, h);
}
export function aura(c, x, y, size, look, t) { // the light behind a Legendary or Mythic hero
  if (look < 3) return; const a = c.globalAlpha; c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * (.42 + Math.sin(t * 2.4) * .1); const g = glowOf(look === 4 ? ['255,95,162', '120,170,255', '110,240,200'][Math.floor(t * 1.2) % 3] : RGB[look]), r = 88 * size; c.drawImage(g, x - r, y - 52 * size - r, r * 2, r * 2); c.globalAlpha = a; c.globalCompositeOperation = 'source-over';
}
export const loop = (id, key, t) => Math.floor(t * sheets[id][key].fps) % sheets[id][key].count;

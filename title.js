/* The title screen: pictures for the two modes, and how far you got in the Idle RPG. */
import { SHEETS } from './idle/sheets.js';
import { scene } from './idle/scenes.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const image = src => { const i = new Image(); i.src = src; return i; };
const art = {}; for (const n of ['ground', 'tree0', 'tree1', 'lantern']) art[n] = image(`plaza/${n}.webp`);
const actor = (id, key) => ({ ...SHEETS[id][key], img: image(`sprites/${id}/${key}.webp`) });
const party = ['mystic', 'wizard', 'rogue', 'knight'].map(id => actor(id, 'walk'));
const crowd = [['archer', 250, 300], ['lancer', 395, 262], ['monk', 560, 262], ['berserker', 710, 300], ['rogue', 330, 400], ['wizard', 480, 430], ['knight', 630, 400]].map(([id, x, y]) => ({ d: actor(id, 'idle'), x, y, flip: x > 480 }));

function put(c, d, x, y, size, t, flip = false) { // one fighter with its feet at x, y
  if (!d.img.naturalWidth) return; const i = Math.floor(t * d.fps) % d.count, [w, h] = d.cell;
  c.fillStyle = 'rgba(10,4,26,.45)'; c.beginPath(); c.ellipse(x, y, 62 * size, 17 * size, 0, 0, 7); c.fill();
  c.save(); c.translate(x, y); c.scale(flip ? -size : size, size); c.drawImage(d.img, i % d.cols * w, Math.floor(i / d.cols) * h, w, h, -d.anchor[0], -d.anchor[1], w, h); c.restore();
}
function draw(now) {
  const t = now / 1000, a = $('idleArt').getContext('2d'), b = $('plazaArt').getContext('2d');
  a.drawImage(scene('meadow', art), 0, 60, 1920, 960, 0, 0, 960, 480); party.forEach((d, i) => put(a, d, 255 + i * 150, 392 - (i % 2) * 34, .92, t + i * .2));
  if (art.ground.naturalWidth) b.drawImage(art.ground, 0, 60, 1920, 960, 0, 0, 960, 480); crowd.forEach((f, i) => put(b, f.d, f.x, f.y, .62, t + i * .3, f.flip));
  if (!calm) requestAnimationFrame(draw);
}
const ready = Promise.allSettled([...Object.values(art), ...party.map(d => d.img), ...crowd.map(f => f.d.img)].map(i => i.decode()));
ready.then(() => { $('sky').getContext('2d').drawImage(scene('garden', art), 0, 0, 1920, 1080); requestAnimationFrame(draw); });

try { // the save of the Idle RPG, only read here
  const s = JSON.parse(localStorage.getItem('idle-party-rpg-road'));
  if (s?.best > 0) { $('progress').textContent = `Your party: level ${s.level}, best stage ${s.best}`; $('progress').hidden = false; $('idleGo').textContent = 'Continue'; }
} catch (e) { /* a new player */ }

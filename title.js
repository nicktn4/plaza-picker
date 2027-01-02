/* The title screen: the login page, pictures for the two modes, and how far you got in the Idle RPG. */
import { SHEETS } from './idle/sheets.js';
import { scene } from './idle/scenes.js';
import { call, me, guestSave, NOBODY } from './account.js';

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

/* ---- Login ---- shown first, unless someone is logged in, chose to be a guest, or this site has no accounts */
const AS_GUEST = 'idle-party-rpg-guest', remember = on => { try { if (on) localStorage.setItem(AS_GUEST, '1'); else localStorage.removeItem(AS_GUEST); } catch (e) { /* asks again next time */ } };
const isGuest = () => { try { return localStorage.getItem(AS_GUEST) === '1'; } catch (e) { return false; } };
let state = NOBODY, round = 0; // `round` stops an old wait for a code
function problem(text = '') { $('problem').textContent = text; }
function view(login) {
  $('login').hidden = !login; document.querySelector('.modes').hidden = $('choose').hidden = login; $('who').hidden = login || !state.login; problem(); round++; $('quickCode').hidden = true; $('quickGo').hidden = false; $('quickBox').hidden = !state.quick; if (login) return;
  const p = state.user ? state.progress : guestSave(); $('progress').hidden = !(p?.best > 0); $('idleGo').textContent = p?.best > 0 ? 'Continue' : 'Play'; if (p) $('progress').textContent = `Your party: level ${p.level}, best stage ${p.best}`;
  $('who').firstElementChild.textContent = state.user ? `Logged in as ${state.user.name}` : 'Playing as a guest'; $('who').lastElementChild.textContent = state.user ? 'Log out' : 'Log in';
}
async function refresh(first = false) { try { state = await me(); } catch (e) { state = { ...NOBODY, login: true }; view(!isGuest()); return problem(e.message); } view(state.login && !state.user && !(first && isGuest())); }
async function inside() { remember(false); $('password').value = ''; await refresh(); (document.querySelector('.mode')).focus(); }
$('form').onsubmit = async e => {
  e.preventDefault(); problem(); round++; $('send').disabled = true; $('send').textContent = 'Asking Jellyfin...';
  try { await call('login', { method: 'POST', body: { username: $('username').value, password: $('password').value } }); await inside(); } catch (x) { problem(x.message); if (x.status === 401) { $('password').value = ''; $('password').focus(); } }
  $('send').disabled = false; $('send').textContent = 'Log in';
};
$('quickGo').onclick = async () => {
  const mine = ++round; problem(); $('quickGo').disabled = true;
  try {
    const { id, code } = await call('quick', { method: 'POST' }); if (mine !== round) return; $('code').textContent = code; $('quickCode').hidden = false; $('quickGo').hidden = true; let misses = 0;
    while (mine === round) { await new Promise(r => setTimeout(r, 2500)); if (mine !== round) return; try { const r = await call('quick/check', { method: 'POST', body: { id } }); misses = 0; if (r.user) { if (mine === round) await inside(); else await refresh(); return; } } catch (x) { if (x.status === 410 || ++misses > 4) throw x; } }
  } catch (x) { if (mine === round) { $('quickCode').hidden = true; $('quickGo').hidden = false; problem(x.message); } } finally { $('quickGo').disabled = false; }
};
$('guest').onclick = () => { remember(true); view(false); };
$('who').lastElementChild.onclick = async () => { if (state.user) { try { await call('logout', { method: 'POST' }); } catch (e) { return; } await refresh(); } else view(true); };
addEventListener('pageshow', e => { if (e.persisted) refresh(true); }); // coming back with the browser's Back button
refresh(true);

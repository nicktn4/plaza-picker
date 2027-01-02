/* The screen: runs the fights in real time, saves, and turns clicks into calls to the rules. */
import * as R from './rules.js';
import { step, STEP } from './fight.js';
import { CLASSES, ROLES, SKILLS, SKILL_AT, ULT_AT, SLOTS, RARITY, PERKS, STAT_NAMES, TWISTS, KINDS } from './data.js';
import { LOOKS } from './looks.js';
import { TRAITS, AWAKENED } from './awaken.js';
import { Reveal } from './reveal.js';
import { warm } from './shine.js';
import * as sound from './sound.js';
import * as cloud from './cloud.js';
import { POWERS, TIERS } from './powers.js';
import { Stage, face, loaded, art } from './stage.js';
import { panorama, bend } from './scenes.js';

const UPGRADES = R.UPGRADES;

const $ = s => document.querySelector(s);
const AFTER = 2, BEFORE = 2;          // seconds after and before a fight; together they make R.WALK
const SHOW_AWAY = 120, MISSED = 10;   // a pause longer than MISSED counts as time away; longer than SHOW_AWAY gets a report
const STAY = 45, AFTER_PICK = 7;        // seconds the party waits at a place, and looks at what it got
const GEAR = {
  weapon: 'M20 2l2 2-.5 4L11 18.500 8.500 16 18 6l-9.500 9-2-2L17 2.500zM5 13l6 6-1.500 1.500-2-1L4 23l-3-3 3.500-3.500-1-2z',
  armor: 'M8 2c1 2 7 2 8 0l6 3-2 6-3-1v11c-3 2-7 2-10 0V10l-3 1-2-6z',
  charm: 'M5 2c0 5 3 8 6 8.500V13l-4 5 5 5 5-5-4-5v-2.500c3-.5 6-3.500 6-8.500h-2c0 4-2 6-5 6s-5-2-5-6zM12 15.500l2 2.500-2 2.500-2-2.500z',
  boots: 'M5 2h8v11c2 2 8 2 9 5v3H5zM5 22h17v1.500H5zM2 6l3 1v2zM1 10l4 .5v2zM2 14.500l3-1v2z',
  relic: 'M7 3h10l5 6-10 13L2 9zM7.500 9L12 18l4.500-9z',
  sword: 'M20 2l2 2-.5 4L11 18.500 8.500 16 18 6l-9.500 9-2-2L17 2.500zM5 13l6 6-1.500 1.500-2-1L4 23l-3-3 3.500-3.500-1-2z',
  axe: 'M13 2c4-1 8 1 9 6-3-1-5 0-7 2l-1.500-1.500L4 22l-2-2 9.500-9.500L10 9c0-3 1-5 3-7z',
  lance: 'M22 2l-2.500 7.500-2.500-1L4 22l-2-2L15.500 7l-1-2.500z',
  dagger: 'M19 3l2 2-8 10-4-4zM7 11l6 6-1.500 1.500-2-1L5 22l-3-3 4.500-4.500-1-2z',
  bow: 'M4 2c10 0 17 7 18 18l-2.500.5C18.500 11.500 13 5.500 3.500 4.500zM4 4l17 16-1.200 1.200L2.800 5.200zM3 21l8-8 1.700 1.700-5 5.300 1 1-2 1-1.500-1z',
  claws: 'M4 2c2 6 2 12-1 18 5-4 6-11 4-18zM11 2c2 7 2 14-1 20 5-5 6-13 4-20zM18 2c2 6 2 12-1 18 5-4 6-11 4-18z',
  staff: 'M16 1a6 6 0 1 1-3 11.200L4 23l-2-2 9.500-10.200A6 6 0 0 1 16 1zM16 4a3 3 0 1 0 .01 0z',
  orb: 'M12 1a8.500 8.500 0 1 1-.01 0zM10 4a6 6 0 0 0-4 5.500h2A4 4 0 0 1 10.500 6zM6 19.500h12l2 3.500H4z',
  plate: 'M7 2l3 2h4l3-2 5 3-1 6-3-1-1 11-5 2-5-2-1-11-3 1-1-6zM11.300 7v13h1.400V7z',
  leathers: 'M8 2l4 4 4-4 6 4-2 5-3-1v12h-4V9h-2v13H7V10l-3 1-2-5z',
  robe: 'M9 2l3 3 3-3 7 10-3 2-3-4 4 12H4l4-12-3 4-3-2zM11.300 8v14h1.400V8z',
  star: 'M12 1l3 6.500 7 1-5 5 1.200 7L12 17l-6.200 3.500 1.200-7-5-5 7-1z',
  phoenix: 'M20 2C10 3 5 8 5 15l-3 6 2 1 3-5c8 0 12-6 13-15zM8 14c2-4 5-7 9-9-2 5-5 8-9 9z', vampire: 'M4 2h16c0 7-3 10-6.500 11v5c2 .5 4 1.500 4 4h-11c0-2.500 2-3.500 4-4v-5C7 12 4 9 4 2zM7 5c.5 2 1 3.500 2 4.500h6c1-1 1.500-2.500 2-4.500z',
  overflow: 'M9 1h6v3l-1 1v4c4 1.500 6 4 6 7.500 0 4-3 6.500-8 6.500s-8-2.500-8-6.500C4 13 6 10.500 10 9V5L9 4zM12 11l1.500 3 3.500.5-2.500 2.500.5 3.500-3-1.500-3 1.500.5-3.500L7 14.500l3.500-.5z', execute: 'M12 2a10 10 0 1 0 .01 0zM12 5a7 7 0 1 1-.01 0zM12 7c3 0 4.500 2 4.500 4.500 0 1.500-1 2.500-2 3V17h-5v-2.500c-1-.5-2-1.500-2-3C7.500 9 9 7 12 7zM10 10.500a1 1 0 1 0 .01 0zM14 10.500a1 1 0 1 0 .01 0z',
  refund: 'M4 1h16v3h-2c0 4-2 6-4.500 8 2.500 2 4.500 4 4.500 8h2v3H4v-3h2c0-4 2-6 4.500-8C8 10 6 8 6 4H4zM9 5c.5 2 1.500 3 3 4 1.500-1 2.500-2 3-4zM8.500 20h7c-.5-2-1.500-3-3.500-4-2 1-3 2-3.500 4z', banner: 'M4 1h2v22H4zM7 3h14l-4 5 4 6-5-2-2 4-3-3-4 2z',
  tonic: 'M9 1h6v5l5 11c1 3-1 6-4 6H8c-3 0-5-3-4-6L9 6zM7.500 15h9l-2.500-5.500V4h-4v5.500z',
};
const ICON = {
  fight: 'M2 2l5 1 12 12 2-1 1 1-3 2 3 3-2 2-3-3-2 3-1-1 1-2L3 7zM22 2l-5 1-3.500 3.500 3 3L21 7zM7.500 12.500L5 15l-2-1-1 1 3 2-3 3 2 2 3-3 2 3 1-1-1-2 1.500-1.500z',
  elite: 'M4 1c0 4 1 6 3 7a7 7 0 0 1 10 0c2-1 3-3 3-7 3 6 1 10-2 12-.2 2-1 3.500-2 4v5H8v-5c-1-.5-1.800-2-2-4C3 11 1 7 4 1zM9 11a2 2 0 1 0 .01 0zM15 11a2 2 0 1 0 .01 0z',
  shop: 'M8 2h8l-2 5h-4zM8.500 8h7c3 3 5 6 5 9.500 0 3-2 4.500-4.500 4.500H8c-2.500 0-4.500-1.500-4.500-4.500C3.500 14 5.500 11 8.500 8z',
  chest: 'M2 10c0-4.500 2-7 5-7h10c3 0 5 2.500 5 7zM2 11.500h7.500V15h5v-3.500H22V21H2z',
  boss: 'M2 6l5.500 4.500L12 3l4.500 7.500L22 6l-2.500 12h-15zM4.500 19.500h15V22h-15z',
};
const PLACE = { fight: 'Fight', elite: 'Elite', shop: 'Shop', chest: 'Chest', event: 'Event', boss: 'Boss' };

/* ---- Small helpers ---- */
function el(tag, props = {}, ...kids) {
  const e = tag === 'svg' || tag === 'path' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k === 'on') e.addEventListener('click', v); else if (k === 'style') e.style.cssText = v; else if (k === 'disabled') e.disabled = true; else e.setAttribute(k, v); }
  e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return e;
}
const icon = k => k === 'event' ? el('b', {}, '?') : el('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, el('path', { d: ICON[k] || GEAR[k] }));
const num = n => Math.round(n).toLocaleString('en'), pct = n => Math.round(n * 100) + '%';
const clock = s => s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min` : `${Math.max(1, Math.round(s / 60))} min`;
const bar = (share, kind = '') => el('i', { class: `bar ${kind} ${kind === 'hp' && share < .3 ? 'low' : ''}` }, el('u', { style: `width:${Math.max(0, Math.min(1, share)) * 100}%` }));

/* ---- Save ---- */
let s = R.migrate(await cloud.open().catch(() => null)) || R.newState(crypto.getRandomValues(new Uint32Array(1))[0], Date.now()), wiped = false;
function save() { if (wiped || !owner) return; s.seen = Date.now(); cloud.keep(s); }
function leave() { if (wiped || !owner) return; save(); cloud.push(s, true); } // the page is closing or going to the background

/* ---- Running the fights ---- */
const stage = new Stage($('#stage'));
let job = null, phase = 'before', wait = 0, debt = 0, speed = 1, last = performance.now(), tab = 'heroes', hero = 'knight', slot = 'all', chosen = 0, saved = 0, at = null, stay = 0, done = null, message = '', news = [], owner = false, starAt = 0, show = null;
function nextFight() {
  const got = R.nothing(); job = R.nextJob(s, false, got); hear(got); begin();
  const v = got.visits[0]; if (v && !$('#dialog').open) enter(v.id, true); save(); refresh();
}
function begin() { stage.show(job.fight, job.type, Math.floor((job.n - 1) / 10) % 3); phase = 'before'; wait = BEFORE; debt = 0; starAt = 3 + Math.random() * 4; if (job.twist) stage.say(stage.views.get(job.fight.units.find(u => u.side).id), TWISTS[job.twist].name, TWISTS[job.twist].color, 30); }
/* Shops, chests and events: the fights hold still while the party is inside. If nobody is there to choose, it moves on and the place waits. */
function enter(id, passing = false) { const v = s.visits.find(x => x.id === id); if (!v) return; at = { ...v, passing }; done = null; stay = STAY; stage.visit(v.type, v.type === 'event' ? R.eventOf(v).prop : '', s.team); }
function goOn() { at = done = null; if (job) begin(); refresh(); }
document.addEventListener('pointerdown', () => { if (at && !done) stay = STAY; });

function hear(got) { news.push(...got.news); news = news.slice(-4); if (got.joined.length) hero = got.joined.at(-1); }
function run(dt) {
  if (at) { // in real seconds, whatever the speed
    const before = Math.ceil(stay); if (done || at.passing) stay -= dt / speed; if (stay <= 0) return goOn();
    if (Math.ceil(stay) !== before) { const n = $('#stay'); if (n) n.textContent = Math.ceil(stay); } return;
  }
  if (!job) return nextFight();
  if (phase === 'fight') {
    for (debt += dt; debt >= STEP && !job.fight.over; debt -= STEP) step(job.fight);
    stage.take(job.fight.news.splice(0)); if (s.starDue && !stage.sky && (job.fight.t > starAt || job.fight.over)) starFalls(); if (!job.fight.over) return;
    const got = R.finishJob(s, job, R.nothing()); phase = 'after'; wait = AFTER;
    for (const i of got.items) if (i.r >= 2 || i.slot === 'relic') got.news.push({ text: `Found: ${i.name} (${RARITY[i.r].name}).`, kind: i.r >= 3 ? 'rare' : 'good' });
    for (const i of got.items) R.note(s, `${job.kind === 'farm' ? 'Farming' : 'Stage ' + job.n}: ${i.name} (${RARITY[i.r].name}).`);
    hear(got); save(); refresh(); if (got.tickets && !stage.sky) starFalls();
  } else if ((wait -= dt) <= 0) { if (phase === 'after') nextFight(); else phase = 'fight'; }
}
function loop(now) {
  if (wiped) return; requestAnimationFrame(loop); // first, so an error in one frame can never stop the game
  const real = Math.max(0, (now - last) / 1000); last = now; // the first frame can carry a time from just before `last`
  if (real > MISSED) timeAway(real); else { const now2 = Math.min(.1, real), dt = now2 * speed * (stage.sky && stage.sky.t < 1.5 ? .3 / speed : 1); run(dt); stage.draw(dt, now2); walkers(dt); if (show) show.draw(now2); } // the fight slows down to watch a star
  if ((saved += real) > 5) { saved = 0; save(); }
}
function timeAway(seconds, always = false) {
  job = at = done = null; const level = s.level, got = R.away(s, seconds); hear(got); save(); refresh();
  if (!always && seconds < SHOW_AWAY) return;
  const best = [...got.items].sort((a, b) => b.r - a.r || b.lv - a.lv).slice(0, 4), plural = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
  popup(el('h2', {}, 'While you were away'), el('p', {}, `Your party fought for ${clock(got.seconds)}${seconds > R.AWAY_LIMIT ? ', the most it can do without you' : ''}.`),
    el('ul', {}, el('li', {}, got.stages ? `${plural(got.stages, 'new stage')}, up to stage ${s.best}` : `Still at stage ${s.best}`), el('li', {}, `+${num(got.xp)} XP${s.level > level ? `, up to level ${s.level}` : ''}`), el('li', {}, `+${num(got.gold)} gold`), got.tickets ? el('li', {}, `+${plural(got.tickets, 'star')} caught`) : null,
      got.choices ? el('li', { style: 'color:var(--lamp)' }, `${plural(got.choices, 'power-up')} to choose`) : null, got.visits.length ? el('li', { style: 'color:var(--lamp)' }, `${plural(s.visits.length, 'place')} waiting for you to visit`) : null, el('li', {}, got.items.length ? `${plural(got.items.length, 'piece')} of gear${got.broken ? `, and ${got.broken} broken down for you` : ''}. The best:` : got.broken ? `${plural(got.broken, 'piece')} of gear broken down for you` : 'No gear this time.'), best.map(i => el('li', { style: `color:${RARITY[i.r].color}` }, `${i.name} (${RARITY[i.r].name})`))),
    el('button', { class: 'go', on: () => { $('#dialog').close(); refresh(); } }, 'Collect'));
}
function starFalls(extra = 0) { sound.fall(); stage.starfall(() => { const caught = R.catchStar(s); s.tickets += extra; save(); refresh(); starToast(extra + (caught || !extra ? 1 : 0)); }, extra); }
let toastOff = 0;
function starToast(caught = 1) { // the message over the fight
  const t = $('#toast'), n = s.tickets; clearTimeout(toastOff); t.replaceChildren(icon('star'), el('div', {}, el('b', {}, caught > 1 ? `You caught ${caught} stars!` : 'You caught a star!'), el('small', {}, s.bosses ? `It brings a hero, maybe a shiny one. You have ${n}.` : 'Beat the first boss, then it brings a hero.')), s.bosses ? el('button', { class: 'go', on: () => { t.hidden = true; openStar(); } }, 'Open it') : null);
  t.hidden = false; toastOff = setTimeout(() => { t.hidden = true; }, 9000);
}
function popup(...kids) { show = null; const d = $('#dialog'); d.className = ''; d.style.cssText = ''; d.replaceChildren(...kids); if (!d.open) d.showModal(); }
function act(f) { // every click goes through here
  const key = document.activeElement?.dataset?.k, had = s.tickets; message = ''; f(); save(); refresh(); if (s.tickets > had && !stage.sky) starFalls();
  if (key) document.querySelector(`[data-k="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}
const button = (text, f, { k = text, go, off, ...more } = {}) => el('button', { 'data-k': k, class: go ? 'go' : undefined, disabled: !!off, on: () => act(f), ...more }, text);

/* ---- What is on screen ---- */
function refresh() {
  if (show && !show.shown) return; // a star is opening: the page behind it must not give the result away
  for (const h of R.party(s)) if (stage.looks[h.id] !== h.look) warm(h.id, h.look); stage.looks = Object.fromEntries(R.everyone(s).map(h => [h.id, h.look]));
  $('#level').textContent = `Level ${s.level}`; const need = R.xpNeed(s.level); $('#xp').style.width = pct(s.xp / need); $('#xpText').textContent = `${num(s.xp)} / ${num(need)} XP`;
  $('#purse').replaceChildren(...[['Best stage', s.best || 'none'], ['Power-ups', s.powers.length], ['Gold', num(s.gold)], ['Materials', num(s.scrap)], ['Stars', s.tickets]].map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, String(v)))));
  $('#where').hidden = !job && !at; $('#where').textContent = at ? `Stage ${at.n}: ${at.type === 'shop' ? 'the night market' : R.eventOf(at).title}` : !job ? '' : job.kind === 'farm' ? `Farming stage ${job.n}` : `${R.landAt(job.n)}, stage ${job.n}${job.twist ? ': ' + TWISTS[job.twist].name.toLowerCase() : job.type === 'fight' ? '' : ': ' + PLACE[job.type].toLowerCase()}`;
  document.body.classList.toggle('market', at?.type === 'shop'); renderRoad(); renderNow();
  $('#tabs').replaceChildren(...[['heroes', 'Heroes'], ['bag', 'Gear'], ['looks', `Collection${R.everyone(s).some(h => h.looks.some(k => R.canAwaken(h, k))) || [0, 1, 2, 3].some(k => R.fusePlan(s, k)) ? ' •' : ''}`], ['powers', 'Power-ups'], ['log', 'Log']].map(([k, t]) => el('button', { role: 'tab', 'aria-selected': String(tab === k), 'data-k': 'tab-' + k, on: () => { tab = k; if (k === 'bag' && !s.team.includes(hero)) hero = s.team[0]; refresh(); $('#panel').scrollTop = 0; $(`[data-k=tab-${k}]`).focus(); } }, t)));
  const p = $('#panel'), top = p.scrollTop; if (tab === 'bag' && !s.team.includes(hero)) hero = s.team[0]; p.replaceChildren(...{ heroes: heroTab, bag: bagTab, looks: collectionTab, powers: powerTab, log: logTab }[tab]().filter(Boolean)); p.scrollTop = top;
}

let roadKey = '';
function renderRoad() {
  const here = at?.passing ? at.n : job?.kind === 'road' ? job.n : s.stage, from = Math.floor((here - 1) / 10) * 10, land = from / 10 % 3, key = [here, s.best, from, s.team, !!art.tree0.naturalWidth].join(), box = $('#road'); if (key === roadKey) return; roadKey = key;
  const spot = i => (i + .55) / 10.3, old = $('#walk'), walk = old || el('canvas', { id: 'walk', width: 260, height: 130, 'aria-hidden': 'true' });
  const c = $('#land'); c.getContext('2d').drawImage(panorama(land, art), 0, 0, c.width, c.height);
  const g = c.getContext('2d'), x0 = spot(here - from - 1) * c.width, dark = g.createLinearGradient(x0, 0, x0 + c.width * .45, 0); dark.addColorStop(0, 'rgba(14,8,34,0)'); dark.addColorStop(1, 'rgba(14,8,34,.62)'); g.fillStyle = dark; g.fillRect(x0, 0, c.width - x0, c.height);
  $('#stops').replaceChildren(...Array.from({ length: 10 }, (_, i) => { const n = from + i + 1, k = R.placeAt(s, n), t = R.twistAt(s, n), name = `Stage ${n}: ${t ? `${TWISTS[t].name}. ${TWISTS[t].desc}` : PLACE[k]}`;
    return el('li', { class: [k, t && 'twist', n <= s.best && 'been', n === here && 'here'].filter(Boolean).join(' '), style: `left:${spot(i) * 100}%; top:${bend(spot(i)) * 100}%${t ? `; --t:${TWISTS[t].color}` : ''}`, title: name, 'aria-label': name + (n === here ? ', here now' : n <= s.best ? ', done' : '') }, icon(k), el('span', {}, String(n))); }));
  if (!old) box.append(walk); walk.style.left = spot(here - from - 1) * 100 + '%'; walk.style.top = bend(spot(here - from - 1)) * 100 + '%'; moving = 2.2;
}
let moving = 0, steps = 0;
function walkers(dt) { // the little party on the road
  const w = $('#walk'); if (!w) return; moving = Math.max(0, moving - dt); steps += dt; const g = w.getContext('2d'); g.clearRect(0, 0, 260, 130);
  [...s.team].reverse().forEach((id, i, all) => stage.small(g, id, 130 + (i - (all.length - 1) / 2) * 40, 122 - (i % 2) * 8, .44, moving > 0 && !at, steps + i * .2));
}
const portrait = (id, look = s.heroes[id]?.look || 0) => el('img', { class: look ? 'look' + look : undefined, src: face(id, look) || 'data:,', alt: '', style: `--h:color-mix(in srgb, ${CLASSES[id].color} 40%, #1d1440)` });
const fill = (text, id) => text.replaceAll('{hero}', id ? `the ${CLASSES[id].name}` : '').replace(/^./, x => x.toUpperCase());
function cards(c) {
  return el('div', { class: 'cards' }, c.cards.map((k, i) => {
    const h = k.hero && s.heroes[k.hero], p = c.kind === 'power' ? POWERS[k.id] : null, u = k.id === 'mastery' ? { name: 'Hard Training', desc: `The ${CLASSES[k.hero].name} has 8% more attack.` } : UPGRADES[k.id], used = !u?.skill || h.skills.includes(u.skill) || h.ult === u.skill;
    return el('button', { 'data-k': 'card' + i, style: `--c:${p ? TIERS[p.tier].color : CLASSES[k.hero].color}`, on: () => act(() => { if (!R.choose(s, i)) return; const d = $('#dialog'); if (d.open) d.close(); message = `${(p || u).name} is yours${k.hero ? `, ${CLASSES[k.hero].name}` : ''}.`; }) },
      k.hero ? portrait(k.hero) : el('span', { class: 'all' }, 'All'), el('strong', {}, (p || u).name), el('small', {}, p ? fill(p.desc, k.hero) : u.desc), el('em', {}, p ? `${TIERS[p.tier].name}, ${k.hero ? `only the ${CLASSES[k.hero].name}` : 'whole party'}` : used ? CLASSES[k.hero].name : `${CLASSES[k.hero].name}: this skill is not in use now`));
  }));
}
/* The card under the fight: the next choice, or what the party is doing. */
function renderNow() {
  const box = $('#now'); if (at) return placeCard(box); const c = R.topChoice(s), kids = [], wait = s.choices.length; box.classList.toggle('wait', !!c);
  if (message) kids.push(el('p', {}, el('b', {}, message)));
  if (c) {
    const tier = c.kind === 'power' ? TIERS[c.tier] : null;
    kids.push(el('div', { class: 'head' }, el('h2', { style: tier ? `color:${tier.color}` : '' }, tier ? `${tier.name} power-up: choose one to keep` : 'Skill upgrade: choose one'), wait > 1 ? el('small', { class: 'more' }, `${wait - 1} more waiting `, button('Choose all for me', () => { let n = 0; while (!(R.topChoice(s)?.tier >= 3) && R.choose(s, Math.floor(Math.random() * 3))) n++; message = `${n} choices made. Legendary and Mythic ones are left for you.`; }, { k: 'all' })) : null), cards(c));
    if (c.tier >= 3 && !c.shown && !$('#dialog').open) { c.shown = true; popup(el('p', {}, 'A strange light by the road.'), el('h2', {}, `${tier.name} power-up`), el('p', {}, c.tier === 4 ? 'Only 1 power-up in 100 is like this. Choose one. It is yours forever.' : 'Choose one. It is yours forever.'), cards(c)); const d = $('#dialog'); d.className = 'star'; d.style.setProperty('--c', tier.color); }
  } else if (s.farmLeft > 0) kids.push(el('h2', {}, 'Getting stronger'), el('p', {}, `The party farms for ${clock(s.farmLeft)}, then tries again from stage ${s.stage}. Better gear or other skills could turn it around sooner.`), el('div', { class: 'row' }, button('Try again now', () => { R.tryNow(s); job = null; })));
  else kids.push(el('h2', {}, 'On the road'), el('p', {}, `The party goes on by itself. Next boss: stage ${Math.ceil(s.stage / 10) * 10}.`));
  if (s.visits.length) kids.push(el('div', { class: 'row' }, el('b', {}, 'Waiting for you:'), s.visits.map(v => button(`${v.type === 'shop' ? 'Shop' : R.eventOf(v).title} (stage ${v.n})`, () => enter(v.id), { k: 'go' + v.id }))));
  if (s.bless) kids.push(el('p', { class: s.bless.v > 0 ? 'up' : 'down' }, `${s.bless.v > 0 ? 'Blessed' : 'Cursed'}: ${s.bless.v > 0 ? '+' : ''}${pct(s.bless.v)} ${{ atk: 'attack', hp: 'health', haste: 'speed' }[s.bless.k]} for ${s.bless.n} more fights.`));
  if (s.tickets) kids.push(tickets());
  if (news.length) kids.push(el('div', { class: 'news' }, [...news].reverse().map(n => el('p', { class: n.kind }, n.text))));
  box.replaceChildren(...kids.filter(Boolean));
}
const starButton = more => el('button', { class: 'go', 'data-k': 'star', disabled: !s.tickets || !s.bosses, on: openStar, ...more }, `★ Open a star (${s.tickets})`);
const chances = () => `Looks: ${TIERS.map((t, i) => `${t.name} ${pct(R.LOOK_ODDS[i])}`).join(', ')}. At the latest, every ${R.PATIENCE}th star is Epic or better.`;
function tickets() { return s.bosses ? el('div', { class: 'row' }, starButton(), el('small', {}, `${R.missing(s).length ? 'Brings a new hero.' : 'Someone you know comes back, in a new look or as a spare copy.'} ${chances()}`)) : el('p', {}, `You have ${s.tickets} star${s.tickets > 1 ? 's' : ''}. They can be opened once the first boss has fallen.`); }
function openStar() { const g = R.recruit(s); if (!g) return; $('#toast').hidden = true; if (g.fresh) { hero = g.id; tab = 'heroes'; } save(); reveal(g); }
function reveal(g, demo = false) { // the show first, then what it means
  const canvas = el('canvas', { class: 'show', role: 'img', 'aria-label': 'A star opens' }), box = el('div', { class: 'found' }, el('small', {}, 'Click to skip')), d = $('#dialog'), c = CLASSES[g.id], look = LOOKS[g.id][g.look - 1];
  popup(canvas, box); d.className = 'summon'; warm(g.id, g.look);
  const mine = show = new Reveal(canvas, g, Object.keys(CLASSES), () => {
    if (show !== mine) return; refresh(); const bonus = R.LOOK_BONUS[g.look];
    box.replaceChildren(el('h2', {}, look ? look.name : `The ${c.name}`), look ? el('p', {}, look.desc) : null, el('p', {}, demo ? 'This was only a preview. Nothing was won or lost.' : [g.fused ? 'The fusion worked.' : '', g.fresh ? `New hero: ${c.roles.map(r => ROLES[r].name).join(' or ')}. ${g.benched ? 'Waits on the bench. Swap anyone in on the Heroes page.' : 'Fights with you from now on.'}` : '', g.newLook ? `New look: ${bonus ? `at least ${pct(bonus)} more health and attack than the normal one.` : ''}` : '', g.rank ? `Rank ${g.rank} of ${R.MAX_STARS}: a little stronger.` : '', g.spare ? `A spare copy: you have ${g.spare} of this look now. Use them on the Collection page to awaken or fuse.` : '', g.behind ? `${g.behind} skill upgrades are waiting, to catch up.` : ''].filter(Boolean).join(' ')),
      el('div', { class: 'row' }, !demo && !g.fused && s.tickets ? starButton() : null, el('button', { class: !demo && !g.fused && s.tickets ? undefined : 'go', on: () => d.close() }, 'Continue')));
    box.querySelector('button').focus();
  }, k => { d.dataset.level = k; d.style.setProperty('--c', k ? TIERS[k].color : '#7d7396'); });
  canvas.onclick = box.onclick = () => mine.skip();
}
$('#dialog').addEventListener('cancel', e => { if (show && !show.shown) { e.preventDefault(); show.skip(); } });
$('#dialog').addEventListener('close', () => { show = null; refresh(); });
function placeCard(box) {
  const v = s.visits.find(x => x.id === at.id), kids = [], more = (text, f = goOn) => el('button', { class: 'go', 'data-k': 'on', on: f }, text); box.classList.add('wait');
  if (done) kids.push(el('h2', {}, done.text), done.won.length ? el('p', { class: 'won' }, `You got: ${done.won.join(', ')}.`) : null, el('div', { class: 'loot' }, done.items.map(i => tile(i))), el('div', { class: 'row' }, more('Go on')));
  else if (!v) return goOn();
  else if (v.type === 'shop') kids.push(el('div', { class: 'head' }, el('h2', {}, 'The night market'), el('small', {}, `You have ${num(s.gold)} gold.`), el('span', { class: 'more row' }, at.passing ? wait45() : null, button('Come back later', goOn, { k: 'later' }), button('Done here', () => { R.leaveAt(s, v.id); goOn(); }, { go: true }))),
    el('div', { class: 'shelf' }, v.stock.map((o, i) => { const g = o.item, name = g ? g.name : { ticket: 'A caught star', tonic: 'Battle tonic', star: 'A bottled wish' }[o.kind], about = g ? [`${RARITY[g.r].name} ${kindName(g)}, level ${g.lv}. ${family(g)}`, g.perk ? PERKS[g.perk].desc : Object.entries(R.itemStats(g)).map(([k, x]) => stat(k, x)).join(', ')] : [{ ticket: 'Brings a hero, maybe a shiny one', tonic: '25% more attack for 30 fights', star: 'A Rare power-up or better' }[o.kind]];
      return el('button', { 'data-k': 'buy' + i, disabled: o.sold || s.gold < o.price, style: `--r:${g ? RARITY[g.r].color : o.kind === 'star' ? '#ff5fa2' : '#ffd23f'}`, on: () => act(() => { if (R.buyAt(s, v.id, i)) message = `Bought: ${name}.`; }) }, g ? tile(g, { still: true }) : el('span', { class: 'tile', style: `--r:${o.kind === 'star' ? '#ff5fa2' : '#ffd23f'}` }, icon({ star: 'overflow', ticket: 'star' }[o.kind] || o.kind)), el('strong', {}, name), about.map(a => el('small', {}, a)), g && gainFor(g) ? el('em', { class: 'up' }, `Better for: ${gainFor(g)}`) : null, el('b', { class: 'price' }, o.sold ? 'Sold' : `${num(o.price)} gold`)); })));
  else { const e = R.eventOf(v); kids.push(el('div', { class: 'head' }, el('h2', {}, e.title), el('span', { class: 'more row' }, at.passing ? wait45() : null, button('Come back later', goOn, { k: 'later' }))), el('p', {}, e.text), el('div', { class: 'options' }, e.choices.map((c, i) => el('button', { 'data-k': 'opt' + i, disabled: !R.canPick(s, v, c), on: () => act(() => { const r = R.pickAt(s, v.id, i); if (!r) return; done = r; stay = AFTER_PICK; stage.cheer(); }) }, el('strong', {}, c.label), el('small', {}, c.hint), c.cost ? el('b', { class: 'price' }, `${num(R.costAt(v, c))} gold`) : null)))); }
  if (message) kids.push(el('p', {}, el('b', {}, message))); box.replaceChildren(...kids.filter(Boolean));
}
const wait45 = () => el('small', {}, 'The party moves on in ', el('b', { id: 'stay' }, String(Math.ceil(stay))), ' s. This place will wait.');
function powerTab() {
  const groups = new Map(); for (const p of s.powers) { const k = p.id + (p.hero || ''), g = groups.get(k); if (g) g.n++; else groups.set(k, { ...p, n: 1 }); }
  const list = [...groups.values()].sort((a, b) => POWERS[b.id].tier - POWERS[a.id].tier);
  return [el('p', {}, 'Power-ups last forever. One comes about every four hours of fighting, and every new boss brings one.'), el('small', {}, `Chances: ${TIERS.map(t => `${t.name} ${pct(t.chance)}`).join(', ')}.`),
    el('div', { class: 'list' }, list.length ? list.map(p => { const d = POWERS[p.id], t = TIERS[d.tier]; return el('div', { class: `power ${d.tier >= 3 ? 'big' : ''}`, style: `--c:${t.color}` }, p.hero ? portrait(p.hero) : el('span', { class: 'all' }, 'All'), el('div', {}, el('b', {}, d.name + (p.n > 1 ? ` ×${p.n}` : '')), ' ', el('small', {}, `${t.name}${d.tier >= 3 ? `, found at stage ${p.at}` : ''}`)), el('p', {}, fill(d.desc, p.hero))); }) : el('p', {}, 'None yet. Your first one comes at stage 4.'))];
}

const stat = (k, v) => `${STAT_NAMES[k]} +${k === 'atk' || k === 'hp' || k === 'def' ? Math.round(v) : pct(v)}`;
const family = i => i.kind ? `${KINDS[i.kind].name}: ${KINDS[i.kind].who.map(k => CLASSES[k].name).join(', ')}` : 'Fits everyone';
const kindName = i => `${i.type || SLOTS[i.slot].name}`.toLowerCase();
const worth = (i, h) => R.score(i, h.role) - (h.gear[i.slot] ? R.score(h.gear[i.slot], h.role) : 0);
const gainFor = i => R.party(s).filter(h => R.canWear(h.id, i) && worth(i, h) > .5).map(h => CLASSES[h.id].name).join(', ');
const iconOf = i => i.slot === 'relic' && GEAR[i.perk] ? i.perk : i.type ? i.type.toLowerCase() : i.slot;
function tile(i, { on, pressed, still, k } = {}) { // one piece of gear as a picture; dim if the chosen hero can't wear it
  const no = !still && !R.canWear(hero, i) ? ' no' : '';
  const name = `${i.name}${i.up ? ' +' + i.up : ''}, ${RARITY[i.r].name}, level ${i.lv}`, inside = [icon(iconOf(i)), el('span', { class: 'lv' }, String(i.lv)), i.up ? el('span', { class: 'plus' }, '+' + i.up) : null, i.lock ? el('span', { class: 'lock', 'aria-label': 'locked' }, '🔒') : null, !still && s.heroes[hero] && s.bag.includes(i) && R.canWear(hero, i) && worth(i, s.heroes[hero]) > .5 ? el('span', { class: 'better', 'aria-label': 'better' }, '▲') : null];
  return on ? el('button', { class: `tile r${i.r}${no}`, 'aria-pressed': String(!!pressed), 'aria-label': name, title: name, 'data-k': k, style: `--r:${RARITY[i.r].color}`, on }, inside) : el('span', { class: `tile r${i.r}`, title: name, style: `--r:${RARITY[i.r].color}` }, inside);
}
const wearBest = () => button('Wear the best gear', () => { const n = R.wearBest(s); chosen = 0; message = n ? `Changed ${n} piece${n > 1 ? 's' : ''} of gear.` : 'Everyone already wears the best gear you have.'; });
function details(i) { // the chosen piece, next to what the hero wears now
  const wearers = R.party(s).filter(x => R.canWear(x.id, i)), h = R.canWear(hero, i) ? s.heroes[hero] : wearers[0] || R.everyone(s).find(x => R.canWear(x.id, i)) || s.heroes[hero], fits = R.canWear(h.id, i), mine = fits && h.gear[i.slot], worn = R.everyone(s).find(x => x.gear[i.slot] === i), a = R.itemStats(i), b = mine && mine !== i ? R.itemStats(mine) : {}, c = R.upgradeCost(i), big = k => k === 'atk' || k === 'hp' || k === 'def', keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  return el('div', { class: 'details', style: `--r:${RARITY[i.r].color}` }, tile(i, { still: true }), el('div', {}, el('h3', {}, `${i.name}${i.up ? ' +' + i.up : ''}`), el('small', {}, `${RARITY[i.r].name} ${kindName(i)}, level ${i.lv}. ${family(i)}${worn ? `. Worn by the ${CLASSES[worn.id].name}` : ''}`)),
    i.perk ? el('p', { class: 'perk' }, PERKS[i.perk].desc) : null,
    el('dl', {}, keys.map(k => { const d = (a[k] || 0) - (b[k] || 0), f = x => big(k) ? num(x) : pct(x), flat = Math.abs(d) < (big(k) ? .5 : .005); return el('div', {}, el('dt', {}, STAT_NAMES[k] + (k.endsWith('P') ? ' %' : '')), el('dd', {}, f(a[k] || 0), worn === h || flat ? null : el('span', { class: d > 0 ? 'up' : 'down' }, ` ${d > 0 ? '+' : '−'}${f(Math.abs(d))}`))); })),
    worn === h ? null : el('small', { class: 'than' }, !fits ? 'None of your heroes can wear this yet.' : mine ? `Compared with the ${CLASSES[h.id].name}'s ${mine.name}${mine.perk && mine.perk !== i.perk ? `, which has: ${PERKS[mine.perk].desc}` : ''}` : `The ${CLASSES[h.id].name} wears nothing here yet.`),
    el('div', { class: 'row' }, worn ? button('Take off', () => R.takeOff(s, worn.id, i.slot), { k: 'off', off: s.bag.length >= R.BAG }) : fits ? button(`Give to the ${CLASSES[h.id].name}`, () => R.equip(s, h.id, i.id), { k: 'wear', go: true }) : null,
      i.up >= R.MAX_UPGRADE ? el('small', {}, 'Fully upgraded') : button(`Upgrade: ${c} materials`, () => R.upgrade(s, i.id), { k: 'up', off: s.scrap < c }), worn ? null : button(i.lock ? 'Unlock' : 'Lock', () => { i.lock = !i.lock; }, { k: 'lock', title: 'A locked piece is never broken down by itself' }), worn || i.lock ? null : button(`Break down: +${R.scrapValue(i)}`, () => { R.breakDown(s, i.id); chosen = 0; }, { k: 'break' })));
}
function bagTab() {
  const h = s.heroes[hero], list = s.bag.filter(i => slot === 'all' || i.slot === slot).sort((a, b) => R.canWear(hero, b) - R.canWear(hero, a) || b.r - a.r || R.score(b, h.role) - R.score(a, h.role)), pickedItem = R.findItem(s, chosen), choose = i => () => act(() => { chosen = chosen === i.id ? 0 : i.id; }), gone = R.toBreak(s, s.autoBreak).length;
  return [el('div', { class: 'faces' }, R.party(s).map(x => el('button', { 'aria-pressed': String(x.id === hero), 'data-k': 'f' + x.id, on: () => act(() => { hero = x.id; }) }, portrait(x.id), CLASSES[x.id].name))),
    el('div', { class: 'doll', style: `--h:${CLASSES[hero].color}` }, portrait(hero), el('div', { class: 'worn' }, Object.entries(SLOTS).map(([k, d]) => { const i = h.gear[k]; return el('div', {}, i ? tile(i, { on: choose(i), pressed: chosen === i.id, k: 'w' + k }) : el('span', { class: 'tile none', title: `No ${d.name.toLowerCase()}` }, icon(k)), el('small', {}, d.name)); }))),
    el('div', { class: 'row' }, wearBest(), button('Upgrade everything worn', () => { const n = R.upgradeWorn(s); message = n ? `${n} upgrades done.` : 'Not enough materials.'; }), button(`Mystery box: ${num(R.boxPrice(s))} gold`, () => { const i = R.openBox(s); if (i) { if (!i.gone) chosen = i.id; slot = 'all'; message = `Mystery box: ${i.name} (${RARITY[i.r].name}).`; } }, { k: 'box', off: s.gold < R.boxPrice(s), title: 'Always Rare or better' })),
    pickedItem ? details(pickedItem) : null,
    el('div', { class: 'row filters' }, [['all', 'All'], ...Object.entries(SLOTS).map(([k, d]) => [k, d.name])].map(([k, t]) => el('button', { 'aria-pressed': String(slot === k), 'aria-label': t, title: t, 'data-k': 'flt' + k, on: () => act(() => { slot = k; }) }, k === 'all' ? 'All' : icon(k))), el('small', {}, `${s.bag.length} of ${R.BAG}. ▲ is better for the ${CLASSES[hero].name}, dim ones don't fit. ${KINDS[R.kindOf(hero)].name} gear: ${KINDS[R.kindOf(hero)].who.map(k => CLASSES[k].name).join(', ')}.`)),
    el('div', { class: 'grid' }, list.map(i => tile(i, { on: choose(i), pressed: chosen === i.id, k: 'i' + i.id })), Array.from({ length: Math.max(0, (slot === 'all' ? 24 : 8) - list.length) }, () => el('span', { class: 'tile free' }))),
    el('div', { class: 'auto' }, el('h3', {}, 'Break down by itself'), el('div', { class: 'row' }, RARITY.map((r, n) => button(r.name, () => { const got = R.setAuto(s, n, !s.autoBreak[n]), kept = s.autoBreak[n] ? s.bag.filter(i => i.r === n && !i.lock).length : 0; message = [got ? `Broken down for ${got} materials.` : '', kept ? `Kept ${kept} ${r.name} piece${kept > 1 ? 's' : ''} that would be better than what someone wears. Press "Wear the best gear" first, then "Break down".` : ''].filter(Boolean).join(' '); }, { k: 'auto' + n, 'aria-pressed': String(s.autoBreak[n]), style: `--r:${r.color}` }))),
      el('label', {}, (() => { const b = el('input', { type: 'checkbox', 'data-k': 'keep' }); b.checked = s.keepBetter; b.onchange = () => act(() => { s.keepBetter = b.checked; }); return b; })(), ' Keep pieces that are better than what someone wears'),
      el('small', {}, `Gear of the rarities you light up turns into materials as soon as you find it. Locked pieces (🔒) are always safe.`), gone ? button(`Break down ${gone} now`, () => { message = `Broken down for ${R.breakMany(s, s.autoBreak)} materials.`; }, { k: 'now' }) : null)];
}
const pips = n => n ? el('span', { class: 'pips', title: `Awakened: step ${n} of 3` }, '◆'.repeat(n)) : null;
let chosenLook = null, fusing = -1;
function collectionTab() {
  const all = R.everyone(s), total = Object.keys(LOOKS).length * 4, nameOf = (id, k) => k ? LOOKS[id][k - 1].name : `${CLASSES[id].name}`;
  if (fusing >= 0 && !R.fusePlan(s, fusing)) fusing = -1; if (!chosenLook || !s.heroes[chosenLook.id]?.looks.includes(chosenLook.look)) chosenLook = { id: s.team[0], look: s.heroes[s.team[0]].look };
  const plan = R.fusePlan(s, fusing), { id, look } = chosenLook, h = s.heroes[id], t = TRAITS[id], step = h.awake[look], cost = R.AWAKE_COST[step];
  const steps = [`${t.name}: ${t.desc.replace('{n}', `${Math.round(t.v * R.AWAKE_TRAIT[look] * 1000) / 10}%`)}`, 'A third normal skill.', `Ultimates are ${pct(R.AWAKE_ULT[look])} stronger: ${CLASSES[id].ults.map(u => AWAKENED[u]).join(' and ')}.`];
  return [el('div', { class: 'score' }, el('div', {}, el('small', {}, 'Collection score'), el('b', {}, num(R.collection(s)))), el('div', {}, el('small', {}, 'Shiny looks'), el('b', {}, `${R.looksFound(s)} / ${total}`)), el('div', {}, el('small', {}, 'Awakened steps'), el('b', {}, String(all.reduce((n, x) => n + x.awake.reduce((a, b) => a + b), 0))))),
    el('div', { class: 'fusion' }, el('div', { class: 'head' }, el('h3', {}, 'Fusion'), el('small', {}, `${R.FUSE} spares of one rarity, of any heroes, become one copy of the next rarity. You choose the hero.`)),
      el('div', { class: 'fuses' }, [0, 1, 2, 3].map(k => el('button', { 'data-k': 'fuse' + k, 'aria-pressed': String(fusing === k), disabled: !R.fusePlan(s, k), style: `--c:${TIERS[k].color}; --d:${TIERS[k + 1].color}`, on: () => act(() => { fusing = fusing === k ? -1 : k; }) }, el('b', {}, `${R.spares(s, k)} / ${R.FUSE}`), el('small', {}, el('span', {}, TIERS[k].name), ' to ', el('em', {}, TIERS[k + 1].name))))),
      plan ? [el('p', {}, el('b', {}, `Who should get the ${TIERS[fusing + 1].name} copy?`), ` This uses ${Object.entries(plan).map(([x, n]) => `${n} ${CLASSES[x].name}`).join(', ')}.`), el('div', { class: 'whos' }, all.map(x => el('button', { 'data-k': 'to' + x.id, title: x.looks.includes(fusing + 1) ? 'Owned already: gives a spare' : 'A new look', on: () => { const g = R.fuse(s, fusing, x.id); if (!g) return; fusing = -1; chosenLook = { id: g.id, look: g.look }; save(); reveal(g); } }, portrait(x.id, x.looks.includes(fusing + 1) ? fusing + 1 : 0), el('small', {}, CLASSES[x.id].name), x.looks.includes(fusing + 1) ? null : el('small', { class: 'up' }, 'New look'))))] : null),
    el('div', { class: 'awaken', style: `--c:${TIERS[look].color}` }, portrait(id, look), el('div', {}, el('h3', {}, nameOf(id, look)), el('small', {}, `${TIERS[look].name}. ${h.spare[look]} spare ${h.spare[look] === 1 ? 'copy' : 'copies'}.`)),
      el('ol', {}, steps.map((x, i) => el('li', { class: i < step ? 'done' : i === step ? 'next' : '' }, el('span', {}, '◆'), el('div', {}, x, i < step ? null : el('small', {}, ` Needs ${R.AWAKE_COST[i]} spare${R.AWAKE_COST[i] > 1 ? 's' : ''}.`))))),
      step < 3 ? button(`Awaken: ${cost} spare${cost > 1 ? 's' : ''}`, () => { if (R.awaken(s, id, look)) { message = `${nameOf(id, look)} awakened: ${steps[step]}`; sound.fanfare(Math.min(4, 1 + step)); } }, { k: 'awaken', go: true, off: !R.canAwaken(h, look) }) : el('b', { class: 'up' }, 'Fully awakened')),
    el('small', {}, 'Bonuses always count, whatever look is worn. When several looks are awakened, the rarest one counts.'),
    all.map(x => el('div', { class: 'shelfrow' }, el('b', {}, CLASSES[x.id].name), el('div', { class: 'looks' }, TIERS.map((q, k) => { const own = x.looks.includes(k), on = id === x.id && look === k; return el('button', { 'data-k': `c${x.id}${k}`, 'aria-pressed': String(on), 'aria-label': own ? `${nameOf(x.id, k)}, ${q.name}, ${x.spare[k]} spare` : `${q.name} ${CLASSES[x.id].name}, not found yet`, disabled: !own, class: own && R.canAwaken(x, k) ? 'ready' : undefined, style: `--c:${q.color}`, on: () => act(() => { chosenLook = { id: x.id, look: k }; }) }, own ? portrait(x.id, k) : el('span', { class: 'secret' }, '?'), x.spare[k] ? el('span', { class: 'extra' }, `+${x.spare[k]}`) : null, own ? pips(x.awake[k]) : null); })))),
    R.missing(s).length ? el('small', {}, `Still out there: ${R.missing(s).map(k => CLASSES[k].name).join(', ')}.`) : null].flat();
}
function heroTab() {
  const h = s.heroes[hero], c = CLASSES[hero], t = R.heroStats(s, hero), inTeam = s.team.includes(hero), full = s.team.length >= R.places(s);
  const card = (x, more = {}) => el('button', { class: x.look >= 3 ? 'framed f' + x.look : undefined, 'aria-pressed': String(x.id === hero), 'data-k': 'h' + x.id, on: () => act(() => { hero = x.id; }), ...more }, portrait(x.id), el('span', { class: 'who' }, CLASSES[x.id].name), pips(Math.max(...x.awake)), el('small', {}, ROLES[x.role].name + (x.stars ? `, rank ${x.stars}` : '')), R.powersOf(s, x.id).some(k => POWERS[k].tier >= 3) ? el('small', { style: 'color:#ffb347' }, 'Legend') : null);
  const team = el('div', { class: 'team' }, R.party(s).map(x => card(x))); const soon = [!s.heroes.wizard && 'Joins at stage 3', !s.heroes.mystic && 'Joins at stage 6'].filter(Boolean); while (team.children.length < 4) team.append(el('div', { class: 'empty' }, team.children.length >= R.places(s) ? 'Opens after the first boss' : soon.shift() || 'Free place'));
  const lock = n => n === 'boss' ? 'After the first boss' : `At level ${n}`, roles = R.party(s).map(x => x.role), tip = !roles.includes('tank') ? 'Nobody in your party is a tank, so enemies will hit everyone.' : !roles.includes('healer') ? 'Nobody in your party is a healer.' : '';
  const skills = (ids, n, have, set) => el('div', { class: 'list' }, ids.map((id, i) => { const ok = have.includes(id), ups = h.ups.filter(u => UPGRADES[u].skill === id); return el('button', { class: 'skill', 'aria-pressed': String(set.on(id)), 'data-k': id, disabled: !ok, on: () => act(() => set.to(id)) }, SKILLS[id].name + (ok ? '' : ` (${lock(n[i])})`), el('small', {}, SKILLS[id].desc), ups.map(u => el('small', { style: 'color:var(--lamp)' }, `${UPGRADES[u].name}: ${UPGRADES[u].desc}`)), AWAKENED[id] && R.awakeLook(h, 3) >= 0 ? el('small', { style: `color:${TIERS[R.awakeLook(h, 3)].color}` }, `Awakened: ${AWAKENED[id]}, ${pct(R.AWAKE_ULT[R.awakeLook(h, 3)])} stronger`) : null); }));
  return [el('div', { class: 'head' }, el('h2', {}, 'Your party'), el('small', {}, tip)), team,
    el('div', { class: 'head' }, el('h3', {}, 'On the bench'), s.tickets && s.bosses ? el('span', { class: 'more' }, starButton()) : null),
    R.bench(s).length ? el('div', { class: 'team bench' }, R.bench(s).map(x => card(x))) : el('small', {}, R.missing(s).length ? `${R.missing(s).length} heroes are still out there. Stars bring them in: ${R.missing(s).map(k => CLASSES[k].name).join(', ')}.` : 'Everyone is in the party.'),
    inTeam ? null : el('div', { class: 'swap' }, el('b', {}, full ? `Who makes room for the ${c.name}?` : `The ${c.name} can join right away.`), el('div', { class: 'row' }, full ? R.party(s).map(x => el('button', { 'data-k': 'sw' + x.id, on: () => act(() => { R.swap(s, hero, x.id); message = `The ${c.name} takes the place of the ${CLASSES[x.id].name} from the next fight.`; }) }, `${CLASSES[x.id].name} (${ROLES[x.role].name})`)) : button('Join the party', () => R.swap(s, hero), { go: true })), el('small', {}, 'Gear moves over to any empty slot.')),
    el('div', { class: 'row' }, el('h2', {}, c.name), c.roles.map(r => button(ROLES[r].name, () => R.setRole(s, hero, r), { k: 'r' + r, 'aria-pressed': String(h.role === r) })), el('small', {}, ROLES[h.role].desc)),
    el('dl', { class: 'stats' }, [['Health', num(t.hp)], ['Attack', num(t.atk)], ['Defence', num(t.def)], ['Speed', (t.haste < 0 ? '' : '+') + pct(t.haste)], ['Critical', pct(t.crit)], ['Dodge', pct(t.dodge)], ['Healing', pct(t.heal)], ['Rank', `${h.stars} / ${R.MAX_STARS}`]].map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v)))),
    el('div', { class: 'head' }, el('h3', {}, 'Looks'), el('small', {}, `${R.looksFound(s)} of ${Object.keys(LOOKS).length * 4} shiny looks found. The rarest one you own always counts: +${pct(R.LOOK_BONUS[Math.max(...h.looks)])} health and attack.`)),
    el('div', { class: 'looks' }, TIERS.map((t, i) => { const own = h.looks.includes(i), name = i ? LOOKS[hero][i - 1].name : `${c.name}`; return el('button', { 'data-k': 'look' + i, 'aria-pressed': String(h.look === i), disabled: !own, style: `--c:${t.color}`, title: own ? name : `${t.name} look, not found yet`, on: () => act(() => R.setLook(s, hero, i)) }, own ? portrait(hero, i) : el('span', { class: 'secret' }, '?'), el('small', {}, own ? name : t.name)); })),
    el('h3', {}, `Skills: ${R.slots(h) === 3 ? 'three' : 'two'} at a time`), skills(c.skills, SKILL_AT, R.known(s, hero), { on: id => h.skills.includes(id), to: id => R.setSkill(s, hero, id) }),
    el('h3', {}, 'Ultimate: one at a time'), skills(c.ults, ULT_AT, R.knownUlts(s, hero), { on: id => h.ult === id, to: id => R.setUlt(s, hero, id) }), el('small', {}, 'Changes count from the next fight.')];
}
function logTab() { return [el('div', { class: 'log' }, [...s.log].reverse().map(l => el('p', { class: l.kind }, l.text)), s.log.length ? null : el('p', {}, 'Nothing has happened yet.'))]; }

/* ---- Test tools ---- */
function speeds() { $('#speeds').replaceChildren(...[1, 2, 4, 8].map(n => el('button', { 'aria-pressed': String(speed === n), on: () => { speed = n; speeds(); } }, `${n}×`))); }
$('#skip1').onclick = () => timeAway(3600, true); $('#skip12').onclick = () => timeAway(12 * 3600, true);
$('#ticket').onclick = () => { s.starDue = true; starAt = 0; if (phase !== 'fight' || at) starFalls(); };
$('#five').onclick = () => { if (!stage.sky) starFalls(5); };
$('#previews').append(...TIERS.map((t, i) => el('button', { style: `color:${t.color}`, on: () => { const all = Object.keys(CLASSES); reveal({ id: all[Math.floor(Math.random() * all.length)], look: i }, true); } }, t.name)));
const soundLabel = () => { $('#sound').textContent = sound.isOn() ? 'Sound on' : 'Sound off'; $('#sound').setAttribute('aria-pressed', sound.isOn()); }; $('#sound').onclick = () => { sound.setOn(!sound.isOn()); soundLabel(); }; soundLabel(); $('#place').onclick = () => act(() => { const kinds = ['event', 'event', 'shop', 'chest']; R.testVisit(s, kinds[Math.floor(Math.random() * 4)]); enter(s.visits.at(-1).id); });
$('#power').onclick = () => act(() => R.givePower(s)); $('#mythic').onclick = () => act(() => R.givePower(s, undefined, 0, 4));
$('#tools').hidden = !new URLSearchParams(location.search).has('test'); // idle.html?test shows the test tools
$('#wipe').onclick = () => popup(el('h2', {}, 'Start over?'), el('p', {}, 'This deletes all your progress in the Idle RPG. It cannot be undone.'), el('div', { class: 'row' }, el('button', { on: () => $('#dialog').close() }, 'Keep playing'), el('button', { class: 'danger', on: async () => { wiped = true; try { await cloud.reset(); location.reload(); } catch (e) { wiped = false; requestAnimationFrame(loop); popup(el('h2', {}, 'That did not work'), el('p', {}, e.message), el('button', { on: () => $('#dialog').close() }, 'Keep playing')); } } }, 'Delete and start over')));

/* ---- Start ---- one tab at a time, or two tabs would overwrite each other's save */
function start() {
  owner = true; speeds(); stage.fit(); new ResizeObserver(() => { stage.fit(); stage.draw(0); }).observe($('#stage'));
  addEventListener('pagehide', leave); document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); }); const gone = (Date.now() - s.seen) / 1000;
  if (gone > MISSED) timeAway(gone); else refresh(); loaded.then(() => { roadKey = ''; refresh(); }); last = performance.now(); requestAnimationFrame(loop);
}
const WHERE = { saved: 'saved', waiting: 'not saved yet, trying again', out: 'logged out: log in again to keep your progress' };
function showWho(state = 'saved') { const u = cloud.player(); $('#who').textContent = u ? `${u.name}: ${WHERE[state]}` : 'Guest: saved in this browser'; $('#who').classList.toggle('bad', state !== 'saved'); }
cloud.listen(showWho, () => { // someone opened the same account on another device or tab
  wiped = true; popup(el('h2', {}, 'Playing somewhere else'), el('p', {}, 'Your party is now open on another device or tab, so this one has stopped. Nothing is lost.'), el('div', { class: 'row' }, el('button', { class: 'go', on: () => location.reload() }, 'Play here instead'), el('button', { on: () => { location.href = 'index.html'; } }, 'Back to the menu')));
  $('#dialog').oncancel = e => e.preventDefault();
});
showWho();
if (navigator.locks) navigator.locks.request(cloud.lockName(), { ifAvailable: true }, lock => { if (!lock) { popup(el('h2', {}, 'Already open'), el('p', {}, 'The game is running in another tab. Close that one, then reload this page.')); return; } start(); return new Promise(() => {}); }); else start();
window.GAME = { get s() { return s; }, get job() { return job; }, R, run, stage, refresh, act, timeAway, enter, goOn, walkers, get at() { return at; }, set speed(n) { speed = n; } }; // for tests

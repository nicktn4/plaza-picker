/* Everything between fights: the save, the road, farming, loot, gear, and the choices that pile up for the player.
   Pure rules: every function takes the state and changes it. No drawing and no clock, so this can move to a server.
   The road plays itself. The player only chooses gear, skills, skill upgrades, power-ups, roles, looks and when to use stars.
   Stars recruit heroes. In the code they are still called tickets, because saves use that name; a hero's own `stars` are shown as ranks. */
import { CLASSES, SKILLS, STARTERS, ROLES, DODGE_TANK, SKILL_AT, ULT_AT, GROUPS, ELITES, BOSSES, LANDS, RARITY, SLOTS, KINDS, AFFIXES, PERKS, EVENTS, CHESTS, TWISTS } from './data.js';
import { POWERS, TIERS } from './powers.js';
import { UPGRADES as FIRST } from './upgrades.js';
import { UPGRADES2 } from './upgrades2.js';
import { TRAITS, AWAKENED } from './awaken.js';
import { random, pick, weighted, startFight, runFight, monsterUnit } from './fight.js';

export const UPGRADES = { ...FIRST, ...UPGRADES2 };
export const AWAY_LIMIT = 12 * 3600, BAG = 60, VISITS = 10, MAX_STARS = 5, MAX_UPGRADE = 10;
export const WALK = 4;                          // seconds between two fights
const HERO_GROW = .1, STAR = .05, GEAR_GROW = .13, UPGRADE = .08, MASTERY = .08;
const DROP = { road: .3, farm: .03 }, FARM_GOLD = .1;
const TICKET = { elite: .12, boss: .5 };
const STAR_LUCK = 1.745e-5;                     // a star falls in about one fight in 300 (3 hours), and the chance grows with every fight without one
const FALL_BACK = 3, FARM_FOR = 600, FARM_MOST = 3600; // after a loss: stages back, and seconds of farming for each loss in a row
const SKILL_EVERY = 2;                          // levels between skill upgrades
/* Power-up events: the chance grows with every fight since the last one. On average one comes every 300 fights, about 3 hours,
   and hardly ever later than 700. There is also one at FIRST_POWER and one for each new boss. */
const POWER_LUCK = 7.76e-06, FIRST_POWER = 4;

/* ---- The save ---- */
export function newState(seed, now = 0) {
  const s = { v: 5, starDue: false, sinceStar: 0, dull: 0, rng: seed | 0, road: seed ^ 0x5bd1e995, started: now, seen: now, xp: 0, level: 1, gold: 30, scrap: 0, tickets: 0, recruits: 0,
    stage: 1, best: 0, bosses: 0, losses: 0, farmLeft: 0, farm: null, sincePower: 0, nextId: 1, skillsGiven: 0, autoBreak: [false, false, false, false], keepBetter: true, bless: null,
    heroes: {}, team: [], bag: [], visits: [], choices: [], powers: [], log: [], stats: { fights: 0, losses: 0, powers: 0 } };
  join(s, 'knight'); return s;
}
export function note(s, text, kind = '') { s.log.push({ text, kind }); if (s.log.length > 80) s.log.shift(); }
export function migrate(s) { // brings a save from an older version up to date; null if it cannot
  if (s?.v === 2) fromTwo(s); if (s?.v === 3) { Object.assign(s, { v: 4, starDue: false, sinceStar: 0, dull: 0 }); for (const h of Object.values(s.heroes)) Object.assign(h, { look: 0, looks: [0] }); sortGear(s); }
  if (s?.v === 4) { s.v = 5; for (const h of Object.values(s.heroes)) Object.assign(h, { spare: [Math.max(0, h.stars - h.looks.length + 1), 0, 0, 0, 0], awake: [0, 0, 0, 0, 0] }); } // copies that only gave a rank come back as spares
  return s?.v === 5 ? s : null;
}
function sortGear(s) { // gear from before there were families: worn pieces fit whoever wears them, the rest is spread out
  const fit = (i, kind) => { if (!KINDS.heavy[i.slot]) return; const types = KINDS[kind][i.slot].types, type = types[i.id % types.length]; i.name = i.name.replace(SLOTS[i.slot].name, type); Object.assign(i, { kind, type }); };
  for (const h of Object.values(s.heroes)) for (const i of Object.values(h.gear)) fit(i, kindOf(h.id));
  const kinds = s.team.map(kindOf); for (const i of [...s.bag, ...s.visits.flatMap(v => (v.stock || []).map(o => o.item).filter(Boolean))]) fit(i, kinds[i.id % kinds.length]);
}
export const kindOf = id => Object.keys(KINDS).find(k => KINDS[k].who.includes(id));
export const canWear = (id, i) => !i.kind || i.kind === kindOf(id);
function fromTwo(s) {
  Object.assign(s, { v: 3, team: Object.keys(s.heroes).slice(0, 4), visits: [], bless: null, autoBreak: [!!s.dropCommons, false, false, false], keepBetter: true }); delete s.dropCommons;
  const back = Object.values(s.heroes).reduce((n, h) => n + h.stars, 0); s.tickets += back; // there was only one class to recruit then
  if (back) note(s, `You got ${back} star${back > 1 ? 's' : ''} back: new classes can be recruited now.`, 'rare');
}
export const places = s => s.bosses ? 4 : 3; // how many heroes can fight at once
function join(s, id) { if (s.team.length < places(s)) s.team.push(id); s.heroes[id] = { id, role: CLASSES[id].roles[0], stars: 0, look: 0, looks: [0], spare: [0, 0, 0, 0, 0], awake: [0, 0, 0, 0, 0], mastery: 0, ups: [], gear: {}, skills: [], ult: null }; learn(s); }
export const party = s => s.team.map(id => s.heroes[id]);           // those who fight
export const everyone = s => Object.values(s.heroes);
export const bench = s => everyone(s).filter(h => !s.team.includes(h.id));
export function swap(s, comes, goes = null) { // goes: null fills an empty place. Gear moves over to empty slots, so nobody arrives naked.
  if (!s.heroes[comes] || s.team.includes(comes)) return false;
  if (goes === null) { if (s.team.length >= places(s)) return false; s.team.push(comes); return true; }
  const at = s.team.indexOf(goes); if (at < 0) return false; s.team[at] = comes;
  const from = s.heroes[goes].gear, to = s.heroes[comes].gear; for (const k of Object.keys(from)) if (!to[k] && canWear(comes, from[k])) { to[k] = from[k]; delete from[k]; } return true;
}
export function rest(s, id) { if (s.team.length < 2 || !s.team.includes(id)) return false; s.team.splice(s.team.indexOf(id), 1); return true; }

/* ---- Levels and skills ---- */
export const xpNeed = level => Math.round(level < 9 ? 100 * 1.65 ** (level - 1) : 5490 * (level / 9) ** 2.6);
const reached = (s, at) => at === 'boss' ? s.bosses > 0 : s.level >= at;
export const known = (s, id) => CLASSES[id].skills.filter((_, i) => reached(s, SKILL_AT[i]));
export const knownUlts = (s, id) => CLASSES[id].ults.filter((_, i) => reached(s, ULT_AT[i]));
function learn(s) { // fill empty places with whatever is known
  for (const h of everyone(s)) {
    for (const k of known(s, h.id)) if (h.skills.length < slots(h) && !h.skills.includes(k)) h.skills.push(k);
    h.ult ??= knownUlts(s, h.id)[0] || null;
  }
}
function levelUp(s) {
  s.level++; learn(s); note(s, `The party reached level ${s.level}.`, 'good');
  if (s.level % SKILL_EVERY === 0) s.choices.push({ id: s.nextId++, kind: 'skill' });
}
function gainXp(s, n) { s.xp += n; while (s.xp >= xpNeed(s.level)) { s.xp -= xpNeed(s.level); levelUp(s); } }
export const slots = h => awakeLook(h, 2) < 0 ? 2 : 3; // how many normal skills a hero can use
export function setSkill(s, hero, id) { // the oldest one makes room
  const h = s.heroes[hero]; if (!known(s, hero).includes(id) || h.skills.includes(id)) return false;
  h.skills.push(id); if (h.skills.length > slots(h)) h.skills.shift(); return true;
}
export function setUlt(s, hero, id) { if (!knownUlts(s, hero).includes(id)) return false; s.heroes[hero].ult = id; return true; }
export function setRole(s, hero, role) { if (!CLASSES[hero].roles.includes(role)) return false; s.heroes[hero].role = role; return true; }
export function upgradedSkill(id, ups) { // a hero's own version of a skill
  const x = SKILLS[id], out = { ...x, fx: x.fx.map(f => ({ ...f })) };
  for (const u of ups.map(k => UPGRADES[k]).filter(u => u?.skill === id)) {
    if (u.on) out.on = u.on; if (u.hits) out.hits = u.hits; if (u.cd) out.cd *= u.cd;
    for (const f of out.fx) for (const k of ['m', 'v', 't']) if (u[k] && f[k]) f[k] *= u[k];
    if (u.add) out.fx.push(...u.add.map(f => ({ ...f })));
  }
  return out;
}

/* ---- Gear ---- */
const itemPower = i => (1 + GEAR_GROW * (i.lv - 1)) * RARITY[i.r].power * (1 + UPGRADE * i.up);
export function itemStats(i) {
  const out = {}, slot = i.kind ? KINDS[i.kind][i.slot] : SLOTS[i.slot];
  for (const [k, v] of Object.entries(slot.base)) out[k] = v * itemPower(i);
  for (const [k, v] of Object.entries(slot.flat || {})) out[k] = v * RARITY[i.r].power * (1 + UPGRADE * i.up);
  for (const [k, v] of i.aff) out[k] = (out[k] || 0) + v;
  return out;
}
const WORTH = { atk: 6, hp: .62, def: 1.9, crit: 190, haste: 210, dodge: 190, atkP: 190, hpP: 150, heal: 90, charge: 70 };
const LIKES = { tank: { hp: 1.7, def: 1.9, hpP: 1.7, dodge: 1.5, atk: .6, atkP: .6, crit: .5, heal: .4 }, damage: { hp: .6, def: .5, hpP: .6, heal: 0 }, healer: { heal: 2.4, crit: .2 } };
export function score(i, role) { // how useful an item is to someone in this role
  let n = i.perk ? 14 : 0;
  for (const [k, v] of Object.entries(itemStats(i))) n += v * WORTH[k] * (LIKES[role]?.[k] ?? 1);
  return n;
}
export function makeItem(s, lv, { min = 0, slot = null, luck = 0, kind = null } = {}) {
  const r = Math.max(min, weighted(s, [0, 1, 2, 3], x => [50 - luck * 30, 33 + luck * 10, 14 + luck * 12, 3 + luck * 8][x]));
  slot ??= pick(s, ['weapon', 'armor', 'charm', 'boots']);
  const family = KINDS.heavy[slot] && (kind || (random(s) < .8 ? kindOf(pick(s, s.team)) : pick(s, Object.keys(KINDS)))), type = family && pick(s, KINDS[family][slot].types); // mostly for those who fight
  const i = { id: s.nextId++, slot, r, lv: Math.max(1, lv), up: 0, aff: [], perk: null, ...(family && { kind: family, type }) }, kinds = Object.keys(AFFIXES);
  for (let n = 0; n < r; n++) { const k = kinds.splice(Math.floor(random(s) * kinds.length), 1)[0]; i.aff.push([k, Math.round(AFFIXES[k] * (.75 + random(s) * .5 + r * .12) * 1000) / 1000]); }
  if (slot === 'relic' || r >= 1) i.perk = weighted(s, Object.keys(PERKS).filter(p => PERKS[p].slot === slot && (PERKS[p].min || 0) <= r), p => PERKS[p].min ? 3 : 1);
  i.name = slot === 'relic' ? PERKS[i.perk].name : `${i.perk ? PERKS[i.perk].name : pick(s, SLOTS[slot].words)} ${type || SLOTS[slot].name}`;
  return i;
}
export const scrapValue = i => Math.round((2 + i.lv * .5) * [1, 2, 4, 8][i.r] * (1 + i.up * .4));
export const price = i => Math.round((14 + i.lv * 6) * [1, 2.1, 4.2, 9][i.r]);
export const upgradeCost = i => Math.round((4 + i.lv) * (1 + i.up * .7) * [1, 1.4, 1.9, 2.6][i.r]);
const better = (s, i) => party(s).some(h => canWear(h.id, i) && score(i, h.role) > (h.gear[i.slot] ? score(h.gear[i.slot], h.role) : 0) + .5);
const unwanted = (s, i, rarities) => rarities[i.r] && !i.lock && !(s.keepBetter && better(s, i));
function addItem(s, i) {
  if (unwanted(s, i, s.autoBreak)) { s.scrap += scrapValue(i); i.gone = true; return i; }
  s.bag.push(i);
  if (s.bag.length > BAG) { // a full bag breaks down its least useful item, and never touches relics first
    const worst = (s.bag.some(x => !x.lock) ? s.bag.filter(x => !x.lock) : s.bag).reduce((a, b) => score(b) + (b.slot === 'relic' ? 500 : 0) < score(a) + (a.slot === 'relic' ? 500 : 0) ? b : a); breakDown(s, worst.id);
  }
  return i;
}
export function breakDown(s, id) { const at = s.bag.findIndex(i => i.id === id); if (at < 0) return 0; const n = scrapValue(s.bag[at]); s.bag.splice(at, 1); s.scrap += n; return n; }
export const toBreak = (s, rarities) => s.bag.filter(i => unwanted(s, i, rarities)); // what breakMany would take
export function breakMany(s, rarities) { let n = 0; for (const i of toBreak(s, rarities)) n += breakDown(s, i.id); return n; }
export function setAuto(s, r, on) { s.autoBreak[r] = on; return on ? breakMany(s, s.autoBreak) : 0; }
export function equip(s, hero, id) {
  const at = s.bag.findIndex(i => i.id === id), h = s.heroes[hero]; if (at < 0 || !h) return false;
  if (!canWear(hero, s.bag[at])) return false;
  const i = s.bag.splice(at, 1)[0], old = h.gear[i.slot]; h.gear[i.slot] = i; if (old) s.bag.push(old); return true;
}
export function takeOff(s, hero, slot) { const h = s.heroes[hero], i = h.gear[slot]; if (!i || s.bag.length >= BAG) return false; delete h.gear[slot]; s.bag.push(i); return true; }
export function wearBest(s) { // never takes a better item off someone
  let n = 0;
  for (const slot of Object.keys(SLOTS)) for (let moved = true; moved;) {
    moved = false; let best = null;
    for (const h of party(s)) for (const i of s.bag) if (i.slot === slot && canWear(h.id, i)) { const gain = score(i, h.role) - (h.gear[slot] ? score(h.gear[slot], h.role) : 0); if (gain > .5 && gain > (best?.gain || 0)) best = { h, i, gain }; }
    if (best) { equip(s, best.h.id, best.i.id); n++; moved = true; }
  }
  return n;
}
export const findItem = (s, id) => s.bag.find(i => i.id === id) || everyone(s).flatMap(h => Object.values(h.gear)).find(i => i.id === id);
export function upgrade(s, id, free = false) {
  const i = findItem(s, id); if (!i || i.up >= MAX_UPGRADE) return false;
  if (!free) { const c = upgradeCost(i); if (s.scrap < c) return false; s.scrap -= c; }
  i.up++; return true;
}

export const boxPrice = s => 150 + s.best * 35;
export function openBox(s) { const c = boxPrice(s); if (s.gold < c) return null; s.gold -= c; const i = makeItem(s, Math.max(1, s.best), { min: 1, luck: .6, slot: random(s) < .2 ? 'relic' : null }); note(s, `Mystery box: ${i.name} (${RARITY[i.r].name}).`, i.r >= 3 ? 'rare' : ''); return addItem(s, i); }
export function upgradeWorn(s) { // cheapest first, until the materials run out
  let n = 0;
  for (;;) { const i = party(s).flatMap(h => Object.values(h.gear)).filter(i => i.up < MAX_UPGRADE).sort((a, b) => upgradeCost(a) - upgradeCost(b))[0]; if (!i || !upgrade(s, i.id)) return n; n++; }
}

/* ---- Hero strength ---- */
const times = (s, id) => s.powers.filter(p => p.id === id).length;
export const powersOf = (s, hero) => s.powers.filter(p => p.hero === hero).map(p => p.id);
export function heroStats(s, id) {
  const c = CLASSES[id], h = s.heroes[id], r = ROLES[h.role], g = (1 + HERO_GROW * (s.level - 1)) * (1 + STAR * h.stars) * (1 + LOOK_BONUS[Math.max(...h.looks)]), mine = powersOf(s, id), has = k => mine.includes(k);
  const t = { atk: c.atk * g, hp: c.hp * g, def: c.def * (1 + HERO_GROW * .6 * (s.level - 1)), crit: c.crit, dodge: c.dodge, haste: 0, heal: 0, atkP: 0, hpP: 0, charge: 0 }, perks = [...mine];
  for (const i of Object.values(h.gear)) { for (const [k, v] of Object.entries(itemStats(i))) t[k] += v; if (i.perk) perks.push(i.perk); }
  const slippery = h.role === 'tank' ? DODGE_TANK[id] || 0 : 0, big = has('colossus');
  const b = k => s.bless?.k === k ? s.bless.v : 0, w = k => TRAITS[id].stat === k ? traitOf(h) : 0;
  return { atk: t.atk * (1 + w('atk')) * (1 + b('atk')) * (1 + t.atkP + MASTERY * h.mastery + .06 * times(s, 'might')), hp: t.hp * (1 + t.hpP + .07 * times(s, 'hearty')) * r.hp * (has('giant') ? 1.45 : 1) * (has('glass') ? .8 : 1) * (big ? 2 : 1) * (1 + b('hp')) * (1 + w('hp')),
    def: t.def * (1 + w('def')) * (slippery ? 1 : r.def), crit: t.crit + w('crit'), dodge: t.dodge + slippery + w('dodge'), haste: t.haste + .03 * times(s, 'swift') + b('haste') + w('haste'),
    heal: r.heal * (1 + t.heal + w('heal')), dmg: r.dmg * (has('glass') ? 1.5 : 1) * (big ? 1.8 : 1), charge: t.charge + w('charge') + (has('battery') ? .5 : 0) + (has('eager') ? .5 : 0) + (has('triple') ? 1 : 0), size: big ? 1.4 : 1, perks };
}
function heroUnit(s, id) {
  const c = CLASSES[id], h = s.heroes[id], t = heroStats(s, id), ids = [...h.skills, ...(h.ult ? [h.ult] : [])];
  return { hero: id, name: c.name, sprite: id, color: c.color, melee: c.melee, rank: 'hero', size: t.size, look: h.look, awake: Math.max(...h.awake), role: h.role, maxHp: t.hp, hp: t.hp, atk: t.atk, def: t.def,
    every: c.every, crit: t.crit, dodge: t.dodge, haste: t.haste, heal: t.heal, dmg: t.dmg, charge: t.charge, threat: ROLES[h.role].threat, skills: [...h.skills], ult: h.ult, perks: t.perks,
    book: Object.fromEntries(ids.map(k => [k, k === h.ult ? awakenedUlt(h, k) : upgradedSkill(k, h.ups)])) };
}

/* ---- The road ---- the same for a save every time; each place is one of fight, elite, event, shop, chest, boss */
const SHARE = { fight: 58, elite: 13, event: 18, shop: 11 };
const rawPlace = (s, n) => weighted({ rng: Math.imul(s.road ^ n, 0x45d9f3b) }, Object.keys(SHARE), k => SHARE[k]);
export function placeAt(s, n) {
  if (n % 10 === 0) return 'boss'; if (n % 10 === 5) return 'chest'; if (n <= 3) return 'fight';
  const k = rawPlace(s, n); return k !== 'fight' && k === rawPlace(s, n - 1) ? 'fight' : k;
}
export function twistAt(s, n) { // null for an ordinary fight
  if (n < 7 || placeAt(s, n) !== 'fight') return null; const h = { rng: Math.imul(s.road ^ n, 0x1b873593) };
  return random(h) < .45 ? pick(h, Object.keys(TWISTS)) : null;
}
export const landAt = n => LANDS[Math.floor((n - 1) / 10) % LANDS.length];
const bossAt = n => BOSSES[(n / 10 - 1) % BOSSES.length];
function groupAt(s, n, type) {
  const h = { rng: Math.imul(s.road ^ n, 0x2c1b3c6d) }, near = n % 10;
  if (type === 'boss') return [bossAt(n)];
  if (type === 'elite') return pick(h, n < 6 ? ELITES.slice(0, 2) : ELITES);
  return pick(h, GROUPS.first[n] || (near < 6 && near > 0 ? GROUPS.small : GROUPS.large));
}
const goldFor = n => 4 + n * 1.6, xpFor = n => 9 + n * 4;
export const nothing = () => ({ fights: 0, losses: 0, xp: 0, gold: 0, tickets: 0, items: [], joined: [], broken: 0, visits: [], choices: 0, stages: 0, news: [] });
function gain(s, got, { xp = 0, gold = 0 }) { xp = Math.round(xp * (1 + .08 * times(s, 'learn'))); gold = Math.round(gold); s.gold += gold; got.gold += gold; got.xp += xp; gainXp(s, xp); }
function loot(s, got, lv, how) { const i = makeItem(s, lv, how); addItem(s, i); if (i.gone) got.broken++; else got.items.push(i); return i; }
function ticket(s, got) { s.tickets++; got.tickets++; note(s, 'You caught a star! It brings a hero.', 'rare'); }
const say = (s, got, text, kind) => { note(s, text, kind); got.news.push({ text, kind }); };

function clear(s, n, got) { // the party has passed stage n
  s.stage = n + 1; if (n <= s.best) return; s.best = n; got.stages++; s.losses = 0;
  for (const [id, at] of STARTERS) if (!s.heroes[id] && n >= at) { join(s, id); got.joined.push(id); say(s, got, `The ${CLASSES[id].name} joined your party!`, 'good'); }
  if (n === FIRST_POWER) givePower(s, got);
}
/* ---- Places ---- shops, chests and events wait for the player in s.visits and never stop the party. */
function visit(s, n, type, got) { // the first time only
  const v = { id: s.nextId++, n, type };
  if (type === 'event') v.event = weighted(s, EVENTS, e => e.p).id;
  if (type === 'shop') {
    const item = how => { const i = makeItem(s, n + 1, how); return { kind: 'item', item: i, price: price(i) }; };
    v.stock = [item({ luck: .4 }), item({ min: 1, luck: .5 }), item({ min: 1, luck: .8 }), item({ min: 2, luck: .5 }), item({ slot: 'relic', min: 1 }), { kind: 'tonic', price: Math.round(goldFor(n) * 8) }];
    v.stock.push(random(s) < .12 ? { kind: 'star', price: 900 + n * 110 } : { kind: 'ticket', price: 300 + n * 40 });
  }
  s.visits.push(v); got.visits.push(v); note(s, `Stage ${n}: ${type === 'shop' ? 'a shop' : type === 'chest' ? 'three chests' : eventOf(v).title}.`);
  while (s.visits.length > VISITS) { const old = s.visits[0]; if (old.type === 'shop') s.visits.shift(); else pickAt(s, old.id, eventOf(old).choices.findIndex(c => !c.cost && !c.need)); } // the oldest is settled for you
}
export const testVisit = (s, type) => visit(s, Math.max(4, s.best), type, nothing()); // for the test tools
export const eventOf = v => v.type === 'chest' ? CHESTS : EVENTS.find(e => e.id === v.event);
export const costAt = (v, c) => c.cost ? Math.round(c.cost * goldFor(v.n)) : 0;
export const canPick = (s, v, c) => !(c.need && !s.heroes[c.need]) && s.gold >= costAt(v, c);
export function pickAt(s, id, index, got = nothing()) { // returns what happened, or null
  const v = s.visits.find(x => x.id === id), c = v && v.type !== 'shop' && eventOf(v).choices[index]; if (!c || !canPick(s, v, c)) return null;
  s.gold -= costAt(v, c); s.visits.splice(s.visits.indexOf(v), 1);
  const out = weighted(s, c.out, o => o.p), x = out.fx, n = v.n, won = [], item = how => { const i = loot(s, got, n + 1, how); won.push(`${i.name} (${RARITY[i.r].name})`); }, gold = s.gold;
  gain(s, got, { xp: (x.xp || 0) * xpFor(n), gold: (x.gold || 0) * goldFor(n) * .6 }); if (got.xp) won.push(`${got.xp} XP`); if (s.gold > gold) won.push(`${s.gold - gold} gold`);
  if (x.scrap) { s.scrap += x.scrap + n; won.push(`${x.scrap + n} materials`); }
  for (const k of ['item', 'item2']) if (x[k] !== undefined) item({ min: x[k], luck: .4 }); if (x.relic !== undefined) item({ slot: 'relic', min: x.relic });
  if (x.ticket) { ticket(s, got); won.push('a star'); } for (let i = 0; i < (x.level || 0); i++) levelUp(s); if (x.level) won.push(`${x.level} level${x.level > 1 ? 's' : ''}`);
  if (x.power !== undefined) { givePower(s, got, x.power); won.push('a power-up'); }
  if (x.bless) { s.bless = { ...x.bless }; won.push(`${x.bless.v > 0 ? '+' : ''}${Math.round(x.bless.v * 100)}% ${{ atk: 'attack', hp: 'health', haste: 'speed' }[x.bless.k]} for ${x.bless.n} fights`); }
  note(s, `${eventOf(v).title}: ${out.text} ${won.join(', ')}.`, eventOf(v).rare ? 'rare' : ''); return { text: out.text, won, items: got.items };
}
export function buyAt(s, id, index) {
  const v = s.visits.find(x => x.id === id), o = v?.stock?.[index]; if (!o || o.sold || s.gold < o.price) return false;
  s.gold -= o.price; o.sold = true;
  if (o.kind === 'item') addItem(s, { ...o.item, lock: undefined }); else if (o.kind === 'ticket') ticket(s, nothing()); else if (o.kind === 'star') givePower(s, nothing(), 1); else s.bless = { k: 'atk', v: .25, n: 30 };
  return true;
}
export function leaveAt(s, id) { const i = s.visits.findIndex(x => x.id === id); if (i < 0) return false; s.visits.splice(i, 1); return true; } // for good

/* The next fight: on the road, or farming after a loss. Places without a fight are passed on the way. */
export function nextJob(s, quiet = false, got = nothing()) {
  if (!quiet && !s.starDue && starRoll(s)) s.starDue = true; // the screen shows it falling during the fight, then calls catchStar
  const seed = () => Math.floor(random(s) * 2 ** 31), heroes = () => party(s).map(h => heroUnit(s, h.id));
  if (s.farmLeft > 0) { const f = s.farm || { n: 1, group: GROUPS.first[0][0] }; return { kind: 'farm', type: 'fight', n: f.n, got, fight: startFight(heroes(), f.group.map(k => monsterUnit(k, f.n)), seed(), quiet) }; }
  for (;;) {
    const n = s.stage, type = placeAt(s, n);
    if (type === 'fight' || type === 'elite' || type === 'boss') { const level = n + (type === 'fight' ? 0 : 1), twist = twistAt(s, n); let group = groupAt(s, n, type);
      if (twist === 'horde') group = ['fist', 'bow', 'fist', 'fist', 'spear', 'fist']; if (twist === 'giant') group = [group[0]];
      const foes = group.map(k => monsterUnit(k, twist === 'horde' ? Math.max(1, level - 5) : level)), tough = (h, a) => foes.forEach(u => { u.maxHp *= h; u.hp *= h; u.atk *= a; });
      if (twist === 'blood') tough(1.25, 1.2); if (twist === 'giant') { tough(2.6, 1.5); foes[0].size = 1.7; foes[0].rank = 'elite'; foes[0].name = foes[0].name.replace('Hollow', 'Giant'); } if (twist === 'golden') foes.forEach(u => { u.golden = true; });
      return { kind: 'road', type, n, group, twist, got, fight: startFight(heroes(), foes, seed(), quiet) };
    }
    if (n > s.best) visit(s, n, type, got); clear(s, n, got);
  }
}
const tick = s => { if (s.bless && --s.bless.n <= 0) s.bless = null; };
function reward(s, kind, type, n, got, twist = null) {
  tick(s); const big = type === 'boss' ? 9 : type === 'elite' ? 3 : 1;
  gain(s, got, { xp: xpFor(n) * big * ({ blood: 3, horde: 1.6, giant: 1.8 }[twist] || 1), gold: goldFor(n) * big * (twist === 'golden' ? 6 : 1) * (kind === 'farm' ? FARM_GOLD : 1) * (.8 + random(s) * .4) });
  if (twist === 'giant') loot(s, got, n + 1, { min: 1, luck: .6 }); else if (type === 'fight' && random(s) < DROP[kind] * (twist === 'blood' ? 2.5 : 1) * (1 + .12 * times(s, 'lucky'))) loot(s, got, n, {});
  if (random(s) < POWER_LUCK * ++s.sincePower) givePower(s, got);
}
/* Stars that fall by themselves. Not before the first boss, because they can't be used until then. */
function starRoll(s) { if (!s.bosses || random(s) >= STAR_LUCK * ++s.sinceStar) return false; s.sinceStar = 0; return true; }
export function catchStar(s, got = nothing()) { if (!s.starDue) return false; s.starDue = false; ticket(s, got); return true; }
export function finishJob(s, job, got = job.got || nothing()) { settle(s, job, got); if (job.fight.quiet && starRoll(s)) ticket(s, got); return got; }
function settle(s, job, got) {
  const { n, type } = job, won = job.fight.over === 'win'; s.stats.fights++; got.fights++;
  if (job.kind === 'farm') { s.farmLeft = Math.max(0, s.farmLeft - job.fight.t - WALK); if (won) reward(s, 'farm', type, n, got); else got.losses++; return got; }
  if (!won) {
    tick(s);
    s.stats.losses++; s.losses++; got.losses++; s.stage = Math.max(1, n - FALL_BACK); s.farmLeft = Math.min(FARM_MOST, FARM_FOR * s.losses);
    say(s, got, `Lost at stage ${n}. The party farms for ${Math.round(s.farmLeft / 60)} minutes, then tries again from stage ${s.stage}.`, 'bad'); return got;
  }
  const fresh = n > s.best; reward(s, 'road', type, n, got, n > s.best ? job.twist : null);
  if (type === 'fight' && !job.twist && n >= (s.farm?.n || 0)) s.farm = { n, group: job.group };
  if (fresh && type === 'elite') { loot(s, got, n + 1, random(s) < .5 ? { slot: 'relic', min: 1 } : { min: 1, luck: .8 }); if (random(s) < TICKET.elite) ticket(s, got); }
  if (fresh && type === 'boss') {
    const first = s.bosses++ === 0; learn(s); say(s, got, `${job.fight.units.find(u => u.rank === 'boss').name} has fallen!`, 'rare');
    loot(s, got, n + 1, { min: 2, luck: .5 }); loot(s, got, n + 1, { slot: 'relic', min: 2 }); if (first || random(s) < TICKET.boss) ticket(s, got); givePower(s, got, 1);
  }
  clear(s, n, got); return got;
}
export function tryNow(s) { if (s.farmLeft <= 0) return false; s.farmLeft = 0; return true; }

/* ---- Choices ---- they wait in a pile. Cards are dealt when a choice is first looked at, so they always fit the party as it is. */
export function givePower(s, got = nothing(), min = 0, tier = null) {
  s.sincePower = 0; s.stats.powers++; got.choices++;
  tier ??= Math.max(min, weighted(s, [0, 1, 2, 3, 4], k => TIERS[k].chance));
  s.choices.push({ id: s.nextId++, kind: 'power', tier }); say(s, got, `A strange light by the road: ${TIERS[tier].name} power-up!`, tier >= 3 ? 'rare' : 'good');
}
const shuffled = (s, list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function powerCards(s, tier) { // three different ones; lower rarities only fill in when a party already has nearly everything
  const cards = [];
  for (let t = tier; t >= 0 && cards.length < 3; t--) for (const id of shuffled(s, Object.keys(POWERS).filter(k => POWERS[k].tier === t))) {
    const who = POWERS[id].who, can = who === 'party' ? [null] : party(s).map(h => h.id).filter(h => (who === 'any' || who.includes(h)) && !powersOf(s, h).includes(id));
    if (can.length && cards.length < 3) cards.push({ id, hero: pick(s, can) });
  }
  return cards;
}
function skillCards(s, only) { // upgrades for skills in use come up more often
  const who = only ? [s.heroes[only]] : party(s), all = who.flatMap(h => Object.keys(UPGRADES).filter(u => !h.ups.includes(u) && [...known(s, h.id), ...knownUlts(s, h.id)].includes(UPGRADES[u].skill)).map(id => ({ id, hero: h.id, w: h.skills.includes(UPGRADES[id].skill) || h.ult === UPGRADES[id].skill ? 5 : 1 }))), cards = [];
  while (cards.length < 3 && all.length) { const c = weighted(s, all, x => x.w); all.splice(all.indexOf(c), 1); cards.push({ id: c.id, hero: c.hero }); }
  for (const h of shuffled(s, only ? [...who, ...party(s)] : who)) if (cards.length < 3 && !cards.some(c => c.id === 'mastery' && c.hero === h.id)) cards.push({ id: 'mastery', hero: h.id });
  return cards;
}
export function topChoice(s) { // the rarest power-up first, then in order
  const c = [...s.choices].sort((a, b) => (b.tier >= 3 ? b.tier : 0) - (a.tier >= 3 ? a.tier : 0) || a.id - b.id)[0]; if (!c) return null;
  c.cards ??= c.kind === 'power' ? powerCards(s, c.tier) : skillCards(s, c.hero); return c;
}
export function choose(s, index) {
  const c = topChoice(s), card = c?.cards[index]; if (!card) return null;
  s.choices.splice(s.choices.findIndex(x => x.id === c.id), 1); for (const x of s.choices) delete x.cards; // the rest are dealt again, so nothing is offered twice
  const name = card.hero && CLASSES[card.hero].name;
  if (c.kind === 'power') { s.powers.push({ id: card.id, hero: card.hero, at: s.best }); note(s, `Power-up: ${POWERS[card.id].name}${name ? ` for the ${name}` : ''}.`, 'rare'); }
  else if (card.id === 'mastery') { s.heroes[card.hero].mastery++; note(s, `The ${name} trained hard: 8% more attack.`); }
  else { s.heroes[card.hero].ups.push(card.id); note(s, `Skill upgrade: ${UPGRADES[card.id].name}.`, 'good'); }
  return card;
}

/* ---- Stars ---- every star brings someone new until all eight classes have joined, the Rogue first. After that, someone you know
   comes back: one rank higher, and perhaps in a new look. The rarer the look, the more it shines and the stronger the hero. */
export const RECRUITS = { rogue: 1e9, archer: 40, lancer: 25, monk: 25, berserker: 10 };
export const LOOK_ODDS = [.6, .25, .1, .04, .01], LOOK_BONUS = [0, .03, .07, .12, .2], PATIENCE = 12, EARLY = { 2: 1, 5: 2 }; // the 2nd star is at least Rare and the 5th at least Epic; at the latest, every 12th star is Epic or better
export const missing = s => Object.keys(RECRUITS).filter(k => !s.heroes[k]);
export const looksFound = s => everyone(s).reduce((n, h) => n + h.looks.length - 1, 0);
export function setLook(s, id, look) { const h = s.heroes[id]; if (!h?.looks.includes(look)) return false; h.look = look; return true; }
export function recruit(s) {
  if (!s.tickets || !s.bosses) return null; // the fourth place opens with the first boss
  s.tickets--; s.recruits++; const left = missing(s);
  let look = weighted(s, [0, 1, 2, 3, 4], k => LOOK_ODDS[k]); look = Math.max(look, EARLY[s.recruits] || 0); if (s.dull + 1 >= PATIENCE && look < 2) look = 2; s.dull = look < 2 ? s.dull + 1 : 0;
  const id = left.length ? weighted(s, left, k => RECRUITS[k]) : pick(s, everyone(s)).id, g = { id, look, fresh: !s.heroes[id], newLook: false, behind: 0, rank: 0, spare: 0 };
  if (g.fresh) {
    g.behind = Math.round(party(s).reduce((n, h) => n + h.ups.length, 0) / party(s).length); join(s, id);
    for (let i = 0; i < g.behind; i++) s.choices.push({ id: s.nextId++, kind: 'skill', hero: id }); // catches up with the others
    g.benched = !s.team.includes(id);
  }
  receive(s, g);
  note(s, `${g.fresh ? `The ${CLASSES[id].name} answered your star` : `The ${CLASSES[id].name} came back`}${look ? `, in a ${TIERS[look].name} look` : ''}!`, look > 1 || g.fresh ? 'rare' : 'good'); return g;
}
function receive(s, g) { // a copy arrives: a new look, or a spare of one already owned; and a rank for a hero who was there before
  const h = s.heroes[g.id]; if (!h.looks.includes(g.look)) { g.newLook = true; h.looks.push(g.look); h.looks.sort(); if (g.look > h.look) h.look = g.look; } else if (!g.fresh) g.spare = ++h.spare[g.look];
  if (!g.fresh && h.stars < MAX_STARS) g.rank = ++h.stars;
}

/* ---- Spare copies ---- spent on one of two things, never taken by themselves:
   awakening, for the same hero in the same look, or fusion: FUSE spares of one rarity, of any heroes, make a copy one rarity higher. */
export const AWAKE_COST = [1, 1, 2], AWAKE_TRAIT = [1, 1.5, 2, 3, 4], AWAKE_ULT = [.2, .3, .45, .65, .9], FUSE = 5, SCORE = [1, 3, 8, 20, 60];
export const awakeLook = (h, step) => h.awake.findLastIndex(n => n >= step); // the rarest look that has reached this step, or -1
export const traitOf = h => { const k = awakeLook(h, 1); return k < 0 ? 0 : TRAITS[h.id].v * AWAKE_TRAIT[k]; };
export const canAwaken = (h, look) => h.looks.includes(look) && h.awake[look] < 3 && h.spare[look] >= AWAKE_COST[h.awake[look]];
export function awaken(s, id, look) {
  const h = s.heroes[id]; if (!h || !canAwaken(h, look)) return false;
  h.spare[look] -= AWAKE_COST[h.awake[look]++]; learn(s); note(s, `The ${CLASSES[id].name} awakened: step ${h.awake[look]} of 3, ${TIERS[look].name}.`, 'rare'); return true;
}
function awakenedUlt(h, id) { // step 3: stronger, and under a new name
  const out = upgradedSkill(id, h.ups), k = awakeLook(h, 3); if (k < 0) return out; out.name = AWAKENED[id]; out.awake = k;
  for (const f of out.fx) { if (f.m) f.m *= 1 + AWAKE_ULT[k]; if (f.v) f.v *= 1 + AWAKE_ULT[k] / 2; } return out;
}
export const spares = (s, look) => everyone(s).reduce((n, h) => n + h.spare[look], 0);
export function fusePlan(s, look) { // whose spares would be used: first those who cannot awaken that look any further, then whoever has most
  if (!(look >= 0 && look < 4) || spares(s, look) < FUSE) return null; const left = everyone(s).map(h => ({ id: h.id, n: h.spare[look], full: h.awake[look] >= 3 })), plan = {};
  for (let i = 0; i < FUSE; i++) { const h = left.filter(x => x.n).sort((a, b) => b.full - a.full || b.n - a.n)[0]; h.n--; plan[h.id] = (plan[h.id] || 0) + 1; } return plan;
}
export function fuse(s, look, id) {
  const plan = s.heroes[id] && fusePlan(s, look); if (!plan) return null; for (const [k, n] of Object.entries(plan)) s.heroes[k].spare[look] -= n;
  const g = { id, look: look + 1, fresh: false, newLook: false, behind: 0, rank: 0, spare: 0, fused: true }; receive(s, g); note(s, `Fusion: a ${TIERS[look + 1].name} ${CLASSES[id].name}!`, 'rare'); return g;
}
export const collection = s => everyone(s).reduce((n, h) => n + h.looks.reduce((m, k) => m + SCORE[k] * (1 + h.awake[k]), 0), 0); // for bragging, and later for the leaderboard

/* ---- Time away ---- road fights are really fought. For farming, a few fights show how long they take and how often they are won. */
export function away(s, seconds) {
  const got = nothing(); let left = Math.min(AWAY_LIMIT, seconds); got.seconds = left; catchStar(s, got);
  while (left > WALK) {
    if (s.farmLeft <= 0) { const job = nextJob(s, true, got), t = runFight(job.fight).t + WALK; if (t > left) break; left -= t; finishJob(s, job, got); continue; }
    const tests = 6, span = Math.min(left, s.farmLeft, 1800); let time = 0, wins = 0, job;
    for (let i = 0; i < tests; i++) { job = nextJob(s, true, got); time += runFight(job.fight).t + WALK; if (job.fight.over === 'win') wins++; }
    const n = Math.max(1, Math.round(span / (time / tests)));
    for (let i = 0; i < n; i++) { s.stats.fights++; got.fights++; if (random(s) < wins / tests) reward(s, 'farm', 'fight', job.n, got); else got.losses++; if (starRoll(s)) ticket(s, got); }
    s.farmLeft = Math.max(0, s.farmLeft - Math.max(span, WALK)); left -= Math.max(span, WALK);
  }
  return got;
}

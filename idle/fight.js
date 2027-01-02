/* One automatic fight. Pure rules: no drawing, no clock, no Math.random, so a seed always replays the same.
   Call step() until fight.over is set. What happened is pushed to fight.news for the screen to show. */
import { SKILLS, MONSTERS } from './data.js';

const is = (u, perk) => u.perks.includes(perk);          // from gear or from power-ups
const book = (u, id) => u.book?.[id] || SKILLS[id];      // a hero's own version of a skill, with upgrades

export const STEP = .1;
const RECOVER = .35;             // after a blow lands, before the next action
const WIND = { melee: .35, ranged: .45 };
const TIRED_AT = 70, TIME_LIMIT = 150; // monsters grow stronger after TIRED_AT seconds; the party loses at TIME_LIMIT
const MAX_DODGE = .6, MAX_SPEED = 2.2, CRIT = 1.7;

export function random(h) { // mulberry32; h.rng holds the state
  h.rng = (h.rng + 0x6D2B79F5) | 0; let t = h.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = (h, list) => list[Math.floor(random(h) * list.length)];
export function weighted(h, list, weight) {
  let at = random(h) * list.reduce((s, x) => s + weight(x), 0);
  for (const x of list) if ((at -= weight(x)) < 0) return x;
  return list[list.length - 1];
}

const GROW = 0.27, CLIMB = 1.065; // monsters gain GROW of their starting strength each level, and a little more on top the further you get
const TOUGH = 2, FIERCE = 0.85; // set by tests/balance.mjs: fights of about 30 seconds, first boss on day one
export function monsterUnit(kind, level) {
  const m = MONSTERS[kind], g = (1 + GROW * (level - 1)) * CLIMB ** Math.max(0, level - 9);
  const hp = m.hp * g * TOUGH, atk = m.atk * g * FIERCE;
  return { kind, name: m.name, sprite: m.sprite, melee: m.melee, rank: m.rank || 'normal', size: m.size || 1, level,
    maxHp: hp, hp, atk, def: m.def * g, every: m.every, crit: .04, dodge: .02, dmg: 1, heal: 1,
    haste: 0, charge: 0, threat: 1, skills: m.skills, ult: null, perks: [], phases: m.phases ? [...m.phases] : [] };
}
function enter(f, u, side) {
  Object.assign(u, { id: f.nextId++, side, alive: true, buffs: [], shield: 0, shieldT: 0, energy: 0, act: null, busy: 0, basics: 0, hits: 0, combo: 0, lives: is(u, 'ninelives') ? 3 : is(u, 'phoenix') ? 1 : 0 });
  u.wait = .4 + random(f) * u.every;
  u.cds = Object.fromEntries(u.skills.map(s => [s, (book(u, s).cd || 8) * (.25 + random(f) * .35)]));
  if (is(u, 'bulwark')) { u.shield = u.maxHp * .2; u.shieldT = 999; }
  if (is(u, 'overflow')) u.energy = 60;
  if (is(u, 'eager')) u.energy = 100;
  if (is(u, 'first')) u.buffs.push({ k: 'haste', v: .5, t: 8 });
  f.units.push(u); return u;
}
const shadowOf = u => ({ ...u, name: 'Shadow', shadow: true, skills: [...u.skills], perks: u.perks.filter(p => p !== 'double') });
export function startFight(heroes, monsters, seed, quiet = false) {
  const f = { rng: seed | 0, t: 0, units: [], nextId: 1, over: null, news: [], quiet };
  for (const u of heroes) if (is(u, 'double')) heroes = [...heroes, shadowOf(u)];
  heroes.forEach(u => enter(f, u, 0)); monsters.forEach(u => enter(f, u, 1));
  const banners = heroes.filter(u => is(u, 'banner')).length;
  if (banners) heroes.forEach(u => { u.dmg *= 1 + .08 * banners; });
  return f;
}

const tell = (f, n) => { if (!f.quiet) f.news.push(n); };
const sum = (u, k) => { let s = 0; for (const b of u.buffs) if (b.k === k) s += b.v; return s; };
const has = (u, k) => u.buffs.some(b => b.k === k);
const living = (f, side) => f.units.filter(u => u.alive && u.side === side);
const ratio = u => u.hp / u.maxHp;
const mostHurt = list => list.reduce((a, b) => ratio(b) < ratio(a) ? b : a);
const weakest = list => list.reduce((a, b) => b.hp < a.hp ? b : a);

function foe(f, u) { // who a normal attack goes for
  const foes = living(f, 1 - u.side); if (!foes.length) return null;
  const loud = foes.filter(x => has(x, 'taunt')); if (loud.length) return loud[0];
  return u.side === 0 ? weakest(foes) : weighted(f, foes, x => x.threat);
}
function targets(f, u, on, aimed) {
  const mine = living(f, u.side), foes = living(f, 1 - u.side);
  switch (on) {
    case 'self': return [u];
    case 'allies': return mine;
    case 'enemies': return foes;
    case 'ally': return [mostHurt(mine)];
    case 'weak': return foes.length ? [weakest(foes)] : [];
    case 'random': return foes.length ? [pick(f, foes)] : [];
    default: { const t = aimed?.alive ? aimed : foe(f, u); return t ? [t] : []; }
  }
}
function wanted(f, u, s) { // is now a sensible moment for this skill?
  const mine = living(f, u.side), heals = s.fx[0].k === 'heal' || s.fx[0].k === 'hot';
  if (heals) return s.on === 'allies' ? mine.reduce((a, x) => a + ratio(x), 0) / mine.length < .75 || mine.some(x => ratio(x) < .35) : ratio(mostHurt(mine)) < .72;
  if (s.on === 'ally') return ratio(mostHurt(mine)) < .9;
  return true;
}

function hurt(f, src, u, amount, { crit = 0, skill = null, plain = true } = {}) {
  if (!u.alive) return 0;
  if (plain && random(f) < Math.min(MAX_DODGE, u.dodge + sum(u, 'dodge'))) {
    tell(f, { e: 'miss', id: u.id });
    if (is(u, 'slip')) mend(f, u, u, u.maxHp * .06, true);
    if (is(u, 'counter') && src.alive) hurt(f, u, src, power(u) * u.dmg * 5, { plain: false });
    return 0;
  }
  const big = plain && random(f) < src.crit + crit;
  let n = amount * 100 / (100 + Math.max(0, u.def)) * (1 - Math.min(.75, sum(u, 'ward'))) * (1 + sum(u, 'vuln'));
  if (plain) n *= .9 + random(f) * .2;
  if (big) n *= CRIT;
  if (is(src, 'execute') && ratio(u) < .35) n *= 1.5;
  if (is(src, 'blood')) n *= 1.3;
  if (is(src, 'reaper')) n *= 1 + .03 * src.hits;
  if (plain && is(src, 'oneblow') && random(f) < .15) { n *= 12; tell(f, { e: 'perfect', id: u.id }); } // never a share of health: that would beat any stage
  n = Math.max(1, n);
  const soaked = Math.min(u.shield, n); u.shield -= soaked; u.hp -= n - soaked;
  const broke = soaked > 0 && u.shield <= 0;
  tell(f, { e: 'hit', id: u.id, src: src.id, n: Math.round(n), crit: big, skill, soaked: soaked >= n });
  u.energy = Math.min(100, u.energy + 2.5 * (1 + u.charge));
  if (big && is(src, 'spark')) src.energy = Math.min(100, src.energy + 10);
  if (is(src, 'vampire')) mend(f, src, src, n * .15, true);
  if (is(src, 'blood')) mend(f, src, src, n * .3, true);
  if (u.hp <= 0) fall(f, u);
  if (broke && is(u, 'burst')) { tell(f, { e: 'burst', id: u.id }); for (const x of living(f, 1 - u.side)) hurt(f, u, x, power(u) * 9, { plain: false }); }
  if (plain) src.hits++;
  if (!plain) return n; // everything below follows from a real blow, never from another effect
  if (is(u, 'thorns') && src.alive) hurt(f, u, src, u.atk * .45, { plain: false });
  if (is(u, 'spikes') && src.alive) hurt(f, u, src, power(u), { plain: false });
  if (is(src, 'inferno') && u.alive) u.buffs.push({ k: 'dot', v: amount * 1.5 / 4, t: 4, src });
  if (big && is(src, 'venom')) for (const x of living(f, 1 - src.side)) x.buffs.push({ k: 'dot', v: power(src) * src.dmg * .3, t: 5, src });
  if (big && is(src, 'thousand') && src.combo < 5) { const next = u.alive ? u : foe(f, src); if (next) { src.combo++; hurt(f, src, next, power(src) * src.dmg, { crit: .3 }); src.combo = 0; } }
  return n;
}
function fall(f, u) {
  if (u.lives > 0) { u.lives--; u.hp = u.maxHp * (is(u, 'ninelives') ? 1 : .35); if (is(u, 'ninelives')) { u.dmg *= 1.6; u.heal *= 1.6; } tell(f, { e: 'rise', id: u.id }); return; }
  u.hp = 0; u.alive = false; u.act = null; u.buffs = []; u.shield = 0; tell(f, { e: 'ko', id: u.id });
}
function mend(f, src, u, amount, small = false) {
  if (!u.alive) return;
  const n = Math.min(amount, u.maxHp - u.hp); u.hp += n;
  if (small) return;
  if (is(src, 'fount') && amount > n) { u.shield = Math.max(u.shield, Math.min(u.maxHp * .5, u.shield + amount - n)); u.shieldT = 8; }
  if (is(src, 'judgement') && amount >= 1) for (const x of living(f, 1 - src.side)) hurt(f, src, x, amount, { plain: false });
  if (n >= 1) tell(f, { e: 'heal', id: u.id, n: Math.round(n) });
  if (n > 0 && is(src, 'echo')) { const foes = living(f, 1 - src.side); if (foes.length) hurt(f, src, pick(f, foes), n * .5, { plain: false }); }
}
const power = u => u.atk * Math.max(.2, 1 + sum(u, 'atk'));

function apply(f, u, id, s, aimed) {
  for (let i = 0; i < (s.hits || 1); i++) {
    const main = targets(f, u, s.on, aimed);
    for (const x of s.fx) for (const t of (x.on ? targets(f, u, x.on, aimed) : main)) {
      if (!t.alive) continue;
      const m = (x.m || 0) * power(u);
      if (x.k === 'dmg') hurt(f, u, t, m * u.dmg + (is(u, 'fortress') ? u.maxHp * .12 : 0), { crit: x.crit, skill: id });
      else if (x.k === 'heal') mend(f, u, t, m * u.heal);
      else if (x.k === 'shield') { t.shield = Math.max(t.shield, m * u.heal); t.shieldT = x.t; tell(f, { e: 'shield', id: t.id }); }
      else if (x.k === 'dot') t.buffs.push({ k: 'dot', v: m * u.dmg / x.t, t: x.t, src: u });
      else if (x.k === 'hot') t.buffs.push({ k: 'hot', v: m * u.heal / x.t, t: x.t, src: u });
      else if (x.k === 'stun') {
        t.buffs.push({ k: 'stun', v: 1, t: t.rank === 'boss' ? x.t / 2 : x.t });
        if (t.act) { if (t.act.s.big) tell(f, { e: 'say', id: t.id, text: 'Stopped!', stop: true }); t.act = null; t.busy = 0; }
        tell(f, { e: 'stun', id: t.id });
      } else { // the same buff from the same skill is renewed, not stacked
        const old = t.buffs.find(b => b.k === x.k && b.from === id);
        if (old) old.t = x.t; else t.buffs.push({ k: x.k, v: x.v || 1, t: x.t, from: id });
      }
    }
  }
}

function begin(f, u, id, s, aimed) {
  const hurry = is(u, 'timeless') ? .33 : 1, wind = (s.wind || (u.melee ? WIND.melee : WIND.ranged)) * hurry;
  u.act = { id, s, aimed, t: wind }; u.busy = wind + RECOVER * hurry;
  tell(f, { e: 'act', id: u.id, skill: id, name: s.name, aim: aimed?.id, wind, ult: id === u.ult, big: s.big, awake: s.awake });
}
const HIT = { on: 'enemy', fx: [{ k: 'dmg', m: 1 }] }, SWEEP = { on: 'enemies', fx: [{ k: 'dmg', m: 1.6 }] }, TOUCH = { on: 'ally', fx: [{ k: 'heal', m: 1 }] };
function decide(f, u) {
  if (u.ult && u.energy >= 100 && wanted(f, u, book(u, u.ult))) {
    u.energy = is(u, 'refund') ? 35 : 0;
    return begin(f, u, u.ult, book(u, u.ult), targets(f, u, book(u, u.ult).on)[0]);
  }
  for (const id of u.skills) if (u.cds[id] <= 0 && wanted(f, u, book(u, id))) {
    const s = book(u, id); u.cds[id] = s.cd; return begin(f, u, id, s, targets(f, u, s.on)[0]);
  }
  if (u.wait > 0) return;
  u.wait = u.every;
  if (u.role === 'healer') { const low = mostHurt(living(f, u.side)); if (ratio(low) < .85) return begin(f, u, 'touch', TOUCH, low); }
  begin(f, u, 'basic', is(u, 'chain') ? SWEEP : HIT, foe(f, u));
}
function land(f, u) {
  const { id, s, aimed } = u.act; u.act = null;
  const ult = id === u.ult, skill = !ult && id !== 'basic' && id !== 'touch', times = ult && is(u, 'triple') ? 3 : skill && is(u, 'twincast') && random(f) < .3 ? 2 : 1;
  for (let i = 0; i < times; i++) apply(f, u, id, s, aimed);
  if (times > 1) tell(f, { e: 'again', id: u.id, n: times });
  if (id === 'basic' && u.alive) {
    u.basics++;
    const t = targets(f, u, 'enemy', aimed)[0];
    if (t && is(u, 'twin') && u.basics % 3 === 0) apply(f, u, id, HIT, t);
    if (t?.alive && is(u, 'ember')) t.buffs.push({ k: 'dot', v: power(u) * u.dmg * .12, t: 4, src: u });
  }
  if (id === 'basic' || id === 'touch') u.energy = Math.min(100, u.energy + 6 * (1 + u.charge));
}

export function step(f) {
  if (f.over) return;
  const before = Math.floor(f.t); f.t += STEP;
  const second = Math.floor(f.t) > before, tired = f.t > TIRED_AT ? 1 + (f.t - TIRED_AT) * .03 : 1;
  for (const u of [...f.units]) {
    if (!u.alive) continue;
    for (const b of u.buffs) b.t -= STEP;
    if (second) for (const b of [...u.buffs]) {
      if (b.k === 'dot' && u.alive) hurt(f, b.src, u, b.v, { plain: false });
      if (b.k === 'hot') mend(f, b.src, u, b.v);
    }
    if (!u.alive) continue;
    if (u.buffs.some(b => b.t <= 0)) u.buffs = u.buffs.filter(b => b.t > 0);
    if (u.shield > 0 && (u.shieldT -= STEP) <= 0) u.shield = 0;
    while (u.phases?.length && ratio(u) <= u.phases[0].at) phase(f, u, u.phases.shift());
    if (has(u, 'stun')) continue;
    const quick = is(u, 'timeless'), speed = Math.min(MAX_SPEED, Math.max(.3, 1 + u.haste + sum(u, 'haste'))) * (quick ? 3 : 1), dt = STEP * speed;
    u.energy = Math.min(100, u.energy + STEP * 2.6 * (1 + u.charge));
    u.wait -= dt; for (const k in u.cds) u.cds[k] -= dt;
    if (u.act) { if ((u.act.t -= STEP) <= 1e-6) { const keep = u.atk; if (u.side) u.atk *= tired; land(f, u); u.atk = keep; } }
    if (u.busy > 0) { u.busy -= STEP; continue; }
    if (living(f, 1 - u.side).length) decide(f, u);
  }
  if (!living(f, 1).length) f.over = 'win';
  else if (!living(f, 0).length || f.t >= TIME_LIMIT) f.over = 'loss';
  if (f.over) tell(f, { e: 'over', win: f.over === 'win' });
}
function phase(f, u, p) {
  tell(f, { e: 'say', id: u.id, text: p.say });
  for (const b of p.buff || []) u.buffs.push({ ...b });
  for (const k of p.summon || []) { const m = enter(f, monsterUnit(k, u.level - 2), u.side); tell(f, { e: 'join', id: m.id }); }
}
export function runFight(f) { while (!f.over) step(f); return f; }

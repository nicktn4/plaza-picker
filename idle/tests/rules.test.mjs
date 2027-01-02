import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../rules.js';
import { CLASSES, EVENTS, CHESTS, TWISTS, KINDS, SKILLS, ROLES } from '../data.js';
import { TRAITS, AWAKENED } from '../awaken.js';
import { POWERS, TIERS } from '../powers.js';
import { startFight, runFight, monsterUnit } from '../fight.js';

// Seeded RNG for tests that need "random" choices (never Math.random).
function seeded(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addHero(s, id) {
  if (!s.heroes[id]) s.heroes[id] = { id, role: CLASSES[id].roles[0], stars: 0, look: 0, looks: [0], spare: [0, 0, 0, 0, 0], awake: [0, 0, 0, 0, 0], mastery: 0, ups: [], gear: {}, skills: [], ult: null };
  if (!s.team.includes(id)) s.team.push(id);
  return s.heroes[id];
}

// One road job, forced win. Farm jobs are really fought instead.
function forceWinJob(s) {
  const job = R.nextJob(s, true);
  if (job.kind === 'farm') { runFight(job.fight); R.finishJob(s, job); return job; }
  job.fight.over = 'win';
  R.finishJob(s, job);
  return job;
}

function playToBest(s, target, { resetPower = false } = {}) {
  for (let guard = 0; guard < 1000 && s.best < target; guard++) {
    if (resetPower) s.sincePower = 0;
    forceWinJob(s);
  }
  return s.best;
}

function freshUnits() {
  const hero = { hero: 'knight', name: CLASSES.knight.name, sprite: 'knight', color: CLASSES.knight.color,
    melee: true, rank: 'hero', size: 1, role: 'tank', maxHp: 200, hp: 200, atk: 12, def: 20,
    every: 1.7, crit: .05, dodge: .03, haste: 0, heal: 1, dmg: .8, charge: 0, threat: 8, skills: [], ult: null, perks: [] };
  return { heroes: [hero], monsters: [monsterUnit('brawler', 1), monsterUnit('spear', 1)] };
}

test('same seed, same fight', () => {
  const a = freshUnits(), b = freshUnits();
  const fa = runFight(startFight(a.heroes, a.monsters, 42, true));
  const fb = runFight(startFight(b.heroes, b.monsters, 42, true));
  assert.equal(fa.over, fb.over);
  assert.equal(fa.t, fb.t);
  assert.deepEqual(fa.units.map(u => u.hp), fb.units.map(u => u.hp));
  assert.deepEqual(fa.units.map(u => u.maxHp), fb.units.map(u => u.maxHp));
});

test('the save survives JSON', () => {
  const play60 = s => {
    for (let n = 0; n < 60; n++) {
      const job = R.nextJob(s, true);
      runFight(job.fight);
      R.finishJob(s, job);
      while (R.choose(s, 0)) { /* take choice 0 whenever there is one */ }
    }
  };
  const a = R.newState(4242);
  const b = JSON.parse(JSON.stringify(a));
  play60(a);
  play60(b);
  assert.deepEqual(a, b, 'cloned save diverged after 60 jobs');
});

test('every fight ends by 151 seconds', () => {
  for (let i = 0; i < 200; i++) {
    const s = R.newState(5000 + i * 131);
    const job = R.nextJob(s, true);
    runFight(job.fight);
    assert.ok(job.fight.over === 'win' || job.fight.over === 'loss',
      `seed ${5000 + i * 131}: fight did not end (over=${job.fight.over})`);
    assert.ok(job.fight.t <= 151, `seed ${5000 + i * 131}: fight took t=${job.fight.t}, expected at most 151`);
  }
  // Two units that can hardly hurt each other must still hit the time limit.
  const stalemate = (seed) => {
    const hero = { hero: 'knight', name: CLASSES.knight.name, sprite: 'knight', color: CLASSES.knight.color,
      melee: true, rank: 'hero', size: 1, role: 'tank', maxHp: 1000000, hp: 1000000, atk: 0.001, def: 0,
      every: 1.7, crit: 0, dodge: 0, haste: 0, heal: 0, dmg: 1, charge: 0, threat: 1, skills: [], ult: null, perks: [] };
    const monster = { kind: 'brawler', name: 'Stalemate', sprite: 'brawler', melee: true, rank: 'normal', size: 1, level: 1,
      maxHp: 1000000, hp: 1000000, atk: 0.001, def: 0, every: 1.7, crit: 0, dodge: 0, dmg: 1, heal: 0,
      haste: 0, charge: 0, threat: 1, skills: [], ult: null, perks: [], phases: [] };
    return runFight(startFight([hero], [monster], seed, true));
  };
  for (let i = 0; i < 50; i++) {
    const fight = stalemate(90000 + i * 7919);
    assert.equal(fight.over, 'loss', `stalemate ${i}: fight did not end in a loss (over=${fight.over}, t=${fight.t})`);
    assert.ok(fight.t <= 151, `stalemate ${i}: fight took t=${fight.t}, expected at most 151`);
  }
});

test('the road', () => {
  const specials = new Set(['elite', 'event', 'shop']);
  for (let seed = 0; seed < 50; seed++) {
    const s = R.newState(10000 + seed * 997);
    let prev = null;
    for (let n = 1; n <= 300; n++) {
      const first = R.placeAt(s, n), second = R.placeAt(s, n);
      assert.equal(first, second, `seed ${seed} stage ${n}: placeAt gave ${first} then ${second}`);
      if (n % 10 === 0) assert.equal(first, 'boss', `seed ${seed} stage ${n}: ${first}, expected boss`);
      else if (n % 10 === 5) assert.equal(first, 'chest', `seed ${seed} stage ${n}: ${first}, expected chest`);
      else if (n <= 3) assert.equal(first, 'fight', `seed ${seed} stage ${n}: ${first}, expected fight`);
      if (prev !== null && specials.has(prev) && specials.has(first) && prev === first)
        assert.fail(`seed ${seed}: two ${first} places in a row at stages ${n - 1} and ${n}`);
      prev = first;
    }
  }
});

test('losing', () => {
  const snapshot = s => JSON.stringify({
    gold: s.gold, xp: s.xp, level: s.level, bag: s.bag,
    gear: Object.fromEntries(R.party(s).map(h => [h.id, h.gear])),
    powers: s.powers, choices: s.choices, best: s.best,
  });
  const s = R.newState(777);
  const job = R.nextJob(s, true);
  assert.equal(job.kind, 'road', `expected a road job, got ${job.kind}`);
  const n = job.n, before = snapshot(s);
  job.fight.over = 'loss';
  R.finishJob(s, job);
  assert.equal(s.stage, Math.max(1, n - 3), `stage ${s.stage}, expected ${Math.max(1, n - 3)} after losing at ${n}`);
  assert.equal(s.farmLeft, 600, `farmLeft ${s.farmLeft}, expected 600 after one loss`);
  assert.equal(snapshot(s), before, 'gold, XP, level, bag, gear, powers, choices or best changed on a loss');
  const next = R.nextJob(s, true);
  assert.equal(next.kind, 'farm', `job after a loss is ${next.kind}, expected farm`);
  assert.equal(R.tryNow(s), true, 'tryNow did not end farming');
  assert.equal(s.farmLeft, 0, `farmLeft ${s.farmLeft}, expected 0 after tryNow`);
  assert.equal(R.tryNow(s), false, 'tryNow should return false when not farming');

  // Two losses in a row (the second after skipping the farm), then the cap.
  for (let loss = 2; loss <= 8; loss++) {
    const j = R.nextJob(s, true);
    assert.equal(j.kind, 'road', `loss ${loss}: expected a road job, got ${j.kind}`);
    j.fight.over = 'loss';
    R.finishJob(s, j);
    assert.equal(s.farmLeft, Math.min(3600, 600 * loss), `farmLeft ${s.farmLeft}, expected ${Math.min(3600, 600 * loss)} after ${loss} losses in a row`);
    assert.ok(s.farmLeft <= 3600, `farmLeft ${s.farmLeft} is above 3600`);
    if (loss < 8) R.tryNow(s);
  }
});

test('places pay once', () => {
  const s = R.newState(12345);
  playToBest(s, 20);
  assert.ok(s.stage > 20, `stage ${s.stage} after forcing wins to best 20`);
  const powersBefore = s.stats.powers;
  s.stage = 1;
  for (let guard = 0; guard < 1000 && s.stage <= 20; guard++) {
    s.sincePower = 0; // luck can no longer add a power-up on the way back
    forceWinJob(s);
  }
  assert.ok(s.stage > 20, `stage ${s.stage} after forcing wins back to 20`);
  assert.equal(s.stats.powers, powersBefore,
    `stats.powers grew by ${s.stats.powers - powersBefore} on a second pass with sincePower reset before every job`);
});

test('starters', () => {
  for (let seed = 0; seed < 30; seed++) {
    const s = R.newState(2027 + seed * 104729);
    let wizardAt = null, mysticAt = null;
    const observe = () => {
      if (s.heroes.wizard && wizardAt === null) wizardAt = s.best;
      if (s.heroes.mystic && mysticAt === null) mysticAt = s.best;
    };
    for (let guard = 0; guard < 1000 && !(s.heroes.wizard && s.heroes.mystic); guard++) {
      const job = R.nextJob(s, true);
      observe();
      if (job.kind === 'farm') { runFight(job.fight); R.finishJob(s, job); observe(); continue; }
      job.fight.over = 'win';
      R.finishJob(s, job);
      observe();
    }
    assert.ok(s.heroes.wizard, `seed ${seed}: Wizard never joined`);
    assert.ok(s.heroes.mystic, `seed ${seed}: Mystic never joined`);
    assert.equal(wizardAt, 3, `seed ${seed}: Wizard joined at best=${wizardAt}, expected exactly 3`);
    assert.equal(mysticAt, 6, `seed ${seed}: Mystic joined at best=${mysticAt}, expected exactly 6`);
  }
});

test('bosses', () => {
  // recruit is null before the first boss, even with tickets.
  const early = R.newState(88);
  early.tickets = 3;
  assert.equal(R.recruit(early), null, 'recruit gave someone before the first boss');

  const s = R.newState(88);
  let firstBossTickets = null, bossesChecked = 0;
  for (let guard = 0; guard < 1000 && s.bosses < 3; guard++) {
    const job = R.nextJob(s, true);
    if (job.kind !== 'road') { runFight(job.fight); R.finishJob(s, job); continue; }
    const powerChoicesBefore = s.choices.filter(c => c.kind === 'power').length;
    const fresh = job.n > s.best;
    job.fight.over = 'win';
    const got = R.finishJob(s, job);
    if (job.type === 'boss' && fresh) {
      bossesChecked++;
      const freshChoices = s.choices.filter(c => c.kind === 'power').slice(powerChoicesBefore);
      assert.equal(freshChoices.length, 1,
        `boss at stage ${job.n}: ${freshChoices.length} new power choices, expected exactly one`);
      assert.ok(freshChoices[0].tier >= 1,
        `boss at stage ${job.n}: power choice tier ${freshChoices[0].tier}, expected at least Rare (tier >= 1)`);
      if (bossesChecked === 1) {
        firstBossTickets = got.tickets;
        assert.ok(got.tickets >= 1, `first boss gave ${got.tickets} tickets, expected at least 1`);
      }
    }
  }
  assert.ok(bossesChecked >= 3, `only ${bossesChecked} fresh bosses checked`);
  const r = R.recruit(s);
  assert.ok(r, 'recruit returned null after bosses fell');
  assert.equal(r.id, 'rogue', `first recruit brought ${r.id}, expected rogue`);
  assert.ok(s.heroes.rogue, 'Rogue is not in the party after recruit');
});

test('power-ups hit one hero', () => {
  for (const [id, p] of Object.entries(POWERS)) {
    if (p.tier >= 1) assert.notEqual(p.who, 'party', `${id} is tier ${p.tier} but goes to the whole party`);
  }
  const all = Object.keys(CLASSES);
  for (let i = 0; i < 500; i++) {
    const s = R.newState(50000 + i * 37);
    for (const id of all) addHero(s, id);
    const tier = 1 + (i % 4);
    R.givePower(s, undefined, 0, tier);
    const c = R.topChoice(s);
    assert.ok(c, `dealt choice ${i}: topChoice returned null`);
    assert.equal(c.cards.length, 3, `dealt choice ${i}: ${c.cards.length} cards, expected 3`);
    assert.equal(new Set(c.cards.map(x => x.id)).size, 3, `dealt choice ${i}: cards are not three different powers`);
    for (const card of c.cards) {
      if (POWERS[card.id].tier < 1) continue;
      assert.ok(card.hero, `dealt choice ${i}: ${card.id} has no hero`);
      assert.ok(all.includes(card.hero), `dealt choice ${i}: ${card.id} hero ${card.hero} is not in the party`);
      if (Array.isArray(POWERS[card.id].who)) assert.ok(POWERS[card.id].who.includes(card.hero),
        `dealt choice ${i}: ${card.id} (classes ${POWERS[card.id].who}) was offered to ${card.hero}`);
      else if (POWERS[card.id].who !== 'any' && POWERS[card.id].who !== 'party')
        assert.equal(card.hero, POWERS[card.id].who,
          `dealt choice ${i}: ${card.id} (class ${POWERS[card.id].who}) was offered to ${card.hero}`);
      assert.ok(!R.powersOf(s, card.hero).includes(card.id), `dealt choice ${i}: ${card.hero} already owns ${card.id}`);
    }
  }
});

test('how often power-ups come', () => {
  const s = R.newState(999);
  s.farmLeft = 3600;
  const gaps = [];
  let run = 0;
  for (let i = 0; i < 400000; i++) {
    const before = s.stats.powers;
    const job = { kind: 'farm', type: 'fight', n: 1, got: R.nothing(), fight: { over: 'win', t: 0 } };
    R.finishJob(s, job);
    run++;
    if (s.stats.powers > before) { gaps.push(run); run = 0; }
  }
  assert.ok(gaps.length >= 2, `only ${gaps.length} power-ups in 400000 farm rewards`);
  const average = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  assert.ok(average >= 350 && average <= 560, `average gap ${average} is outside 350 to 560`);
  assert.ok(Math.max(...gaps) <= 2500, `longest gap ${Math.max(...gaps)} is over 2500`);
});

test('every power-up and every upgrade does something', () => {
  // Run the same 40 seeded fights with and without one id, for a hero who can have it.
  const run40 = build => {
    let time = 0, health = 0;
    for (let k = 0; k < 40; k++) {
      const s = build(k);
      const job = R.nextJob(s, true);
      runFight(job.fight);
      time += job.fight.t;
      health += job.fight.units.filter(u => u.side === 0).reduce((a, u) => a + u.hp, 0);
    }
    return { time, health };
  };
  const noEffect = [];
  for (const [id, p] of Object.entries(POWERS)) {
    if (id === 'learn' || id === 'lucky') continue; // these change rewards, not fights: see the next test
    const owner = p.who === 'party' || p.who === 'any' ? 'knight' : Array.isArray(p.who) ? p.who[0] : p.who;
    const build = withIt => k => {
      const s = R.newState(1234 + k * 7919);
      s.level = [20, 32, 50][k % 3]; s.bosses = 1; s.stage = s.best = [12, 20, 30][k % 3]; // easy fights and hard bosses, so healing and getting back up happen too
      for (const cid of Object.keys(CLASSES)) {
        const h = addHero(s, cid);
        h.skills = CLASSES[cid].skills.slice(0, 2);
        h.ult = CLASSES[cid].ults[0];
      }
      if (withIt) s.powers.push({ id, hero: p.who === 'party' ? null : owner, at: 0 });
      return s;
    };
    const withIt = run40(build(true)), without = run40(build(false));
    if (withIt.time === without.time && withIt.health === without.health) noEffect.push(`power:${id}`);
  }
  for (const [id, u] of Object.entries(R.UPGRADES)) {
    const owner = Object.keys(CLASSES).find(cid => CLASSES[cid].skills.includes(u.skill) || CLASSES[cid].ults.includes(u.skill));
    assert.ok(owner, `${id}: no class has skill ${u.skill}`);
    const build = withIt => k => {
      const s = R.newState(1234 + k * 7919);
      s.level = [20, 32, 50][k % 3]; s.bosses = 1; s.stage = s.best = [12, 20, 30][k % 3];
      for (const cid of Object.keys(CLASSES)) {
        const h = addHero(s, cid);
        h.skills = CLASSES[cid].skills.slice(0, 2);
        h.ult = CLASSES[cid].ults[0];
      }
      const h = s.heroes[owner];
      if (CLASSES[owner].ults.includes(u.skill)) {
        h.ult = u.skill;
        h.skills = CLASSES[owner].skills.slice(0, 2);
      } else {
        h.skills = [u.skill, ...CLASSES[owner].skills.filter(k => k !== u.skill).slice(0, 1)];
        h.ult = CLASSES[owner].ults[0];
      }
      if (withIt) h.ups = [id];
      return s;
    };
    const withIt = run40(build(true)), without = run40(build(false));
    if (withIt.time === without.time && withIt.health === without.health) noEffect.push(`upgrade:${id}`);
  }
  console.log(`NO-EFFECT IDS: ${noEffect.length ? noEffect.join(', ') : '(none)'}`);
  assert.deepEqual(noEffect, [], `ids that change nothing: ${noEffect.join(', ')}`);
});

test('Old Maps gives more experience and Four-Leaf Clover more gear', () => {
  const play = id => {
    const s = R.newState(77); let xp = 0, items = 0; if (id) for (let i = 0; i < 5; i++) s.powers.push({ id, hero: null, at: 0 });
    for (let i = 0; i < 20000; i++) { s.farmLeft = 3600; const got = R.finishJob(s, { kind: 'farm', type: 'fight', n: 10, fight: { over: 'win', t: 0 } }, R.nothing()); xp += got.xp; items += got.items.length; }
    return { xp, items };
  };
  const plain = play(null), learn = play('learn'), lucky = play('lucky');
  assert.ok(Math.abs(learn.xp / plain.xp - 1.4) < .03, `five Old Maps gave ${learn.xp / plain.xp} times the experience`);
  assert.ok(lucky.items / plain.items > 1.35 && lucky.items / plain.items < 1.9, `five clovers gave ${lucky.items / plain.items} times the gear`);
});

test('the bag never holds more than 60 items', () => {
  const s = R.newState(31337);
  let maxBag = 0, addedAfterFull = 0, wasFull = false;
  for (let guard = 0; guard < 2000; guard++) {
    s.gold = 100000;
    const job = R.nextJob(s, true);
    maxBag = Math.max(maxBag, s.bag.length);
    if (maxBag >= R.BAG) wasFull = true;
    assert.ok(s.bag.length <= R.BAG, `bag holds ${s.bag.length} items after nextJob`);
    if (job.kind === 'farm') { runFight(job.fight); R.finishJob(s, job); }
    else { job.fight.over = 'win'; R.finishJob(s, job); }
    maxBag = Math.max(maxBag, s.bag.length);
    if (maxBag >= R.BAG) wasFull = true;
    assert.ok(s.bag.length <= R.BAG, `bag holds ${s.bag.length} items after finishJob`);
    if (wasFull) addedAfterFull += job.got.items.length;
    if (maxBag >= R.BAG && addedAfterFull >= 60) break;
  }
  assert.ok(maxBag >= R.BAG, `bag never reached ${R.BAG} items (max ${maxBag})`);
  assert.ok(addedAfterFull >= 60, `only ${addedAfterFull} items added after the bag first reached ${R.BAG}, expected at least 60`);
});

test('nothing breaks', () => {
  const checkState = (s, where) => {
    for (const h of R.party(s)) {
      const t = R.heroStats(s, h.id);
      for (const [k, v] of Object.entries(t)) {
        if (typeof v === 'number') assert.ok(Number.isFinite(v) && v >= 0, `${where}: hero ${h.id} stat ${k} is ${v}`);
      }
    }
    for (const [k, v] of [['gold', s.gold], ['scrap', s.scrap], ['tickets', s.tickets], ['xp', s.xp], ['farmLeft', s.farmLeft], ['stage', s.stage], ['best', s.best]]) {
      assert.ok(Number.isFinite(v) && v >= 0, `${where}: ${k} is ${v}`);
    }
  };
  for (let game = 0; game < 40; game++) {
    const rnd = seeded(7000 + game * 7919);
    const s = R.newState(7000 + game * 7919);
    checkState(s, `game ${game} start`);
    for (let step = 0; step < 400; step++) {
      const where = `game ${game} step ${step}`;
      while (s.choices.length && rnd() < .8) {
        const c = R.topChoice(s);
        if (!c?.cards?.length) break;
        R.choose(s, Math.floor(rnd() * c.cards.length));
        checkState(s, `${where} choice`);
      }
      const ids = Object.keys(s.heroes);
      if (ids.length && rnd() < .5) {
        const id = ids[Math.floor(rnd() * ids.length)];
        const known = R.known(s, id);
        if (known.length) R.setSkill(s, id, known[Math.floor(rnd() * known.length)]);
        const ults = R.knownUlts(s, id);
        if (ults.length) R.setUlt(s, id, ults[Math.floor(rnd() * ults.length)]);
        const roles = CLASSES[id].roles;
        R.setRole(s, id, roles[Math.floor(rnd() * roles.length)]);
      }
      if (rnd() < .4) R.recruit(s);
      if (rnd() < .4) R.wearBest(s);
      if (rnd() < .3) R.breakMany(s, [true, false, false, false]);
      if (rnd() < .3) R.upgradeWorn(s);
      if (s.bag.length && rnd() < .3) R.equip(s, Object.keys(s.heroes)[Math.floor(rnd() * ids.length)], s.bag[Math.floor(rnd() * s.bag.length)].id);
      checkState(s, where);
      const job = R.nextJob(s, true);
      runFight(job.fight);
      for (const u of job.fight.units) {
        for (const [k, v] of [['hp', u.hp], ['maxHp', u.maxHp], ['atk', u.atk], ['def', u.def]]) {
          assert.ok(Number.isFinite(v) && v >= 0, `${where}: fight unit ${u.name} ${k} is ${v}`);
        }
      }
      for (const news of job.fight.news) if (typeof news.n === 'number')
        assert.ok(Number.isFinite(news.n) && news.n >= 0, `${where}: damage number ${news.n}`);
      R.finishJob(s, job);
      checkState(s, `${where} after job`);
    }
  }
});

test('away is limited to 12 hours and is quick', () => {
  const s = R.newState(55);
  assert.equal(R.away(s, 100 * 3600).seconds, 43200, 'away longer than 12 hours was not capped');
  const a = R.newState(55), b = R.newState(55);
  R.away(a, 12 * 3600);
  R.away(b, 100 * 3600);
  assert.equal(a.gold, b.gold, `12h gold ${a.gold} != 100h gold ${b.gold}`);
  const c = R.newState(55);
  const start = performance.now();
  const got = R.away(c, 12 * 3600);
  const elapsed = performance.now() - start;
  assert.equal(got.seconds, 43200, `away(12h).seconds is ${got.seconds}, expected 43200`);
  assert.ok(elapsed < 4000, `away(12h) took ${elapsed.toFixed(0)}ms, expected under 4000ms`);
});

// Helpers for the party/visits tests below.
function addAllHeroes(s) {
  for (const id of Object.keys(CLASSES)) if (!s.heroes[id]) s.heroes[id] = { id, role: CLASSES[id].roles[0], stars: 0, look: 0, looks: [0], spare: [0, 0, 0, 0, 0], awake: [0, 0, 0, 0, 0], mastery: 0, ups: [], gear: {}, skills: [], ult: null };
  return s;
}
function realVisit(seed, stage, wantType) {
  for (let attempt = 0; attempt < 500; attempt++) {
    const s = R.newState(seed * 100003 + attempt);
    s.best = stage - 1; s.stage = stage; s.gold = 100000; s.autoBreak = [false, false, false, false];
    addAllHeroes(s);
    const before = JSON.stringify({ gold: s.gold, xp: s.xp, scrap: s.scrap, bag: s.bag.length, choices: s.choices.length, tickets: s.tickets });
    R.nextJob(s, true);
    const v = s.visits.find(x => x.n === stage);
    if (v && v.type === wantType) return { s, v, before };
  }
  assert.fail(`no ${wantType} visit at stage ${stage} in 500 seeds`);
}

test('every ticket brings someone new until all eight classes have joined', () => {
  for (let seed = 0; seed < 40; seed++) {
    const s = R.newState(31000 + seed * 131);
    playToBest(s, 6); // wizard and mystic join as starters
    assert.ok(s.heroes.wizard && s.heroes.mystic);
    s.bosses = 1; s.tickets = 100;
    const first = R.recruit(s);
    assert.equal(first?.id, 'rogue', `seed ${seed}: first recruit ${first?.id}, expected rogue`);
    const seen = new Set(['knight', 'wizard', 'mystic', 'rogue']);
    while (R.missing(s).length) {
      const r = R.recruit(s);
      assert.ok(r?.fresh, `seed ${seed}: recruit ${JSON.stringify(r)} while classes were missing`);
      assert.ok(!seen.has(r.id), `seed ${seed}: recruited ${r.id} twice`);
      seen.add(r.id);
    }
    assert.equal(Object.keys(s.heroes).length, 8, `seed ${seed}: ${Object.keys(s.heroes).length} heroes`);
    assert.equal(s.tickets, 100 - 5, `seed ${seed}: tickets not spent one per recruit`);
  }
  // After everyone has joined, tickets give stars, never more than 5.
  for (let seed = 0; seed < 10; seed++) {
    const s = R.newState(44000 + seed * 97); s.bosses = 1; s.tickets = 200;
    addAllHeroes(s);
    for (let i = 0; i < 200; i++) { const r = R.recruit(s); if (r?.stars !== undefined) assert.ok(r.stars <= 5, `stars ${r.stars} over 5`); }
    assert.ok(Object.values(s.heroes).every(h => h.stars <= 5), 'a hero went over 5 stars');
    assert.ok(Object.values(s.heroes).some(h => h.stars === 5), 'no hero reached 5 stars after 200 recruits');
  }
  // A new hero catches up: as many skill choices as the team has upgrades on average,
  // and those choices only offer that hero (or mastery).
  for (let seed = 0; seed < 20; seed++) {
    const s = R.newState(55000 + seed * 53); s.bosses = 1; s.tickets = 10; s.choices = [];
    s.heroes.knight.ups = ['bash_split', 'bash_long', 'cleave_weak'];
    const before = s.choices.length;
    const r = R.recruit(s);
    assert.equal(r.id, 'rogue');
    const added = s.choices.slice(before);
    assert.equal(added.length, 3, `seed ${seed}: new hero got ${added.length} choices, expected average 3`);
    assert.ok(added.every(c => c.kind === 'skill' && c.hero === 'rogue'));
    while (s.choices.length) {
      const c = R.topChoice(s);
      if (!c?.cards) break;
      for (const card of c.cards) assert.ok(card.hero === 'rogue' || card.id === 'mastery', `card ${card.id} for ${card.hero}, expected rogue or mastery`);
      R.choose(s, 0);
    }
  }
});

test('team: places, no duplicates, no empty team, gear is not lost or copied', () => {
  for (let game = 0; game < 12; game++) {
    const rnd = seeded(66000 + game * 7919);
    const s = R.newState(66000 + game * 7919);
    s.bosses = 1; s.tickets = 1000; s.autoBreak = [false, false, false, false];
    addAllHeroes(s);
    // Give every hero some gear so swaps have something to move.
    for (const id of Object.keys(s.heroes)) {
      const it = R.makeItem(s, 5, {});
      s.heroes[id].gear[it.slot] = it;
    }
    const gearIds = () => Object.values(s.heroes).flatMap(h => Object.values(h.gear).map(i => i.id)).sort((a, b) => a - b);
    for (let step = 0; step < 200; step++) {
      const where = `game ${game} step ${step}`;
      const op = Math.floor(rnd() * 4);
      const benchIds = R.bench(s).map(h => h.id);
      if (op === 0 && benchIds.length && s.team.length < R.places(s)) {
        assert.equal(R.swap(s, benchIds[Math.floor(rnd() * benchIds.length)]), true, `${where}: swap into empty place failed`);
      } else if (op === 1 && benchIds.length && s.team.length >= 2) {
        const comes = benchIds[Math.floor(rnd() * benchIds.length)];
        const goes = s.team[Math.floor(rnd() * s.team.length)];
        const before = gearIds();
        assert.equal(R.swap(s, comes, goes), true, `${where}: swap ${comes} for ${goes} failed`);
        assert.deepEqual(gearIds(), before, `${where}: swap lost or copied gear`);
      } else if (op === 2 && s.team.length >= 2) {
        assert.equal(R.rest(s, s.team[Math.floor(rnd() * s.team.length)]), true, `${where}: rest failed`);
      } else if (op === 3) {
        R.recruit(s);
      }
      assert.ok(s.team.length <= R.places(s), `${where}: team ${s.team.length} over places ${R.places(s)}`);
      assert.ok(s.team.length >= 1, `${where}: team is empty`);
      assert.equal(new Set(s.team).size, s.team.length, `${where}: duplicate in team ${s.team}`);
      assert.ok(s.team.every(id => s.heroes[id]), `${where}: team member ${s.team} has no hero`);
      const job = R.nextJob(s, true);
      for (const u of job.fight.units) if (u.side === 0) assert.ok(s.team.includes(u.hero), `${where}: ${u.hero} fights but is not on the team`);
    }
  }
});

test('old saves: migrate turns v2 into v5, keeping heroes, gear, powers and gold', () => {
  assert.equal(R.migrate(null), null);
  assert.equal(R.migrate({ v: 1 }), null);
  assert.equal(R.migrate({ v: 0 }), null);
  for (let seed = 0; seed < 5; seed++) {
    const s = R.newState(77000 + seed * 211);
    playToBest(s, 6); // wizard and mystic join as starters
    assert.ok(s.heroes.wizard && s.heroes.mystic);
    s.gold = 12345; s.tickets = 7;
    s.powers.push({ id: 'giant', hero: 'knight', at: 0 });
    const old = JSON.parse(JSON.stringify(s));
    // Turn it into the v2 form, as the job describes.
    delete old.team; delete old.visits; delete old.bless; delete old.autoBreak; delete old.keepBetter;
    old.v = 2; old.dropCommons = true;
    old.heroes.wizard.stars = 2; old.heroes.mystic.stars = 1;
    const heroesBefore = JSON.parse(JSON.stringify(old.heroes));
    const out = R.migrate(old);
    assert.ok(out, `seed ${seed}: migrate returned null`);
    assert.equal(out.v, 5, `seed ${seed}: migrated save is v${out.v}`);
    assert.equal(out.tickets, 10, `seed ${seed}: tickets ${out.tickets}, expected 7 + 3 back`);
    const heroesExpected = JSON.parse(JSON.stringify(heroesBefore));
    for (const h of Object.values(heroesExpected)) {
      Object.assign(h, { look: 0, looks: [0], spare: [Math.max(0, h.stars - 1 + 1), 0, 0, 0, 0], awake: [0, 0, 0, 0, 0] });
    }
    assert.deepEqual(out.heroes, heroesExpected, `seed ${seed}: heroes changed by migrate beyond look/looks/spare/awake`);
    assert.equal(out.gold, 12345, `seed ${seed}: gold changed by migrate`);
    assert.deepEqual(out.powers, s.powers, `seed ${seed}: powers changed by migrate`);
    assert.ok(Array.isArray(out.team) && out.team.length >= 1, `seed ${seed}: no team`);
    assert.deepEqual(out.visits, []);
    assert.equal(out.bless, null);
    assert.equal(out.dropCommons, undefined);
    assert.deepEqual(out.autoBreak, [true, false, false, false]);
    assert.equal(out.keepBetter, true);
    for (let n = 0; n < 60; n++) {
      const job = R.nextJob(out, true);
      if (job.kind === 'farm') { runFight(job.fight); R.finishJob(out, job); }
      else { job.fight.over = 'win'; R.finishJob(out, job); }
      while (R.choose(out, 0)) { /* take choice 0 whenever there is one */ }
    }
  }
});

test('places: a visit waits for a choice and gives nothing before then', () => {
  for (const type of ['event', 'shop']) {
    const { s, v, before } = realVisit(91000, 21, type);
    assert.equal(s.visits.length, 1, `${type}: ${s.visits.length} visits after one place`);
    assert.equal(JSON.stringify({ gold: s.gold, xp: s.xp, scrap: s.scrap, bag: s.bag.length, choices: s.choices.length, tickets: s.tickets }), before, `${type}: a visit gave something before a choice`);
  }
  // Chest visits, too (stage 25 is always a chest).
  const { s: cs, v: cv } = realVisit(91000, 25, 'chest');
  assert.equal(cs.visits.length, 1);
  // pickAt removes it; choosing twice returns null.
  const { s: es, v: ev } = realVisit(91000, 21, 'event');
  const first = R.pickAt(es, ev.id, 0);
  assert.ok(first, 'first pickAt returned null');
  assert.equal(es.visits.length, 0, 'pickAt did not remove the visit');
  assert.equal(R.pickAt(es, ev.id, 0), null, 'second pickAt did not return null');
  // leaveAt removes it.
  const { s: ls, v: lv } = realVisit(91000, 21, 'event');
  assert.equal(R.leaveAt(ls, lv.id), true);
  assert.equal(ls.visits.length, 0);
  assert.equal(R.leaveAt(ls, lv.id), false, 'leaveAt twice did not return false');
  // A choice that costs too much returns null and changes nothing.
  const poor = R.newState(42); poor.gold = 0;
  poor.visits = [{ id: 99, n: 20, type: 'event', event: 'cart' }];
  assert.equal(R.pickAt(poor, 99, 1), null, 'unaffordable choice was taken');
  assert.equal(poor.gold, 0); assert.equal(poor.visits.length, 1);
  // A choice needing a missing hero returns null and changes nothing.
  const noRogue = R.newState(43); noRogue.gold = 100000; noRogue.autoBreak = [false, false, false, false];
  noRogue.visits = [{ id: 98, n: 20, type: 'event', event: 'vault' }];
  assert.equal(R.pickAt(noRogue, 98, 0), null, 'choice needing the Rogue was taken without her');
  assert.equal(noRogue.gold, 100000); assert.equal(noRogue.visits.length, 1);
  // Never more than R.VISITS.
  const s = R.newState(123456);
  for (let guard = 0; guard < 200; guard++) {
    const job = R.nextJob(s, true);
    if (job.kind === 'farm') { runFight(job.fight); R.finishJob(s, job); }
    else { job.fight.over = 'win'; R.finishJob(s, job); }
    assert.ok(s.visits.length <= R.VISITS, `visits ${s.visits.length} over ${R.VISITS}`);
  }
});

test('every choice of every event and chest works', () => {
  const checkFx = (s, v, c, out, res, before) => {
    const fx = out.fx, n = v.n;
    if (fx.gold !== undefined) assert.equal(s.gold, before.gold - R.costAt(v, c) + Math.round(fx.gold * (4 + n * 1.6) * .6), 'gold mismatch');
    if (fx.scrap) assert.equal(s.scrap - before.scrap, fx.scrap + n, 'scrap mismatch');
    if (fx.ticket) assert.equal(s.tickets - before.tickets, fx.ticket, 'ticket mismatch');
    if (fx.bless) assert.deepEqual(s.bless, fx.bless, 'bless mismatch');
    if (fx.level) assert.equal(s.level - before.level, fx.level, 'level mismatch');
    if (fx.xp) {
      assert.ok((s.level > before.level) || (s.xp - before.xp === Math.round(fx.xp * (9 + n * 4))), `xp mismatch: level ${before.level}->${s.level}, xp ${before.xp}->${s.xp}`);
    }
    if (fx.power !== undefined) {
      assert.equal(s.choices.length - before.choices, 1, 'power choice not added');
      assert.ok(s.choices.at(-1).tier >= fx.power, `power tier ${s.choices.at(-1).tier} under ${fx.power}`);
    }
    if (fx.item !== undefined) assert.ok(res.items[0]?.r >= fx.item, `first item rarity ${res.items[0]?.r} under ${fx.item}`);
    if (fx.item2 !== undefined) assert.ok(res.items[1]?.r >= fx.item2, `second item rarity ${res.items[1]?.r} under ${fx.item2}`);
    if (fx.relic !== undefined) {
      const relic = res.items.find(i => i.slot === 'relic');
      assert.ok(relic, 'no relic item');
      assert.ok(relic.r >= fx.relic, `relic rarity ${relic.r} under ${fx.relic}`);
    }
  };
  const sources = [...EVENTS.map(e => ({ e, isEvent: true })), { e: CHESTS, isEvent: false }];
  for (const { e, isEvent } of sources) {
    for (const [ci, c] of e.choices.entries()) {
      for (const out of c.out) {
        let done = false;
        for (let seed = 0; seed < 3000 && !done; seed++) {
          const s = R.newState(100000 + seed * 7919);
          s.gold = 1000000; s.autoBreak = [false, false, false, false];
          addAllHeroes(s);
          s.visits = [{ id: 1, n: 20, type: isEvent ? 'event' : 'chest', ...(isEvent ? { event: e.id } : {}) }];
          const before = { gold: s.gold, scrap: s.scrap, xp: s.xp, level: s.level, tickets: s.tickets, choices: s.choices.length };
          const res = R.pickAt(s, 1, ci);
          assert.ok(res, `${e.id} choice ${ci} seed ${seed}: pickAt returned null`);
          if (res.text !== out.text) continue;
          checkFx(s, s.visits[0] || { n: 20 }, c, out, res, before);
          done = true;
        }
        assert.ok(done, `${e.id} choice ${ci} out "${out.text}" never happened in 3000 seeds`);
      }
    }
  }
});

test('shop: buying takes exactly the price, sells once, never on credit', () => {
  const { s, v } = realVisit(121000, 21, 'shop');
  const stock = v.stock;
  assert.ok(stock.length >= 6, `shop stock ${stock.length}`);
  // Every item kind, bought once.
  for (const [index, o] of stock.entries()) {
    const goldBefore = s.gold;
    assert.equal(R.buyAt(s, v.id, index), true, `buyAt ${o.kind} index ${index} failed`);
    assert.equal(s.gold, goldBefore - o.price, `buyAt ${o.kind} took ${goldBefore - s.gold}, expected ${o.price}`);
    assert.equal(o.sold, true, `buyAt ${o.kind} did not mark sold`);
    const afterFirst = s.gold;
    assert.equal(R.buyAt(s, v.id, index), false, `buyAt ${o.kind} sold twice`);
    assert.equal(s.gold, afterFirst, `second buyAt ${o.kind} took gold`);
    if (o.kind === 'item') assert.ok(s.bag.some(i => i.id === o.item.id), 'bought item not in bag');
  }
  // Never on credit.
  const poor = R.newState(7); poor.gold = 0;
  poor.visits = [{ id: 5, n: 20, type: 'shop', stock: [{ kind: 'ticket', price: 100 }] }];
  assert.equal(R.buyAt(poor, 5, 0), false, 'buyAt sold on credit');
  assert.equal(poor.gold, 0);
  // Every kind does what it says.
  const check = (kind, expect) => {
    const t = R.newState(8); t.gold = 100000; t.autoBreak = [false, false, false, false];
    const item = R.makeItem(t, 5, {});
    t.visits = [{ id: 6, n: 20, type: 'shop', stock: [{ kind, price: 10, item }] }];
    assert.equal(R.buyAt(t, 6, 0), true, `buyAt ${kind} failed`);
    expect(t);
  };
  check('ticket', t => assert.equal(t.tickets, 1, 'ticket stock did not give a ticket'));
  check('star', t => assert.equal(t.choices.length, 1, 'star stock did not give a power choice'));
  check('tonic', t => assert.deepEqual(t.bless, { k: 'atk', v: .25, n: 30 }, 'tonic did not give the blessing'));
  check('item', t => assert.equal(t.bag.length, 1, 'item stock did not reach the bag'));
});

test('auto breakdown: autoBreak, keepBetter and locked items', () => {
  const fake = (id, r, aff) => ({ id, slot: 'weapon', r, lv: 5, up: 0, aff, perk: null });
  const s = R.newState(131000); s.autoBreak = [false, false, false, false]; s.keepBetter = true;
  // The team wears a weak weapon; the bag has a strong common and a weak common.
  s.heroes.knight.gear.weapon = fake(1000, 0, [['atk', 1]]);
  const strong = fake(1001, 0, [['atk', 30]]), weak = fake(1002, 0, [['atk', 1]]);
  s.bag = [strong, weak];
  assert.equal(R.setAuto(s, 0, true), R.scrapValue(weak), 'setAuto did not break only the weak common');
  assert.deepEqual(s.bag.map(i => i.id), [1001], 'keepBetter common was broken down');
  // Locked items are never broken by setAuto.
  const locked = fake(1003, 0, [['atk', 1]]); locked.lock = true; s.bag.push(locked);
  assert.equal(R.setAuto(s, 0, true), 0, 'setAuto broke a locked item');
  assert.ok(s.bag.some(i => i.id === 1003));
  // With keepBetter off, the better common goes too; materials are exact.
  s.keepBetter = false;
  const scrapBefore = s.scrap;
  R.breakMany(s, [true, false, false, false]);
  assert.equal(s.scrap - scrapBefore, R.scrapValue(strong), 'materials not exactly scrapValue');
  assert.ok(!s.bag.some(i => i.id === 1001), 'better common survived with keepBetter off');
  assert.ok(s.bag.some(i => i.id === 1003), 'locked item broken by breakMany');
  // A locked item is never broken by a full bag: fill the bag, then buy a shop item.
  const { s: full, v } = realVisit(131000, 21, 'shop');
  full.autoBreak = [false, false, false, false];
  while (full.bag.length < R.BAG) full.bag.push({ ...fake(2000 + full.bag.length, 0, [['atk', 1]]), lock: true });
  full.gold = 1000000;
  assert.equal(R.buyAt(full, v.id, 0), true, 'buyAt on a full bag failed');
  assert.ok(full.bag.filter(i => i.lock).length >= R.BAG - 1, 'locked items were broken by a full bag');
});

test('blessings: right stat by exactly the share, end after exactly n fights', () => {
  const s = R.newState(141000);
  const base = R.heroStats(s, 'knight');
  s.bless = { k: 'atk', v: .5, n: 2 };
  assert.ok(Math.abs(R.heroStats(s, 'knight').atk - base.atk * 1.5) < 1e-9, 'atk blessing wrong');
  assert.equal(R.heroStats(s, 'knight').hp, base.hp, 'atk blessing changed hp');
  const fight = () => R.finishJob(s, { kind: 'farm', type: 'fight', n: 1, fight: { over: 'win', t: 0 } });
  fight();
  assert.ok(s.bless, 'blessing ended after 1 of 2 fights');
  assert.ok(Math.abs(R.heroStats(s, 'knight').atk - base.atk * 1.5) < 1e-9);
  fight();
  assert.equal(s.bless, null, 'blessing did not end after exactly 2 fights');
  assert.equal(R.heroStats(s, 'knight').atk, base.atk);
  // A curse (negative) never makes a stat zero or less.
  s.bless = { k: 'hp', v: -.5, n: 1 };
  const cursed = R.heroStats(s, 'knight');
  assert.ok(cursed.hp > 0 && cursed.hp < base.hp, 'hp curse wrong');
  assert.ok(R.heroStats(s, 'knight').atk > 0);
});

test('twists: none early or off fights, same stage same twist, giant drops Rare or better', () => {
  for (const s of [R.newState(151000), R.newState(22222)]) {
    for (let n = 1; n <= 6; n++) assert.equal(R.twistAt(s, n), null, `twist at stage ${n}`);
    for (const n of [10, 15, 20, 25]) assert.equal(R.twistAt(s, n), null, `twist on a ${R.placeAt(s, n)} at stage ${n}`);
  }
  for (let seed = 0; seed < 30; seed++) {
    const s = R.newState(151000 + seed * 131);
    for (let n = 7; n <= 30; n++) assert.equal(R.twistAt(s, n), R.twistAt(s, n), `twist at stage ${n} changed`);
  }
  assert.ok(Object.keys(TWISTS).length >= 4, 'no twists defined');
  // A giant always drops Rare or better when first beaten.
  let giantChecked = false;
  for (let seed = 0; seed < 200 && !giantChecked; seed++) {
    const s = R.newState(160000 + seed * 7919);
    for (let stage = 7; stage <= 40 && !giantChecked; stage++) {
      if (R.twistAt(s, stage) !== 'giant' || R.placeAt(s, stage) !== 'fight') continue;
      s.best = stage - 1; s.stage = stage; s.autoBreak = [false, false, false, false];
      const job = R.nextJob(s, true);
      assert.equal(job.twist, 'giant');
      job.fight.over = 'win';
      const got = R.finishJob(s, job);
      assert.ok(got.items.some(i => i.r >= 1), `giant at stage ${stage} seed ${seed} dropped no Rare or better`);
      // Passing the stage again gives no extra: best does not grow again.
      s.stage = stage; s.best = stage;
      const again = R.nextJob(s, true);
      again.fight.over = 'win';
      R.finishJob(s, again);
      assert.equal(s.best, stage, 're-passing a stage raised best');
      giantChecked = true;
    }
  }
  assert.ok(giantChecked, 'never found a giant stage in 200 seeds');
});
test('no mix of power-ups can go on forever', () => {
  const s = R.newState(5); s.bosses = 30; s.best = 299; s.level = 90; // far beyond what a week of play gives
  for (const id of ['knight', 'wizard', 'mystic', 'rogue']) {
    addHero(s, id); const h = s.heroes[id]; h.skills = CLASSES[id].skills.slice(0, 2); h.ult = CLASSES[id].ults[0];
    for (const [k, p] of Object.entries(POWERS)) if (p.who === 'any' || Array.isArray(p.who) && p.who.includes(id)) s.powers.push({ id: k, hero: id, at: 1 });
  }
  for (let k = 0; k < 10; k++) { s.rng = k * 991; s.stage = 600; s.farmLeft = 0; const job = R.nextJob(s, true); runFight(job.fight); assert.equal(job.fight.over, 'loss', 'a party with every power-up beat the boss of stage 600'); }
});

test('three places before the first boss, four after, and the last hero cannot leave', () => {
  const s = R.newState(8); assert.equal(R.places(s), 3); s.bosses = 1; assert.equal(R.places(s), 4); s.bosses = 9; assert.equal(R.places(s), 4);
  assert.deepEqual(s.team, ['knight']); assert.equal(R.rest(s, 'knight'), false); assert.deepEqual(s.team, ['knight']);
  s.tickets = 20; while (R.missing(s).length && R.recruit(s)); assert.equal(s.team.length, 4);
});

test('a choice with a price takes exactly that price', () => {
  let checked = 0;
  for (const e of EVENTS) e.choices.forEach((c, i) => {
    if (!c.cost) return; const s = R.newState(60 + checked); s.gold = 50000; s.visits = [{ id: 1, n: 20, type: 'event', event: e.id }];
    const cost = R.costAt(s.visits[0], c), got = R.nothing(); assert.ok(cost > 0); assert.ok(R.pickAt(s, 1, i, got)); assert.equal(s.gold, 50000 - cost + got.gold, `${e.id}: ${c.label}`); checked++;
  });
  assert.ok(checked >= 3);
});

test('every giant drops Rare gear or better, the first time', () => {
  let giants = 0;
  for (let seed = 0; seed < 60; seed++) {
    const s = R.newState(900 + seed * 13); let n = 7; while (R.twistAt(s, n) !== 'giant') n++;
    s.stage = n; s.best = n - 1; const job = R.nextJob(s, true); assert.equal(job.twist, 'giant'); job.fight.over = 'win';
    const got = R.finishJob(s, job, R.nothing()); assert.ok(got.items.some(i => i.r >= 1), `seed ${seed}: no good gear`); giants++;
  }
  assert.equal(giants, 60);
});

test('falling stars: never before the first boss, then about one in 600 fights', () => {
  const quietWin = () => ({ kind: 'farm', type: 'fight', n: 1, fight: { over: 'win', t: 0, quiet: true } });
  const s = R.newState(171000);
  for (let i = 0; i < 5000; i++) R.finishJob(s, quietWin());
  assert.equal(s.tickets, 0, 'a star fell before the first boss');
  assert.equal(s.starDue, false);
  const after = R.newState(171001); after.bosses = 1;
  let ticketsBefore = after.tickets, gap = 0, gaps = [];
  for (let i = 0; i < 300000; i++) {
    R.finishJob(after, quietWin()); gap++;
    if (after.tickets > ticketsBefore) { gaps.push(gap); gap = 0; ticketsBefore = after.tickets; }
  }
  assert.ok(gaps.length >= 100, `only ${gaps.length} stars in 300000 fights`);
  const average = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  assert.ok(average >= 240 && average <= 370, `average gap ${average.toFixed(1)} outside 240 to 370`);
});

test('a star on screen: due, then caught exactly once', () => {
  const s = R.newState(181000); s.bosses = 1;
  let before = s.tickets, due = false;
  for (let i = 0; i < 200000 && !due; i++) {
    before = s.tickets;
    R.nextJob(s, false);
    if (s.starDue) { assert.equal(s.tickets, before, 'tickets changed while the star was only due'); due = true; }
  }
  assert.ok(due, 'starDue never happened in 200000 nextJobs');
  assert.equal(R.catchStar(s), true, 'first catchStar did not return true');
  assert.equal(s.tickets, 1, `catchStar gave ${s.tickets} stars, expected 1`);
  assert.equal(s.starDue, false);
  assert.equal(R.catchStar(s), false, 'second catchStar did not return false');
  assert.equal(s.tickets, 1, 'second catchStar gave a star');
  // starDue survives JSON.
  const j = R.newState(181999); j.starDue = true;
  const copy = JSON.parse(JSON.stringify(j));
  assert.equal(copy.starDue, true, 'starDue lost in JSON');
  assert.equal(R.catchStar(copy), true);
  assert.equal(copy.tickets, 1);
  // away also catches a waiting star.
  const a = R.newState(182001); a.starDue = true; a.tickets = 0; a.sinceStar = 0;
  const got = R.away(a, 60);
  assert.equal(a.starDue, false, 'away did not catch the waiting star');
  assert.ok(got.tickets >= 1 && a.tickets >= 1, 'away gave no star for the waiting star');
});

test('look chances follow LOOK_ODDS over 40000 recruits', () => {
  const s = R.newState(191000); s.bosses = 1; addAllHeroes(s);
  const counts = [0, 0, 0, 0, 0];
  for (let i = 0; i < 40000; i++) {
    s.tickets = 10000; s.dull = 0; s.recruits = 50;
    counts[R.recruit(s).look]++;
  }
  for (let k = 0; k <= 3; k++) {
    const expected = 40000 * R.LOOK_ODDS[k];
    assert.ok(Math.abs(counts[k] - expected) / expected <= .15, `look ${k}: ${counts[k]} vs expected ${expected} (over 15% out)`);
  }
  const expected4 = 40000 * R.LOOK_ODDS[4];
  assert.ok(Math.abs(counts[4] - expected4) / expected4 <= .30, `look 4: ${counts[4]} vs expected ${expected4} (over 30% out)`);
});

test('luck control: early stars and no long dull runs', () => {
  for (let seed = 0; seed < 300; seed++) {
    const s = R.newState(201000 + seed * 37); s.bosses = 1; addAllHeroes(s);
    s.tickets = 1000;
    const looks = [];
    for (let i = 0; i < 5; i++) looks.push(R.recruit(s).look);
    assert.ok(looks[1] >= 1, `seed ${seed}: 2nd star look ${looks[1]}, expected 1 or higher`);
    assert.ok(looks[4] >= 2, `seed ${seed}: 5th star look ${looks[4]}, expected 2 or higher`);
  }
  for (let seed = 0; seed < 300; seed++) {
    const s = R.newState(301000 + seed * 41); s.bosses = 1; addAllHeroes(s); s.tickets = 1000;
    let run = 0, worst = 0;
    for (let i = 0; i < 200; i++) { run = R.recruit(s).look < 2 ? run + 1 : 0; worst = Math.max(worst, run); }
    assert.ok(worst < 12, `seed ${seed}: ${worst} stars in a row below look 2`);
  }
});

test('duplicates: one rank up to 5, new looks once and worn if rarer, a spare at rank 5', () => {
  const s = R.newState(211000); s.bosses = 1; addAllHeroes(s);
  let sawRankUp = false, sawNewLook = false, sawRank5Owned = false, sawRank5New = false;
  for (let guard = 0; guard < 5000 && !(sawRankUp && sawNewLook && sawRank5Owned && sawRank5New); guard++) {
    s.tickets = 10000; s.dull = 0; s.recruits = 50;
    const before = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(s.heroes).map(([id, h]) => [id, { stars: h.stars, looks: [...h.looks], look: h.look, spare: [...h.spare] }]))));
    const scrapBefore = s.scrap, goldBefore = s.gold;
    const r = R.recruit(s);
    assert.ok(r, 'recruit returned null');
    assert.equal(r.scrap, undefined, 'recruit still returns scrap');
    assert.equal(s.scrap, scrapBefore, 'recruit changed materials');
    assert.equal(s.gold, goldBefore, 'recruit changed gold');
    const h = s.heroes[r.id];
    if (r.fresh) { assert.equal(r.spare, 0, 'a new hero started with a spare'); continue; }
    if (before[r.id].stars < 5) {
      assert.equal(r.rank, before[r.id].stars + 1, `${r.id}: rank ${before[r.id].stars} -> ${r.rank}, expected exactly one more`);
      assert.equal(h.stars, r.rank);
      sawRankUp = true;
    }
    if (r.newLook) {
      assert.ok(h.looks.includes(r.look) && h.looks.filter(x => x === r.look).length === 1, `look ${r.look} not added once`);
      if (r.look > before[r.id].look) assert.equal(h.look, r.look, 'rarer look not worn');
      assert.equal(r.spare, 0, 'a new look also gave a spare');
      sawNewLook = true;
      if (before[r.id].stars >= 5) sawRank5New = true;
    } else {
      assert.equal(h.spare[r.look], before[r.id].spare[r.look] + 1, `${r.id}: spare[${r.look}] ${before[r.id].spare[r.look]} -> ${h.spare[r.look]}`);
      assert.equal(r.spare, h.spare[r.look], 'recruit did not return the new spare count');
      if (before[r.id].stars >= 5) sawRank5Owned = true;
    }
  }
  assert.ok(sawRankUp && sawNewLook && sawRank5Owned && sawRank5New, `not all cases seen: rankUp=${sawRankUp} newLook=${sawNewLook} rank5Owned=${sawRank5Owned} rank5New=${sawRank5New}`);
});

test('look bonus: exactly LOOK_BONUS of the rarest look owned, whatever is worn', () => {
  const s = R.newState(221000);
  const base = R.heroStats(s, 'knight');
  assert.equal(s.heroes.knight.look, 0);
  for (const worn of [0, 1, 2]) {
    s.heroes.knight.looks = [0, 1, 2]; s.heroes.knight.look = worn;
    const t = R.heroStats(s, 'knight');
    assert.ok(Math.abs(t.atk - base.atk * (1 + R.LOOK_BONUS[2])) < 1e-9, `worn ${worn}: atk ${t.atk} vs expected ${base.atk * 1.07}`);
    assert.ok(Math.abs(t.hp - base.hp * (1 + R.LOOK_BONUS[2])) < 1e-9, `worn ${worn}: hp ${t.hp} vs expected ${base.hp * 1.07}`);
  }
  assert.equal(R.setLook(s, 'knight', 3), false, 'setLook accepted an unowned look');
  assert.equal(s.heroes.knight.look, 2, 'refused setLook changed the worn look');
  assert.equal(R.setLook(s, 'knight', 1), true);
  assert.equal(s.heroes.knight.look, 1);
});

test('families: every class in exactly one family, makeItem respects kinds and types', () => {
  const who = Object.values(KINDS).flatMap(k => k.who);
  assert.equal(who.length, 8, `classes in families: ${who}`);
  assert.equal(new Set(who).size, 8, 'a class is in two families');
  const s = R.newState(231000);
  let wa = 0, fitsTeam = 0;
  for (let i = 0; i < 3000; i++) {
    const it = R.makeItem(s, 5, {});
    if (it.slot === 'weapon' || it.slot === 'armor') {
      wa++;
      assert.ok(it.kind, `makeItem ${it.slot} has no kind`);
      assert.ok(KINDS[it.kind], `makeItem has unknown kind ${it.kind}`);
      assert.ok(KINDS[it.kind][it.slot].types.includes(it.type), `type ${it.type} does not belong to ${it.kind} ${it.slot}`);
      if (R.party(s).some(h => R.canWear(h.id, it))) fitsTeam++;
    } else {
      assert.equal(it.kind, undefined, `${it.slot} has a kind`);
      assert.equal(it.type, undefined, `${it.slot} has a type`);
    }
  }
  assert.ok(wa > 1000, `only ${wa} weapons and armor in 3000 items`);
  assert.ok(fitsTeam / wa >= .75, `${fitsTeam}/${wa} weapons and armor fit the team`);
});

test('nobody wears the wrong thing, and gear is never lost or copied', () => {
  const allIds = s => [...s.bag.map(i => i.id), ...Object.values(s.heroes).flatMap(h => Object.values(h.gear).map(i => i.id))].sort((a, b) => a - b);
  const checkWorn = s => { for (const h of Object.values(s.heroes)) for (const [slot, i] of Object.entries(h.gear)) if (slot === 'weapon' || slot === 'armor') assert.ok(R.canWear(h.id, i), `${h.id} wears ${slot} kind ${i.kind}`); };
  // equip refuses gear from another family and changes nothing.
  const s = R.newState(241000); addAllHeroes(s);
  const heavy = R.makeItem(s, 5, { slot: 'weapon', kind: 'heavy' });
  s.bag.push(heavy);
  const beforeBag = JSON.stringify(s.bag), beforeGear = JSON.stringify(s.heroes.wizard.gear);
  assert.equal(R.equip(s, 'wizard', heavy.id), false, 'wizard equipped heavy gear');
  assert.equal(JSON.stringify(s.bag), beforeBag); assert.equal(JSON.stringify(s.heroes.wizard.gear), beforeGear);
  for (let game = 0; game < 60; game++) {
    const rnd = seeded(241000 + game * 7919);
    const g = R.newState(241000 + game * 7919); g.bosses = 1; g.tickets = 1000; g.autoBreak = [false, false, false, false];
    addAllHeroes(g);
    for (let i = 0; i < 12; i++) g.bag.push(R.makeItem(g, 5, {}));
    for (let step = 0; step < 200; step++) {
      const op = Math.floor(rnd() * 6), ids = allIds(g);
      if (op === 0 && g.bag.length) R.equip(g, Object.keys(g.heroes)[Math.floor(rnd() * 8)], g.bag[Math.floor(rnd() * g.bag.length)].id);
      else if (op === 1) R.wearBest(g);
      else if (op === 2) { const bench = R.bench(g).map(h => h.id); if (bench.length) R.swap(g, bench[Math.floor(rnd() * bench.length)], rnd() < .5 ? g.team[Math.floor(rnd() * g.team.length)] : null); }
      else if (op === 3 && g.team.length >= 2) R.rest(g, g.team[Math.floor(rnd() * g.team.length)]);
      else if (op === 4) { const worn = Object.entries(g.heroes).flatMap(([id, h]) => Object.keys(h.gear).map(slot => [id, slot])); if (worn.length && g.bag.length < R.BAG) R.takeOff(g, ...worn[Math.floor(rnd() * worn.length)]); }
      else R.recruit(g);
      assert.deepEqual(allIds(g), ids, `game ${game} step ${step} op ${op}: gear lost or copied`);
      checkWorn(g);
    }
  }
});

test('old gear: v3 gear without kind gets a kind, worn gear fits, other fields unchanged', () => {
  const s = R.newState(251000); s.bosses = 1; addAllHeroes(s);
  const strip = i => { delete i.kind; delete i.type; return i; };
  const worn = {}, bagItems = [];
  for (const [id, slot] of [['knight', 'weapon'], ['wizard', 'armor'], ['rogue', 'weapon']]) {
    const it = strip(R.makeItem(s, 4, { slot }));
    it.r = 1; it.up = 2; it.perk = 'guardian';
    s.heroes[id].gear[slot] = it; worn[it.id] = { ...it };
  }
  for (let i = 0; i < 3; i++) { const it = strip(R.makeItem(s, 3, { slot: i % 2 ? 'armor' : 'weapon' })); it.r = 0; it.up = 1; it.perk = null; bagItems.push(it); s.bag.push(it); }
  const stockItem = strip(R.makeItem(s, 4, { slot: 'weapon' })); stockItem.r = 2; stockItem.up = 0; stockItem.perk = 'guardian';
  s.visits = [{ id: 77, n: 21, type: 'shop', stock: [{ kind: 'item', item: stockItem, price: 100 }] }];
  const snapshot = { worn, bag: bagItems.map(i => ({ ...i })), stock: { ...stockItem } };
  // Downgrade to the v3 form: no look/spare/awake fields, gear has no kind.
  s.v = 3; delete s.starDue; delete s.sinceStar; delete s.dull;
  for (const h of Object.values(s.heroes)) { delete h.look; delete h.looks; delete h.spare; delete h.awake; }
  const out = R.migrate(s);
  assert.ok(out); assert.equal(out.v, 5);
  const checkItem = (before, after) => {
    assert.ok(after.kind, `item ${after.id} has no kind after migrate`);
    assert.ok(KINDS[after.kind][after.slot], `kind ${after.kind} has no ${after.slot}`);
    assert.ok(KINDS[after.kind][after.slot].types.includes(after.type), `type ${after.type} not in ${after.kind} ${after.slot}`);
    for (const f of ['id', 'r', 'lv', 'up', 'perk', 'aff', 'slot']) assert.deepEqual(after[f], before[f], `item ${after.id}: field ${f} changed by migrate`);
  };
  for (const before of Object.values(snapshot.worn)) checkItem(before, out.bag.find(() => false) || R.findItem(out, before.id));
  for (const before of snapshot.bag) checkItem(before, out.bag.find(i => i.id === before.id));
  checkItem(snapshot.stock, out.visits[0].stock[0].item);
  for (const [id, i] of Object.entries(out.heroes).flatMap(([hid, h]) => Object.entries(h.gear).map(([slot, it]) => [hid, it]))) {
    if (i.slot === 'weapon' || i.slot === 'armor') assert.ok(R.canWear(id, i), `${id} wears wrong kind ${i.kind}`);
  }
});

test('copies: every recruit after everyone has joined is a new look or exactly one spare', () => {
  const s = R.newState(261000); s.bosses = 1; addAllHeroes(s);
  for (let i = 0; i < 20000; i++) {
    s.tickets = 10000; s.dull = 0; s.recruits = 50;
    const before = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(s.heroes).map(([id, h]) => [id, { looks: [...h.looks], spare: [...h.spare] }]))));
    const gold = s.gold, scrap = s.scrap;
    const r = R.recruit(s);
    assert.ok(r && !r.fresh, 'recruit after everyone joined was fresh or null');
    const h = s.heroes[r.id];
    assert.equal(s.gold, gold, 'recruit changed gold');
    assert.equal(s.scrap, scrap, 'recruit changed materials');
    if (r.newLook) {
      assert.ok(h.looks.includes(r.look) && h.looks.filter(x => x === r.look).length === 1, `look ${r.look} not added once`);
      assert.deepEqual(h.spare, before[r.id].spare, 'a new look also changed spares');
      assert.equal(r.spare, 0);
    } else {
      assert.deepEqual(h.looks, before[r.id].looks, 'an owned look added a new look');
      assert.equal(h.spare[r.look], before[r.id].spare[r.look] + 1, 'owned look did not add exactly one spare');
      for (let k = 0; k < 5; k++) if (k !== r.look) assert.equal(h.spare[k], before[r.id].spare[k], `spare[${k}] changed too`);
      assert.equal(r.spare, h.spare[r.look]);
    }
  }
});

test('v4 saves: migrate gives Common spares from stars and looks, nothing else changes', () => {
  for (let seed = 0; seed < 10; seed++) {
    const s = R.newState(271000 + seed * 97); s.bosses = 1; addAllHeroes(s);
    s.heroes.knight.stars = 5; s.heroes.knight.looks = [0, 1];
    s.heroes.wizard.stars = 0; s.heroes.wizard.looks = [0, 2, 3];
    s.heroes.monk.stars = 2; s.heroes.monk.looks = [0];
    const gold = s.gold, tickets = s.tickets;
    s.v = 4;
    for (const h of Object.values(s.heroes)) { delete h.spare; delete h.awake; }
    const before = JSON.parse(JSON.stringify(s));
    const out = R.migrate(s);
    assert.ok(out); assert.equal(out.v, 5);
    assert.equal(out.gold, gold); assert.equal(out.tickets, tickets);
    assert.deepEqual(out.heroes.knight.spare, [4, 0, 0, 0, 0], 'knight: 5 stars, 2 looks -> 4 Common spares');
    assert.deepEqual(out.heroes.wizard.spare, [0, 0, 0, 0, 0], 'wizard: 0 stars, 3 looks -> no spares');
    assert.deepEqual(out.heroes.monk.spare, [2, 0, 0, 0, 0], 'monk: 2 stars, 1 look -> 2 Common spares');
    for (const h of Object.values(out.heroes)) assert.deepEqual(h.awake, [0, 0, 0, 0, 0]);
    before.v = 5;
    for (const h of Object.values(before.heroes)) { h.spare = [Math.max(0, h.stars - h.looks.length + 1), 0, 0, 0, 0]; h.awake = [0, 0, 0, 0, 0]; }
    assert.deepEqual(out, before, 'migrate changed something besides v, spare and awake');
    for (let n = 0; n < 60; n++) {
      const job = R.nextJob(out, true);
      if (job.kind === 'farm') { runFight(job.fight); R.finishJob(out, job); }
      else { job.fight.over = 'win'; R.finishJob(out, job); }
    }
  }
});

test('awakening: costs 1, 1 and 2 spares of that hero and look; refusals change nothing', () => {
  const s = R.newState(281000); s.bosses = 1; addAllHeroes(s);
  const h = s.heroes.knight;
  h.looks = [0, 1, 2]; h.spare = [4, 2, 0, 0, 0];
  assert.equal(R.awaken(s, 'knight', 0), true);
  assert.equal(h.awake[0], 1); assert.equal(h.spare[0], 3);
  assert.equal(R.awaken(s, 'knight', 0), true);
  assert.equal(h.awake[0], 2); assert.equal(h.spare[0], 2);
  assert.equal(R.awaken(s, 'knight', 0), true);
  assert.equal(h.awake[0], 3); assert.equal(h.spare[0], 0, 'third step should cost 2');
  assert.equal(R.awaken(s, 'knight', 1), true);
  assert.equal(h.awake[1], 1); assert.equal(h.spare[1], 1);
  assert.equal(R.awaken(s, 'knight', 2), false, 'awaken with too few spares succeeded');
  assert.equal(h.awake[2], 0); assert.equal(h.spare[2], 0);
  const snapshot = JSON.stringify(s.heroes);
  assert.equal(R.awaken(s, 'knight', 0), false, 'fourth step was allowed');
  assert.equal(R.awaken(s, 'knight', 3), false, 'unowned look was awakened');
  assert.equal(R.awaken(s, 'nobody', 0), false, 'unknown hero was awakened');
  assert.equal(JSON.stringify(s.heroes), snapshot, 'a refused awaken changed the heroes');
});

test('awakening step 1: TRAITS stat changes by exactly v * AWAKE_TRAIT[look], no other stat', () => {
  const baseOf = () => {
    const s = R.newState(291000); s.bosses = 1; addAllHeroes(s);
    return s;
  };
  for (const [id, trait] of Object.entries(TRAITS)) {
    for (let look = 0; look < 5; look++) {
      const a = baseOf(), b = baseOf();
      const ha = a.heroes[id], hb = b.heroes[id];
      ha.looks = [...ha.looks, look].filter((v, i, x) => x.indexOf(v) === i).sort(); ha.spare[look] = 1;
      hb.looks = [...hb.looks, look].filter((v, i, x) => x.indexOf(v) === i).sort(); hb.spare[look] = 1;
      assert.equal(R.awaken(a, id, look), true, `${id} look ${look}: awaken failed`);
      const before = R.heroStats(b, id), after = R.heroStats(a, id);
      const factor = 1 + trait.v * R.AWAKE_TRAIT[look];
      const check = (stat, expected) => assert.ok(Math.abs(after[stat] - expected) < 1e-9, `${id} look ${look} ${trait.stat}: ${stat} ${after[stat]} vs expected ${expected}`);
      if (['atk', 'hp', 'def'].includes(trait.stat)) check(trait.stat, before[trait.stat] * factor);
      else if (['crit', 'dodge', 'haste', 'charge'].includes(trait.stat)) check(trait.stat, before[trait.stat] + trait.v * R.AWAKE_TRAIT[look]);
      else if (trait.stat === 'heal') check('heal', before.heal * (1 + trait.v * R.AWAKE_TRAIT[look]));
      for (const stat of ['atk', 'hp', 'def', 'crit', 'dodge', 'haste', 'heal', 'charge', 'dmg'])
        if (stat !== trait.stat) assert.ok(Math.abs(after[stat] - before[stat]) < 1e-9, `${id} look ${look}: unrelated stat ${stat} changed ${before[stat]} -> ${after[stat]}`);
    }
  }
  // Only the rarest awakened look counts.
  const s = baseOf(); const h = s.heroes.knight;
  h.looks = [0, 3]; h.spare[0] = 1; h.spare[3] = 1;
  assert.equal(R.awaken(s, 'knight', 0), true);
  const one = R.heroStats(s, 'knight').def;
  assert.equal(R.awaken(s, 'knight', 3), true);
  const two = R.heroStats(s, 'knight').def;
  const fresh = baseOf();  assert.ok(Math.abs(two - R.heroStats(fresh, 'knight').def * (1 + TRAITS.knight.v * R.AWAKE_TRAIT[3])) < 1e-9, 'rarest awakened look did not replace the common one');
  assert.ok(one < two, 'look 3 awaken did not increase the bonus over look 0');
});

test('awakening step 2: three skill slots, third skill at once, oldest makes room', () => {
  const s = R.newState(301000); s.bosses = 1; s.level = 20; addAllHeroes(s);
  const h = s.heroes.knight;
  h.looks = [0]; h.spare[0] = 1;
  assert.equal(R.slots(h), 2);
  assert.equal(R.awaken(s, 'knight', 0), true);
  assert.equal(R.slots(h), 2, 'step 1 opened a third slot');
  h.spare[0] = 1;
  assert.equal(R.awaken(s, 'knight', 0), true);
  assert.equal(R.slots(h), 3);
  assert.ok(h.skills.length >= 3, `third skill not filled in at once: ${h.skills}`);
  assert.deepEqual([...h.skills].sort(), [...R.known(s, 'knight').slice(0, 3)].sort());
  const third = R.known(s, 'knight')[2];
  assert.equal(R.setSkill(s, 'knight', third), false, 'setSkill accepted a skill already known');
  const known = R.known(s, 'knight');
  assert.ok(known.length >= 4, 'not enough known skills for the room test');
  const oldest = h.skills[0], fresh = known.find(k => !h.skills.includes(k));
  assert.equal(R.setSkill(s, 'knight', fresh), true);
  assert.equal(h.skills.length, 3, 'setSkill kept more than 3 skills');
  assert.ok(!h.skills.includes(oldest), 'oldest skill did not make room');
  assert.ok(h.skills.includes(fresh));
  s.team = ['knight'];
  const job = R.nextJob(s, true);
  const unit = job.fight.units.find(u => u.hero === 'knight');
  assert.deepEqual([...unit.skills].sort(), [...h.skills].sort(), 'fight unit does not carry all three skills');
});

test('awakening step 3: ultimates get AWAKENED names and exact multipliers', () => {
  const original = JSON.stringify(SKILLS);
  for (const [id, cls] of Object.entries(CLASSES)) {
    for (const ult of cls.ults) {
      for (let look = 0; look < 5; look++) {
        const s = R.newState(311000); s.bosses = 1; s.level = 20; addAllHeroes(s);
        const h = s.heroes[id];
        h.looks = [...new Set([...h.looks, look])].sort(); h.spare[look] = 2;
        h.awake[look] = 2; h.spare[look] = 2;
        assert.equal(R.awaken(s, id, look), true, `${id} ${ult} look ${look}: step 3 awaken failed`);
        assert.equal(h.awake[look], 3);
        h.ult = ult; h.skills = []; s.team = [id];
        const job = R.nextJob(s, true);
        const unit = job.fight.units.find(u => u.hero === id);
        assert.ok(unit, `${id} not in fight units`);
        const book = unit.book[ult];
        assert.equal(book.name, AWAKENED[ult], `${ult} look ${look}: name ${book.name}`);
        const want = 1 + R.AWAKE_ULT[look];
        for (const [f, orig] of book.fx.map((f, i) => [f, SKILLS[ult].fx[i]])) {
          if (orig.m !== undefined) assert.ok(Math.abs(f.m - orig.m * want) < 1e-9, `${ult} look ${look}: m ${f.m} vs ${orig.m * want}`);
          if (orig.v !== undefined) assert.ok(Math.abs(f.v - orig.v * (1 + R.AWAKE_ULT[look] / 2)) < 1e-9, `${ult} look ${look}: v ${f.v}`);
          if (orig.t !== undefined) assert.equal(f.t, orig.t, `${ult} look ${look}: t changed`);
        }
        assert.equal(JSON.stringify(SKILLS), original, 'SKILLS itself was changed');
      }
    }
  }
});

test('fusion: plan, removal of exactly 5, one copy of the next look, fully awakened first', () => {
  assert.equal(R.fusePlan(R.newState(321000), 0), null, 'fusePlan under 5 spares returned a plan');
  assert.equal(R.fusePlan(R.newState(321000), 4), null, 'fusePlan for look 4 returned a plan');
  const s = R.newState(321000); s.bosses = 1; addAllHeroes(s);
  s.heroes.knight.spare[0] = 3; s.heroes.knight.awake[0] = 3;
  s.heroes.wizard.spare[0] = 2;
  assert.deepEqual(R.fusePlan(s, 0), { knight: 3, wizard: 2 }, 'fusePlan did not use fully awakened spares first');
  const snapshot = JSON.stringify(s.heroes);
  assert.equal(R.fuse(s, 0, 'nobody'), null, 'fuse for unknown hero did not return null');
  assert.equal(JSON.stringify(s.heroes), snapshot, 'refused fuse changed heroes');
  const r = R.fuse(s, 0, 'knight');
  assert.ok(r, 'fuse returned null with 5 spares');
  assert.equal(s.heroes.knight.spare[0], 0, 'fuse did not remove exactly 5 from knight');
  assert.equal(s.heroes.wizard.spare[0], 0, 'fuse did not remove exactly 5 from wizard');
  assert.equal(s.heroes.knight.looks.filter(x => x === 1).length, 1, 'fusion did not give exactly one copy of look 1');
  assert.ok(s.heroes.knight.looks.includes(1));
  assert.equal(R.fuse(s, 0, 'knight'), null, 'fuse with too few spares did not return null');
  // A fusion into an owned look adds one spare, and never loses looks or awake steps.
  s.heroes.monk.looks = [0, 1]; s.heroes.monk.awake = [3, 1, 0, 0, 0]; s.heroes.monk.spare[0] = 5;
  const r2 = R.fuse(s, 0, 'monk');
  assert.ok(r2 && r2.newLook === false, 'fusion into owned look was not a spare');
  assert.equal(s.heroes.monk.spare[1], 1, 'fusion into owned look did not add one spare');
  assert.deepEqual(s.heroes.monk.looks, [0, 1]);
  assert.deepEqual(s.heroes.monk.awake, [3, 1, 0, 0, 0]);
});

test('nothing goes wrong over time: 60 games of 300 random actions', () => {
  // Worth as defined in the job: per look (owned?1:0 except look 0, + spares + spares spent) * 5 ** look.
  const heroWorth = h => [0, 1, 2, 3, 4].reduce((m, k) => m + ((h.looks.includes(k) && k !== 0 ? 1 : 0) + h.spare[k] + (h.awake[k] ? R.AWAKE_COST.slice(0, h.awake[k]).reduce((a, b) => a + b, 0) : 0)) * 5 ** k, 0);
  const allWorth = s => Object.values(s.heroes).reduce((n, h) => n + heroWorth(h), 0);
  for (let game = 0; game < 60; game++) {
    const rnd = seeded(331000 + game * 7919);
    const s = R.newState(331000 + game * 7919); s.bosses = 1; s.tickets = 100000; s.level = 20;
    addAllHeroes(s);
    let w = allWorth(s);
    for (let step = 0; step < 300; step++) {
      const ids = Object.keys(s.heroes), id = ids[Math.floor(rnd() * ids.length)];
      const before = allWorth(s);
      const op = Math.floor(rnd() * 6);
      if (op === 0) R.recruit(s);
      else if (op === 1) R.awaken(s, id, Math.floor(rnd() * 5));
      else if (op === 2) R.fuse(s, Math.floor(rnd() * 4), id);
      else if (op === 3) R.setLook(s, id, Math.floor(rnd() * 5));
      else if (op === 4) { const known = R.known(s, id); if (known.length) R.setSkill(s, id, known[Math.floor(rnd() * known.length)]); }
      else { const bench = R.bench(s).map(h => h.id); if (bench.length) R.swap(s, bench[Math.floor(rnd() * bench.length)], rnd() < .5 ? s.team[Math.floor(rnd() * s.team.length)] : null); }
      if (op !== 0) assert.equal(allWorth(s), before, `game ${game} step ${step} op ${op}: worth changed without recruit`);
      for (const h of Object.values(s.heroes)) {
        for (const arr of [h.spare, h.awake]) for (const n of arr) assert.ok(Number.isInteger(n) && n >= 0, `game ${game} step ${step}: bad array value ${n}`);
        assert.ok(h.awake.every(n => n <= 3), `game ${game} step ${step}: awake step over 3`);
        assert.equal(new Set(h.looks).size, h.looks.length, `game ${game} step ${step}: duplicate look`);
      }
      w = allWorth(s);
    }
  }
});

test('collection score: exactly sum of SCORE[look] * (1 + awake[look]) over owned looks', () => {
  const s = R.newState(341000);
  assert.equal(R.collection(s), R.SCORE[0], 'collection for a fresh knight');
  const h = s.heroes.knight;
  h.looks = [0, 2, 4]; h.awake = [3, 0, 1, 0, 2];
  const expected = R.SCORE[0] * (1 + 3) + R.SCORE[2] * (1 + 1) + R.SCORE[4] * (1 + 2);
  assert.equal(R.collection(s), expected, `collection ${R.collection(s)} vs expected ${expected}`);
  s.heroes.wizard = { id: 'wizard', role: 'damage', stars: 0, look: 0, looks: [1], spare: [0, 0, 0, 0, 0], awake: [0, 2, 0, 0, 0], mastery: 0, ups: [], gear: {}, skills: [], ult: null };
  assert.equal(R.collection(s), expected + R.SCORE[1] * (1 + 2));
});

test('no awakening of a look you do not own, no fusion above Mythic, and useless spares are fused first', () => {
  const s = R.newState(31); s.bosses = 1; s.tickets = 40; while (R.missing(s).length) assert.ok(R.recruit(s));
  const all = R.everyone(s); for (const h of all) { h.looks = [0]; h.look = 0; h.spare = [0, 0, 0, 0, 0]; h.awake = [0, 0, 0, 0, 0]; }
  const [a, b] = all; a.spare[2] = 4; assert.equal(R.canAwaken(a, 2), false); assert.equal(R.awaken(s, a.id, 2), false); assert.deepEqual(a.awake, [0, 0, 0, 0, 0]); assert.equal(a.spare[2], 4);
  a.spare[4] = 9; assert.equal(R.fusePlan(s, 4), null); assert.equal(R.fuse(s, 4, a.id), null); assert.equal(a.spare[4], 9); assert.deepEqual(a.looks, [0]);
  a.spare[0] = 9; b.spare[0] = 3; b.awake[0] = 3; assert.deepEqual(R.fusePlan(s, 0), { [b.id]: 3, [a.id]: 2 });
  assert.ok(R.fuse(s, 0, a.id)); assert.equal(a.spare[0], 7); assert.equal(b.spare[0], 0); assert.deepEqual(a.looks, [0, 1]);
});

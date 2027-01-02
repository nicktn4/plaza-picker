/* How much stronger each power-up makes an ordinary party. Strength 1.50 means it beats monsters made 50% tougher.
   Run: node tests/strength.mjs */
import * as R from '../rules.js';
import { POWERS, TIERS } from '../powers.js';
import { runFight, startFight, monsterUnit } from '../fight.js';

const base = R.newState(4242);
for (const id of ['wizard', 'mystic', 'rogue']) base.heroes[id] = { ...structuredClone(base.heroes.knight), id, stars: 0, role: { wizard: 'damage', mystic: 'healer', rogue: 'damage' }[id], skills: [], ult: null, gear: {}, ups: [] };
base.team = ['knight', 'wizard', 'mystic', 'rogue']; base.level = 20; base.bosses = 1; base.best = 19;
for (const h of R.party(base)) { h.skills = R.known(base, h.id).slice(0, 2); h.ult = R.knownUlts(base, h.id)[0]; for (const slot of ['weapon', 'armor', 'charm', 'boots']) { const i = R.makeItem(base, 18, { slot, kind: R.kindOf(h.id) }); Object.assign(i, { r: 1, perk: null, aff: [] }); h.gear[slot] = i; } }
const packs = [['magus'], ['general'], ['oracle'], ['brawler', 'spear', 'fist', 'seer'], ['captain', 'bow']];
function strength(s) { // the toughest monsters it beats half the time
  let low = .2, high = 12;
  for (let i = 0; i < 9; i++) {
    const mid = Math.sqrt(low * high); let won = 0, all = 0;
    for (const p of packs) for (let k = 0; k < 8; k++) {
      s.stage = 1; s.farmLeft = 0; s.rng = k * 97 + 5; const heroes = R.nextJob(s, true).fight.units.filter(u => !u.side && !u.shadow);
      const foes = p.map(m => { const u = monsterUnit(m, 18); for (const a of ['hp', 'maxHp', 'atk']) u[a] *= Math.sqrt(mid); return u; });
      if (runFight(startFight(heroes, foes, k * 31 + 7, true)).over === 'win') won++; all++;
    }
    if (won * 2 >= all) low = mid; else high = mid;
  }
  return low;
}
const plain = strength(structuredClone(base)), rows = [];
for (const [id, p] of Object.entries(POWERS)) for (const hero of p.who === 'party' ? [null] : p.who === 'any' ? Object.keys(base.heroes) : p.who.filter(k => base.heroes[k])) { const s = structuredClone(base); s.powers.push({ id, hero, at: 1 }); rows.push([p.tier, id, hero || 'party', strength(s) / plain]); }
for (const [i, t] of TIERS.entries()) { const r = rows.filter(x => x[0] === i); console.log(`${t.name}: average ${(r.reduce((a, x) => a + x[3], 0) / r.length).toFixed(2)}  |  ${r.map(x => `${x[1]}/${x[2]} ${x[3].toFixed(2)}`).join(', ')}`); }

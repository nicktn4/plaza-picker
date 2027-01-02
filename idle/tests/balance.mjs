/* Lets robot players play for days and reports how far they get. They take the first card of every choice.
   Run: node tests/balance.mjs [players] [days] */
import * as R from '../rules.js';
import { TIERS, POWERS } from '../powers.js';
import { runFight } from '../fight.js';

const players = Number(process.argv[2]) || 60, days = Number(process.argv[3]) || 7, HOUR = 3600;
const sort = a => [...a].sort((x, y) => x - y), median = a => sort(a)[Math.floor(a.length / 2)];
const fights = {}, all = [];
function shopping(s) { // a simple player: buys gear that helps, takes the first thing it can everywhere else
  for (const v of [...s.visits]) if (v.type === 'shop') { v.stock.forEach((o, i) => { if (o.kind !== 'item' || o.item.r > 0) R.buyAt(s, v.id, i); }); R.leaveAt(s, v.id); } else { const c = R.eventOf(v).choices; for (let i = 0; i < c.length; i++) if (R.pickAt(s, v.id, i)) break; }
}
function copies(s) { // awakens whoever it can, rarest look first, and fuses spares that cannot be used that way
  for (let k = 4; k >= 0; k--) for (const h of R.everyone(s)) while (R.awaken(s, h.id, k));
  for (let k = 0; k < 4; k++) while (R.fuse(s, k, s.team[s.recruits % s.team.length]));
}
function tidy(s) { shopping(s); while (R.choose(s, 0)); while (R.recruit(s)); copies(s); R.wearBest(s); R.breakMany(s, [true, true, true, false]); R.upgradeWorn(s); }
for (let p = 0; p < players; p++) {
  const s = R.newState(1000 + p * 77), at = {}, best = {}; let t = 0;
  while (t < days * 24 * HOUR) { // looks in every two hours for 16 hours a day, then 8 hours of sleep
    tidy(s);
    if (s.farmLeft > 0) { const d = Math.min(s.farmLeft, 2 * HOUR); R.away(s, d); t += d; if (s.farmLeft > 0) s.farmLeft = 0; continue; }
    const day = t % (24 * HOUR); if (day > 16 * HOUR) { R.away(s, 8 * HOUR); t += 8 * HOUR; continue; }
    const j = R.nextJob(s, true); runFight(j.fight); t += j.fight.t + R.WALK; (fights[j.type] ??= []).push([j.fight.t, j.fight.over === 'win']); R.finishJob(s, j);
    for (const n of [3, 6, 10, 20, 30, 40, 50]) if (s.best >= n) at[n] ??= t / HOUR; best[Math.floor(t / HOUR / 24) + 1] = s.best;
  }
  all.push({ s, at, best });
}
for (const [k, v] of Object.entries(fights)) console.log(k.padEnd(6), String(v.length).padStart(6), 'fights, middle', median(v.map(x => x[0])).toFixed(0).padStart(3), 's,', (100 * v.filter(x => x[1]).length / v.length).toFixed(0) + '% won');
for (const n of [3, 6, 10, 20, 30, 40, 50]) { const h = all.map(a => a.at[n]).filter(Boolean); if (h.length) console.log(`stage ${n}: ${h.length} of ${players} players, middle ${median(h).toFixed(1)} h, fastest ${Math.min(...h).toFixed(1)} h`); }
console.log('best stage by day:', Object.keys(all[0].best).filter(d => d <= days).map(d => median(all.map(a => a.best[d] || 0))).join(' '), '| luckiest', Math.max(...all.map(a => a.s.best)), 'unluckiest', Math.min(...all.map(a => a.s.best)));
console.log('power-ups per player:', median(all.map(a => a.s.stats.powers)), '| by rarity:', TIERS.map((t, i) => `${t.name} ${(all.reduce((n, a) => n + a.s.powers.filter(p => POWERS[p.id].tier === i).length, 0) / players).toFixed(2)}`).join(', '), '| level', median(all.map(a => a.s.level)), '| heroes', median(all.map(a => Object.keys(a.s.heroes).length)), '| tickets used', median(all.map(a => a.s.recruits)), '| score', median(all.map(a => R.collection(a.s))), '| owned Mythic looks', (all.reduce((n, a) => n + R.everyone(a.s).filter(h => h.looks.includes(4)).length, 0) / players).toFixed(2), '| gold left', median(all.map(a => a.s.gold)));

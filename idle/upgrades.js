/* Skill upgrades, two for each skill. First version by Eta. The fields are explained in tests/ETA-JOB-3.md; rules.js applies them. */
export const UPGRADES = {
  bash_split: { skill: 'bash', name: 'Splitting Bash', desc: 'Shield Bash hits every enemy for 70% damage and stuns them.', on: 'enemies', m: .7 },
  bash_long: { skill: 'bash', name: 'Longer Stun', desc: 'Shield Bash hits 10% harder and stuns for 80% longer.', m: 1.1, t: 1.8 },

  guard_heal: { skill: 'guard', name: 'Mending Guard', desc: 'Guard Up also heals the Knight over 6 seconds.', add: [{ k: 'hot', m: 3.5, t: 6 }] },
  guard_long: { skill: 'guard', name: 'Enduring Guard', desc: 'Guard Up lasts 50% longer, shield and taunt included.', t: 1.5 },

  cleave_weak: { skill: 'cleave', name: 'Focused Cleave', desc: 'Cleave hits only the weakest enemy for 60% more damage.', on: 'weak', m: 1.6 },
  cleave_cd: { skill: 'cleave', name: 'Rapid Cleave', desc: 'Cleave is ready 35% sooner and hits 20% harder.', cd: .65, m: 1.2 },

  rally_charge: { skill: 'rally', name: 'Battle Cry', desc: 'Rally also gives the whole party 25% more attack for 7 seconds.', add: [{ k: 'atk', v: .25, t: 7 }] },
  rally_heal: { skill: 'rally', name: 'Warm Rally', desc: 'Rally also heals the whole party a little.', add: [{ k: 'heal', m: 1 }] },

  vow_shared: { skill: 'vow', name: 'Shared Vow', desc: "Duelist's Vow works on the whole party, at 70% strength.", on: 'allies', v: .7 },
  vow_blood: { skill: 'vow', name: 'Steadfast Vow', desc: "Duelist's Vow also makes the Knight take 30% less damage.", add: [{ k: 'ward', v: .3, t: 8 }] },

  charge_split: { skill: 'charge', name: 'Charging Wave', desc: 'Shield Charge hits every enemy for 70% damage and stuns them.', on: 'enemies', m: .7 },
  charge_big: { skill: 'charge', name: 'Crushing Charge', desc: 'Shield Charge hits 30% harder and stuns for 70% longer.', m: 1.3, t: 1.7 },

  laststand_big: { skill: 'laststand', name: 'Final Stand', desc: 'Last Stand blocks 40% more damage and shields for 50% more.', m: 1.5, v: 1.4 },
  laststand_all: { skill: 'laststand', name: 'Stand Together', desc: 'Last Stand also halves the damage the rest of the party takes for 6 seconds.', add: [{ k: 'ward', v: .5, t: 6, on: 'allies' }] },

  fireball_split: { skill: 'fireball', name: 'Split Fire', desc: 'Fireball hits every enemy for 70% damage.', on: 'enemies', m: .7 },
  fireball_burn: { skill: 'fireball', name: 'Lingering Flame', desc: 'Fireball also burns its target over 5 seconds.', add: [{ k: 'dot', m: 1.5, t: 5 }] },

  frost_deep: { skill: 'frost', name: 'Deep Frost', desc: 'Frost Nova hits 50% harder and slows enemies 40% more.', m: 1.5, v: 1.4 },
  frost_freeze: { skill: 'frost', name: 'Frozen Solid', desc: 'Frost Nova also freezes every enemy for 1.2 seconds.', add: [{ k: 'stun', t: 1.2 }] },

  ignite_weak: { skill: 'ignite', name: 'Melting Flame', desc: 'Ignite also makes its target take 30% more damage for 6 seconds.', add: [{ k: 'vuln', v: .3, t: 6 }] },
  ignite_spread: { skill: 'ignite', name: 'Spreading Ignite', desc: 'Ignite burns every enemy for 70% damage over 6 seconds.', on: 'enemies', m: .7 },

  ember_fury: { skill: 'ember', name: 'Ember Heart', desc: 'Mending Ember also gives the healed ally 35% more attack for 6 seconds.', add: [{ k: 'atk', v: .35, t: 6 }] },
  ember_all: { skill: 'ember', name: 'Shared Ember', desc: 'Mending Ember heals the whole party for 65% as much.', on: 'allies', m: .65 },

  lightning_chain: { skill: 'lightning', name: 'Double Strike', desc: 'Chain Lightning strikes twice for 70% damage each time.', hits: 2, m: .7 },
  lightning_cd: { skill: 'lightning', name: 'Rapid Lightning', desc: 'Chain Lightning is ready 35% sooner and hits 20% harder.', cd: .65, m: 1.2 },

  meteor_stun: { skill: 'meteor', name: 'Crater', desc: 'Meteor also stuns every enemy for 2 seconds.', add: [{ k: 'stun', t: 2 }] },
  meteor_burn: { skill: 'meteor', name: 'Burning Meteor', desc: 'Meteor also burns every enemy over 4 seconds.', add: [{ k: 'dot', m: 1.4, t: 4 }] },

  surge_strong: { skill: 'surge', name: 'Greater Surge', desc: 'Arcane Surge boosts attack and speed by 50% more.', v: 1.5 },
  surge_ward: { skill: 'surge', name: 'Arcane Armor', desc: 'Arcane Surge also shields the whole party.', add: [{ k: 'shield', m: 2, t: 10 }] },

  moonlight_veil: { skill: 'moonlight', name: 'Silver Moonlight', desc: 'Moonlight also shields the healed ally.', add: [{ k: 'shield', m: 1.3, t: 6 }] },
  moonlight_all: { skill: 'moonlight', name: 'Shared Moonlight', desc: 'Moonlight heals the whole party for 65% as much.', on: 'allies', m: .65 },

  hex_big: { skill: 'hex', name: 'Greater Hex', desc: 'Hex hits 50% harder and makes its target take 40% more damage.', m: 1.5, v: 1.4 },
  hex_all: { skill: 'hex', name: 'Spreading Hex', desc: 'Hex curses every enemy, at 70% strength.', on: 'enemies', m: .7, v: .7 },

  renewal_all: { skill: 'renewal', name: 'Shared Renewal', desc: 'Renewal heals the whole party for 60% as much.', on: 'allies', m: .6 },
  renewal_haste: { skill: 'renewal', name: 'Second Wind', desc: 'Renewal also makes the ally 30% faster for 8 seconds.', add: [{ k: 'haste', v: .3, t: 8 }] },

  moonbeam_split: { skill: 'moonbeam', name: 'Splitting Moonbeam', desc: 'Moonbeam hits every enemy for 70% damage.', on: 'enemies', m: .7 },
  moonbeam_heal: { skill: 'moonbeam', name: 'Gentle Moonbeam', desc: 'Moonbeam also heals the most hurt ally.', add: [{ k: 'heal', m: 1.2, on: 'ally' }] },

  veil_haste: { skill: 'veil', name: 'Woven Veil', desc: 'Veil also makes the ally take 30% less damage for 6 seconds.', add: [{ k: 'ward', v: .3, t: 6 }] },
  veil_all: { skill: 'veil', name: 'Shared Veil', desc: 'Veil shields the whole party for 65% as much.', on: 'allies', m: .65 },

  fullmoon_fury: { skill: 'fullmoon', name: 'Wild Moon', desc: 'Full Moon also gives the whole party 30% more attack for 8 seconds.', add: [{ k: 'atk', v: .3, t: 8 }] },
  fullmoon_hot: { skill: 'fullmoon', name: 'Lingering Moon', desc: 'Full Moon keeps healing the whole party for 6 seconds.', add: [{ k: 'hot', m: 1.6, t: 6 }] },

  eclipse_big: { skill: 'eclipse', name: 'Darker Eclipse', desc: 'Eclipse hits 40% harder and weakens enemies 40% more.', m: 1.4, v: 1.4 },
  eclipse_stun: { skill: 'eclipse', name: 'Total Eclipse', desc: 'Eclipse also stuns every enemy for 1.5 seconds.', add: [{ k: 'stun', t: 1.5 }] },

  backstab_split: { skill: 'backstab', name: 'Widening Stab', desc: 'Backstab hits every enemy for 65% damage.', on: 'enemies', m: .65 },
  backstab_cd: { skill: 'backstab', name: 'Rapid Stab', desc: 'Backstab is ready 35% sooner and hits 20% harder.', cd: .65, m: 1.2 },

  smoke_big: { skill: 'smoke', name: 'Thicker Smoke', desc: 'Smoke Bomb gives 50% more dodge.', v: 1.5 },
  smoke_blind: { skill: 'smoke', name: 'Choking Smoke', desc: 'Smoke Bomb also makes every enemy hit 25% weaker for 5 seconds.', add: [{ k: 'atk', v: -.25, t: 5, on: 'enemies' }] },

  poison_weak: { skill: 'poison', name: 'Crippling Poison', desc: 'Poison Blade also slows its target by 35% for 7 seconds.', add: [{ k: 'haste', v: -.35, t: 7 }] },
  poison_spread: { skill: 'poison', name: 'Spreading Poison', desc: 'Poison Blade poisons every enemy for 70% damage over 7 seconds.', on: 'enemies', m: .7 },

  knives_bleed: { skill: 'knives', name: 'Poisoned Knives', desc: 'Fan of Knives also poisons every enemy over 5 seconds.', add: [{ k: 'dot', m: .8, t: 5 }] },
  knives_chain: { skill: 'knives', name: 'Double Knives', desc: 'Fan of Knives strikes twice for 70% damage each time.', hits: 2, m: .7 },

  leech_all: { skill: 'leech', name: 'Storm of Breath', desc: 'Steal Breath hits every enemy, and both the hits and the heal are 40% weaker.', on: 'enemies', m: .6 },
  leech_feast: { skill: 'leech', name: 'Hungry Leech', desc: 'Steal Breath also heals the Rogue for an extra 0.75 attack.', add: [{ k: 'heal', m: .75, on: 'self' }] },

  vanish_split: { skill: 'vanish', name: 'Vanishing Wave', desc: 'Vanish hits every enemy for 60% damage.', on: 'enemies', m: .6 },
  vanish_mark: { skill: 'vanish', name: 'Death Mark', desc: 'Vanish also makes its target take 40% more damage for 8 seconds.', add: [{ k: 'vuln', v: .4, t: 8 }] },

  dance_sharp: { skill: 'dance', name: 'Sharper Dance', desc: 'Blade Dance hits 40% harder.', m: 1.4 },
  dance_long: { skill: 'dance', name: 'Longer Dance', desc: 'Blade Dance strikes eight times instead of six.', hits: 8 },
};

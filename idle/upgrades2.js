/* Skill upgrades for Archer, Lancer, Monk and Berserker, two for each of their 28 skills.
   The fields are explained in tests/ETA-JOB-3.md; rules.js applies them. */
export const UPGRADES2 = {
  aimed_broad: { skill: 'aimed', name: 'Broad Aimed Shot', desc: 'Aimed Shot hits every enemy for 70% damage.', on: 'enemies', m: .7 },
  aimed_ember: { skill: 'aimed', name: 'Smouldering Shot', desc: 'Aimed Shot also makes its target bleed for 5 seconds.', add: [{ k: 'dot', m: 1.6, t: 5 }] },

  mending_party: { skill: 'mending', name: 'Party Mending', desc: 'Healing Arrow heals the whole party for 65% as much.', on: 'allies', m: .65 },
  mending_swift: { skill: 'mending', name: 'Swift Mending', desc: 'Healing Arrow also makes the ally 30% faster for 8 seconds.', add: [{ k: 'haste', v: .3, t: 8 }] },

  pin_broad: { skill: 'pin', name: 'Wide Pin', desc: 'Pinning Shot hits every enemy for 70% damage and stuns them.', on: 'enemies', m: .7 },
  pin_slow: { skill: 'pin', name: 'Slowing Pin', desc: 'Pinning Shot also slows its target by 30% for 5 seconds.', add: [{ k: 'haste', v: -.3, t: 5 }] },

  volley_double: { skill: 'volley', name: 'Double Volley', desc: 'Volley strikes twice for 70% damage each time.', hits: 2, m: .7 },
  volley_slow: { skill: 'volley', name: 'Slowing Volley', desc: 'Volley also slows every enemy by 25% for 5 seconds.', add: [{ k: 'haste', v: -.25, t: 5 }] },

  call_power: { skill: 'call', name: 'Mightier Call', desc: "Hunter's Call also gives the whole party 20% more attack for 6 seconds.", add: [{ k: 'atk', v: .2, t: 6 }] },
  call_guard: { skill: 'call', name: 'Guarding Call', desc: "Hunter's Call also shields the whole party.", add: [{ k: 'shield', m: 1.5, t: 6 }] },

  rain_more: { skill: 'rain', name: 'Heavier Rain', desc: 'Arrow Rain fires six waves instead of four, at 85% damage each.', hits: 6, m: .85 },
  rain_slow: { skill: 'rain', name: 'Slowing Rain', desc: 'Arrow Rain also slows every enemy by 25% for 5 seconds.', add: [{ k: 'haste', v: -.25, t: 5 }] },

  hawk_party: { skill: 'hawk', name: 'Party Hawk', desc: 'Hawk Eye gives the whole party 70% of its boosts for 10 seconds.', on: 'allies', v: .7 },
  hawk_guard: { skill: 'hawk', name: 'Guarded Hawk', desc: 'Hawk Eye also makes the Archer take 35% less damage for 10 seconds.', add: [{ k: 'ward', v: .35, t: 10 }] },

  thrust_broad: { skill: 'thrust', name: 'Broad Thrust', desc: 'Piercing Thrust hits every enemy for 70% damage.', on: 'enemies', m: .7 },
  thrust_slow: { skill: 'thrust', name: 'Slowing Thrust', desc: 'Piercing Thrust also slows its target by 30% for 5 seconds.', add: [{ k: 'haste', v: -.3, t: 5 }] },

  brace_shield: { skill: 'brace', name: 'Party Brace', desc: 'Brace also shields the rest of the party.', add: [{ k: 'shield', m: 1.8, t: 6, on: 'allies' }] },
  brace_heal: { skill: 'brace', name: 'Mending Brace', desc: 'Brace also heals the Lancer over 5 seconds.', add: [{ k: 'hot', m: 2.2, t: 5 }] },

  sweep_double: { skill: 'sweep', name: 'Double Sweep', desc: 'Lance Sweep strikes twice for 60% damage each time.', hits: 2, m: .6 },
  sweep_slow: { skill: 'sweep', name: 'Slowing Sweep', desc: 'Lance Sweep also slows every enemy by 25% for 5 seconds.', add: [{ k: 'haste', v: -.25, t: 5 }] },

  banner_speed: { skill: 'banner', name: 'Swift Banner', desc: 'War Banner also makes the whole party 25% faster for 7 seconds.', add: [{ k: 'haste', v: .25, t: 7 }] },
  banner_guard: { skill: 'banner', name: 'Guarded Banner', desc: 'War Banner also shields the whole party.', add: [{ k: 'shield', m: 1.5, t: 7 }] },

  vault_more: { skill: 'vault', name: 'Widening Vault', desc: 'Vaulting Strike leaps five times instead of three, at 75% damage each.', hits: 5, m: .75 },
  vault_mark: { skill: 'vault', name: 'Marked Vault', desc: 'Vaulting Strike also makes its targets take 30% more damage for 6 seconds.', add: [{ k: 'vuln', v: .3, t: 6 }] },

  sky_stun: { skill: 'sky', name: 'Cratering Sky', desc: 'Sky Strike also stuns every enemy for 2 seconds.', add: [{ k: 'stun', t: 2 }] },
  sky_burn: { skill: 'sky', name: 'Burning Sky', desc: 'Sky Strike also burns every enemy over 5 seconds.', add: [{ k: 'dot', m: 1.8, t: 5 }] },

  phalanx_heal: { skill: 'phalanx', name: 'Mending Phalanx', desc: 'Phalanx also heals the whole party over 8 seconds.', add: [{ k: 'hot', m: 2.5, t: 8 }] },
  phalanx_speed: { skill: 'phalanx', name: 'Swift Phalanx', desc: 'Phalanx also makes the whole party 25% faster for 8 seconds.', add: [{ k: 'haste', v: .25, t: 8 }] },

  palm_broad: { skill: 'palm', name: 'Broad Palm', desc: 'Open Palm hits every enemy for 70% damage.', on: 'enemies', m: .7 },
  palm_mark: { skill: 'palm', name: 'Marked Palm', desc: 'Open Palm also makes its target take 30% more damage for 6 seconds.', add: [{ k: 'vuln', v: .3, t: 6 }] },

  chi_party: { skill: 'chi', name: 'Party Chi', desc: 'Flowing Chi heals the whole party for 65% as much.', on: 'allies', m: .65 },
  chi_swift: { skill: 'chi', name: 'Swift Chi', desc: 'Flowing Chi also makes the ally 30% faster for 8 seconds.', add: [{ k: 'haste', v: .3, t: 8 }] },

  stone_party: { skill: 'stone', name: 'Party Stone', desc: 'Stone Skin also makes the whole party take 30% less damage for 6 seconds.', add: [{ k: 'ward', v: .3, t: 6, on: 'allies' }] },
  stone_dodge: { skill: 'stone', name: 'Dodging Stone', desc: 'Stone Skin also gives the Monk 25% more dodge for 6 seconds.', add: [{ k: 'dodge', v: .25, t: 6 }] },

  bell_hit: { skill: 'bell', name: 'Striking Bell', desc: 'Calming Bell is so loud that it also hurts every enemy.', add: [{ k: 'dmg', m: 1, on: 'enemies' }] },
  bell_mark: { skill: 'bell', name: 'Marked Bell', desc: 'Calming Bell also makes every enemy take 25% more damage for 5 seconds.', add: [{ k: 'vuln', v: .25, t: 5 }] },

  circle_hot: { skill: 'circle', name: 'Lingering Circle', desc: 'Healing Circle keeps healing the whole party for 8 more seconds.', add: [{ k: 'hot', m: 2, t: 8 }] },
  circle_guard: { skill: 'circle', name: 'Guarding Circle', desc: 'Healing Circle also shields the whole party.', add: [{ k: 'shield', m: 1.6, t: 7 }] },

  flurry_more: { skill: 'flurry', name: 'Widening Flurry', desc: 'Flurry strikes eight times instead of seven, at 110% damage each.', hits: 8, m: 1.1 },
  flurry_mark: { skill: 'flurry', name: 'Marked Flurry', desc: 'Flurry also makes its targets take 30% more damage for 6 seconds.', add: [{ k: 'vuln', v: .3, t: 6 }] },

  peace_speed: { skill: 'peace', name: 'Swift Peace', desc: 'Inner Peace also makes the whole party 25% faster for 8 seconds.', add: [{ k: 'haste', v: .25, t: 8 }] },
  peace_shield: { skill: 'peace', name: 'Guarded Peace', desc: 'Inner Peace also shields the whole party.', add: [{ k: 'shield', m: 1.8, t: 8 }] },

  rend_broad: { skill: 'rend', name: 'Broad Rend', desc: 'Rend hits every enemy for 70% damage and bleeds them.', on: 'enemies', m: .7 },
  rend_mark: { skill: 'rend', name: 'Marked Rend', desc: 'Rend also makes its target take 25% more damage for 5 seconds.', add: [{ k: 'vuln', v: .25, t: 5 }] },

  rage_party: { skill: 'rage', name: 'Party Rage', desc: 'Blood Rage gives the whole party 70% of its boosts for 7 seconds.', on: 'allies', v: .7 },
  rage_heal: { skill: 'rage', name: 'Mending Rage', desc: 'Blood Rage also heals the Berserker over 7 seconds.', add: [{ k: 'hot', m: 3, t: 7 }] },

  challenge_guard: { skill: 'challenge', name: 'Guarded Challenge', desc: 'Challenge also shields the Berserker.', add: [{ k: 'shield', m: 2, t: 6 }] },
  challenge_party: { skill: 'challenge', name: 'Party Challenge', desc: 'Challenge also heals the rest of the party.', add: [{ k: 'heal', m: 1.5, on: 'allies' }] },

  storm_double: { skill: 'storm', name: 'Double Storm', desc: 'Axe Storm strikes twice for 60% damage each time.', hits: 2, m: .6 },
  storm_mark: { skill: 'storm', name: 'Marked Storm', desc: 'Axe Storm also makes every enemy take 25% more damage for 5 seconds.', add: [{ k: 'vuln', v: .25, t: 5 }] },

  crush_broad: { skill: 'crush', name: 'Broad Crush', desc: 'Crushing Blow hits every enemy for 70% damage and stuns them.', on: 'enemies', m: .7 },
  crush_slow: { skill: 'crush', name: 'Slowing Crush', desc: 'Crushing Blow also slows its target by 30% for 5 seconds.', add: [{ k: 'haste', v: -.3, t: 5 }] },

  whirl_more: { skill: 'whirl', name: 'Widening Whirl', desc: 'Whirlwind spins seven times instead of four, at 80% damage each.', hits: 7, m: .8 },
  whirl_slow: { skill: 'whirl', name: 'Slowing Whirl', desc: 'Whirlwind also slows every enemy by 25% for 5 seconds.', add: [{ k: 'haste', v: -.25, t: 5 }] },

  undying_party: { skill: 'undying', name: 'Party Fury', desc: 'Undying Fury gives the whole party 70% of its boosts for 9 seconds.', on: 'allies', v: .7 },
  undying_shield: { skill: 'undying', name: 'Guarded Fury', desc: 'Undying Fury also shields the Berserker.', add: [{ k: 'shield', m: 2.2, t: 9 }] },
};

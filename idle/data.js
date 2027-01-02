/* All the content of the game: heroes, skills, monsters, gear and events. No logic here.

   A skill's `fx` is a list of effects. Amounts (`m`) are multiples of the user's attack.
     dmg, heal, shield, dot (damage over time), hot (healing over time): need `m`; the last three need `t` seconds
     stun, taunt: need `t`
     atk, haste, ward (less damage taken), vuln (more damage taken), dodge: need `v` (share) and `t`
   `on`: enemy, weak (enemy with least health), enemies, random, ally (most hurt), allies, self.
   An effect can have its own `on`. `wind` is the seconds before it lands; long ones can be stopped by a stun. */

export const CLASSES = {
  knight: { name: 'Knight', color: '#8fbcff', melee: true, roles: ['tank', 'damage'],
    hp: 150, atk: 11, def: 26, every: 1.7, crit: .05, dodge: .03,
    skills: ['bash', 'guard', 'cleave', 'rally', 'vow'], ults: ['charge', 'laststand'] },
  wizard: { name: 'Wizard', color: '#e79cc0', melee: false, roles: ['damage', 'healer'],
    hp: 92, atk: 16, def: 10, every: 2, crit: .08, dodge: .03,
    skills: ['fireball', 'frost', 'ignite', 'ember', 'lightning'], ults: ['meteor', 'surge'] },
  mystic: { name: 'Mystic', color: '#5fe3d6', melee: false, roles: ['healer', 'damage'],
    hp: 102, atk: 13, def: 14, every: 1.9, crit: .05, dodge: .04,
    skills: ['moonlight', 'hex', 'renewal', 'moonbeam', 'veil'], ults: ['fullmoon', 'eclipse'] },
  rogue: { name: 'Rogue', color: '#ff7d93', melee: true, roles: ['damage', 'tank'],
    hp: 104, atk: 12, def: 15, every: 1.25, crit: .18, dodge: .12,
    skills: ['backstab', 'smoke', 'poison', 'knives', 'leech'], ults: ['vanish', 'dance'] },
  archer: { name: 'Archer', color: '#62e39d', melee: false, roles: ['damage', 'healer'],
    hp: 94, atk: 15, def: 10, every: 1.8, crit: .14, dodge: .06,
    skills: ['aimed', 'mending', 'pin', 'volley', 'call'], ults: ['rain', 'hawk'] },
  lancer: { name: 'Lancer', color: '#ffb9c4', melee: true, roles: ['damage', 'tank'],
    hp: 125, atk: 13, def: 20, every: 1.6, crit: .07, dodge: .04,
    skills: ['thrust', 'brace', 'sweep', 'banner', 'vault'], ults: ['sky', 'phalanx'] },
  monk: { name: 'Monk', color: '#ffb15c', melee: true, roles: ['tank', 'healer'],
    hp: 128, atk: 11, def: 17, every: 1.2, crit: .08, dodge: .1,
    skills: ['palm', 'chi', 'stone', 'bell', 'circle'], ults: ['flurry', 'peace'] },
  berserker: { name: 'Berserker', color: '#e0a070', melee: true, roles: ['damage', 'tank'],
    hp: 135, atk: 15, def: 12, every: 2, crit: .1, dodge: .03,
    skills: ['rend', 'rage', 'challenge', 'storm', 'crush'], ults: ['whirl', 'undying'] },
};
export const STARTERS = [['knight', 0], ['wizard', 3], ['mystic', 6]]; // who joins after clearing which stage

export const ROLES = {
  tank:   { name: 'Tank',   hp: 1.45, def: 1.35, dmg: .8,  heal: 1,   threat: 8, desc: 'Draws attacks and takes less damage.' },
  damage: { name: 'Damage', hp: 1,    def: 1,    dmg: 1.2, heal: 1,   threat: 1, desc: 'Hits harder.' },
  healer: { name: 'Healer', hp: 1.05, def: 1,    dmg: .8,  heal: 1.35, threat: 1, desc: 'Heals hurt allies instead of attacking.' },
};
export const DODGE_TANK = { rogue: .16 }; // this tank gets dodge in place of the extra defence

/* A class learns its skills in this order. 'boss' means after the first boss falls. */
export const SKILL_AT = [1, 1, 4, 8, 'boss'];
export const ULT_AT = [2, 'boss'];

export const SKILLS = {
  bash:      { name: 'Shield Bash', cd: 9,  on: 'enemy', fx: [{ k: 'dmg', m: 1.4 }, { k: 'stun', t: 1.3 }], desc: 'Hits and stuns one enemy. Can stop a big spell.' },
  guard:     { name: 'Guard Up', cd: 12, on: 'self', fx: [{ k: 'shield', m: 2.2, t: 7 }, { k: 'taunt', t: 4 }], desc: 'Shields the Knight and makes every enemy attack her.' },
  cleave:    { name: 'Cleave', cd: 9, on: 'enemies', fx: [{ k: 'dmg', m: 1 }], desc: 'Hits every enemy.' },
  rally:     { name: 'Rally', cd: 15, on: 'allies', fx: [{ k: 'shield', m: 1.5, t: 7 }], desc: 'Shields the whole party.' },
  vow:       { name: "Duelist's Vow", cd: 15, on: 'self', fx: [{ k: 'atk', v: .6, t: 8 }, { k: 'haste', v: .25, t: 8 }], desc: 'The Knight hits harder and faster for 8 seconds.' },
  charge:    { name: 'Shield Charge', on: 'enemy', wind: .6, special: true, fx: [{ k: 'dmg', m: 3.6 }, { k: 'stun', t: 2.5 }], desc: 'A crushing charge with a long stun.' },
  laststand: { name: 'Last Stand', on: 'self', fx: [{ k: 'ward', v: .5, t: 9 }, { k: 'taunt', t: 7 }, { k: 'shield', m: 3, t: 9 }], desc: 'Draws every attack and takes half damage for 9 seconds.' },

  fireball:  { name: 'Fireball', cd: 7, on: 'enemy', fx: [{ k: 'dmg', m: 2 }], desc: 'A strong hit on one enemy.' },
  frost:     { name: 'Frost Nova', cd: 11, on: 'enemies', fx: [{ k: 'dmg', m: .7 }, { k: 'haste', v: -.3, t: 5 }], desc: 'Hits every enemy and slows them.' },
  ignite:    { name: 'Ignite', cd: 9, on: 'enemy', fx: [{ k: 'dot', m: 2.8, t: 6 }], desc: 'Burns one enemy for 6 seconds.' },
  ember:     { name: 'Mending Ember', cd: 8, on: 'ally', fx: [{ k: 'heal', m: 2.1 }], desc: 'Heals the most hurt ally.' },
  lightning: { name: 'Chain Lightning', cd: 9, on: 'enemies', fx: [{ k: 'dmg', m: 1.25 }], desc: 'Strikes every enemy.' },
  meteor:    { name: 'Meteor', on: 'enemies', wind: .9, special: true, fx: [{ k: 'dmg', m: 2.7 }], desc: 'A meteor lands on every enemy.' },
  surge:     { name: 'Arcane Surge', on: 'allies', fx: [{ k: 'atk', v: .35, t: 10 }, { k: 'haste', v: .25, t: 10 }], desc: 'The party hits harder and faster for 10 seconds.' },

  moonlight: { name: 'Moonlight', cd: 6.5, on: 'ally', fx: [{ k: 'heal', m: 2.3 }], desc: 'Heals the most hurt ally.' },
  hex:       { name: 'Hex', cd: 10, on: 'enemy', fx: [{ k: 'dmg', m: 1 }, { k: 'vuln', v: .25, t: 7 }], desc: 'One enemy takes 25% more damage for 7 seconds.' },
  renewal:   { name: 'Renewal', cd: 9, on: 'ally', fx: [{ k: 'hot', m: 3.2, t: 8 }], desc: 'Heals an ally over 8 seconds.' },
  moonbeam:  { name: 'Moonbeam', cd: 8, on: 'enemy', fx: [{ k: 'dmg', m: 2.2 }], desc: 'A strong hit on one enemy.' },
  veil:      { name: 'Veil', cd: 9, on: 'ally', fx: [{ k: 'shield', m: 2.8, t: 8 }], desc: 'Shields the most hurt ally.' },
  fullmoon:  { name: 'Full Moon', on: 'allies', wind: .6, fx: [{ k: 'heal', m: 2.8 }], desc: 'Heals the whole party.' },
  eclipse:   { name: 'Eclipse', on: 'enemies', wind: .6, fx: [{ k: 'dmg', m: 1.8 }, { k: 'atk', v: -.25, t: 8 }], desc: 'Hits every enemy and weakens their attacks.' },

  backstab:  { name: 'Backstab', cd: 6, on: 'weak', fx: [{ k: 'dmg', m: 1.9, crit: .3 }], desc: 'Hits the weakest enemy, with a high chance of a critical hit.' },
  smoke:     { name: 'Smoke Bomb', cd: 12, on: 'self', fx: [{ k: 'dodge', v: .35, t: 5 }, { k: 'taunt', t: 5 }], desc: 'Draws every attack while dodging far more often.' },
  poison:    { name: 'Poison Blade', cd: 8, on: 'enemy', fx: [{ k: 'dot', m: 3, t: 7 }], desc: 'Poisons one enemy for 7 seconds.' },
  knives:    { name: 'Fan of Knives', cd: 8.5, on: 'enemies', fx: [{ k: 'dmg', m: .95 }], desc: 'Hits every enemy.' },
  leech:     { name: 'Steal Breath', cd: 8, on: 'enemy', fx: [{ k: 'dmg', m: 1.5 }, { k: 'heal', m: 1.5, on: 'self' }], desc: 'Hits an enemy and heals the Rogue.' },
  vanish:    { name: 'Vanish', on: 'weak', wind: .7, fx: [{ k: 'dmg', m: 5, crit: .2 }], desc: 'One huge hit on the weakest enemy.' },
  dance:     { name: 'Blade Dance', on: 'random', hits: 6, wind: .5, fx: [{ k: 'dmg', m: .95 }], desc: 'Six quick hits on random enemies.' },

  aimed:     { name: 'Aimed Shot', cd: 7, on: 'weak', fx: [{ k: 'dmg', m: 2.1, crit: .25 }], desc: 'A careful shot at the weakest enemy, often critical.' },
  mending:   { name: 'Healing Arrow', cd: 7.5, on: 'ally', fx: [{ k: 'heal', m: 2.1 }], desc: 'Heals the most hurt ally. It only stings a little.' },
  pin:       { name: 'Pinning Shot', cd: 10, on: 'enemy', fx: [{ k: 'dmg', m: 1.1 }, { k: 'stun', t: 1.6 }], desc: 'Hits and stuns one enemy. Can stop a big spell.' },
  volley:    { name: 'Volley', cd: 8.5, on: 'enemies', fx: [{ k: 'dmg', m: 1 }], desc: 'Hits every enemy.' },
  call:      { name: "Hunter's Call", cd: 14, on: 'allies', fx: [{ k: 'haste', v: .25, t: 6 }], desc: 'The whole party is faster for 6 seconds.' },
  rain:      { name: 'Arrow Rain', on: 'enemies', hits: 4, wind: .7, fx: [{ k: 'dmg', m: .75 }], desc: 'Four waves of arrows hit every enemy.' },
  hawk:      { name: 'Hawk Eye', on: 'self', fx: [{ k: 'atk', v: .8, t: 10 }, { k: 'haste', v: .5, t: 10 }], desc: 'The Archer shoots much harder and faster for 10 seconds.' },

  thrust:    { name: 'Piercing Thrust', cd: 8, on: 'enemy', fx: [{ k: 'dmg', m: 1.7 }, { k: 'vuln', v: .15, t: 5 }], desc: 'A strong hit. The enemy takes 15% more damage for 5 seconds.' },
  brace:     { name: 'Brace', cd: 12, on: 'self', fx: [{ k: 'ward', v: .4, t: 5 }, { k: 'taunt', t: 5 }], desc: 'Draws every attack and takes 40% less damage for 5 seconds.' },
  sweep:     { name: 'Lance Sweep', cd: 9.5, on: 'enemies', fx: [{ k: 'dmg', m: .95 }, { k: 'atk', v: -.15, t: 5 }], desc: 'Hits every enemy and weakens their attacks.' },
  banner:    { name: 'War Banner', cd: 14, on: 'allies', fx: [{ k: 'atk', v: .2, t: 7 }], desc: 'The whole party hits harder for 7 seconds.' },
  vault:     { name: 'Vaulting Strike', cd: 8, on: 'random', hits: 3, fx: [{ k: 'dmg', m: .8 }], desc: 'Three leaping hits on random enemies.' },
  sky:       { name: 'Sky Strike', on: 'enemies', wind: .7, special: true, fx: [{ k: 'dmg', m: 2.5 }], desc: 'Drops out of the sky onto every enemy.' },
  phalanx:   { name: 'Phalanx', on: 'allies', fx: [{ k: 'ward', v: .4, t: 8 }, { k: 'shield', m: 1.8, t: 8 }], desc: 'The whole party is shielded and takes 40% less damage for 8 seconds.' },

  palm:      { name: 'Open Palm', cd: 7, on: 'enemy', fx: [{ k: 'dmg', m: 1.4 }, { k: 'heal', m: 1.2, on: 'self' }], desc: 'Hits an enemy and heals the Monk.' },
  chi:       { name: 'Flowing Chi', cd: 7, on: 'ally', fx: [{ k: 'heal', m: 2.3 }], desc: 'Heals the most hurt ally.' },
  stone:     { name: 'Stone Skin', cd: 12, on: 'self', fx: [{ k: 'ward', v: .35, t: 6 }, { k: 'hot', m: 2.2, t: 6 }, { k: 'taunt', t: 4 }], desc: 'Draws attacks, takes less damage and slowly heals.' },
  bell:      { name: 'Calming Bell', cd: 12, on: 'enemies', fx: [{ k: 'haste', v: -.3, t: 5 }, { k: 'atk', v: -.15, t: 5 }], desc: 'Every enemy is slower and weaker for 5 seconds.' },
  circle:    { name: 'Healing Circle', cd: 11, on: 'allies', fx: [{ k: 'heal', m: 1.3 }], desc: 'Heals the whole party.' },
  flurry:    { name: 'Flurry', on: 'random', hits: 7, wind: .4, special: true, fx: [{ k: 'dmg', m: .9 }], desc: 'Seven quick blows on random enemies.' },
  peace:     { name: 'Inner Peace', on: 'allies', fx: [{ k: 'hot', m: 4, t: 8 }, { k: 'ward', v: .25, t: 8 }], desc: 'The whole party heals and takes less damage for 8 seconds.' },

  rend:      { name: 'Rend', cd: 7.5, on: 'enemy', fx: [{ k: 'dmg', m: 1.2 }, { k: 'dot', m: 1.8, t: 5 }], desc: 'Hits an enemy, who keeps bleeding for 5 seconds.' },
  rage:      { name: 'Blood Rage', cd: 14, on: 'self', fx: [{ k: 'atk', v: .5, t: 7 }, { k: 'haste', v: .3, t: 7 }], desc: 'The Berserker hits harder and faster for 7 seconds.' },
  challenge: { name: 'Challenge', cd: 12, on: 'self', fx: [{ k: 'taunt', t: 5 }, { k: 'heal', m: 2.2 }, { k: 'ward', v: .25, t: 5 }], desc: 'Draws every attack, heals and takes less damage.' },
  storm:     { name: 'Axe Storm', cd: 9, on: 'enemies', fx: [{ k: 'dmg', m: 1.05 }], desc: 'Hits every enemy.' },
  crush:     { name: 'Crushing Blow', cd: 10, on: 'weak', fx: [{ k: 'dmg', m: 2.4 }, { k: 'stun', t: 1 }], desc: 'A huge hit on the weakest enemy that stuns.' },
  whirl:     { name: 'Whirlwind', on: 'enemies', hits: 4, wind: .5, special: true, fx: [{ k: 'dmg', m: .8 }], desc: 'Spins through every enemy four times.' },
  undying:   { name: 'Undying Fury', on: 'self', fx: [{ k: 'atk', v: .7, t: 9 }, { k: 'ward', v: .4, t: 9 }, { k: 'hot', m: 5, t: 9 }], desc: 'For 9 seconds: far more attack, less damage taken, and healing.' },

  // monsters
  m_heavy:   { name: 'Heavy Swing', cd: 9, on: 'enemy', wind: 1.1, fx: [{ k: 'dmg', m: 2.1 }] },
  m_pierce:  { name: 'Pierce', cd: 8, on: 'random', fx: [{ k: 'dmg', m: 1.5 }] },
  m_volley:  { name: 'Volley', cd: 10, on: 'enemies', wind: .9, fx: [{ k: 'dmg', m: .65 }] },
  m_mend:    { name: 'Dark Mending', cd: 8, on: 'ally', wind: .8, fx: [{ k: 'heal', m: 2.2 }] },
  m_wall:    { name: 'Shade Wall', cd: 13, on: 'allies', fx: [{ k: 'shield', m: 1.8, t: 6 }] },
  m_frenzy:  { name: 'Frenzy', cd: 14, on: 'self', fx: [{ k: 'haste', v: .5, t: 6 }] },
  m_whirl:   { name: 'Whirlwind', cd: 11, on: 'enemies', wind: 1.3, fx: [{ k: 'dmg', m: 1.1 }] },
  b_bolt:    { name: 'Hollow Bolt', cd: 7, on: 'random', fx: [{ k: 'dmg', m: 1.6 }] },
  b_charge:  { name: 'Iron Charge', cd: 15, on: 'enemy', wind: 2, big: true, fx: [{ k: 'dmg', m: 3.6 }, { k: 'stun', t: 2 }] },
  b_night:   { name: 'Endless Night', cd: 17, on: 'enemies', wind: 2.4, big: true, fx: [{ k: 'dmg', m: 1.5 }, { k: 'haste', v: -.35, t: 6 }] },
  b_meteor:  { name: 'Falling Star', cd: 17, on: 'enemies', wind: 2.4, big: true, fx: [{ k: 'dmg', m: 2.3 }] },
};

/* Stand-in monsters: darkened fighters, until the real art is ready. */
export const MONSTERS = {
  brawler: { name: 'Hollow Brawler', sprite: 'berserker', melee: true,  hp: 104, atk: 9,  def: 8,  every: 2.1, skills: ['m_heavy'] },
  spear:   { name: 'Hollow Spear',   sprite: 'lancer',    melee: true,  hp: 86,  atk: 9,  def: 12, every: 1.9, skills: ['m_pierce'] },
  fist:    { name: 'Hollow Monk',    sprite: 'monk',      melee: true,  hp: 62,  atk: 5.5, def: 6, every: 1.3, skills: [] },
  bow:     { name: 'Hollow Archer',  sprite: 'archer',    melee: false, hp: 66,  atk: 8,  def: 4,  every: 1.9, skills: ['m_volley'] },
  seer:    { name: 'Hollow Seer',    sprite: 'mystic',    melee: false, hp: 70,  atk: 6.5, def: 6, every: 2.1, skills: ['m_mend'] },
  captain: { name: 'Hollow Captain', sprite: 'knight',    melee: true,  hp: 175, atk: 12, def: 18, every: 1.9, skills: ['m_heavy', 'm_wall'], rank: 'elite', size: 1.22 },
  reaver:  { name: 'Hollow Reaver',  sprite: 'berserker', melee: true,  hp: 200, atk: 13, def: 10, every: 1.8, skills: ['m_whirl', 'm_frenzy'], rank: 'elite', size: 1.25 },
  magus:   { name: 'The Hollow Magus', sprite: 'wizard',  melee: false, hp: 360, atk: 26, def: 16, every: 1.9, skills: ['b_meteor', 'b_bolt'], rank: 'boss', size: 1.6,
    phases: [{ at: .6, say: 'Rise, my hollows!', summon: ['spear', 'bow'] }, { at: .3, say: 'Enough!', buff: [{ k: 'atk', v: .25, t: 999 }, { k: 'haste', v: .25, t: 999 }] }] },
  general: { name: 'The Hollow General', sprite: 'lancer', melee: true, hp: 400, atk: 25, def: 30, every: 1.7, skills: ['b_charge', 'm_wall', 'm_pierce'], rank: 'boss', size: 1.55,
    phases: [{ at: .7, say: 'Guards!', summon: ['captain'] }, { at: .35, say: 'No retreat!', buff: [{ k: 'haste', v: .4, t: 999 }] }] },
  oracle:  { name: 'The Hollow Oracle', sprite: 'mystic', melee: false, hp: 350, atk: 24, def: 14, every: 1.8, skills: ['b_night', 'b_bolt', 'm_mend'], rank: 'boss', size: 1.6,
    phases: [{ at: .65, say: 'You are already lost.', summon: ['seer', 'fist'] }, { at: .3, say: 'Sleep now.', buff: [{ k: 'atk', v: .35, t: 999 }] }] },
};
/* Possible monster groups for each place in a stretch of ten stages. The first five are gentler: you start alone. */
export const GROUPS = {
  first: { 0: [['fist']], 1: [['brawler'], ['spear'], ['fist']], 2: [['brawler'], ['spear'], ['bow']], 3: [['spear'], ['brawler'], ['fist', 'fist']], 4: [['brawler', 'bow'], ['spear', 'seer'], ['fist', 'spear']], 5: [['brawler', 'spear'], ['brawler', 'seer'], ['bow', 'spear']] },
  small: [['brawler', 'fist', 'fist'], ['spear', 'bow', 'seer'], ['brawler', 'spear', 'bow'], ['brawler', 'bow', 'bow'], ['spear', 'spear', 'fist']],
  large: [['fist', 'fist', 'spear', 'seer'], ['brawler', 'spear', 'fist', 'seer'], ['spear', 'fist', 'bow', 'bow'], ['brawler', 'brawler', 'bow', 'seer'], ['fist', 'fist', 'fist', 'fist', 'bow']],
};
export const ELITES = [['captain'], ['reaver'], ['captain', 'bow'], ['reaver', 'seer'], ['captain', 'fist', 'fist']]; // the last three only from stage 6
export const BOSSES = ['magus', 'general', 'oracle']; // in turn, every ten stages
export const LANDS = ['The Dusk Plaza', 'The Iron Road', 'The Drowned Garden'];

export const RARITY = [
  { name: 'Common', color: '#c3b6e6', power: 1 },
  { name: 'Rare', color: '#6fb6ff', power: 1.25 },
  { name: 'Epic', color: '#c98bff', power: 1.55 },
  { name: 'Legendary', color: '#ffb347', power: 1.95 },
];
export const SLOTS = {
  weapon: { name: 'Weapon', base: { atk: 2.6 }, words: ['Keen', 'Dusk', 'Runed', 'Storm', 'Gilded'] },
  armor:  { name: 'Armor', base: { hp: 20, def: 4 }, words: ['Sturdy', 'Woven', 'Plated', 'Lantern', 'Warden'] },
  charm:  { name: 'Charm', base: { atk: 1, hp: 6 }, flat: { crit: .03, heal: .05 }, words: ['Lucky', 'Moon', 'Ember', 'Silver', 'Whisper'] },
  boots:  { name: 'Boots', base: { hp: 9, def: 2 }, flat: { haste: .04, dodge: .02 }, words: ['Quick', 'Soft', 'Winged', 'Traveler', 'Shadow'] },
  relic:  { name: 'Relic', base: { atk: .8, hp: 8 }, words: [] },
};
/* Weapons and armor belong to a family of classes, and everyone in a family can share them. Charms, boots and relics fit anyone.
   `base` and `flat` replace those of the slot. */
export const KINDS = {
  heavy: { name: 'Heavy', who: ['knight', 'lancer', 'berserker'],
    weapon: { types: ['Sword', 'Axe', 'Lance'], base: { atk: 2.4, hp: 5 } }, armor: { types: ['Plate'], base: { hp: 21, def: 5 } } },
  light: { name: 'Light', who: ['rogue', 'archer', 'monk'],
    weapon: { types: ['Dagger', 'Bow', 'Claws'], base: { atk: 2.5 }, flat: { crit: .02 } }, armor: { types: ['Leathers'], base: { hp: 18, def: 3.2 }, flat: { dodge: .015 } } },
  cloth: { name: 'Cloth', who: ['wizard', 'mystic'],
    weapon: { types: ['Staff', 'Orb'], base: { atk: 2.6 }, flat: { heal: .03 } }, armor: { types: ['Robe'], base: { hp: 17, def: 2.8 }, flat: { charge: .04 } } },
};
export const AFFIXES = { atkP: .07, hpP: .07, crit: .035, haste: .05, dodge: .025, heal: .08, charge: .1 };
export const STAT_NAMES = { atk: 'Attack', hp: 'Health', def: 'Defence', crit: 'Critical chance', haste: 'Speed', dodge: 'Dodge', heal: 'Healing', atkP: 'Attack', hpP: 'Health', charge: 'Ultimate charge' };

/* Perks change how a hero fights. Rare and better gear has one; relics always do. Those with `min: 3` are only on Legendary gear,
   and work like the power-ups with the same id in powers.js. */
export const PERKS = {
  ember:    { slot: 'weapon', name: 'Burning', desc: 'Basic attacks burn the enemy.' },
  twin:     { slot: 'weapon', name: 'Twin', desc: 'Every third basic attack strikes twice.' },
  bulwark:  { slot: 'armor', name: 'Bulwark', desc: 'Starts each fight with a shield worth 20% of full health.' },
  thorns:   { slot: 'armor', name: 'Thorned', desc: 'Attackers are hurt back.' },
  echo:     { slot: 'charm', name: 'Echoing', desc: 'Healing also hurts a random enemy for half as much.' },
  spark:    { slot: 'charm', name: 'Sparking', desc: 'Critical hits charge the ultimate.' },
  first:    { slot: 'boots', name: 'Rushing', desc: 'Acts 50% faster for the first 8 seconds.' },
  slip:     { slot: 'boots', name: 'Slippery', desc: 'Dodging an attack heals 6% of full health.' },
  chain:    { slot: 'weapon', min: 3, name: 'Sweeping', desc: 'Basic attacks hit every enemy, for 60% more.' },
  reaper:   { slot: 'weapon', min: 3, name: "Conqueror's", desc: 'Each hit adds 3% damage until the fight ends.' },
  spikes:   { slot: 'armor', min: 3, name: 'Bramble', desc: 'Attackers take the full attack of whoever wears this.' },
  burst:    { slot: 'armor', min: 3, name: 'Volatile', desc: 'When a shield breaks, it explodes and hits every enemy.' },
  twincast: { slot: 'charm', min: 3, name: 'Twinned', desc: 'Skills have a 30% chance to happen twice.' },
  fount:    { slot: 'charm', min: 3, name: 'Brimming', desc: 'Healing more than needed becomes a shield.' },
  counter:  { slot: 'boots', min: 3, name: 'Ghostly', desc: 'Every dodge strikes back for five times the attack.' },
  eager:    { slot: 'boots', min: 3, name: 'Headlong', desc: 'Starts every fight with the ultimate ready.' },
  phoenix:  { slot: 'relic', name: 'Phoenix Feather', desc: 'Once a fight, gets back up with 35% health.' },
  vampire:  { slot: 'relic', name: 'Crimson Goblet', desc: 'Heals for 15% of the damage dealt.' },
  overflow: { slot: 'relic', name: 'Star in a Bottle', desc: 'Starts each fight with the ultimate 60% charged.' },
  execute:  { slot: 'relic', name: "Reaper's Coin", desc: 'Deals 50% more damage to enemies below 35% health.' },
  refund:   { slot: 'relic', name: 'Endless Hourglass', desc: 'Using the ultimate gives back 35% of its charge.' },
  banner:   { slot: 'relic', name: 'Torn Banner', desc: 'The whole party deals 8% more damage.' },
};

/* Places without a fight. Each choice rolls one of its results by weight `p`. `cost` is gold, `need` is a hero you must have.
   fx: gold and xp (times what a fight gives), scrap, item and item2 (lowest rarity), relic (lowest rarity), ticket (a star that brings a hero), level,
   power (lowest power-up rarity), bless ({ k: atk, hp or haste, v: share, n: fights }; a negative share is a curse).
   `p` of the event itself is how likely it is; `rare` ones are meant to be very generous. `prop` is what stands in the picture. */
export const EVENTS = [
  { id: 'cart', p: 12, prop: 'cart', title: 'The stranded merchant', text: 'A cart lies on its side. The merchant waves at you, then at her broken wheel.', choices: [
    { label: 'Help her lift it', hint: 'Get Rare gear or better.', out: [{ p: 1, text: 'Heavy work, but she pays her debts.', fx: { item: 1 } }] },
    { label: 'Buy the whole cart', hint: 'Two pieces of gear, one of them Epic or better.', cost: 30, out: [{ p: 1, text: 'She walks home laughing.', fx: { item: 2, item2: 1 } }] },
    { label: 'Rob her', hint: '60%: lots of gold. 40%: she curses you: 20% less attack for 15 fights.', out: [{ p: 6, text: 'She runs. You feel slightly bad.', fx: { gold: 40 } }, { p: 4, text: 'She was not as helpless as she looked.', fx: { bless: { k: 'atk', v: -.2, n: 15 } } }] }] },
  { id: 'shrine', p: 11, prop: 'shrine', title: 'A shrine in the rain', text: 'Old stone, fresh flowers. Somebody still comes here.', choices: [
    { label: 'Pray for strength', hint: '30% more attack for 30 fights.', out: [{ p: 1, text: 'Your weapons feel lighter.', fx: { bless: { k: 'atk', v: .3, n: 30 } } }] },
    { label: 'Pray for protection', hint: '40% more health for 30 fights.', out: [{ p: 1, text: 'The rain no longer touches you.', fx: { bless: { k: 'hp', v: .4, n: 30 } } }] },
    { label: 'Take the offering', hint: '50%: a relic. 50%: cursed, 25% less health for 20 fights.', out: [{ p: 1, text: 'Nothing happens. You walk away quickly.', fx: { relic: 1 } }, { p: 1, text: 'The flowers wilt. So do you.', fx: { bless: { k: 'hp', v: -.25, n: 20 } } }] }] },
  { id: 'teller', p: 10, prop: 'tent', title: 'The fortune teller', text: '"I see a stranger in your future," she says. "Or a hat. It is a small crystal ball."', choices: [
    { label: 'Ask about the stranger', hint: '45%: a star. 55%: gear.', cost: 20, out: [{ p: 45, text: '"A stranger it is!"', fx: { ticket: 1 } }, { p: 55, text: '"Ah. It was a hat."', fx: { item: 1 } }] },
    { label: 'Ask about the stars', hint: '25%: a power-up. 75%: some experience.', cost: 20, out: [{ p: 1, text: 'One of them falls.', fx: { power: 0 } }, { p: 3, text: '"They are very far away," she says.', fx: { xp: 8 } }] },
    { label: 'Walk on', hint: 'Get a little gold.', out: [{ p: 1, text: 'She already knew you would. She drops her purse in surprise anyway.', fx: { gold: 8 } }] }] },
  { id: 'well', p: 10, prop: 'well', title: 'The wishing well', text: 'Coins glitter at the bottom. Something else glitters too.', choices: [
    { label: 'Throw in a coin', hint: '30% more speed for 25 fights.', cost: 8, out: [{ p: 1, text: 'The water glows, and so do your feet.', fx: { bless: { k: 'haste', v: .3, n: 25 } } }] },
    { label: 'Climb down', hint: '40%: Epic gear or better. 60%: just wet coins.', out: [{ p: 4, text: 'Found it!', fx: { item: 2 } }, { p: 6, text: 'The rope was older than the well.', fx: { gold: 10 } }] },
    { label: 'Empty the well', hint: 'A lot of gold. The well is not pleased: 20% less health for 15 fights.', out: [{ p: 1, text: 'It takes all afternoon.', fx: { gold: 45, bless: { k: 'hp', v: -.2, n: 15 } } }] }] },
  { id: 'vault', p: 9, prop: 'door', title: 'The door in the road', text: 'A steel door stands in the middle of the road, with no building around it.', choices: [
    { label: 'Pick the lock', hint: 'Needs the Rogue. Epic gear or better.', need: 'rogue', out: [{ p: 1, text: 'Click. Too easy.', fx: { item: 2 } }] },
    { label: 'Break it down', hint: 'Needs the Berserker. Lots of materials and Rare gear.', need: 'berserker', out: [{ p: 1, text: 'There is no door now.', fx: { scrap: 50, item: 1 } }] },
    { label: 'Walk around it', hint: 'Get some experience.', out: [{ p: 1, text: 'You feel clever.', fx: { xp: 9 } }] }] },
  { id: 'mushrooms', p: 10, prop: 'mushrooms', title: 'Glowing mushrooms', text: 'They hum quietly. The Knight says they are fine. The Knight says that about everything.', choices: [
    { label: 'Eat them', hint: '65%: 50% more attack for 15 fights. 35%: 25% slower for 15 fights.', out: [{ p: 65, text: 'You can hear colors.', fx: { bless: { k: 'atk', v: .5, n: 15 } } }, { p: 35, text: 'Not fine.', fx: { bless: { k: 'haste', v: -.25, n: 15 } } }] },
    { label: 'Sell them', hint: 'Get gold.', out: [{ p: 1, text: 'Somebody else can find out.', fx: { gold: 18 } }] }] },
  { id: 'veteran', p: 10, prop: 'fire', title: 'The old fighter', text: 'She watches you over her campfire and shakes her head. "Your stance is terrible. Come here."', choices: [
    { label: 'Train all night', hint: 'A lot of experience.', out: [{ p: 1, text: 'Everything hurts. You have learned something.', fx: { xp: 16 } }] },
    { label: 'Ask about her sword', hint: 'Rare gear or better.', out: [{ p: 1, text: '"It was my second best," she says, and hands it over.', fx: { item: 1 } }] },
    { label: 'Challenge her', hint: '35%: gain a level. 65%: some experience and a bruise.', out: [{ p: 35, text: 'She laughs. Nobody has done that in years.', fx: { level: 1 } }, { p: 65, text: 'You see the sky. Then the ground.', fx: { xp: 6 } }] }] },
  { id: 'goat', p: 8, prop: 'stone', title: 'The goat on the rock', text: 'A goat stares at you. It is carrying a bag. It does not blink.', choices: [
    { label: 'Stare back', hint: '50%: everything in the bag. 50%: you blink.', out: [{ p: 1, text: 'The goat respects you now.', fx: { gold: 30, item: 1 } }, { p: 1, text: 'The goat wins. The goat always wins.', fx: { xp: 5 } }] },
    { label: 'Offer it a snack', hint: 'Materials and a little gold.', out: [{ p: 1, text: 'It eats your map, but leaves the bag.', fx: { scrap: 20, gold: 8 } }] }] },
  { id: 'dream', p: 2.5, rare: true, prop: 'stars', title: 'A week in one night', text: 'You fall asleep under strange stars. In the dream, years pass.', choices: [
    { label: 'Spend them training', hint: 'Gain 3 levels.', out: [{ p: 1, text: 'You wake up, and you remember all of it.', fx: { level: 3 } }] },
    { label: 'Spend them counting stars', hint: 'An Epic power-up or better.', out: [{ p: 1, text: 'One is still in your hand when you wake up.', fx: { power: 2 } }] }] },
  { id: 'dragon', p: 2, rare: true, prop: 'dragon', title: 'The sleeping dragon', text: 'It snores. Under its chin lies more gold than you have ever seen.', choices: [
    { label: 'Fill your pockets', hint: 'An enormous pile of gold and an Epic relic or better.', out: [{ p: 1, text: 'It turns over. You do not breathe for a whole minute.', fx: { gold: 200, relic: 2 } }] },
    { label: 'Take its sharpest scale', hint: 'Two pieces of Legendary gear.', out: [{ p: 1, text: 'It will grow back. Probably.', fx: { item: 3, item2: 3 } }] },
    { label: 'Wake it up', hint: '25%: a Legendary power-up or better. 75%: you run. Some gold falls out of your pockets.', out: [{ p: 1, text: '"Finally," it says. "Somebody with manners."', fx: { power: 3 } }, { p: 3, text: 'It was not a morning person.', fx: { gold: 15, xp: 10 } }] }] },
];
export const CHESTS = { id: 'chests', title: 'Three chests', text: 'The doors close behind you. Only one chest will open.', choices: [
  { label: 'The golden chest', hint: 'Lots of gold and Rare gear or better.', out: [{ p: 1, text: 'Heavy, in the best way.', fx: { gold: 25, item: 1 } }] },
  { label: 'The old chest', hint: 'A relic, for certain.', out: [{ p: 1, text: 'Dust, cloth, and something that hums.', fx: { relic: 0 } }] },
  { label: 'The shaking chest', hint: '25%: Legendary gear. 15%: a star. 60%: it bites. Materials.', out: [{ p: 25, text: 'It only wanted to be let out.', fx: { item: 3 } }, { p: 15, text: 'A star flies out, straight into your face.', fx: { ticket: 1 } }, { p: 60, text: 'It has teeth. It had teeth. You keep the teeth.', fx: { scrap: 22 } }] }] };

/* Some fights on the road have a twist. */
export const TWISTS = {
  blood:  { name: 'Blood moon', desc: 'Tougher monsters, but far more experience and gear.', color: '#ff5d73' },
  golden: { name: 'Golden hollows', desc: 'These monsters are full of gold.', color: '#ffd23f' },
  horde:  { name: 'Horde', desc: 'Many weak monsters at once.', color: '#9ad26a' },
  giant:  { name: 'Giant', desc: 'One enormous monster. It always drops good gear.', color: '#ffb347' },
};

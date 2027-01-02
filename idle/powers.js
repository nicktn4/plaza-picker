/* Permanent power-ups from rare events. The fight engine (fight.js) and hero stats (rules.js) look for these ids.
   who: 'party' (small, can be taken again), 'any' (one hero of any class), or a list of classes.
   Only small bonuses go to the whole party. Anything wild belongs to one hero. {hero} is filled in with the hero's name. */
export const TIERS = [
  { name: 'Common', color: '#c3b6e6', chance: .47 },
  { name: 'Rare', color: '#6fb6ff', chance: .32 },
  { name: 'Epic', color: '#c98bff', chance: .15 },
  { name: 'Legendary', color: '#ffb347', chance: .05 },
  { name: 'Mythic', color: '#ff5fa2', chance: .01 },
];
export const POWERS = {
  swift:    { tier: 0, who: 'party', name: 'Tailwind', desc: 'The whole party acts 3% faster.' },
  might:    { tier: 0, who: 'party', name: 'Battle Hymn', desc: 'The whole party has 6% more attack.' },
  hearty:   { tier: 0, who: 'party', name: 'Hot Soup', desc: 'The whole party has 7% more health.' },
  learn:    { tier: 0, who: 'party', name: 'Old Maps', desc: 'You gain 8% more experience.' },
  lucky:    { tier: 0, who: 'party', name: 'Four-Leaf Clover', desc: 'Monsters drop gear 12% more often.' },

  venom:    { tier: 1, who: ['rogue', 'archer'], name: 'Venom Cloud', desc: 'When {hero} lands a critical hit, every enemy is poisoned.' },
  fount:    { tier: 1, who: ['mystic', 'monk'], name: 'Overflowing Moon', desc: 'When {hero} heals more than needed, the rest becomes a shield.' },
  spikes:   { tier: 1, who: ['knight', 'berserker'], name: 'Wall of Spikes', desc: 'Anyone who hits {hero} takes a full attack back.' },
  twincast: { tier: 1, who: ['wizard', 'archer'], name: 'Twin Casting', desc: "{hero}'s skills have a 30% chance to happen twice." },
  giant:    { tier: 1, who: 'any', name: 'Giant Blood', desc: '{hero} has 45% more health.' },
  glass:    { tier: 1, who: 'any', name: 'Glass Heart', desc: '{hero} deals 50% more damage, but has 20% less health.' },
  battery:  { tier: 1, who: 'any', name: 'Living Battery', desc: "{hero}'s ultimate charges 50% faster." },

  burst:    { tier: 2, who: ['knight', 'lancer'], name: 'Exploding Shields', desc: "When {hero}'s shield breaks, it explodes and hits every enemy very hard." },
  chain:    { tier: 2, who: ['wizard', 'lancer'], name: 'Everywhere at Once', desc: "{hero}'s basic attacks hit every enemy, for 60% more." },
  counter:  { tier: 2, who: ['rogue', 'monk'], name: 'Ghost Step', desc: 'Every dodge by {hero} strikes back for five times normal damage.' },
  eager:    { tier: 2, who: ['mystic', 'berserker'], name: 'Moonrise', desc: '{hero} starts every fight with the ultimate ready, and it charges 50% faster.' },
  blood:    { tier: 2, who: 'any', name: 'Blood Moon', desc: '{hero} deals 30% more damage and heals for 30% of it.' },
  reaper:   { tier: 2, who: 'any', name: 'Snowball', desc: 'Each hit by {hero} adds 3% damage until the fight ends, with no limit.' },

  fortress: { tier: 3, who: ['knight', 'monk'], name: 'Living Fortress', desc: "{hero}'s health becomes a weapon: every hit adds 12% of it as damage." },
  inferno:  { tier: 3, who: ['wizard', 'berserker'], name: 'Inferno', desc: 'Everything {hero} hits burns for one and a half times the damage again.' },
  judgement:{ tier: 3, who: ['mystic', 'monk'], name: 'Judgement', desc: "{hero}'s healing also strikes every enemy for the full amount." },
  thousand: { tier: 3, who: ['rogue', 'archer', 'lancer'], name: 'Thousand Cuts', desc: "{hero}'s critical hits strike again at once, up to five times in a row." },
  ninelives:{ tier: 3, who: 'any', name: 'Nine Lives', desc: '{hero} gets back up three times every fight, with full health and 60% more damage each time.' },
  colossus: { tier: 3, who: 'any', name: 'Colossus', desc: '{hero} becomes a giant with double health and 80% more damage.' },

  triple:   { tier: 4, who: 'any', name: 'Rule of Three', desc: "{hero}'s ultimate fires three times, every time, and charges twice as fast." },
  double:   { tier: 4, who: 'any', name: 'The Other One', desc: 'A living shadow of {hero} fights beside you: same gear, same skills, full strength.' },
  timeless: { tier: 4, who: 'any', name: 'Outside of Time', desc: '{hero} does everything three times as fast.' },
  oneblow:  { tier: 4, who: 'any', name: 'One Perfect Blow', desc: 'Each hit by {hero} has a 15% chance to strike twelve times as hard.' },
};

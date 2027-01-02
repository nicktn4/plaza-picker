/* Awakening: what spare copies of a hero unlock. rules.js applies it. */
export const TRAITS = {
  knight: { name: 'Oath of Iron', stat: 'def', v: .08, desc: '{n} more defence.' },
  wizard: { name: 'Pact of Stars', stat: 'charge', v: .08, desc: '{n} faster ultimate charge.' },
  mystic: { name: 'Moonlit Vow', stat: 'heal', v: .06, desc: '{n} more healing.' },
  rogue: { name: 'Whispering Edge', stat: 'dodge', v: .02, desc: '{n} more dodge chance.' },
  archer: { name: 'Keeneye Oath', stat: 'crit', v: .03, desc: '{n} more critical chance.' },
  lancer: { name: 'Iron Lance Oath', stat: 'hp', v: .05, desc: '{n} more health.' },
  monk: { name: 'Still Mind', stat: 'haste', v: .03, desc: '{n} more speed.' },
  berserker: { name: 'Bloodsteel Rage', stat: 'atk', v: .04, desc: '{n} more attack.' },
};
export const AWAKENED = {
  charge: 'Comet Charge',
  laststand: 'Unbroken Stand',
  meteor: 'Starfall Cataclysm',
  surge: 'Arcane Tempest',
  fullmoon: 'Eternal Full Moon',
  eclipse: 'Black Sun',
  vanish: 'Nobody Was Here',
  dance: 'Whirling Blade Dance',
  rain: 'Arrow Storm',
  hawk: 'Golden Hawk Eye',
  sky: 'Falling Sky Strike',
  phalanx: 'Wall of a Thousand',
  flurry: 'Hundred Fists',
  peace: 'Perfect Stillness',
  whirl: 'Red Hurricane',
  undying: 'Deathless Fury',
};
export const WINS = {
  knight: ['Stand tall!', 'Shields up, then.', 'No ground given.'],
  wizard: ['Magic, but louder.', 'The spell held.', 'Burnt, but victorious.'],
  mystic: ['The moon approves.', 'Healing done well.', 'Quiet wins again.'],
  rogue: ['Gone, and back again.', 'Never seen it.', 'Clean getaway.'],
  archer: ['Right in the heart.', 'Never missed twice.', 'The bow decides.'],
  lancer: ['No retreat now.', 'The line held firm.', 'Spears up, proud.'],
  monk: ['Calm wins again.', 'Still, and standing.', 'The bell agrees.'],
  berserker: ['Still standing!', 'Axes first, always.', 'Too loud to lose.'],
};

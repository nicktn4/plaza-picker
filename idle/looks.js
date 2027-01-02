/* Extra looks for recruited heroes, four per class: Rare, Epic, Legendary, Mythic.
   `turn` moves every colour around the wheel; skin is left alone by the game. */
export const LOOKS = {
  knight: [
    { name: 'Rose Knight', turn: 130, sat: 1.1, light: 1, metal: null, desc: 'Her armor was polished with rose petals. It stuck.' },
    { name: 'Violet Knight', turn: 55, sat: 1.15, light: .95, metal: null, desc: 'She only fights at dusk now, to match her armor.' },
    { name: 'Verdant Knight', turn: -95, sat: 1.2, light: 1, metal: 45, desc: 'Golden grass grows between the plates of her armor.' },
    { name: 'Amber Knight', turn: -160, sat: 1.4, light: .95, metal: 45, desc: 'She is mostly gold now. The sword is the only part that is not.' },
  ],
  wizard: [
    { name: 'Ember Wizard', turn: 50, sat: 1.1, light: 1, metal: null, desc: 'His hat smells faintly of cinnamon and danger.' },
    { name: 'Dusk Wizard', turn: -50, sat: 1.2, light: .95, metal: null, desc: 'His robe hums when he does magic. It has a tune.' },
    { name: 'Verdant Wizard', turn: 140, sat: 1.2, light: 1, metal: 45, desc: 'His robe is green and his gold trim is real gold now.' },
    { name: 'Starlight Wizard', turn: -65, sat: .6, light: 1.75, metal: 200, desc: 'His hat went white overnight. So did his eyebrows, he says.' },
  ],
  mystic: [
    { name: 'Verdant Mystic', turn: -50, sat: 1.1, light: 1, metal: null, desc: 'Her robe matches the garden she first meditated in.' },
    { name: 'Azure Mystic', turn: 50, sat: 1.2, light: .95, metal: null, desc: 'She sees the sea in every spell she casts.' },
    { name: 'Ember Mystic', turn: -140, sat: 1.2, light: 1, metal: 45, desc: 'Golden moons hang from her robe, ready to fall.' },
    { name: 'Magenta Mystic', turn: 140, sat: 1.5, light: 1.1, metal: 330, desc: 'Her moon turned pink, then brighter, then louder.' },
  ],
  rogue: [
    { name: 'Amber Rogue', turn: 50, sat: 1.1, light: 1, metal: null, desc: 'His scarf is gold. He denies everything.' },
    { name: 'Frost Rogue', turn: -140, sat: 1.3, light: 1, metal: 205, desc: 'He left the window open once. He never warmed up.' },
    { name: 'Gilded Rogue', turn: -140, sat: 1.2, light: 1.1, metal: 45, desc: 'Nobody steals from him. He is the thing worth stealing.' },
    { name: 'Shadow Rogue', turn: -75, sat: 1.5, light: 1.1, metal: 272, desc: 'Lurks in the shadows. Glows a little while doing it.' },
  ],
  archer: [
    { name: 'Autumn Archer', turn: -75, sat: 1.25, light: 1.1, metal: null, desc: 'Perfect camouflage, for about three weeks a year.' },
    { name: 'Azure Archer', turn: 75, sat: 1.25, light: 1, metal: null, desc: 'He shoots for the sky and lands in the sea.' },
    { name: 'Midnight Archer', turn: 120, sat: 1.1, light: .95, metal: 45, desc: 'He only misses when the moon is watching.' },
    { name: 'Crimson Archer', turn: -140, sat: 1.4, light: .8, metal: 0, desc: 'His red feather finally got the whole outfit to match.' },
  ],
  lancer: [
    { name: 'Amber Lancer', turn: 50, sat: 1.1, light: 1, metal: null, desc: 'Her uniform is the colour of a field at sunset.' },
    { name: 'Pink Lancer', turn: -50, sat: 1.2, light: .95, metal: null, desc: 'Her armor is pink and she is proud of it.' },
    { name: 'Verdant Lancer', turn: 140, sat: 1.2, light: 1, metal: 45, desc: 'Her skirt is green and her buckle is gold.' },
    { name: 'Glacier Lancer', turn: -140, sat: 1.5, light: 1.15, metal: 200, desc: 'Her spear drips cold air, not water.' },
  ],
  monk: [
    { name: 'Rose Monk', turn: -50, sat: 1.1, light: 1, metal: null, desc: 'His robe is pink. The temple garden approves.' },
    { name: 'Lime Monk', turn: 50, sat: 1.2, light: .95, metal: null, desc: 'His robe is the colour of ripe lemons.' },
    { name: 'Sapphire Monk', turn: -170, sat: 1.1, light: 1, metal: 45, desc: 'His robe is blue and his bandages are gilded. Nobody asks.' },
    { name: 'Aurora Monk', turn: 140, sat: 1.4, light: .7, metal: 180, desc: 'His robe shifts like the sky over the mountains.' },
  ],
  berserker: [
    { name: 'Lime Berserker', turn: 50, sat: 1.1, light: 1, metal: null, desc: 'Her axes are green. The fur is still confused.' },
    { name: 'Rose Berserker', turn: -50, sat: 1.2, light: .95, metal: null, desc: 'Her hair is rose and her temper is unchanged.' },
    { name: 'Teal Berserker', turn: 140, sat: 1.2, light: 1, metal: 45, desc: 'Her buckle is gold and her axes are teal.' },
    { name: 'Void Berserker', turn: -140, sat: 1.5, light: .6, metal: 280, desc: 'She is dark violet, axe first, questions later.' },
  ],
};

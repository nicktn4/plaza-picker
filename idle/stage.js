/* Draws a fight on the canvas, in 960x540 world units. It reads the fight and its news and never changes the rules. */
import { scene } from './scenes.js';
import { CLASSES } from './data.js';
import { WINS } from './awaken.js';
import { sheets, image, glowOf, pictureOf, edgeOf, sparkles, aura, twinkle } from './shine.js';

const W = 960, H = 540, UNIT = .5;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HEROES = [[405, 392], [325, 452], [300, 338], [225, 396], [400, 318], [395, 470], [215, 330], [215, 462]], // up to four heroes and their shadows
  LAND = ['meadow', 'iron', 'garden'], KEEPER = { shop: ['monk', 690, 352, 1], cart: ['archer', 590, 428, .95], tent: ['mystic', 570, 434, .95], fire: ['berserker', 820, 436, 1] }, // who stands at a place
  FOES = [[560, 392], [640, 452], [660, 338], [735, 398], [800, 450], [720, 470]];
const BOSS_AT = [700, 400], GUARDS = [[575, 345], [590, 458], [800, 340], [810, 462]];
const RIM = { normal: '#9a7bff', elite: '#ffb347', boss: '#ff5d73', hero: '#ff5fa2' }, SHADE = 'rgba(24,12,48,.74)';
const BOLT = { wizard: '255,170,90', mystic: '110,240,225', archer: '210,255,190' };
const rand = (a, b) => a + Math.random() * (b - a); // looks only

export const art = {};
for (const n of ['ground', 'tree0', 'tree1', 'lantern', 'pole']) art[n] = image(`plaza/${n}.webp`);
const PROPS = [['tree0', 108, 140], ['tree1', 852, 140], ['tree0', 88, 474], ['tree1', 872, 474], ['lantern', 166, 272], ['lantern', 794, 272]];
export const loaded = Promise.all([...Object.values(sheets).flatMap(s => Object.values(s).map(d => d.img)), ...Object.values(art)].map(i => i.decode().catch(() => console.warn('missing picture', i.src))));

const FACE = { wizard: [45.9, .6], knight: [45.9, 0], rogue: [54.3, 0], archer: [53.5, 3, 15.6], lancer: [50.2, 4.9, 16.5], mystic: [52.1, 1, 16], monk: [52.4, 0], berserker: [54.1, 0] }, faces = {}; // height of the eyes, middle of the face, and where to stop so that no weapon shows; in world units from the feet
export function face(id, look = 0) { // head and shoulders cut from the idle sheet; empty until the pictures are loaded
  const d = sheets[id].idle; const key = id + look; if (faces[key]) return faces[key]; if (!d.img.naturalWidth) return '';
  const c = document.createElement('canvas'), k = 216 / 80, [eyes, mid, stop = 99] = FACE[id], wide = 34, left = mid - wide / 2, zoom = 96 / (wide * k); c.width = c.height = 96; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.beginPath(); g.rect(0, 0, (stop - left) * k * zoom, 96); g.clip(); g.scale(zoom, zoom); g.drawImage(pictureOf(id, 'idle', look), 0, 0, ...d.cell, -d.anchor[0] - left * k, (eyes + wide * .59) * k - d.anchor[1], ...d.cell); return faces[key] = c.toDataURL();
}
const scratch = document.createElement('canvas'), ink = scratch.getContext('2d'); scratch.width = scratch.height = 360;

export class Stage {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.views = new Map(); this.fx = []; this.floats = []; this.shouts = []; this.t = 0; this.fight = null; this.shade = 0; this.bump = 0; this.looks = {}; this.sky = null; }
  visit(kind, prop, team) { // the party walks into a shop, a vault or an event
    this.fight = null; this.views.clear(); this.fx = []; this.floats = []; this.shouts = []; this.shade = 1; this.spot = { kind, prop };
    team.forEach((id, i) => this.place({ sprite: id, look: this.looks[id] || 0, name: CLASSES[id].name, color: CLASSES[id].color, size: 1, alive: true, buffs: [], hp: 1, maxHp: 1, quiet: true }, [[345, 418], [262, 456], [182, 402], [98, 448]][i], -220));
    const k = KEEPER[kind === 'shop' ? 'shop' : prop]; if (k) this.keeper = this.place({ sprite: k[0], size: k[3], side: 1, alive: true, buffs: [], hp: 1, maxHp: 1, quiet: true, keeper: true }, [k[1], k[2]], 0);
  }
  small(g, id, x, y, k, walking, t) { const s = sheets[id], d = walking ? s.walk : s.idle, i = Math.floor(t * d.fps) % d.count, [w, h] = d.cell; if (d.img.naturalWidth) g.drawImage(pictureOf(id, walking ? 'walk' : 'idle', this.looks[id] || 0), i % d.cols * w, Math.floor(i / d.cols) * h, w, h, x - d.anchor[0] * k, y - d.anchor[1] * k, w * k, h * k); }
  cheer() { for (const v of this.views.values()) if (!v.u.side) for (let i = 0; i < (calm ? 1 : 6); i++) this.fx.push({ k: 'plus', x: v.x + rand(-24, 24), y: v.y - rand(20, 80), t: -i * .07, all: .9 }); }
  show(fight, type, land = 0) { // heroes walk in, monsters fade in
    this.fight = fight; this.type = type; this.land = land; this.spot = null; this.views.clear(); this.fx = []; this.floats = []; this.shouts = []; this.shade = 1; this.result = null;
    const order = u => u.shadow ? 3 : u.role === 'tank' ? 0 : u.melee ? 1 : 2, mine = fight.units.filter(u => !u.side).sort((a, b) => order(a) - order(b)), foes = fight.units.filter(u => u.side), boss = foes.some(u => u.rank === 'boss');
    mine.forEach((u, i) => this.place(u, HEROES[i], -260));
    foes.sort((a, b) => b.melee - a.melee).forEach((u, i) => this.place(u, u.rank === 'boss' ? BOSS_AT : boss ? GUARDS[i] : FOES[i], 0));
  }
  place(u, [x, y], from) { u.id ??= 'p' + this.views.size; const v = { u, x: x + from, y, hx: x, hy: y, t: rand(0, 3), act: null, hurt: 0, flash: 0, gone: 0, seen: from ? 1 : 0, bar: u.hp / u.maxHp, lunge: 0 }; this.views.set(u.id, v); return v; }
  float(v, text, color, size = 22) { const near = this.floats.filter(f => f.v === v && f.t < .35).length; this.floats.push({ v, text, color, size, t: 0, x: rand(-10, 10) + (near % 2 ? 18 : -6), y: near * -15 }); }
  take(news) { for (const n of news) this.hear(n); }
  hear(n) {
    const v = this.views.get(n.id), u = v?.u;
    if (n.e === 'join') { const x = this.fight.units.find(a => a.id === n.id), used = [...this.views.values()].filter(a => a.u.side && a.u.alive).map(a => a.hx + ',' + a.hy); this.place(x, GUARDS.find(g => !used.includes(g.join(','))) || GUARDS[0], 0); }
    else if (n.e === 'over') { this.result = n.win ? 'win' : 'loss'; if (n.win) this.pose(); }
    else if (!v) return;
    else if (n.e === 'act') {
      const aim = this.views.get(n.aim); v.act = { t: 0, wind: n.wind, all: n.wind + .35, skill: n.skill, ult: n.ult, big: n.big, name: n.name, aim };
      if (n.awake !== undefined) { const col = edgeOf(n.awake, this.t); this.say(v, n.name, col, 27); for (let i = 0; i < 3; i++) this.fx.push({ k: 'ring', x: v.x, y: v.y, t: -i * .12, all: .6, color: col }); for (let i = 0; i < (calm ? 2 : 14); i++) this.fx.push({ k: 'glint', x: v.x + rand(-60, 60), y: v.y - rand(0, 120), t: -i * .04, all: .6, r: 12, look: n.awake }); } else if (n.ult) this.say(v, n.name, '#ffd23f'); else if (n.name && !u.side) this.say(v, n.name, '#f6f1ff', 17);
      if (!u.melee && aim && aim.u.side !== u.side && !n.ult && !n.big) this.fx.push({ k: 'bolt', from: v, to: aim, t: -(n.wind * .4), all: n.wind * .6, rgb: BOLT[u.sprite] || '190,150,255' });
      if (n.skill === 'meteor' || n.skill === 'b_meteor' || n.skill === 'b_night') { const side = 1 - u.side; for (const w of this.views.values()) if (w.u.side === side && w.u.alive) this.fx.push({ k: 'star', to: w, t: -(n.wind - .5), all: .5 }); }
    }
    else if (n.e === 'hit') {
      this.float(v, n.soaked ? 'blocked' : n.crit ? n.n + '!' : String(n.n), u.side ? (n.crit ? '#ffd23f' : '#fff') : '#ff9aa8', n.soaked ? 16 : n.crit ? 29 : 21);
      v.flash = .16; if (!v.act) v.hurt = .38; for (let i = 0; i < (calm ? 0 : 4); i++) this.fx.push({ k: 'spark', x: v.x, y: v.y - 50 * u.size, vx: rand(-90, 90), vy: rand(-110, 10), t: 0, all: .35 });
      if (n.crit || n.skill === 'meteor' || n.skill === 'b_meteor' || n.skill === 'b_charge') this.bump = .2;
    }
    else if (n.e === 'heal') { this.float(v, '+' + n.n, '#62e39d', 20); for (let i = 0; i < (calm ? 1 : 5); i++) this.fx.push({ k: 'plus', x: v.x + rand(-22, 22), y: v.y - rand(5, 60), t: -i * .06, all: .8 }); }
    else if (n.e === 'miss') this.float(v, 'dodged', '#c3b6e6', 17);
    else if (n.e === 'stun') { if (!this.floats.some(f => f.text === 'stunned' && f.t < .6 && f.v === v) && this.floats.filter(f => f.text === 'stunned').length < 2) this.float(v, 'stunned', '#ffd23f', 17); }
    else if (n.e === 'perfect') { this.say(v, 'One perfect blow!', '#ff5fa2', 27); this.bump = .3; }
    else if (n.e === 'again') this.say(v, n.n === 3 ? 'Three times!' : 'Twice!', '#ff5fa2', 23);
    else if (n.e === 'burst') { this.say(v, 'Shield burst!', '#a9d4ff'); this.fx.push({ k: 'ring', x: v.x, y: v.y, t: 0, all: .45 }); this.bump = .15; }
    else if (n.e === 'rise') this.say(v, 'Back up!', '#ffb347');
    else if (n.e === 'ko') { v.act = null; v.gone = .001; }
    else if (n.e === 'say') { this.say(v, n.text, n.stop ? '#62e39d' : '#ff9aa8', 24); if (n.stop) this.fx = this.fx.filter(f => f.k !== 'star'); }
    if (n.e === 'say' && n.stop || n.e === 'stun') v.act = null;
  }
  pose() { // after a win: everyone hops, and the shinier the hero, the bigger the show
    const mine = [...this.views.values()].filter(v => !v.u.side && v.u.alive && v.u.hero), stars = mine.filter(v => v.u.look >= 3 && !v.u.shadow);
    for (const v of mine) { const look = v.u.look || 0; v.joy = .001; if (look >= 3) v.act = { t: 0, wind: .55, all: 1.3, ult: true, skill: 'pose' }; for (let i = 0; i < (calm ? 1 : look * 4); i++) this.fx.push({ k: 'glint', x: v.x + rand(-46, 46), y: v.y - rand(0, 110), t: -i * .07, all: .7, r: 7 + look * 2, look }); }
    if (stars.length) { const v = stars[Math.floor(Math.random() * stars.length)]; this.say(v, WINS[v.u.hero][Math.floor(Math.random() * 3)], edgeOf(v.u.look, this.t), 22); }
  }
  say(v, text, color, size = 21) { this.shouts = this.shouts.filter(s => s.v !== v); this.shouts.push({ v, text, color, size, t: 0 }); }

  frame(v, dt) { // which sheet and which drawing
    const s = sheets[v.u.sprite], u = v.u; v.t += dt;
    if (!u.alive) return ['hurt', Math.floor(s.hurt.count * .4)];
    if (v.act) { const key = v.act.ult && s.special ? 'special' : 'attack', d = s[key], hit = d.hit, a = v.act; return [key, Math.min(d.count - 1, Math.floor(a.t < a.wind ? a.t / a.wind * hit : hit + (a.t - a.wind) / (a.all - a.wind) * (d.count - hit)))]; }
    if (v.walking) return ['walk', Math.floor(v.t * s.walk.fps) % s.walk.count];
    if (v.hurt > 0) return ['hurt', Math.min(s.hurt.count - 1, Math.floor((1 - v.hurt / .38) * s.hurt.count))];
    return ['idle', Math.floor(v.t * s.idle.fps) % s.idle.count];
  }
  fighter(v, dt) {
    const c = this.ctx, u = v.u, [key, i] = this.frame(v, dt), d = sheets[u.sprite][key], look = u.side ? 0 : u.look || 0, pic = pictureOf(u.sprite, key, look), [w, h] = d.cell, sx = i % d.cols * w, sy = Math.floor(i / d.cols) * h, fall = Math.min(1, v.gone / 1.1), k = UNIT * u.size;
    if (!d.img.naturalWidth || fall >= 1) return;
    if (v.joy) v.joy = v.joy + dt < 1.2 ? v.joy + dt : 0;
    const hop = v.joy && !calm && (u.look || 0) < 3 ? Math.abs(Math.sin(v.joy * 7.85)) * 15 * (1 - v.joy / 1.2) : 0; c.save(); c.translate(v.x + v.lunge, v.y - hop); c.globalAlpha = (1 - fall * fall) * v.seen;
    if (u.size > 1.3 && !u.side) { c.globalCompositeOperation = 'lighter'; c.globalAlpha *= .5; c.drawImage(glowOf('255,179,71'), -90, -40, 180, 80); c.globalAlpha = (1 - fall * fall) * v.seen; c.globalCompositeOperation = 'source-over'; }
    if (u.buffs.some(b => b.k === 'taunt')) { c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 1, 34 * u.size, 11 * u.size, 0, 0, 7); c.stroke(); }
    c.fillStyle = 'rgba(10,4,26,.46)'; c.beginPath(); c.ellipse(0, 1, 25 * u.size, 7.5 * u.size, 0, 0, 7); c.fill();
    if (look && u.alive && !u.shadow) aura(c, 0, 0, u.size, look, this.t);
    const face = u.side ? -1 : 1; if (!u.alive) { c.rotate(-face * Math.min(1, fall * 2.6) * 1.25); c.translate(0, Math.min(1, fall * 2.6) * 8); }
    c.scale(k * face, k);
    const put = (img, x, y) => c.drawImage(img, x, y, w, h, -d.anchor[0], -d.anchor[1], w, h);
    const stain = (color, mode) => { ink.globalCompositeOperation = 'source-over'; ink.clearRect(0, 0, w, h); ink.drawImage(pic, sx, sy, w, h, 0, 0, w, h); ink.globalCompositeOperation = mode; ink.fillStyle = color; ink.fillRect(0, 0, w, h); };
    if (u.golden) { put(d.img, sx, sy); stain('#ffcf3a', 'source-in'); c.globalAlpha *= .6; put(scratch, 0, 0); }
    else if (!u.keeper && (u.side || u.shadow)) { // a shade: a lit edge behind a darkened body
      stain(RIM[u.rank], 'source-in'); const e = 3.4, a = c.globalAlpha; c.globalAlpha = a * .8; for (const [x, y] of [[-e, 0], [e, 0], [0, -e]]) c.drawImage(scratch, 0, 0, w, h, x - d.anchor[0], y - d.anchor[1], w, h); c.globalAlpha = a;
      stain(SHADE, 'source-atop'); put(scratch, 0, 0);
    } else {
      if (look >= 2) { stain(edgeOf(look, this.t), 'source-in'); const e = look === 2 ? 2.6 : 4; for (const [x, y] of [[-e, 0], [e, 0], [0, -e]]) c.drawImage(scratch, 0, 0, w, h, x - d.anchor[0], y - d.anchor[1], w, h); }
      put(pic, sx, sy);
    }
    if (v.flash > 0) { stain('#ff9a5c', 'source-in'); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= .35; put(scratch, 0, 0); }
    c.restore();
    if (look && u.alive) sparkles(c, v.x + v.lunge, v.y, u.size, look, this.t + v.hx);
    if (u.shield > 0 && u.alive) { c.save(); c.globalAlpha = .55; c.strokeStyle = '#a9d4ff'; c.fillStyle = 'rgba(140,190,255,.12)'; c.lineWidth = 2; c.beginPath(); c.ellipse(v.x + v.lunge, v.y - 50 * u.size, 36 * u.size, 60 * u.size, 0, 0, 7); c.fill(); c.stroke(); c.restore(); }
  }
  text(s, x, y, color, size) { const c = this.ctx; c.font = `${size}px "Jersey 15",sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = '#160c2e'; c.strokeText(s, x, y); c.fillStyle = color; c.fillText(s, x, y); }
  labels(v) {
    const c = this.ctx, u = v.u; if (!u.alive || v.seen < .9 || u.keeper) return; const X = v.x + v.lunge; if (u.quiet) return this.text(u.name, X, v.y - 116, u.color, 17); const big = u.rank === 'boss', w = big ? 150 : 62, x = X - w / 2, y = v.y - 118 * u.size - (big ? 4 : 0);
    if (!u.side && !u.shadow && (u.look >= 3 || u.awake)) { // a frame for Legendary and Mythic names, a diamond for each awakened step
      c.font = '17px "Jersey 15",sans-serif'; const n = c.measureText(u.name).width / 2 + 7; if (u.look >= 3) { c.fillStyle = 'rgba(22,12,46,.82)'; c.fillRect(X - n, y - 21, n * 2, 19); c.strokeStyle = edgeOf(u.look, this.t); c.lineWidth = 2; c.strokeRect(X - n, y - 21, n * 2, 19); }
      for (let i = 0; i < u.awake; i++) { const px = X + (i - (u.awake - 1) / 2) * 11; c.fillStyle = '#ffe48a'; c.beginPath(); c.moveTo(px, y - 31); c.lineTo(px + 4, y - 27); c.lineTo(px, y - 23); c.lineTo(px - 4, y - 27); c.fill(); }
    }
    this.text(u.name, X, y - 5, u.shadow ? RIM.hero : u.side ? RIM[u.rank] === RIM.normal ? '#d9ccff' : RIM[u.rank] : u.color, big ? 24 : 17);
    c.fillStyle = '#160c2e'; c.fillRect(x - 2, y - 2, w + 4, big ? 12 : 9); c.fillStyle = '#4d3c86'; c.fillRect(x, y, w, big ? 8 : 5);
    c.fillStyle = '#fff6'; c.fillRect(x, y, w * v.bar, big ? 8 : 5); c.fillStyle = u.side ? '#ff6b81' : u.hp / u.maxHp < .3 ? '#ffb347' : '#62e39d'; c.fillRect(x, y, w * Math.max(0, u.hp / u.maxHp), big ? 8 : 5);
    if (u.shield > 0) { c.fillStyle = '#a9d4ff'; c.fillRect(x, y, w * Math.min(1, u.shield / u.maxHp), 2); }
    if (!u.side && u.ult) { c.fillStyle = '#160c2e'; c.fillRect(x - 2, y + 7, w + 4, 5); c.fillStyle = u.energy >= 100 ? '#fff3b0' : '#ffd23f'; c.fillRect(x, y + 8, w * u.energy / 100, 3); }
    if (v.act?.big) { const p = Math.min(1, v.act.t / v.act.wind); c.fillStyle = '#160c2e'; c.fillRect(X - 77, y + 14, 154, 12); c.fillStyle = '#ff5d73'; c.fillRect(X - 75, y + 16, 150 * p, 8); this.text(v.act.name, X, y + 46, '#ff9aa8', 20); }
  }
  effect(f) {
    const c = this.ctx, p = f.t / f.all; if (f.t < 0 && f.k !== 'star') return;
    if (f.k === 'bolt') { const x = f.from.x + (f.to.x - f.from.x) * p, y = f.from.y - 56 * f.from.u.size + (f.to.y - 50 - f.from.y + 56) * p; c.globalCompositeOperation = 'lighter'; c.drawImage(glowOf(f.rgb), x - 22, y - 22, 44, 44); c.drawImage(glowOf('255,255,255'), x - 9, y - 9, 18, 18); }
    else if (f.k === 'star') {
      c.strokeStyle = '#ff7d5c'; c.globalAlpha = .8; c.lineWidth = 2.5; c.beginPath(); c.ellipse(f.to.hx, f.to.hy + 1, 40, 13, 0, 0, 7); c.stroke();
      if (f.t >= 0) { c.globalAlpha = 1; c.globalCompositeOperation = 'lighter'; const x = f.to.hx + 130 * (1 - p), y = f.to.hy - 30 - 420 * (1 - p); c.drawImage(glowOf('255,140,70'), x - 50, y - 50, 100, 100); c.drawImage(glowOf('255,240,200'), x - 20, y - 20, 40, 40); }
    }
    else if (f.k === 'ring') { c.globalAlpha = 1 - p; c.strokeStyle = f.color || '#a9d4ff'; c.lineWidth = 6; c.beginPath(); c.ellipse(f.x, f.y, 40 + 330 * p, 14 + 110 * p, 0, 0, 7); c.stroke(); }
    else if (f.k === 'glint') twinkle(c, f.x, f.y - 14 * p, f.r * Math.sin(p * Math.PI), edgeOf(f.look, this.t + f.x), Math.sin(p * Math.PI));
    else if (f.k === 'spark') { c.globalAlpha = 1 - p; c.fillStyle = '#ffe3a0'; c.fillRect(f.x + f.vx * f.t, f.y + f.vy * f.t + 160 * f.t * f.t, 4, 4); }
    else if (f.k === 'plus') { c.globalAlpha = 1 - p; c.fillStyle = '#8dffc0'; const y = f.y - 26 * p; c.fillRect(f.x - 4, y - 1.2, 8, 2.4); c.fillRect(f.x - 1.2, y - 4, 2.4, 8); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  /* A star falls into the fight. `land` is called when it hits the ground. */
  starfall(land, more = 0) { this.sky = { t: 0, dx: 0, land, bits: [] }; this.rain = Array.from({ length: Math.max(0, more - 1) }, (_, i) => ({ t: -.14 * (i + 1), dx: [-150, 130, -290, 270][i % 4], bits: [] })); }
  heaven(dt) { for (const k of this.rain || []) this.oneStar(k, dt); this.rain = (this.rain || []).filter(k => !k.over); if (this.sky) { this.oneStar(this.sky, dt); if (this.sky.over) this.sky = null; } }
  oneStar(k, dt) {
    const c = this.ctx, X = 480 + k.dx, Y = 330 + Math.abs(k.dx) * .12, FALL = 1.15, STAY = 1.5; k.t += dt; if (k.t < 0) return; const p = Math.min(1, k.t / FALL);
    if (k.land && k.t < FALL + .1) { c.fillStyle = `rgba(12,6,40,${.45 * Math.min(1, k.t * 3)})`; c.fillRect(-9, -9, W + 18, H + 18); }
    const x = X + 470 * (1 - p), y = Y - 400 * (1 - p * p), late = k.t - FALL;
    if (late < 0) { // the trail
      c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const q = Math.max(0, p - i * .016), tx = X + 470 * (1 - q), ty = Y - 400 * (1 - q * q), r = 46 - i * 1.5; c.globalAlpha = (1 - i / 26) * .55; c.drawImage(glowOf(i < 5 ? '255,250,220' : i % 2 ? '255,200,90' : '150,170,255'), tx - r, ty - r, r * 2, r * 2); } c.restore();
      if (!calm && Math.random() < dt * 70) k.bits.push({ x, y, vx: rand(20, 150), vy: rand(-120, 30), t: 0 });
    } else if (!k.done) { k.done = true; this.bump = .45; k.flash = calm ? .15 : k.land ? .7 : .2; for (let i = 0; i < (calm ? 8 : 46); i++) { const a = rand(0, 6.28), v = rand(60, 330); k.bits.push({ x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, t: 0 }); } k.land?.(); }
    const up = Math.max(0, late - STAY), s = late < 0 ? 26 : 34 + Math.sin(late * 7) * 3; if (up < .5) {
      c.save(); c.translate(x, y - (late > 0 ? 44 * Math.min(1, late * 4) + Math.sin(late * 4) * 5 : 0) - up * 700); c.globalAlpha = 1 - up * 2; if (late > 0) { c.globalCompositeOperation = 'lighter'; c.drawImage(glowOf('255,210,90'), -120, -120, 240, 240); c.globalCompositeOperation = 'source-over'; } c.rotate(late < 0 ? k.t * 11 : Math.sin(late * 3) * .16);
      c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .45 : s, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 3.5; c.lineJoin = 'round'; c.strokeStyle = '#fff6cf'; c.stroke(); c.restore();
      if (late > 0 && late < .8) { c.globalAlpha = 1 - late / .8; c.strokeStyle = '#ffe48a'; c.lineWidth = 7; c.beginPath(); c.ellipse(X, Y + 8, 40 + 460 * late, 14 + 150 * late, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
    }
    for (const b of k.bits) { b.t += dt; b.vy += 240 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t < .9) twinkle(c, b.x, b.y, 8 * (1 - b.t / .9) + 1, '#ffe48a', 1 - b.t / .9); } k.bits = k.bits.filter(b => b.t < .9);
    if (k.flash > 0) { c.fillStyle = `rgba(255,248,220,${k.flash})`; c.fillRect(-9, -9, W + 18, H + 18); k.flash -= dt * 2; } if (up >= .5) k.over = true;
  }
  draw(dt, real = dt) {
    const c = this.ctx; this.t += dt; c.setTransform(this.canvas.width / W, 0, 0, this.canvas.height / H, 0, 0);
    this.bump = Math.max(0, this.bump - dt); if (this.bump && !calm) c.translate(rand(-3, 3) * this.bump * 5, rand(-3, 3) * this.bump * 5);
    const plaza = !this.spot && this.land === 0 && this.type === 'boss';
    if (plaza) { if (art.ground.naturalWidth) c.drawImage(art.ground, -4, -3, W + 8, H + 6); }
    else c.drawImage(this.spot ? scene({ shop: 'shop', chest: 'vault', event: 'glade' }[this.spot.kind], art, this.spot.prop) : scene(LAND[this.land || 0] + (this.type === 'boss' ? '-boss' : ''), art), -4, -3, W + 8, H + 6);
    if (!this.spot && (plaza || this.type === 'elite')) { c.fillStyle = this.type === 'boss' ? 'rgba(70,4,34,.34)' : 'rgba(80,38,0,.2)'; c.fillRect(-9, -9, W + 18, H + 18); }
    for (const v of this.views.values()) {
      const u = v.u, gap = v.hx - v.x; v.walking = Math.abs(gap) > 2; if (v.walking) v.x += Math.sign(gap) * Math.min(Math.abs(gap), 260 * dt); else v.x = v.hx;
      v.seen = Math.min(1, v.seen + dt * 2); v.hurt = Math.max(0, v.hurt - dt); v.flash = Math.max(0, v.flash - dt); v.bar += (u.hp / u.maxHp - v.bar) * Math.min(1, dt * 5); if (v.gone) v.gone += dt;
      if (v.act) { v.act.t += dt; if (v.act.t >= v.act.all) v.act = null; }
      const a = v.act, near = a && u.melee && a.aim && a.aim !== v && a.aim.u.side !== u.side ? a.aim : null; // fighters up close step to their target and back
      const reach = near ? near.x - v.x - Math.sign(near.x - v.x) * 58 * Math.max(near.u.size, u.size) : 0, p = a ? a.t < a.wind ? Math.min(1, a.t / (a.wind * .7)) : Math.max(0, 1 - (a.t - a.wind) / .33) : 0;
      v.lunge = reach * p; v.y = v.hy + (near ? (near.hy + 1 - v.hy) * p : 0);
    }
    const things = [...this.views.values()].map(v => ({ y: v.y, go: () => this.fighter(v, dt) })); if (this.spot?.kind === 'shop') { const k = this.keeper, s = scene('shop', art); things.push({ y: k.y + 1, go: () => c.drawImage(s, 440 * 2, 342 * 2, 470 * 2, 90 * 2, 440, 342, 470, 90) }); }
    if (plaza) things.push(...PROPS.map(([n, x, y]) => ({ y, go: () => { const i = art[n]; if (i.naturalWidth) c.drawImage(i, x - i.width / 4, y - i.height / 2, i.width / 2, i.height / 2); } })));
    things.sort((a, b) => a.y - b.y).forEach(t => t.go());
    for (const f of this.fx) { f.t += dt; if (f.t < f.all) this.effect(f); } this.fx = this.fx.filter(f => f.t < f.all);
    for (const v of this.views.values()) this.labels(v);
    for (const f of this.floats) { f.t += dt; c.globalAlpha = Math.min(1, (1 - f.t) * 2.5); if (f.t < 1) this.text(f.text, f.v.x + f.v.lunge + f.x, f.v.y - (f.v.u.rank === 'boss' ? 48 : 72) * f.v.u.size + f.y - 34 * f.t, f.color, f.size); c.globalAlpha = 1; } this.floats = this.floats.filter(f => f.t < 1);
    for (const s of this.shouts) { s.t += dt; if (s.t < 1.5) this.text(s.text, Math.max(90, Math.min(W - 90, s.v.x + s.v.lunge)), s.v.y - 148 * s.v.u.size - Math.min(1, s.t * 6) * 6, s.color, s.size); } this.shouts = this.shouts.filter(s => s.t < 1.5);
    this.heaven(real);
    this.shade = Math.max(0, this.shade - dt * 2.5); if (this.shade) { c.fillStyle = `rgba(21,14,48,${this.shade})`; c.fillRect(-9, -9, W + 18, H + 18); }
  }
  fit() { const w = this.canvas.clientWidth || W, d = Math.min(2, devicePixelRatio || 1); this.canvas.width = Math.min(1920, Math.round(w * d)); this.canvas.height = Math.round(this.canvas.width * 9 / 16); }
}

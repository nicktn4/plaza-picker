/* Opening a star. Heroes race past in a beam of light while its colour climbs, one rarity at a time, and nobody knows where it stops.
   Inspired by the chests of Vampire Survivors: the rarer the look, the longer and louder the show. A click skips to the end. */
import { body, aura, sparkles, twinkle, glowOf, loop, RGB } from './shine.js';
import { TIERS } from './powers.js';
import * as sound from './sound.js';

const W = 900, H = 520, FLOOR = 440, OPEN = .9, CLIMB = [1.5, 1.25, 1.2, 1.2, 1.3]; // seconds before the star cracks, then at each colour
const BEAMS = [1, 3, 5, 7, 11], BITS = [40, 90, 170, 300, 460], STAR = ['#8d84a6', '#6fb6ff', '#c98bff', '#ffd23f']; // the star starts as plain stone
const rand = (a, b) => a + Math.random() * (b - a), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = x => 1 - (1 - x) ** 3, rainbow = (t, l = 65) => `hsl(${t % 360} 100% ${l}%)`;

export class Reveal {
  constructor(canvas, { id, look }, heroes, done, rise = () => {}) { // `rise` hears each new colour
    Object.assign(this, { canvas, c: canvas.getContext('2d'), id, look, done, rise, t: 0, since: OPEN, level: 0, shown: 0, flash: 0, shake: 0, bits: [], rings: [], rockets: [], reel: 0, tick: 0 }); canvas.width = W * 1.5; canvas.height = H * 1.5;
    this.faces = [...heroes].sort(() => Math.random() - .5); this.end = OPEN + CLIMB.slice(0, look + 1).reduce((a, b) => a + b); sound.rise(OPEN); rise(0); if (calm) this.skip();
  }
  skip() { if (!this.shown) { this.t = this.end; this.level = this.look; this.rise(this.level); this.show(); } }
  show() {
    this.shown = .001; this.flash = calm ? 0 : .75; this.shake = calm ? 0 : .25 + this.look * .12; sound.fanfare(this.look); const n = calm ? 12 : BITS[this.look];
    for (let i = 0; i < n; i++) this.bit(W / 2, FLOOR - 110, rand(-1, 1) * (190 + this.look * 75), rand(-560, -120) - this.look * 35);
    for (let i = 0; i <= this.look; i++) this.rings.push({ t: -i * .16 }); setTimeout(() => this.done(), calm ? 0 : 700);
  }
  bit(x, y, vx, vy) { const gold = Math.random() < .35; this.bits.push({ x, y, vx, vy, t: 0, all: rand(1.3, 3), s: rand(5, 11), spin: rand(2, 9), coin: gold, color: gold ? '#ffd23f' : this.level === 4 ? rainbow(rand(0, 360)) : Math.random() < .5 ? TIERS[this.level].color : ['#fff', '#ff7d93', '#62e39d', '#6fb6ff'][Math.floor(rand(0, 4))] }); }
  draw(dt) {
    const c = this.c, now = this.t += dt; c.setTransform(1.5, 0, 0, 1.5, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    const color = () => this.level === 4 ? rainbow(now * 260) : TIERS[this.level].color, rgb = this.level === 4 ? RGB[1 + Math.floor(now * 5) % 4] : RGB[this.level];
    const sky = c.createRadialGradient(W / 2, FLOOR - 120, 30, W / 2, FLOOR - 120, 620); sky.addColorStop(0, `rgba(${rgb},.55)`); sky.addColorStop(.35, '#2b1a5c'); sky.addColorStop(1, '#0d0822'); c.fillStyle = '#0d0822'; c.fillRect(0, 0, W, H); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    this.shake = Math.max(0, this.shake - dt); if (this.shake) c.translate(rand(-9, 9) * this.shake, rand(-9, 9) * this.shake);
    const open = Math.max(0, Math.min(1, (now - OPEN + .2) / .4)); if (open) this.lights(open, color, now); this.stand(now, open);
    if (!this.shown) {
      if (now > OPEN) { // the colour climbs
        let at = OPEN; for (let k = 0; k <= this.look; k++) { if (now >= at && this.level < k) { this.level = k; this.since = at; this.rise(k); this.flash = .38; this.shake = .18 + k * .05; this.rings.push({ t: 0 }); sound.step(k); sound.rise(CLIMB[k]); for (let i = 0; i < 14 + k * 12; i++) this.bit(W / 2, FLOOR - 20, rand(-330, 330), rand(-520, -180)); } at += CLIMB[k]; }
        if (!this.going) { this.going = true; sound.rise(CLIMB[0]); }
        this.spin(now, dt); if (now >= this.end) { this.level = this.look; this.show(); }
      }
    } else this.hero(now, dt);
    for (const r of this.rings) { r.t += dt; if (r.t < 0) continue; const p = r.t / .7; if (p < 1) { c.globalAlpha = (1 - p) * .9; c.strokeStyle = color(); c.lineWidth = 9 * (1 - p) + 1; c.beginPath(); c.ellipse(W / 2, FLOOR - 90, 30 + 520 * ease(p), (30 + 520 * ease(p)) * .62, 0, 0, 7); c.stroke(); } } this.rings = this.rings.filter(r => r.t < .7); c.globalAlpha = 1;
    for (const b of this.bits) { b.t += dt; b.vy += 620 * dt; b.vx *= 1 - dt * .7; b.vy = Math.min(b.vy, b.coin ? 700 : 190); b.x += b.vx * dt; b.y += b.vy * dt; c.globalAlpha = Math.max(0, Math.min(1, (b.all - b.t) * 2)); c.save(); c.translate(b.x, b.y); const flat = Math.cos(b.t * b.spin); c.fillStyle = b.color; if (b.coin) { c.beginPath(); c.ellipse(0, 0, Math.abs(flat) * b.s * .8 + 1, b.s * .8, 0, 0, 7); c.fill(); c.fillStyle = '#fff3b0'; c.fillRect(-1, -b.s * .4, 2, b.s * .8); } else { c.rotate(b.t * b.spin * .4); c.scale(1, flat); c.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * .66); } c.restore(); }
    this.bits = this.bits.filter(b => b.t < b.all && b.y < H + 30).slice(-700); c.globalAlpha = 1;
    if (this.shown) this.word(now);
    this.flash = Math.max(0, this.flash - dt * 1.7); if (this.flash) { c.setTransform(1.5, 0, 0, 1.5, 0, 0); c.fillStyle = `rgba(255,250,235,${this.flash})`; c.fillRect(0, 0, W, H); }
  }
  lights(open, color, now) { // turning rays behind, straight beams from the floor in front
    const c = this.c, n = BEAMS[this.level], y = FLOOR - 120; c.save(); c.globalCompositeOperation = 'lighter';
    if (this.level || this.shown) { const rays = 10 + this.level * 3; for (let i = 0; i < rays; i++) { const a = i / rays * 6.283 + now * (.25 + this.level * .07), w = .07 + (i % 2) * .05; c.globalAlpha = (this.shown ? .26 : .12) * open; c.fillStyle = this.level === 4 ? rainbow(i / rays * 360 + now * 90) : i % 2 ? color() : '#fff1c9'; c.beginPath(); c.moveTo(W / 2, y); c.lineTo(W / 2 + Math.cos(a - w) * 760, y + Math.sin(a - w) * 760); c.lineTo(W / 2 + Math.cos(a + w) * 760, y + Math.sin(a + w) * 760); c.fill(); } }
    for (let i = 0; i < n; i++) { const off = i - (n - 1) / 2, lean = off * (n > 7 ? 92 : 118) + Math.sin(now * 1.7 + i) * 16, main = !off, wide = (main ? 74 : 24) * open * (1 + Math.sin(now * 9 + i * 2) * .06), g = c.createLinearGradient(0, FLOOR, 0, -20), tint = this.level === 4 ? rainbow(i / n * 360 + now * 120) : color(); g.addColorStop(0, '#fff'); g.addColorStop(.16, tint); g.addColorStop(1, 'transparent'); c.globalAlpha = (main ? .62 : .46) * open; c.fillStyle = g; c.beginPath(); c.moveTo(W / 2 - wide * .45 + off * 5, FLOOR); c.lineTo(W / 2 + lean - wide, -20); c.lineTo(W / 2 + lean + wide, -20); c.lineTo(W / 2 + wide * .45 + off * 5, FLOOR); c.fill(); }
    c.restore();
  }
  stand(now, open) { // the star itself: it shakes, glows and splits in two
    const c = this.c, x = W / 2, y = FLOOR - 6, gone = this.shown ? Math.max(0, 1 - this.shown * 3) : 1; c.fillStyle = 'rgba(8,4,24,.55)'; c.beginPath(); c.ellipse(x, FLOOR + 14, 170, 26, 0, 0, 7); c.fill();
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5 + open * .5; const r = 120 + open * 130; c.drawImage(glowOf(RGB[this.level]), x - r, y - r, r * 2, r * 2); c.restore(); if (!gone) return;
    const fall = Math.min(1, now / .35), jolt = !open && fall === 1 ? Math.sin(now * 62) * (now - .35) * 11 : 0; for (const s of [-1, 1]) { c.save(); c.globalAlpha = gone; c.translate(x + jolt + s * open * 46, y - 330 * (1 - ease(fall)) + open * 7); c.rotate(s * open * .5 + jolt * .012); c.beginPath(); c.rect(s < 0 ? -90 : 0, -90, 90, 180); c.clip(); c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? 23 : 52, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fillStyle = STAR[this.level] || rainbow(now * 260); c.fill(); c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = this.level ? '#fff3b0' : '#c9c1da'; c.stroke(); c.restore(); }
  }
  spin(now, dt) { // heroes race upwards and slow down at every colour, so each one could be the last
    const c = this.c, left = Math.max(0, 1 - (now - this.since) / CLIMB[this.level]), gap = 190; this.reel += dt * (170 + 1500 * left ** .8); const at = Math.floor(this.reel / gap); if (at !== this.tick) { this.tick = at; sound.tick(left); }
    c.save(); c.beginPath(); c.rect(W / 2 - 150, 0, 300, FLOOR - 4); c.clip(); for (let i = -1; i < 4; i++) { const y = FLOOR + 130 - i * gap - this.reel % gap + gap, id = this.faces[((at - i) % this.faces.length + this.faces.length) % this.faces.length]; c.save(); c.globalAlpha = .9 * Math.max(0, Math.min(1, y / 260, (FLOOR + 170 - y) / 90)); c.translate(W / 2, y); c.scale(.8, .8); body(c, id, 'idle', 0, 0, 0, { dark: this.level ? '#1c0f3a' : '#2a1a52' }); c.restore(); } c.restore();
  }
  hero(now, dt) {
    const c = this.c, look = this.look, p = this.shown += dt, grow = calm ? 1 : p < .28 ? ease(p / .28) * 1.22 : 1.22 - .22 * ease(Math.min(1, (p - .28) / .25)), size = 2.75 * grow, x = W / 2, y = FLOOR + 4; c.globalAlpha = 1;
    aura(c, x, y, size * .95, look, now); c.save(); c.translate(x, y); c.scale(size * .5, size * .5); body(c, this.id, 'idle', loop(this.id, 'idle', now), look, now, p < .12 && !calm ? { dark: '#fff' } : {}); c.restore(); sparkles(c, x, y, size, look, now);
    if (!calm) { // it keeps raining, and the two rarest end in fireworks
      if (look && p < 2 + look * 2.2 && Math.random() < dt * look * 15) this.bit(rand(0, W), -12, rand(-40, 40), rand(40, 160));
      if (look >= 3 && p < (look === 4 ? 11 : 6) && Math.random() < dt * (look === 4 ? 3.2 : 1.8)) { this.rockets.push({ x: rand(70, W - 70), y: rand(50, 230), t: 0, hue: look === 4 ? rand(0, 360) : rand(28, 54), n: look === 4 ? 26 : 18 }); sound.pop(); }
      for (const r of this.rockets) { r.t += dt; const q = r.t / 1.1; for (let i = 0; i < r.n; i++) { const a = i / r.n * 6.283, d = 115 * ease(Math.min(1, q)); twinkle(c, r.x + Math.cos(a) * d, r.y + Math.sin(a) * d + 46 * q * q, 9 * (1 - q) + 1, `hsl(${r.hue + (look === 4 ? i * 9 : 0)} 100% 66%)`, Math.max(0, 1 - q)); } } this.rockets = this.rockets.filter(r => r.t < 1.1);
    }
  }
  word(now) { // on top of everything
    const c = this.c, look = this.look, p = this.shown, word = TIERS[look].name.toUpperCase() + '!'.repeat(Math.max(0, look - 1)), slam = calm ? 1 : Math.min(1, Math.max(0, p - .2) / .22), big = (54 + look * 9) * (2.4 - 1.4 * ease(slam)); if (!slam) return;
    c.save(); c.globalAlpha = slam; c.translate(W / 2, 74); if (look >= 3) c.rotate(Math.sin(now * 3) * .02); c.font = `${big}px "Jersey 15",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 13; c.strokeStyle = '#140a2c'; c.strokeText(word, 0, 0); if (look === 4) { const g = c.createLinearGradient(-220, 0, 220, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, rainbow(i * 60 + now * 200, 72)); c.fillStyle = g; } else c.fillStyle = TIERS[look].color; c.fillText(word, 0, 0); c.restore();
  }
}

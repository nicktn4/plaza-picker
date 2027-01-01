'use strict';
/* Plaza Picker battle stage. top_down.py build inlines this into app/stage.html.
   The living map (wind, lamps, cloth, petals) is the picture. This script only
   draws the fighters and the fight, on the face canvas, in map cells.
   The roster and the rules stay in index.html and post a snapshot each frame. */
const Game = (() => {
  const G = { events: [] };
  const BODY = 54;
  const SPRITE_BODY = 80; // body height in every atlas; cells grow past it for a raised lance or axe
  const KO_TIME = 1.3;
  const CLASS_SPRITES = {
    // code-drawn sets from art/code-classes/draw_classes.py
    lancer:{ actions:{
      idle: {src:'sprites/lancer/idle.png', cell:[77, 103], cols:8, count:8, anchor:[37, 96]},
      walk: {src:'sprites/lancer/walk.png', cell:[81, 105], cols:8, count:8, anchor:[41, 99]},
      attack: {src:'sprites/lancer/attack.png', cell:[133, 102], cols:8, count:8, anchor:[38, 96]},
      hurt: {src:'sprites/lancer/hurt.png', cell:[74, 103], cols:6, count:6, anchor:[37, 96]}
    }},
    mystic:{ actions:{
      idle: {src:'sprites/mystic/idle.png', cell:[55, 80], cols:8, count:8, anchor:[23, 75]},
      walk: {src:'sprites/mystic/walk.png', cell:[57, 81], cols:8, count:8, anchor:[25, 77]},
      attack: {src:'sprites/mystic/attack.png', cell:[89, 97], cols:8, count:8, anchor:[26, 93]},
      hurt: {src:'sprites/mystic/hurt.png', cell:[64, 78], cols:6, count:6, anchor:[35, 74]}
    }},
    monk:{ actions:{
      idle: {src:'sprites/monk/idle.png', cell:[38, 75], cols:8, count:8, anchor:[19, 73]},
      walk: {src:'sprites/monk/walk.png', cell:[42, 78], cols:8, count:8, anchor:[21, 76]},
      attack: {src:'sprites/monk/attack.png', cell:[79, 75], cols:8, count:8, anchor:[23, 73]},
      hurt: {src:'sprites/monk/hurt.png', cell:[49, 74], cols:6, count:6, anchor:[31, 72]}
    }},
    berserker:{ actions:{
      idle: {src:'sprites/berserker/idle.png', cell:[88, 82], cols:8, count:8, anchor:[44, 81]},
      walk: {src:'sprites/berserker/walk.png', cell:[90, 85], cols:8, count:8, anchor:[45, 84]},
      attack: {src:'sprites/berserker/attack.png', cell:[109, 82], cols:8, count:8, anchor:[47, 81]},
      hurt: {src:'sprites/berserker/hurt.png', cell:[97, 81], cols:6, count:6, anchor:[55, 80]}
    }},
    wizard: { actions: {
      idle:   { src: 'sprites/wizard/idle.png',   cell: [52, 80], cols: 8, count: 8,  anchor: [37, 80] },
      walk:   { src: 'sprites/wizard/walk.png',   cell: [54, 82], cols: 8, count: 34, anchor: [39, 81] },
      attack: { src: 'sprites/wizard/attack.png', cell: [56, 80], cols: 8, count: 8,  anchor: [37, 80] },
      hurt:   { src: 'sprites/wizard/hurt.png',   cell: [56, 80], cols: 6, count: 6,  anchor: [37, 80] }
    }},
    knight: { actions: {
      idle:   { src: 'sprites/knight/idle.png',   cell: [56, 82], cols: 8, count: 37, anchor: [30, 81] },
      walk:   { src: 'sprites/knight/walk.png',   cell: [54, 82], cols: 8, count: 26, anchor: [29, 82] },
      attack: { src: 'sprites/knight/attack.png', cell: [86, 80], cols: 8, count: 8,  anchor: [49, 80] },
      hurt:   { src: 'sprites/knight/hurt.png',   cell: [76, 80], cols: 6, count: 6,  anchor: [41, 80] }
    }},
    rogue: { actions: {
      idle:   { src: 'sprites/rogue/idle.png',   cell: [50, 80], cols: 8, count: 17, anchor: [31, 80] },
      walk:   { src: 'sprites/rogue/walk.png',   cell: [56, 82], cols: 8, count: 32, anchor: [35, 82] },
      attack: { src: 'sprites/rogue/attack.png', cell: [86, 80], cols: 8, count: 8,  anchor: [40, 80] },
      hurt:   { src: 'sprites/rogue/hurt.png',   cell: [62, 80], cols: 6, count: 6,  anchor: [37, 80] }
    }},
    archer: { actions: {
      idle:   { src: 'sprites/archer/idle.png',   cell: [66, 80], cols: 8, count: 82, anchor: [32, 80] },
      walk:   { src: 'sprites/archer/walk.png',   cell: [66, 84], cols: 8, count: 12, anchor: [32, 83] },
      attack: { src: 'sprites/archer/attack.png', cell: [70, 80], cols: 8, count: 8,  anchor: [33, 80] },
      hurt:   { src: 'sprites/archer/hurt.png',   cell: [68, 80], cols: 6, count: 6,  anchor: [32, 80] }
    }}
  };
  const face = document.createElement('canvas');
  const scratch = document.createElement('canvas');
  const pen = face.getContext('2d');
  const ink = scratch.getContext('2d');
  let snap = { fighters: [], projectiles: [], particles: [], floats: [], banner: null, queue: '', hint: '', mode: 'ffa', t: 0 };
  let prev = [];

  for (const cs of Object.values(CLASS_SPRITES)) {
    for (const def of Object.values(cs.actions)) {
      const img = new Image();
      img.decoding = 'async';
      def.img = img;
      img.src = def.src;
    }
  }

  addEventListener('message', (e) => {
    const d = e.data;
    if (!d || d.type !== 'plaza-frame') return;
    snap = d;
  });

  function begin() {
    World.enter('plaza');
    const h = World.hero;
    h.hidden = true;
    h.x = 240;
    h.y = 155;
    World.settle();
    parent.postMessage({ type: 'plaza-ready' }, '*');
  }

  function step() {
    const h = World.hero;
    h.hidden = true;
    G.events = World.step({ held: true, eye: [240, 135, 1] });
    bursts(snap.fighters || []);
  }

  function bursts(fighters) {
    const same = prev.length === fighters.length && prev.every((p, i) => p.name === fighters[i].name);
    if (!same) { prev = fighters.map((f) => ({ name: f.name, hp: f.hp })); return; }
    fighters.forEach((f, i) => {
      if (f.hp < prev[i].hp) {
        World.puff({ x: f.x, y: f.y - 16, z: 12, r: 4.2, c: [1, 0.85, 0.45], a: 0.85, life: 14, vz: 0.15, grow: 0.18, light: true });
        for (let k = 0; k < 5; k++) {
          World.puff({
            x: f.x + (Math.random() - 0.5) * 10, y: f.y - 10, z: 8 + Math.random() * 6,
            r: 1.5, c: [1, 0.93, 0.75], a: 0.7, life: 18, vx: (Math.random() - 0.5) * 0.55, vz: 0.22 + Math.random() * 0.15, grow: 0.05
          });
        }
      }
      if (f.healT > 0 && (World.tick + i) % 6 === 0) {
        World.puff({ x: f.x + (Math.random() - 0.5) * 8, y: f.y - 4, z: 2 + Math.random() * 10, r: 1.6, c: [0.35, 0.95, 0.6], a: 0.65, life: 22, vz: 0.28, grow: 0.04, light: true });
      }
      if (f.alive && f.moving && (World.tick + i * 3) % 9 === 0) {
        World.puff({ x: f.x + (Math.random() - 0.5) * 4, y: f.y, z: 0.6, r: 1.7, c: [0.43, 0.39, 0.53], a: 0.45, life: 16, vz: 0.05, grow: 0.07 });
      }
    });
    prev = fighters.map((f) => ({ name: f.name, hp: f.hp }));
  }

  function press(key) { parent.postMessage({ type: 'plaza-key', key }, '*'); }

  function loopFrame(count, t, fps, cap) {
    const n = Math.min(count, cap);
    const i = Math.floor(Math.max(0, t) * fps) % n;
    if (n === count) return i;
    return Math.min(count - 1, Math.round(i * (count - 1) / (n - 1)));
  }

  function actionOf(f) {
    const cs = CLASS_SPRITES[f.cls] || CLASS_SPRITES.wizard;
    if (!f.alive) return [cs.actions.hurt, cs.actions.hurt.count - 1];
    if (f.hurtT > 0) {
      const def = cs.actions.hurt;
      const p = 1 - Math.max(0, f.hurtT) / 0.5;
      return [def, Math.min(def.count - 1, Math.floor(p * def.count))];
    }
    if (f.attackT > 0) {
      const def = cs.actions.attack;
      const p = 1 - Math.max(0, f.attackT) / 0.35;
      return [def, Math.min(def.count - 1, Math.floor(p * def.count))];
    }
    if (f.moving) return [cs.actions.walk, loopFrame(cs.actions.walk.count, snap.t + (f.phase || 0), 10, 8)];
    return [cs.actions.idle, loopFrame(cs.actions.idle.count, snap.t + (f.phase || 0), 6, 8)];
  }

  function blit(def, idx, flash) {
    const sw = def.cell[0], sh = def.cell[1], scale = BODY / SPRITE_BODY;
    const dw = Math.max(1, Math.round(sw * scale)), dh = Math.max(1, Math.round(sh * scale));
    scratch.width = dw;
    scratch.height = dh;
    ink.imageSmoothingEnabled = false;
    ink.clearRect(0, 0, dw, dh);
    if (!def.img || !def.img.complete || !def.img.naturalWidth) return null;
    const col = idx % def.cols, row = Math.floor(idx / def.cols);
    ink.drawImage(def.img, col * sw, row * sh, sw, sh, 0, 0, dw, dh);
    if (flash > 0) {
      ink.globalCompositeOperation = 'source-atop';
      ink.fillStyle = 'rgba(255,248,230,0.72)';
      ink.fillRect(0, 0, dw, dh);
      ink.globalCompositeOperation = 'source-over';
    }
    return { scale, ax: def.anchor[0] * scale, ay: def.anchor[1] * scale };
  }

  function shadow(x, y) {
    pen.fillStyle = 'rgba(8,4,18,0.48)';
    pen.beginPath();
    pen.ellipse(x, y + 1, 9, 3.2, 0, 0, 7);
    pen.fill();
  }

  function slash(f) {
    if (f.ranged || !(f.attackT > 0) || !f.alive) return;
    if (f.cls === 'monk' || f.cls === 'lancer') return; // their sprites draw the punch and the thrust
    const k = 1 - f.attackT / 0.35;
    pen.save();
    pen.translate(f.x + f.facing * 11, f.y - 18);
    pen.rotate(f.facing * (-1.05 + k * 2.05));
    pen.strokeStyle = f.cls === 'rogue' ? '#ff8aa0' : '#f4f1ff';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(0, 0, 13, -1.15, 0.95);
    pen.stroke();
    pen.strokeStyle = f.cls === 'rogue' ? 'rgba(255,210,90,0.9)' : 'rgba(255,255,255,0.85)';
    pen.lineWidth = 1;
    pen.beginPath();
    pen.arc(0, 0, 10, -0.8, 0.55);
    pen.stroke();
    pen.restore();
  }

  function bolt(p) {
    const ang = Math.atan2(p.ty - p.y, p.tx - p.x);
    pen.save();
    pen.translate(p.x, p.y);
    pen.rotate(ang);
    if (p.kind === 'arrow') {
      pen.fillStyle = 'rgba(255,236,190,0.35)';
      pen.fillRect(-10, -1, 8, 2);
      pen.fillStyle = '#d7b07a';
      pen.fillRect(-7, -1, 11, 2);
      pen.fillStyle = '#f2ecff';
      pen.fillRect(3, -2, 4, 4);
      pen.fillStyle = '#8b5a2b';
      pen.fillRect(-9, -1, 3, 2);
    } else {
      const wisp = p.kind === 'wisp';
      pen.fillStyle = wisp ? 'rgba(60,240,220,0.35)' : 'rgba(255,190,60,0.35)';
      pen.beginPath();
      pen.arc(0, 0, 6, 0, 7);
      pen.fill();
      pen.fillStyle = wisp ? '#5cf0dc' : '#ffd23f';
      pen.fillRect(-2, -2, 5, 5);
      pen.fillStyle = wisp ? '#e8fffa' : '#fff6c2';
      pen.fillRect(-1, -1, 2, 2);
    }
    pen.restore();
  }

  function plate(text, x, y, fill) {
    pen.font = 'bold 8px "Courier New", monospace';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const w = Math.ceil(pen.measureText(text).width);
    pen.fillStyle = 'rgba(10,6,22,0.78)';
    pen.fillRect(x - w / 2 - 3, y - 5, w + 6, 10);
    pen.fillStyle = fill;
    pen.fillText(text, x, y + 0.5);
  }

  function nameplate(f, top) {
    plate(f.name, f.x, top - 8, '#f7f1ff');
    const bw = 28, bh = 3, x = f.x - bw / 2, y = top - 2;
    pen.fillStyle = 'rgba(10,6,22,0.82)';
    pen.fillRect(x - 1, y - 1, bw + 2, bh + 2);
    const ratio = Math.max(0, f.hp / (f.max || 100));
    pen.fillStyle = ratio > 0.3 ? '#3ddc84' : ratio > 0.12 ? '#ffd23f' : '#ff4d6d';
    pen.fillRect(x, y, Math.max(0, bw * ratio), bh);
    if (f.champion && f.alive) {
      pen.fillStyle = '#ffd23f';
      pen.fillRect(f.x - 3, top - 16, 6, 3);
      pen.fillRect(f.x - 3, top - 19, 2, 3);
      pen.fillRect(f.x - 1, top - 18, 2, 2);
      pen.fillRect(f.x + 1, top - 19, 2, 3);
    }
    if (!f.alive) plate('KO', f.x, f.y - 6, '#ff4d6d');
  }

  function plaque(x, y, w, h) {
    pen.fillStyle = 'rgba(12,8,24,0.78)';
    pen.fillRect(x, y, w, h);
    pen.strokeStyle = '#e6c56a';
    pen.lineWidth = 1;
    pen.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    pen.strokeStyle = 'rgba(80,60,30,0.9)';
    pen.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
  }

  function paint() {
    const [vw, vh] = Draw.view;
    if (face.width !== vw || face.height !== vh) { face.width = vw; face.height = vh; }
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, vw, vh);
    pen.imageSmoothingEnabled = false;
    const cam = World.cam;
    const x0 = cam.x - vw / 2, y0 = cam.y - vh / 2;
    const fighters = (snap.fighters || []).map((f) => ({ ...f, x: f.x - x0, y: f.y - y0 }));
    fighters.sort((a, b) => a.y - b.y);

    const modeName = snap.mode === 'bracket' ? 'BRACKET' : snap.mode === 'gauntlet' ? 'GAUNTLET' : 'FREE-FOR-ALL';
    plaque(8, 8, 78, 16);
    pen.fillStyle = '#ffd23f';
    pen.font = 'bold 7px "Courier New", monospace';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(modeName, 47, 16);

    const labels = [];
    for (const f of fighters) {
      if (!f.alive && f.koT > KO_TIME) continue;
      shadow(f.x, f.y);
      const [def, idx] = actionOf(f);
      const sprite = blit(def, idx, f.flash || 0);
      const squash = f.alive ? 1 : Math.max(0.42, 1 - f.koT * 1.15);
      pen.save();
      pen.globalAlpha = f.alive ? 1 : Math.max(0, 1 - f.koT / KO_TIME);
      pen.translate(f.x, f.y);
      if (squash < 1) pen.scale(1, squash);
      if (f.facing < 0) pen.scale(-1, 1);
      if (sprite) pen.drawImage(scratch, -sprite.ax, -sprite.ay);
      else {
        pen.fillStyle = f.color || '#fff';
        pen.fillRect(-6, -28, 12, 26);
      }
      pen.restore();
      slash({ ...f });
      let lx = f.x, top = f.y - BODY - 2;
      for (const u of labels) {
        if (Math.abs(u.x - lx) < 36 && Math.abs(u.top - top) < 12) lx += lx < u.x ? -20 : 20;
      }
      labels.push({ x: lx, top });
      nameplate({ ...f, x: lx }, top);
    }

    for (const p of snap.projectiles || []) bolt({ ...p, x: p.x - x0, y: p.y - y0, tx: p.tx - x0, ty: p.ty - y0 });

    for (const p of snap.particles || []) {
      pen.save();
      pen.globalAlpha = Math.max(0, Math.min(1, p.life));
      pen.translate(p.x - x0, p.y - y0);
      pen.rotate(Math.PI / 4);
      pen.fillStyle = p.color || '#fff';
      const s = Math.max(1, p.size || 2);
      pen.fillRect(-s / 2, -s / 2, s, s);
      pen.restore();
    }
    pen.globalAlpha = 1;

    pen.font = 'bold 8px "Courier New", monospace';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    for (const f of snap.floats || []) {
      const rise = (0.9 - Math.max(0, f.life)) * 16;
      pen.globalAlpha = Math.max(0, Math.min(1, f.life));
      pen.fillStyle = '#140c22';
      pen.fillText(f.text, f.x - x0 + 1, f.y - y0 - 22 - rise + 1);
      pen.fillStyle = f.color || '#fff';
      pen.fillText(f.text, f.x - x0, f.y - y0 - 22 - rise);
    }
    pen.globalAlpha = 1;

    if (snap.mode === 'bracket' && fighters.length === 2 && fighters.every((f) => f.alive) && Math.abs(fighters[0].x - fighters[1].x) > 46) {
      const x = (fighters[0].x + fighters[1].x) / 2;
      const y = (fighters[0].y + fighters[1].y) / 2 - 16;
      plaque(x - 14, y - 7, 28, 14);
      pen.fillStyle = '#fff6d8';
      pen.font = 'bold 8px "Courier New", monospace';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText('VS', x, y);
    }

    if (snap.banner) {
      const bw = Math.min(220, vw - 24), bh = 46, x = (vw - bw) / 2, y = vh * 0.36;
      plaque(x, y, bw, bh);
      pen.fillStyle = '#ffd23f';
      pen.font = 'bold 8px "Courier New", monospace';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText('PICK  ' + snap.banner.n, vw / 2, y + 14);
      pen.fillStyle = '#fff8ea';
      pen.font = 'bold 16px "Courier New", monospace';
      pen.fillText(String(snap.banner.name || '').toUpperCase(), vw / 2, y + 31);
    } else if (snap.hint) {
      pen.fillStyle = 'rgba(255,246,220,0.82)';
      pen.font = '8px "Courier New", monospace';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText(snap.hint, vw / 2, vh * 0.72);
    }

    if (snap.queue) {
      pen.fillStyle = 'rgba(10,6,22,0.72)';
      pen.fillRect(8, vh - 18, vw - 16, 12);
      pen.fillStyle = '#d9c8f0';
      pen.font = '7px "Courier New", monospace';
      pen.textAlign = 'left';
      pen.textBaseline = 'middle';
      pen.fillText('NEXT  ' + snap.queue, 12, vh - 12);
    }
    return face;
  }

  function view() {
    return World.view({ face: paint(), fade: 0 });
  }

  return { G, begin, step, view, press, buttons: [], hint: false };
})();

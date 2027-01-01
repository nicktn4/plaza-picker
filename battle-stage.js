'use strict';
/* Plaza Picker battle stage. top_down.py build inlines this into app/stage.html.
   The living map (wind, lamps, cloth, petals) is the picture. This script only
   draws the fighters and the fight, on the face canvas, in map cells. Names,
   health and every other word are drawn by index.html, sharp, on top.
   The roster and the rules stay in index.html and post a snapshot each frame. */
const Game = (() => {
  const G = { events: [] };
  const BODY = 54;
  const SPRITE_BODY = 80; // body height in every atlas; cells grow past it for a raised lance or axe
  const KO_TIME = 1.3;
  const CLASS_SPRITES = {
    // code-drawn sets from art/code-classes/draw_classes.py
    lancer:{ actions:{
      idle: {src:'sprites/lancer/idle.png', cell:[64, 83], cols:8, count:48, anchor:[34, 83]},
      walk: {src:'sprites/lancer/walk.png', cell:[60, 85], cols:8, count:32, anchor:[30, 85]},
      attack: {src:'sprites/lancer/attack.png', cell:[110, 88], cols:8, count:8, anchor:[35, 88]},
      hurt: {src:'sprites/lancer/hurt.png', cell:[68, 93], cols:6, count:6, anchor:[35, 93]}
    }},
    mystic:{ actions:{
      idle: {src:'sprites/mystic/idle.png', cell:[53, 76], cols:8, count:11, anchor:[22, 76]},
      walk: {src:'sprites/mystic/walk.png', cell:[54, 76], cols:8, count:14, anchor:[22, 76]},
      attack: {src:'sprites/mystic/attack.png', cell:[88, 77], cols:8, count:8, anchor:[36, 77]},
      hurt: {src:'sprites/mystic/hurt.png', cell:[61, 76], cols:6, count:6, anchor:[27, 76]}
    }},
    monk:{ actions:{
      idle: {src:'sprites/monk/idle.png', cell:[35, 72], cols:8, count:47, anchor:[17, 72]},
      walk: {src:'sprites/monk/walk.png', cell:[36, 73], cols:8, count:29, anchor:[17, 73]},
      attack: {src:'sprites/monk/attack.png', cell:[58, 72], cols:8, count:8, anchor:[22, 72]},
      hurt: {src:'sprites/monk/hurt.png', cell:[44, 72], cols:6, count:6, anchor:[22, 72]}
    }},
    berserker:{ actions:{
      idle: {src:'sprites/berserker/idle.png', cell:[68, 81], cols:8, count:22, anchor:[34, 81]},
      walk: {src:'sprites/berserker/walk.png', cell:[70, 81], cols:8, count:24, anchor:[35, 81]},
      attack: {src:'sprites/berserker/attack.png', cell:[87, 79], cols:8, count:8, anchor:[43, 79]},
      hurt: {src:'sprites/berserker/hurt.png', cell:[80, 79], cols:6, count:6, anchor:[37, 79]}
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
  let snap = { fighters: [], projectiles: [], particles: [], t: 0 };
  let prev = [];
  let told = '';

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

  const IDLE_FPS = 12;
  const walkFps = (count) => count > 16 ? 24 : 14; // long sheets hold two strides, short ones a single stride

  function loopFrame(count, t, fps) { return Math.floor(Math.max(0, t) * fps) % count; }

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
    if (f.moving) return [cs.actions.walk, loopFrame(cs.actions.walk.count, snap.t + (f.phase || 0), walkFps(cs.actions.walk.count))];
    return [cs.actions.idle, loopFrame(cs.actions.idle.count, snap.t + (f.phase || 0), IDLE_FPS)];
  }

  function blit(def, idx, flash, size) {
    const sw = def.cell[0], sh = def.cell[1], scale = BODY / SPRITE_BODY * size;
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
      ink.fillStyle = 'rgba(255,244,214,0.5)';
      ink.fillRect(0, 0, dw, dh);
      ink.globalCompositeOperation = 'source-over';
    }
    return { scale, ax: def.anchor[0] * scale, ay: def.anchor[1] * scale };
  }

  function shadow(x, y, size) {
    pen.fillStyle = 'rgba(8,4,18,0.48)';
    pen.beginPath();
    pen.ellipse(x, y + 1, 11 * size, 3.6 * size, 0, 0, 7);
    pen.fill();
  }

  function slash(f) {
    if (f.ranged || !(f.attackT > 0) || !f.alive) return;
    if (f.cls === 'monk' || f.cls === 'lancer') return; // their sprites draw the punch and the thrust
    const k = 1 - f.attackT / 0.35;
    pen.save();
    pen.translate(f.x + f.facing * 11, f.y - 18);
    pen.scale(f.size || 1, f.size || 1);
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

  function paint() {
    const [vw, vh] = Draw.view;
    if (face.width !== vw || face.height !== vh) { face.width = vw; face.height = vh; }
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, vw, vh);
    pen.imageSmoothingEnabled = false;
    const cam = World.cam;
    const x0 = cam.x - vw / 2, y0 = cam.y - vh / 2;
    // index.html lays its labels over this picture: tell it where the picture sits
    const cell = document.getElementById('picture').clientWidth / vw, where = [cell, cam.x, cam.y].join();
    if (where !== told) { told = where; parent.postMessage({ type: 'plaza-view', cell, x: cam.x, y: cam.y }, '*'); }
    const fighters = (snap.fighters || []).map((f) => ({ ...f, x: f.x - x0, y: f.y - y0 }));
    fighters.sort((a, b) => a.y - b.y);

    for (const f of fighters) {
      if (!f.alive && f.koT > KO_TIME) continue;
      shadow(f.x, f.y, f.size || 1);
      const [def, idx] = actionOf(f);
      const sprite = blit(def, idx, f.flash || 0, f.size || 1);
      const squash = f.alive ? 1 : Math.max(0.42, 1 - f.koT * 1.15);
      pen.save();
      pen.globalAlpha = f.alive ? 1 : Math.max(0, 1 - f.koT / KO_TIME);
      pen.translate(f.x, f.y - Math.round(f.lift || 0));
      if (squash < 1) pen.scale(1, squash);
      if (f.facing < 0) pen.scale(-1, 1);
      if (sprite) pen.drawImage(scratch, -sprite.ax, -sprite.ay);
      else {
        pen.fillStyle = f.color || '#fff';
        pen.fillRect(-6, -28, 12, 26);
      }
      pen.restore();
      slash({ ...f });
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

    return face;
  }

  function view() {
    return World.view({ face: paint(), fade: 0 });
  }

  return { G, begin, step, view, press, buttons: [], hint: false };
})();

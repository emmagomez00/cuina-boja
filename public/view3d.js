// Cuina Boja — vista 3D amb Three.js (estil de dibuixos animats, disseny propi)
// Coordenades: el joc treballa en caselles (x, y). En 3D, x → x, y → z, i l'alçada és y.
import * as THREE from '/vendor/three/three.module.js';

const H = 0.9;           // alçada dels taulells
const { LEVELS, CHEFS, CRATES, INGREDIENTS, STATION_PREP, targetTile, plateRecipe, keyIcon } = window.SHARED;
// Entorn de cada nivell: on és la cuina
const ENVS = ['garden', 'plaza', 'water', 'festival'];

// ---------- utilitats ----------
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const texCache = new Map();
function canvasTex(key, draw, w = 128, h = 128, repeat = null) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  texCache.set(key, t);
  return t;
}
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif';
const emojiTex = (e) => canvasTex('e:' + e, (g, w, h) => {
  g.font = `${w * 0.78}px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, w / 2, h / 2 + w * 0.06);
});
// Bombolla blanca amb un emoji (per veure què hi ha en un plat)
const bubbleTex = (e) => canvasTex('b:' + e, (g, w, h) => {
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(w / 2, h / 2 + 5, w * 0.43, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.43, 0, 7); g.fill();
  g.strokeStyle = '#cbd5e1'; g.lineWidth = 6; g.stroke();
  g.font = `${w * 0.5}px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, w / 2, h / 2 + w * 0.04);
});
const noriTex = () => canvasTex('nori', (g, w, h) => {
  g.fillStyle = '#14532d'; g.beginPath(); g.roundRect(w * 0.12, h * 0.25, w * 0.76, h * 0.55, 8); g.fill();
  g.fillStyle = '#166534'; g.fillRect(w * 0.12, h * 0.25, w * 0.76, h * 0.12);
});
const labelTex = (text, color) => canvasTex(`l:${text}:${color}`, (g, w, h) => {
  g.font = 'bold 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const tw = Math.min(w - 8, g.measureText(text).width + 36);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect((w - tw) / 2, 12, tw, h - 18, 26); g.fill();
  g.fillStyle = color; g.beginPath(); g.roundRect((w - tw) / 2, 8, tw, h - 18, 26); g.fill();
  g.fillStyle = '#fff'; g.fillText(text, w / 2, h / 2 - 1, w - 24);
}, 320, 80);
const frameTex = () => canvasTex('frame', (g, w) => {
  g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineJoin = 'round';
  const L = w * 0.28, m = 10;
  for (const [x, y, dx, dy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, w - m, 1, -1], [w - m, w - m, -1, -1]]) {
    g.beginPath(); g.moveTo(x + dx * L, y); g.lineTo(x, y); g.lineTo(x, y + dy * L); g.stroke();
  }
});
// Textures de materials (en gris clar: el color el posa el material)
const stoneTex = () => canvasTex('stone', (g, w, h) => {
  g.fillStyle = '#e9e6e1'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '90,80,70'},${0.05 + rnd() * 0.07})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 5, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 6; g.beginPath(); g.moveTo(3, h - 3); g.lineTo(3, 3); g.lineTo(w - 3, 3); g.stroke();
  g.strokeStyle = 'rgba(60,45,35,.35)'; g.beginPath(); g.moveTo(w - 3, 3); g.lineTo(w - 3, h - 3); g.lineTo(3, h - 3); g.stroke();
});
const woodTex = () => canvasTex('wood', (g, w, h) => {
  g.fillStyle = '#d9c3a5'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) {
    g.fillStyle = `rgba(80,50,25,${0.08 + rnd() * 0.08})`; g.fillRect(0, y, w, 32);
    g.fillStyle = 'rgba(60,35,15,.45)'; g.fillRect(0, y, w, 3);
    for (let k = 0; k < 6; k++) { g.strokeStyle = 'rgba(90,55,25,.18)'; g.lineWidth = 1.5; g.beginPath(); const yy = y + 6 + rnd() * 22; g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + rnd() * 6 - 3, w * 0.7, yy + rnd() * 6 - 3, w, yy); g.stroke(); }
  }
});
const brickTex = () => canvasTex('brick', (g, w, h) => {
  g.fillStyle = '#8a8580'; g.fillRect(0, 0, w, h);
  const bh = 32, bw = 64;
  for (let r = 0; r * bh < h; r++) for (let c = -1; c * bw < w; c++) {
    const x = c * bw + (r % 2 ? bw / 2 : 0), y = r * bh, v = 150 + rnd() * 40;
    g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; g.beginPath(); g.roundRect(x + 3, y + 3, bw - 6, bh - 6, 5); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 5, y + 4, bw - 10, 4);
  }
}, 256, 256, [1, 1]);
const roofTex = () => canvasTex('roof', (g, w, h) => {
  g.fillStyle = '#8f3b1b'; g.fillRect(0, 0, w, h);
  const tw = 32, th = 28;
  for (let r = 0; r * th < h + th; r++) for (let c = -1; c * tw < w; c++) {
    const x = c * tw + (r % 2 ? tw / 2 : 0), y = r * th;
    const grd = g.createLinearGradient(x, 0, x + tw, 0);
    grd.addColorStop(0, '#c2552a'); grd.addColorStop(0.5, '#e7794a'); grd.addColorStop(1, '#a9441f');
    g.fillStyle = grd; g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + tw - 2, y); g.lineTo(x + tw - 2, y + th - 8); g.quadraticCurveTo(x + tw / 2, y + th + 4, x + 2, y + th - 8); g.fill();
  }
}, 256, 256, [1, 1]);
const grassTex = () => canvasTex('grass', (g, w, h) => {
  g.fillStyle = '#5fa843'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '120,190,80' : '40,110,40'},.5)`; g.fillRect(rnd() * w, rnd() * h, 2, 5); }
}, 256, 256, [12, 12]);
const waterTex = () => canvasTex('water', (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#1f6f9f'); grd.addColorStop(1, '#1a5c86');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 3;
  for (let i = 0; i < 40; i++) { const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 5, x + 22, y); g.stroke(); }
}, 256, 256, [10, 10]);
const pavingTex = () => canvasTex('paving', (g, w, h) => {
  g.fillStyle = '#b9a58a'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < w; x += 32) {
    const v = 175 + rnd() * 30; g.fillStyle = `rgb(${v},${v - 12},${v - 30})`; g.beginPath(); g.roundRect(x + 2, y + 2, 28, 28, 6); g.fill();
  }
}, 256, 256, [12, 12]);

function sprite(tex, size, bottom = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(size, size * (tex.image.height / tex.image.width), 1);
  if (bottom) s.center.set(0.5, 0);
  return s;
}
const ingEmoji = (name) => (name === 'nori' ? noriTex() : emojiTex(INGREDIENTS[name].emoji));

// ---------- materials i peces ----------
const matCache = new Map();
function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts, (key, v) => (v && v.isTexture ? v.uuid : v));
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts }));
  return matCache.get(k);
}
const geoCache = new Map();
const geo = (k, make) => { if (!geoCache.has(k)) geoCache.set(k, make()); return geoCache.get(k); };
function mesh(g, m, shadow = true) { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; }
const box = (w, h, d, color, opts) => mesh(geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), typeof color === 'string' ? mat(color, opts) : color);
const cyl = (rt, rb, h, color, seg = 24, opts) => mesh(geo(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), typeof color === 'string' ? mat(color, opts) : color);
const ball = (r, color, opts) => mesh(geo(`s${r}`, () => new THREE.SphereGeometry(r, 18, 12)), typeof color === 'string' ? mat(color, opts) : color);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

// ---------- menjar ----------
function makeItem(it) {
  const g = new THREE.Group();
  if (it.kind === 'plate') {
    g.add(at(cyl(0.34, 0.27, 0.05, '#ffffff', 28, { roughness: 0.3 }), 0, 0.025, 0));
    g.add(at(cyl(0.25, 0.25, 0.012, '#e2e8f0', 28), 0, 0.055, 0));
    const r = plateRecipe(it.items);
    if (r) {
      g.add(at(sprite(emojiTex(r.icon), 0.55), 0, 0.05, 0));
      const done = sprite(bubbleTex('✨'), 0.3, false); done.userData.float = true; g.add(at(done, 0, 0.75, 0));
    } else {
      it.items.forEach((k, i) => {
        const a = (i / Math.max(1, it.items.length)) * Math.PI * 2, d = it.items.length > 1 ? 0.12 : 0;
        g.add(at(sprite(emojiTex(keyIcon(k)), 0.28), Math.cos(a) * d, 0.06, Math.sin(a) * d * 0.6));
      });
      // Bombolles amb el que porta el plat
      const n = it.items.length;
      it.items.forEach((k, i) => g.add(at(sprite(bubbleTex(keyIcon(k)), 0.26, false), (i - (n - 1) / 2) * 0.27, 0.62, 0)));
    }
    return g;
  }
  const def = INGREDIENTS[it.name];
  if (it.state === 'burnt') {
    const m = ball(0.22, '#1c1917'); m.scale.y = 0.45; g.add(at(m, 0, 0.08, 0));
    const smoke = sprite(emojiTex('💨'), 0.36); smoke.userData.smoke = true; g.add(at(smoke, 0.08, 0.2, 0));
  } else if (it.state === 'chopped') {
    [[-0.12, -0.06], [0.12, -0.05], [0, 0.11]].forEach(([dx, dz]) => {
      g.add(at(cyl(0.11, 0.11, 0.06, def.color[0], 16), dx, 0.03, dz));
      g.add(at(cyl(0.06, 0.06, 0.065, def.color[1], 12), dx, 0.035, dz));
    });
  } else if (it.state === 'cooked' && it.name === 'meat') {
    const m = cyl(0.25, 0.25, 0.09, '#7c2d12', 20); m.scale.z = 0.8; g.add(at(m, 0, 0.045, 0));
    for (const d of [-0.08, 0, 0.08]) g.add(at(box(0.3, 0.012, 0.025, '#431407'), 0, 0.095, d));
  } else if (it.state === 'cooked' && it.name === 'dough') {
    g.add(at(cyl(0.31, 0.31, 0.06, '#d97706', 24), 0, 0.03, 0));
    g.add(at(cyl(0.24, 0.24, 0.065, '#fbbf24', 24), 0, 0.035, 0));
  } else if (it.name === 'dough') {
    const m = ball(0.22, '#fde7c4'); m.scale.y = 0.5; g.add(at(m, 0, 0.08, 0));
  } else if (it.state === 'cooked') {
    g.add(sprite(emojiTex(def.doneEmoji || def.emoji), 0.5));
  } else {
    g.add(sprite(ingEmoji(it.name), 0.5));
  }
  return g;
}
const itemSig = (it) => (it ? `${it.kind}|${it.name || ''}|${it.state || ''}|${(it.items || []).join(',')}` : '');

// ---------- xefs ----------
function makeChef(info, isMe) {
  const ch = CHEFS[info.chef];
  const root = new THREE.Group();
  // Anell de color de cada jugador
  const ring = new THREE.Mesh(geo('ring', () => new THREE.RingGeometry(0.34, 0.46, 40)), new THREE.MeshBasicMaterial({ color: ch.color, transparent: true, opacity: 0.95 }));
  ring.rotation.x = -Math.PI / 2; root.add(at(ring, 0, 0.015, 0));
  if (isMe) {
    const outer = new THREE.Mesh(geo('ring2', () => new THREE.RingGeometry(0.46, 0.5, 40)), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    outer.rotation.x = -Math.PI / 2; root.add(at(outer, 0, 0.016, 0));
  }
  const body = new THREE.Group(); root.add(body);       // gira cap on mira el xef
  const torso = mesh(geo('torso', () => new THREE.CapsuleGeometry(0.2, 0.22, 6, 16)), mat(ch.color)); body.add(at(torso, 0, 0.36, 0));
  const apron = mesh(geo('apron', () => new THREE.CylinderGeometry(0.215, 0.235, 0.3, 20, 1, true, -Math.PI / 2.2, Math.PI / 1.1)), mat('#ffffff', { side: THREE.DoubleSide }));
  body.add(at(apron, 0, 0.3, 0));
  const armL = ball(0.085, ch.color), armR = ball(0.085, ch.color);
  body.add(at(armL, -0.23, 0.42, 0.12)); body.add(at(armR, 0.23, 0.42, 0.12));
  for (const sx of [-0.1, 0.1]) body.add(at(ball(0.075, '#334155'), sx, 0.07, 0.03));
  const head = ball(0.22, ch.color); root.add(at(head, 0, 0.78, 0));
  // Cara de l'animal: un sprite davant del cap, sempre mirant a la càmera
  root.add(at(sprite(emojiTex(ch.emoji), 0.5, false), 0, 0.79, 0.1));
  // Barret de xef
  root.add(at(cyl(0.15, 0.14, 0.18, '#ffffff', 18), 0, 1.02, 0));
  const puff = ball(0.2, '#ffffff'); puff.scale.y = 0.75; root.add(at(puff, 0, 1.15, 0));
  for (const [dx, dz] of [[-0.1, 0], [0.1, 0], [0, 0.08]]) root.add(at(ball(0.11, '#ffffff'), dx, 1.18, dz));
  // Nom
  root.add(at(sprite(labelTex(info.name, isMe ? '#16a34a' : ch.color), 0.85), 0, 1.33, 0));
  const hand = new THREE.Group(); body.add(at(hand, 0, 0.5, 0.36));  // on porta les coses
  const knife = sprite(emojiTex('🔪'), 0.34); knife.visible = false; root.add(knife);
  root.scale.setScalar(1.15);
  return { root, body, hand, knife, held: null, sig: '', last: null };
}

// ---------- barres de progrés ----------
function makeBar() {
  const g = new THREE.Group();
  const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#0f172a', transparent: true, opacity: 0.8, depthTest: false }));
  bg.scale.set(0.72, 0.12, 1);
  const fg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#22c55e', depthTest: false }));
  fg.center.set(0, 0.5); fg.scale.set(0.66, 0.07, 1); fg.position.x = -0.33;
  bg.renderOrder = 10; fg.renderOrder = 11;
  g.add(bg, fg);
  const icon = sprite(bubbleTex('✅'), 0.3, false); icon.position.set(0.5, 0.05, 0); icon.material.depthTest = false; icon.renderOrder = 12;
  g.add(icon);
  return { g, fg, icon };
}

// ---------- decorats de l'entorn ----------
function tree(x, z, s = 1) {
  const g = new THREE.Group();
  g.add(at(cyl(0.12 * s, 0.16 * s, 0.8 * s, '#7c4a24', 10), 0, 0.4 * s, 0));
  for (const [dx, dy, dz, r] of [[0, 1.05, 0, 0.55], [0.3, 0.85, 0.1, 0.4], [-0.3, 0.9, -0.05, 0.42], [0, 1.4, 0, 0.38]])
    g.add(at(ball(r * s, '#3f9a3a'), dx * s, dy * s, dz * s));
  return at(g, x, 0, z);
}
function bush(x, z, color = '#4caf50', flower = null) {
  const g = new THREE.Group();
  for (const [dx, dz, r] of [[0, 0, 0.32], [0.28, 0.05, 0.24], [-0.26, 0.08, 0.25], [0.05, 0.22, 0.22]]) g.add(at(ball(r, color), dx, r * 0.7, dz));
  if (flower) for (let i = 0; i < 6; i++) g.add(at(ball(0.07, flower), (rnd() - 0.5) * 0.6, 0.3 + rnd() * 0.15, (rnd() - 0.3) * 0.4));
  return at(g, x, 0, z);
}
function lantern(x, z, h = 1.7) {
  const g = new THREE.Group();
  g.add(at(cyl(0.05, 0.06, h, '#3f3f46', 8), 0, h / 2, 0));
  g.add(at(box(0.3, 0.36, 0.3, '#fef3c7', { emissive: '#fbbf24', emissiveIntensity: 1.4 }), 0, h + 0.15, 0));
  g.add(at(box(0.38, 0.06, 0.38, '#3f3f46'), 0, h + 0.36, 0));
  const light = new THREE.PointLight('#ffb347', 6, 5, 1.6); light.position.y = h + 0.15; g.add(light);
  return at(g, x, 0, z);
}
function lilyPad(x, z) {
  const g = new THREE.Group();
  const pad = mesh(geo('lily', () => new THREE.CylinderGeometry(0.35, 0.35, 0.03, 20, 1, false, 0.3, Math.PI * 2 - 0.6)), mat('#4d9a3c'), false);
  pad.rotation.y = rnd() * 6; g.add(pad);
  if (rnd() > 0.5) { g.add(at(ball(0.1, '#c084fc'), 0.05, 0.08, 0)); g.add(at(ball(0.05, '#fde047'), 0.05, 0.14, 0)); }
  return at(g, x, 0.02, z);
}
function bunting(x1, x2, z, y) {
  const g = new THREE.Group();
  const cols = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
  const n = Math.floor((x2 - x1) / 0.45);
  for (let i = 0; i <= n; i++) {
    const x = x1 + i * 0.45, sag = Math.sin((i / n) * Math.PI) * 0.4;
    const tri = mesh(geo('flag', () => { const s = new THREE.Shape(); s.moveTo(-0.15, 0); s.lineTo(0.15, 0); s.lineTo(0, -0.3); s.lineTo(-0.15, 0); return new THREE.ShapeGeometry(s); }), mat(cols[i % cols.length], { side: THREE.DoubleSide }), false);
    g.add(at(tri, x, y - sag, z));
  }
  return g;
}

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1d3b2a');
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  const hemi = new THREE.HemisphereLight('#fff4e0', '#6b4a2b', 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  let level = -1, world = null, mapW = 1, mapH = 1, water = null;
  let stoveRings = [], ovenWindows = [];
  const items = new Map();       // clau "x,y" → { obj, sig }
  const bars = new Map();
  const chefs = new Map();       // id → xef 3D
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), new THREE.MeshBasicMaterial({ map: frameTex(), transparent: true, depthWrite: false }));
  frame.rotation.x = -Math.PI / 2; frame.visible = false; frame.renderOrder = 5; scene.add(frame);

  function clearDynamic() {
    for (const v of items.values()) scene.remove(v.obj);
    for (const b of bars.values()) scene.remove(b.g);
    for (const c of chefs.values()) scene.remove(c.root);
    items.clear(); bars.clear(); chefs.clear();
  }

  // Edifici al fons de la cuina: paret de pedra, finestres il·luminades i teulada
  function building(group) {
    const w = mapW + 3, x0 = mapW / 2;
    const wall = mesh(new THREE.BoxGeometry(w, 2.2, 1.6), [
      mat('#9a948c'), mat('#9a948c'), mat('#7a3a1c'), mat('#9a948c'),
      new THREE.MeshStandardMaterial({ map: (() => { const t = brickTex().clone(); t.needsUpdate = true; t.repeat.set(w / 2, 1.1); return t; })(), roughness: 0.9 }),
      mat('#9a948c'),
    ]);
    group.add(at(wall, x0, 1.1, -1.25));
    for (let i = 0; i < Math.floor(mapW / 3); i++) {
      const wx = 1.6 + i * 3;
      group.add(at(box(1.1, 0.75, 0.06, '#3b2414'), wx, 1.45, -0.44));
      group.add(at(box(0.95, 0.6, 0.07, '#ffd28a', { emissive: '#ffb347', emissiveIntensity: 0.9 }), wx, 1.45, -0.43));
      group.add(at(box(0.06, 0.6, 0.09, '#3b2414'), wx, 1.45, -0.41));
      group.add(at(box(1.3, 0.1, 0.25, '#7a3a1c'), wx, 1.06, -0.36));
      for (let k = 0; k < 3; k++) group.add(at(ball(0.09, ['#f472b6', '#fbbf24', '#f87171'][k]), wx - 0.35 + k * 0.35, 1.16, -0.33));
    }
    const roofT = roofTex().clone(); roofT.needsUpdate = true; roofT.repeat.set(w / 1.6, 1.6);
    const roof = mesh(new THREE.BoxGeometry(w + 0.6, 0.12, 2.4), [mat('#7a2e12'), mat('#7a2e12'), new THREE.MeshStandardMaterial({ map: roofT, roughness: 0.8 }), mat('#7a2e12'), mat('#7a2e12'), mat('#7a2e12')]);
    roof.rotation.x = 0.55; group.add(at(roof, x0, 2.6, -1.2));
    // Banderoles als costats
    for (const fx of [-0.9, mapW + 0.9]) {
      group.add(at(cyl(0.03, 0.03, 1.6, '#3f3f46', 6), fx, 1.6, -0.4));
      group.add(at(box(0.5, 0.9, 0.02, '#1e293b'), fx + (fx < 0 ? 0.27 : -0.27), 1.9, -0.4));
      group.add(at(box(0.3, 0.3, 0.03, '#fbbf24', { emissive: '#f59e0b', emissiveIntensity: 0.3 }), fx + (fx < 0 ? 0.27 : -0.27), 1.95, -0.38));
    }
  }

  function environment(group, env) {
    seed = 11 + level * 31;
    // Terra exterior
    let groundTex;
    if (env === 'water') { groundTex = waterTex(); water = groundTex; } else water = null;
    if (env === 'plaza') groundTex = pavingTex();
    if (env === 'garden' || env === 'festival') groundTex = grassTex();
    const ground = mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshStandardMaterial({ map: groundTex, roughness: env === 'water' ? 0.25 : 0.95, metalness: env === 'water' ? 0.1 : 0 }), false);
    ground.rotation.x = -Math.PI / 2; ground.position.set(mapW / 2, -0.12, mapH / 2); group.add(ground);
    // Sòcol de pedra sota la cuina
    group.add(at(box(mapW + 0.4, 0.3, mapH + 0.4, '#8b8178'), mapW / 2, -0.2, mapH / 2));
    building(group);
    const W = mapW, Hh = mapH;
    if (env === 'water') {
      // Passeres de fusta als costats i nenúfars
      for (const side of [-1, 1]) {
        const x = side < 0 ? -1.6 : W + 1.6;
        for (let i = 0; i < 7; i++) group.add(at(box(0.36, 0.1, 2.2, i % 2 ? '#a47148' : '#b98458'), x + (i - 3) * 0.38, -0.02, Hh / 2));
        group.add(at(box(2.8, 0.2, 0.15, '#8b5a2b'), x, 0.12, Hh / 2 - 1.1)); group.add(at(box(2.8, 0.2, 0.15, '#8b5a2b'), x, 0.12, Hh / 2 + 1.1));
      }
      for (let i = 0; i < 16; i++) {
        const side = i % 2 ? -1 : 1, x = side < 0 ? -1 - rnd() * 3.5 : W + 1 + rnd() * 3.5, z = rnd() * (Hh + 3) - 1;
        if (Math.abs(z - Hh / 2) > 1.4) group.add(lilyPad(x, z));
      }
      for (let i = 0; i < 6; i++) group.add(lilyPad(rnd() * W, Hh + 1 + rnd() * 2));
      group.add(lantern(-0.9, Hh + 0.6)); group.add(lantern(W + 0.9, Hh + 0.6));
      return;
    }
    // Jardí / plaça / festival: arbres, arbustos amb flors i fanals
    const flowers = env === 'festival' ? ['#f472b6', '#fbbf24', '#a78bfa'] : env === 'plaza' ? ['#fde047', '#fb923c'] : ['#f472b6', '#f9a8d4', '#fde047'];
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? -1 : 1, x = side < 0 ? -1.2 - rnd() * 2.5 : W + 1.2 + rnd() * 2.5, z = rnd() * (Hh + 2) - 0.5;
      group.add(rnd() > 0.55 ? tree(x, z, 0.8 + rnd() * 0.5) : bush(x, z, '#4caf50', flowers[i % flowers.length]));
    }
    for (let i = 0; i < 7; i++) group.add(bush(0.5 + (i / 6) * (W - 1), Hh + 0.9 + rnd() * 0.4, '#4caf50', flowers[i % flowers.length]));
    if (env === 'plaza') for (const x of [-1.6, W + 1.6]) {   // tests amb llimoner
      group.add(at(cyl(0.4, 0.3, 0.5, '#b45309', 16), x, 0.25, Hh - 1));
      const t = tree(x, Hh - 1, 0.7); t.position.y = 0.4; group.add(t);
    }
    group.add(lantern(-0.9, Hh + 0.6)); group.add(lantern(W + 0.9, Hh + 0.6));
    if (env === 'festival') {
      group.add(bunting(-1, W + 1, Hh + 0.6, 2.3));
      for (const x of [-1, W + 1]) group.add(at(cyl(0.05, 0.05, 2.4, '#7c4a24', 8), x, 1.2, Hh + 0.6));
    }
  }

  function build(li) {
    if (world) scene.remove(world);
    clearDynamic();
    level = li;
    const lvl = LEVELS[li], map = lvl.map, th = lvl.theme;
    mapW = map[0].length; mapH = map.length;
    world = new THREE.Group();
    stoveRings = []; ovenWindows = [];
    environment(world, ENVS[li] || 'garden');
    const stone = stoneTex(), wood = woodTex();
    // Rajoles de pedra (amb junts foscos entre elles)
    world.add(at(box(mapW, 0.05, mapH, '#5b4636'), mapW / 2, -0.07, mapH / 2));
    seed = 3;
    for (let y = 0; y < mapH; y++) for (let x = 0; x < mapW; x++) {
      const ch = map[y][x], cx = x + 0.5, cz = y + 0.5;
      if (ch === '.' || ch === 'X') {
        const base = new THREE.Color(th.floor[(x + y) % 2]).multiplyScalar(0.94 + rnd() * 0.08);
        const t = box(0.95, 0.1, 0.95, mat('#' + base.getHexString(), { map: stone, roughness: 0.85 })); t.castShadow = false;
        world.add(at(t, cx, -0.05, cz));
      }
      if (ch === '.') continue;
      if (ch === 'X') {             // escombraries: cubell metàl·lic amb tapa
        world.add(at(cyl(0.34, 0.29, H - 0.1, '#64748b', 24, { metalness: 0.5, roughness: 0.4 }), cx, (H - 0.1) / 2, cz));
        for (const yy of [0.2, 0.5]) world.add(at(cyl(0.345, 0.335, 0.04, '#475569', 24, { metalness: 0.5 }), cx, yy, cz));
        world.add(at(cyl(0.37, 0.37, 0.06, '#334155', 24, { metalness: 0.5, roughness: 0.4 }), cx, H - 0.07, cz));
        world.add(at(sprite(bubbleTex('🗑️'), 0.4), cx, H + 0.02, cz));
        continue;
      }
      if (ch === 'O') {             // forn de llenya de rajols
        world.add(at(box(0.98, H, 0.98, mat('#b45a3c', { map: brickTex(), roughness: 0.9 })), cx, H / 2, cz));
        world.add(at(box(1.02, 0.08, 1.02, '#7f2d17'), cx, H - 0.04, cz));
        const win = new THREE.Mesh(geo('ovenwin', () => new THREE.CircleGeometry(0.28, 24, 0, Math.PI)), new THREE.MeshStandardMaterial({ color: '#1c1917', emissive: '#f97316', emissiveIntensity: 0 }));
        world.add(at(win, cx, H * 0.25, cz + 0.495)); ovenWindows.push({ win, key: `${x},${y}` });
        world.add(at(cyl(0.08, 0.09, 0.4, '#57534e', 12), cx + 0.3, H + 0.2, cz - 0.3));
        continue;
      }
      // Taulell: moble de fusta amb sobre de color
      world.add(at(box(0.96, H - 0.1, 0.96, mat('#a0714a', { map: wood })), cx, (H - 0.1) / 2, cz));
      world.add(at(box(0.9, 0.08, 0.02, '#6b4423'), cx, H * 0.5, cz + 0.485));
      const topColor = ch === 'W' ? '#38bdf8' : th.counter;
      world.add(at(box(1.02, 0.1, 1.02, mat(topColor, { map: ch === 'W' ? null : wood, roughness: 0.6 })), cx, H - 0.05, cz));
      if (CRATES[ch]) {               // caixa de fusta oberta amb l'ingredient a dins
        world.add(at(box(0.8, 0.26, 0.8, mat('#c08a52', { map: wood })), cx, H + 0.13, cz));
        world.add(at(box(0.66, 0.02, 0.66, '#5b3716'), cx, H + 0.265, cz));
        for (let k = 0; k < 3; k++) world.add(at(sprite(ingEmoji(CRATES[ch]), 0.36), cx - 0.16 + k * 0.16, H + 0.27, cz + (k === 1 ? -0.12 : 0.06)));
        world.add(at(sprite(bubbleTex(INGREDIENTS[CRATES[ch]].emoji === '🟩' ? '🟩' : INGREDIENTS[CRATES[ch]].emoji), 0.38, false), cx, H + 0.85, cz));
      } else if (ch === 'K') {        // taula de tallar amb ganivet
        world.add(at(box(0.76, 0.06, 0.58, '#f0d9b5'), cx, H + 0.03, cz));
        world.add(at(box(0.38, 0.018, 0.09, '#e5e7eb', { metalness: 0.8, roughness: 0.25 }), cx + 0.1, H + 0.07, cz + 0.22));
        world.add(at(box(0.15, 0.045, 0.07, '#b91c1c'), cx - 0.18, H + 0.08, cz + 0.22));
      } else if (ch === 'S') {        // fogó amb paella
        world.add(at(box(0.92, 0.06, 0.92, '#1f2937', { metalness: 0.4, roughness: 0.4 }), cx, H + 0.03, cz));
        const ring = new THREE.Mesh(geo('burner', () => new THREE.TorusGeometry(0.27, 0.035, 8, 28)), new THREE.MeshStandardMaterial({ color: '#111827', emissive: '#3b82f6', emissiveIntensity: 0 }));
        ring.rotation.x = -Math.PI / 2; world.add(at(ring, cx, H + 0.065, cz));
        world.add(at(cyl(0.31, 0.26, 0.08, '#6b7280', 28, { metalness: 0.7, roughness: 0.3 }), cx, H + 0.1, cz));
        world.add(at(cyl(0.26, 0.26, 0.082, '#1f2937', 28, { metalness: 0.3, roughness: 0.5 }), cx, H + 0.105, cz));
        world.add(at(box(0.34, 0.035, 0.07, '#111827'), cx + 0.45, H + 0.13, cz));
        stoveRings.push({ ring, key: `${x},${y}` });
      } else if (ch === 'P') {        // pila de plats
        for (let k = 0; k < 5; k++) world.add(at(cyl(0.33, 0.27, 0.045, k === 4 ? '#ffffff' : '#e2e8f0', 28, { roughness: 0.3 }), cx, H + 0.025 + k * 0.05, cz));
      } else if (ch === 'W') {        // finestra de servei amb campaneta i fletxa
        const bell = mesh(geo('bell', () => new THREE.SphereGeometry(0.13, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)), mat('#facc15', { metalness: 0.7, roughness: 0.25 }));
        world.add(at(bell, cx + 0.28, H, cz - 0.28));
        const arrow = sprite(emojiTex('⬆️'), 0.4); arrow.userData.float = true; world.add(at(arrow, cx, H + 0.1, cz));
      }
    }
    scene.add(world);
    // Sol i ombres que cobreixin tota la cuina
    const sz = Math.max(mapW, mapH) * 0.8;
    sun.position.set(mapW * 0.25, 14, mapH + 5); sun.target.position.set(mapW / 2, 0, mapH / 2);
    Object.assign(sun.shadow.camera, { left: -sz, right: sz, top: sz, bottom: -sz, near: 1, far: 40 });
    sun.shadow.camera.updateProjectionMatrix();
    scene.background.set(ENVS[li] === 'water' ? '#174e70' : ENVS[li] === 'plaza' ? '#8a7558' : '#3f7d35');
    fit();
  }

  // Càmera alta i inclinada, perquè tota la cuina hi càpiga
  let vw = 1, vh = 1;
  function fit() {
    camera.aspect = vw / vh; camera.updateProjectionMatrix();
    const target = new THREE.Vector3(mapW / 2, 0, mapH / 2);
    const tilt = THREE.MathUtils.degToRad(vw / vh < 1.25 ? 68 : 62);
    const dir = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
    const corners = [];
    for (const x of [-0.1, mapW + 0.1]) for (const z of [-0.2, mapH + 0.1]) for (const y of [0, 1.4]) corners.push(new THREE.Vector3(x, y, z));
    let d = Math.max(mapW, mapH) * 1.6;
    for (let i = 0; i < 8; i++) {
      camera.position.copy(target).addScaledVector(dir, d); camera.lookAt(target); camera.updateMatrixWorld();
      let minY = 1, maxY = -1, m = 0;
      for (const c of corners) { const p = c.clone().project(camera); m = Math.max(m, Math.abs(p.x)); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
      target.z -= ((minY + maxY) / 2) * mapH * 0.35;   // centra verticalment
      m = Math.max(m, (maxY - minY) / 2);
      d *= m / 0.97;
    }
    camera.position.copy(target).addScaledVector(dir, d); camera.lookAt(target);
  }
  function resize(w, h) {
    vw = Math.max(1, w); vh = Math.max(1, h);
    renderer.setSize(vw, vh, false);
    if (level >= 0) fit();
  }

  // Dibuixa un fotograma a partir de l'estat del servidor
  function render(state, ctx) {
    const { me, room, local, remotes, now } = ctx;
    if (room.level !== level) build(room.level);
    const map = LEVELS[level].map;
    const objects = new Map(state.objects);
    if (water) water.offset.set(now / 40000, now / 60000);

    // Objectes damunt dels taulells
    for (const [key, v] of items) if (!objects.has(key) || v.sig !== itemSig(objects.get(key))) { scene.remove(v.obj); items.delete(key); }
    for (const [key, it] of objects) {
      if (items.has(key)) continue;
      const [x, y] = key.split(',').map(Number);
      const obj = makeItem(it);
      const ch = map[y][x];
      obj.position.set(x + 0.5, H + (ch === 'S' ? 0.13 : ch === 'K' ? 0.06 : 0), y + 0.5);
      scene.add(obj); items.set(key, { obj, sig: itemSig(it) });
    }
    const bobY = Math.sin(now / 250) * 0.04;
    const animate = (o) => {
      if (o.userData.smoke) o.position.y = 0.2 + (Math.sin(now / 200) + 1) * 0.06;
      if (o.userData.float) { o.userData.y0 ??= o.position.y; o.position.y = o.userData.y0 + bobY; }
    };
    for (const v of items.values()) v.obj.traverse(animate);
    world.traverse((o) => o.userData.float && animate(o));

    // Fogons (flama blava) i forns encesos
    const lit = (key) => { const o = objects.get(key); return o && o.kind === 'ing' && o.state !== 'burnt'; };
    for (const s of stoveRings) s.ring.material.emissiveIntensity = lit(s.key) ? 2 + Math.sin(now / 90) * 0.8 : 0;
    for (const s of ovenWindows) s.win.material.emissiveIntensity = lit(s.key) ? 1.6 + Math.sin(now / 150) * 0.5 : 0.15;

    // Barres de progrés (tallar, cuinar, enfornar) i avisos
    const want = new Set();
    for (const [key, it] of objects) {
      if (it.kind !== 'ing') continue;
      const [x, y] = key.split(',').map(Number);
      const def = INGREDIENTS[it.name], st = STATION_PREP[map[y][x]];
      let f = null, color = '#22c55e', icon = null;
      if (st === 'chop' && it.state === 'raw' && it.p > 0) { f = it.p; color = '#3b82f6'; }
      if ((st === 'cook' || st === 'bake') && def.prep === st) {
        if (it.state === 'raw') f = it.p / def.cook;
        else if (it.state === 'cooked') {
          const danger = (it.p - def.cook) / (def.burn - def.cook);
          if (danger > 0.35) { f = danger; color = '#ef4444'; icon = Math.sin(now / 90) > 0 ? '⚠️' : null; }
          else { f = 1; icon = '✅'; }
        }
      }
      if (f === null) continue;
      want.add(key);
      let b = bars.get(key);
      if (!b) { b = makeBar(); b.g.position.set(x + 0.5, H + 0.8, y + 0.5); scene.add(b.g); bars.set(key, b); }
      b.fg.scale.x = 0.66 * Math.max(0.02, Math.min(1, f));
      b.fg.material.color.set(color);
      b.icon.visible = !!icon;
      if (icon) b.icon.material.map = bubbleTex(icon);
    }
    for (const [key, b] of bars) if (!want.has(key)) { scene.remove(b.g); bars.delete(key); }

    // Casella on interactuaré
    frame.visible = false;
    if (local) {
      const [tx, ty] = targetTile(local.x, local.y, local.fx, local.fy);
      const ch = map[ty]?.[tx];
      if (ch && ch !== '.') {
        frame.visible = true;
        frame.position.set(tx + 0.5, H + (ch === 'P' ? 0.28 : CRATES[ch] ? 0.29 : 0.12), ty + 0.5);
        frame.scale.setScalar(1 + Math.sin(now / 160) * 0.04);
      }
    }

    // Xefs
    const seen = new Set();
    for (const p of state.players) {
      const info = room.players.find((pp) => pp.id === p.id);
      if (!info) continue;
      seen.add(p.id);
      let c = chefs.get(p.id);
      const key = `${info.chef}|${info.name}`;
      if (!c || c.key !== key) {
        if (c) scene.remove(c.root);
        c = makeChef(info, p.id === me); c.key = key;
        chefs.set(p.id, c); scene.add(c.root);
      }
      let pos;
      if (p.id === me && local) pos = local;
      else { const r = remotes.get(p.id); pos = r ? { x: r.x, y: r.y, fx: p.fx, fy: p.fy } : p; }
      const moved = c.last ? Math.hypot(pos.x - c.last.x, pos.y - c.last.y) : 0;
      c.last = { x: pos.x, y: pos.y };
      const walking = moved > 0.002;
      c.root.position.set(pos.x, walking ? Math.abs(Math.sin(now / 75)) * 0.06 : 0, pos.y);
      c.body.rotation.z = walking ? Math.sin(now / 75) * 0.06 : 0;
      // Gir suau cap a on mira
      const ang = Math.atan2(pos.fx, pos.fy);
      let da = ang - c.body.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
      c.body.rotation.y += da * 0.3;
      // Què porta a les mans
      const sig = itemSig(p.holding);
      if (sig !== c.sig) {
        if (c.held) c.hand.remove(c.held);
        c.held = p.holding ? makeItem(p.holding) : null;
        if (c.held) { c.held.scale.setScalar(0.8); c.hand.add(c.held); }
        c.sig = sig;
      }
      c.knife.visible = !!p.chopping;
      if (p.chopping) c.knife.position.set(pos.fx * 0.55, 0.55 + Math.abs(Math.sin(now / 70)) * 0.15, pos.fy * 0.55);
    }
    for (const [id, c] of chefs) if (!seen.has(id)) { scene.remove(c.root); chefs.delete(id); }

    renderer.render(scene, camera);
  }

  return { render, resize, build };
}

// Peces reutilitzades pel mapa de nivells 3D
export { THREE, tree, bush, lantern, lilyPad, bunting, makeChef, mat, mesh, geo, box, cyl, ball, at, sprite, emojiTex, bubbleTex, grassTex, waterTex, roofTex, brickTex, woodTex, stoneTex };

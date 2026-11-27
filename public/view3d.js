// Cuina Boja — vista 3D amb Three.js (estil de dibuixos animats, disseny propi)
// Coordenades: el joc treballa en caselles (x, y). En 3D, x → x, y → z, i l'alçada és y.
import * as THREE from '/vendor/three/three.module.js';

const H = 0.9;           // alçada dels taulells
const { LEVELS, CHEFS, LOOK, cleanLook, chefColor, CRATES, INGREDIENTS, STATION_PREP, targetTile, plateRecipe, keyIcon } = window.SHARED;
// Entorn de cada nivell: on és la cuina
const ENVS = ['garden', 'plaza', 'water', 'festival', 'garden', 'plaza', 'water', 'festival'];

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
let beltT = null;
function beltTex() {
  if (beltT) return beltT;
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#27272a'; g.fillRect(0, 0, 128, 64);
  g.strokeStyle = '#facc15'; g.lineWidth = 7; g.lineCap = 'round';
  for (const x of [20, 84]) { g.beginPath(); g.moveTo(x, 14); g.lineTo(x + 22, 32); g.lineTo(x, 50); g.stroke(); }
  beltT = new THREE.CanvasTexture(c); beltT.colorSpace = THREE.SRGBColorSpace;
  beltT.wrapS = beltT.wrapT = THREE.RepeatWrapping; beltT.repeat.set(1, 1);
  return beltT;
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

// ---------- menjar en 3D ----------
// Ingredients crus modelats amb formes simples (més llegibles i bonics que els emojis)
const flat = (m, sy) => { m.scale.y = sy; return m; };
const dome = () => geo('dome', () => new THREE.SphereGeometry(0.21, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2));
const capGeo = () => geo('cap', () => new THREE.SphereGeometry(0.12, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2));
function raw3D(name) {
  const g = new THREE.Group();
  switch (name) {
    case 'tomato': {
      g.add(at(flat(ball(0.17, '#e11d2a', { roughness: 0.35 }), 0.85), 0, 0.15, 0));
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, l = box(0.12, 0.015, 0.035, '#15803d'); l.rotation.y = -a; g.add(at(l, Math.cos(a) * 0.04, 0.29, Math.sin(a) * 0.04)); }
      g.add(at(cyl(0.015, 0.015, 0.05, '#166534', 6), 0, 0.31, 0));
      break;
    }
    case 'lettuce':
      for (const [dx, dz, r, c] of [[0, 0, 0.17, '#4ade80'], [0.09, 0.05, 0.13, '#22c55e'], [-0.09, 0.04, 0.13, '#16a34a'], [0, -0.08, 0.12, '#86efac']])
        g.add(at(flat(ball(r, c), 0.75), dx, 0.13, dz));
      break;
    case 'bread':
      g.add(at(cyl(0.21, 0.2, 0.07, '#e0a458', 20), 0, 0.04, 0));
      g.add(at(flat(mesh(dome(), mat('#d08a3a', { roughness: 0.5 })), 0.75), 0, 0.075, 0));
      for (let i = 0; i < 6; i++) g.add(at(ball(0.014, '#fef3c7'), Math.cos(i * 1.1) * 0.1, 0.22, Math.sin(i * 1.1) * 0.08));
      break;
    case 'meat':
      g.add(at(cyl(0.21, 0.21, 0.08, '#f2758a', 20, { roughness: 0.6 }), 0, 0.04, 0));
      g.add(at(cyl(0.12, 0.12, 0.082, '#f8a5b3', 14), 0.05, 0.041, 0.02));
      break;
    case 'dough': g.add(at(flat(ball(0.22, '#fde7c4'), 0.5), 0, 0.08, 0)); break;
    case 'cheese': {
      const w = mesh(geo('wedge', () => new THREE.CylinderGeometry(0.24, 0.24, 0.16, 3, 1)), mat('#facc15', { roughness: 0.5 }));
      g.add(at(w, 0, 0.08, 0));
      for (const [dx, dz] of [[0.04, 0.03], [-0.06, -0.02]]) g.add(at(cyl(0.025, 0.025, 0.162, '#eab308', 8), dx, 0.08, dz));
      break;
    }
    case 'rice':
      g.add(at(flat(ball(0.2, '#f5efe0'), 0.8), 0, 0.16, 0));
      g.add(at(cyl(0.06, 0.1, 0.06, '#d6c7a1', 10), 0, 0.32, 0));
      g.add(at(cyl(0.07, 0.07, 0.02, '#a16207', 10), 0, 0.29, 0));
      break;
    case 'fish': {
      const b = ball(0.17, '#7dd3fc', { roughness: 0.35 }); b.scale.set(1.5, 0.55, 0.7); g.add(at(b, 0, 0.1, 0));
      const tail = mesh(geo('tail', () => new THREE.ConeGeometry(0.1, 0.16, 4)), mat('#38bdf8')); tail.rotation.z = Math.PI / 2; g.add(at(tail, 0.3, 0.1, 0));
      g.add(at(ball(0.025, '#0f172a'), -0.17, 0.13, 0.08));
      break;
    }
    case 'nori': for (let k = 0; k < 3; k++) g.add(at(box(0.36, 0.012, 0.3, k % 2 ? '#14532d' : '#166534'), 0, 0.01 + k * 0.014, 0)); break;
    case 'cucumber': { const c = cyl(0.07, 0.07, 0.42, '#3f6212', 14); c.rotation.z = Math.PI / 2; g.add(at(c, 0, 0.07, 0)); break; }
    case 'mushroom':
      for (const [dx, dz, s2] of [[0, 0, 1], [0.13, 0.06, 0.75]]) {
        g.add(at(cyl(0.04 * s2, 0.05 * s2, 0.12 * s2, '#f5f5f4', 10), dx, 0.06 * s2, dz));
        const c = mesh(capGeo(), mat('#a16207')); c.scale.set(s2, 0.8 * s2, s2); g.add(at(c, dx, 0.11 * s2, dz));
      }
      break;
  }
  return g;
}
// Ingredients tallats (en taula i en plat)
function chopped3D(name, s = 1) {
  const g = new THREE.Group(), def = INGREDIENTS[name];
  if (name === 'lettuce') { for (let i = 0; i < 6; i++) { const l = box(0.14 * s, 0.02, 0.09 * s, i % 2 ? '#4ade80' : '#22c55e'); l.rotation.y = i; g.add(at(l, Math.cos(i * 1.3) * 0.1 * s, 0.015 + i * 0.006, Math.sin(i * 1.3) * 0.08 * s)); } return g; }
  if (name === 'cheese') { for (let i = 0; i < 5; i++) g.add(at(box(0.05 * s, 0.02, 0.16 * s, '#facc15'), (i - 2) * 0.06 * s, 0.02, (i % 2) * 0.03)); return g; }
  if (name === 'fish') { for (let i = 0; i < 3; i++) { g.add(at(box(0.09 * s, 0.05, 0.2 * s, '#fb7185', { roughness: 0.4 }), (i - 1) * 0.1 * s, 0.03, 0)); g.add(at(box(0.012, 0.052, 0.2 * s, '#ffe4e6'), (i - 1) * 0.1 * s + 0.02, 0.031, 0)); } return g; }
  if (name === 'mushroom') { for (let i = 0; i < 4; i++) { const m = mesh(capGeo(), mat('#d6b38a')); m.scale.set(0.5 * s, 0.3, 0.5 * s); g.add(at(m, Math.cos(i * 1.6) * 0.1 * s, 0.01, Math.sin(i * 1.6) * 0.08 * s)); } return g; }
  [[-0.12, -0.06], [0.12, -0.05], [0, 0.11]].forEach(([dx, dz]) => {
    g.add(at(cyl(0.1 * s, 0.1 * s, 0.05, def.color[0], 16), dx * s, 0.025, dz * s));
    g.add(at(cyl(0.055 * s, 0.055 * s, 0.052, def.color[1], 12), dx * s, 0.027, dz * s));
  });
  return g;
}
// El plat es munta segons el que porta: hamburguesa apilada, pizza, maki, nigiri…
function dish3D(items) {
  const g = new THREE.Group(), has = (k) => items.includes(k);
  if (has('dough_cooked')) {
    g.add(at(cyl(0.29, 0.29, 0.05, '#d97706', 28), 0, 0.025, 0));
    g.add(at(cyl(0.25, 0.25, 0.052, '#fcd34d', 28), 0, 0.027, 0));
    if (has('tomato_chopped')) g.add(at(cyl(0.235, 0.235, 0.056, '#dc2626', 28), 0, 0.03, 0));
    if (has('cheese_chopped')) for (let i = 0; i < 7; i++) { const r = i % 2 ? 0.15 : 0.07; g.add(at(cyl(0.06, 0.06, 0.06, '#fef08a', 10), Math.cos(i * 0.9) * r, 0.035, Math.sin(i * 0.9) * r)); }
    if (has('mushroom_chopped')) for (let i = 0; i < 5; i++) { const m = mesh(capGeo(), mat('#a8826a')); m.scale.set(0.35, 0.25, 0.35); g.add(at(m, Math.cos(i * 1.3 + 0.4) * 0.15, 0.06, Math.sin(i * 1.3 + 0.4) * 0.15)); }
    return g;
  }
  if (has('bread')) {
    let y = 0;
    const layer = (m, h) => { g.add(at(m, 0, y + h / 2, 0)); y += h; };
    layer(cyl(0.2, 0.19, 0.06, '#e0a458', 20), 0.06);
    if (has('lettuce_chopped')) layer(cyl(0.23, 0.23, 0.025, '#4ade80', 14), 0.025);
    if (has('meat_cooked')) layer(cyl(0.21, 0.21, 0.07, '#6b2a12', 20), 0.07);
    if (has('cheese_chopped')) { const c = box(0.34, 0.02, 0.34, '#facc15'); c.rotation.y = 0.4; layer(c, 0.02); }
    if (has('tomato_chopped')) layer(cyl(0.17, 0.17, 0.03, '#dc2626', 16), 0.03);
    const top = mesh(dome(), mat('#d08a3a', { roughness: 0.5 })); top.scale.y = 0.65; g.add(at(top, 0, y, 0));
    for (let i = 0; i < 6; i++) g.add(at(ball(0.013, '#fef3c7'), Math.cos(i * 1.1) * 0.1, y + 0.11, Math.sin(i * 1.1) * 0.08));
    return g;
  }
  if (has('nori') && has('rice_cooked')) {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.14;
      g.add(at(cyl(0.065, 0.065, 0.09, '#14532d', 16), x, 0.045, 0));
      g.add(at(cyl(0.052, 0.052, 0.092, '#f8fafc', 16), x, 0.046, 0));
      if (has('cucumber_chopped')) g.add(at(cyl(0.02, 0.02, 0.094, '#65a30d', 8), x, 0.047, 0));
    }
    return g;
  }
  if (has('rice_cooked')) {
    for (const x of [-0.1, 0.1]) {
      g.add(at(box(0.15, 0.07, 0.22, '#f8fafc'), x, 0.035, 0));
      if (has('fish_chopped')) { g.add(at(box(0.17, 0.035, 0.25, '#fb7185', { roughness: 0.35 }), x, 0.085, 0)); g.add(at(box(0.012, 0.037, 0.25, '#ffe4e6'), x + 0.03, 0.086, 0)); }
    }
    return g;
  }
  items.forEach((k, i) => {
    const [n, st] = k.split('_'), n2 = items.length;
    const part = st === 'chopped' ? chopped3D(n, 0.7) : raw3D(n);
    if (st !== 'chopped') part.scale.setScalar(0.7);
    const a = (i / Math.max(1, n2)) * Math.PI * 2;
    g.add(at(part, n2 > 1 ? Math.cos(a) * 0.1 : 0, 0, n2 > 1 ? Math.sin(a) * 0.08 : 0));
  });
  return g;
}
// Ratolí: cos gris, orelles roses, cua i bigotis
function makeMouse() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const grey = '#9ca3af';
  const b = ball(0.16, grey); b.scale.set(0.9, 0.75, 1.35); body.add(at(b, 0, 0.13, 0));
  body.add(at(ball(0.1, grey), 0, 0.17, 0.2));
  for (const sx of [-1, 1]) {
    const e = ball(0.06, '#f9a8d4'); e.scale.z = 0.35; body.add(at(e, sx * 0.07, 0.27, 0.16));
    body.add(at(ball(0.018, '#111827'), sx * 0.04, 0.2, 0.29));
  }
  body.add(at(ball(0.022, '#f472b6'), 0, 0.17, 0.31));
  const tail = mesh(geo('mtail', () => new THREE.TorusGeometry(0.16, 0.012, 6, 16, Math.PI)), mat('#f9a8d4'));
  tail.rotation.y = Math.PI / 2; body.add(at(tail, 0, 0.13, -0.36));
  const carry = new THREE.Group(); body.add(at(carry, 0, 0.3, -0.02));
  g.scale.setScalar(1.25);
  return { g, body, carry, sig: '' };
}
// Flames de foc (s'escalen segons la força del foc)
function makeFire() {
  const g = new THREE.Group();
  const add = (r, h, color, x, z) => {
    const m = new THREE.Mesh(geo(`fl${r},${h}`, () => new THREE.ConeGeometry(r, h, 10)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(x, h / 2, z); g.add(m); return m;
  };
  const parts = [add(0.26, 0.7, '#f97316', 0, 0), add(0.17, 0.5, '#fb923c', 0.18, 0.1), add(0.16, 0.45, '#ef4444', -0.17, -0.08), add(0.12, 0.42, '#fde047', 0, 0.05)];
  return { g, parts };
}

function makeItem(it) {
  const g = new THREE.Group();
  if (it.kind === 'plate') {
    g.add(at(cyl(0.34, 0.27, 0.05, '#ffffff', 28, { roughness: 0.3 }), 0, 0.025, 0));
    g.add(at(cyl(0.25, 0.25, 0.012, '#e2e8f0', 28), 0, 0.055, 0));
    if (it.items.length) g.add(at(dish3D(it.items), 0, 0.06, 0));
    if (plateRecipe(it.items)) { const done = sprite(bubbleTex('✨'), 0.3, false); done.userData.float = true; g.add(at(done, 0, 0.8, 0)); }
    else {
      // Bombolles amb el que porta el plat
      const n = it.items.length;
      it.items.forEach((k, i) => g.add(at(sprite(bubbleTex(keyIcon(k)), 0.26, false), (i - (n - 1) / 2) * 0.27, 0.68, 0)));
    }
    return g;
  }
  if (it.state === 'burnt') {
    const m = ball(0.22, '#1c1917'); m.scale.y = 0.45; g.add(at(m, 0, 0.08, 0));
  } else if (it.state === 'chopped') {
    g.add(chopped3D(it.name));
  } else if (it.state === 'cooked' && it.name === 'meat') {
    g.add(at(cyl(0.22, 0.22, 0.08, '#6b2a12', 20), 0, 0.04, 0));
    for (const d of [-0.08, 0, 0.08]) g.add(at(box(0.28, 0.012, 0.025, '#3b1406'), 0, 0.085, d));
  } else if (it.state === 'cooked' && it.name === 'dough') {
    g.add(at(cyl(0.31, 0.31, 0.06, '#d97706', 24), 0, 0.03, 0));
    g.add(at(cyl(0.24, 0.24, 0.065, '#fbbf24', 24), 0, 0.035, 0));
  } else if (it.state === 'cooked' && it.name === 'rice') {
    g.add(at(cyl(0.2, 0.14, 0.12, '#1e3a8a', 20), 0, 0.06, 0));
    const m = ball(0.18, '#f8fafc'); m.scale.y = 0.5; g.add(at(m, 0, 0.12, 0));
  } else {
    g.add(raw3D(it.name));
  }
  return g;
}
const itemSig = (it) => (it ? `${it.kind}|${it.name || ''}|${it.state || ''}|${(it.items || []).join(',')}` : '');

// ---------- xefs ----------
// ---------- personatges ----------
// Cap d'animal modelat en 3D: ulls amb brillantor, morro, nas, orelles i galtes
function animalHead(kind, fur) {
  const g = new THREE.Group(), dark = '#1c1917';
  g.add(mesh(geo('head', () => new THREE.SphereGeometry(0.22, 24, 16)), mat(fur)));
  const eyes = new THREE.Group(); g.add(at(eyes, 0, 0.04, 0));
  const eye = (x, y, z, r = 0.045) => {
    eyes.add(at(ball(r, '#ffffff', { roughness: 0.3 }), x, y, z));
    eyes.add(at(ball(+(r * 0.62).toFixed(4), dark, { roughness: 0.15 }), x, y, z + r * 0.55));
    eyes.add(at(ball(+(r * 0.22).toFixed(4), '#ffffff', { emissive: '#ffffff' }), x - r * 0.25, y + r * 0.3, z + r * 0.98));
  };
  const add = (o, x, y, z) => { g.add(at(o, x, y, z)); return o; };
  const squash = (o, sx, sy, sz) => { o.scale.set(sx, sy, sz); return o; };
  const cone = (r, h, col) => mesh(geo(`cone${r},${h}`, () => new THREE.ConeGeometry(r, h, 14)), mat(col));
  const muzzle = (col, sx = 1.25, sy = 0.85, sz = 0.8) => add(squash(ball(0.085, col), sx, sy, sz), 0, -0.05, 0.17);
  const nose = (col = dark, y = -0.025, z = 0.245, r = 0.028) => add(squash(ball(r, col, { roughness: 0.3 }), 1.3, 0.9, 1), 0, y, z);
  const smile = (y = -0.09, z = 0.215, big = false) => {
    const m = mesh(geo(big ? 'smileW' : 'smile', () => new THREE.TorusGeometry(big ? 0.075 : 0.03, 0.009, 6, 16, Math.PI)), mat(dark));
    m.rotation.z = Math.PI; return add(m, 0, y, z);
  };
  const cheeks = (y = -0.05, z = 0.165) => { for (const sx of [-1, 1]) add(squash(ball(0.035, '#fb7185'), 1, 0.6, 0.4), sx * 0.135, y, z); };
  const roundEars = (col, inner) => { for (const sx of [-1, 1]) { add(ball(0.075, col), sx * 0.15, 0.17, 0); if (inner) add(squash(ball(0.045, inner), 1, 1, 0.5), sx * 0.15, 0.17, 0.04); } };
  const pointEars = (r, h, col, inner, tip) => {
    for (const sx of [-1, 1]) {
      const e = cone(r, h, col); e.rotation.z = -sx * 0.28; add(e, sx * 0.13, 0.2, 0);
      if (inner) { const i = cone(r * 0.55, h * 0.6, inner); i.rotation.z = -sx * 0.28; add(i, sx * 0.127, 0.19, r * 0.45); }
      if (tip) { const t = cone(r * 0.42, h * 0.38, tip); t.rotation.z = -sx * 0.28; add(t, sx * 0.165, 0.27, 0); }
    }
  };
  switch (kind) {
    case 'bear': roundEars(fur, '#e8c39e'); muzzle('#e8c39e'); nose(); smile(); cheeks(); eye(-0.075, 0, 0.18); eye(0.075, 0, 0.18); break;
    case 'cat':
      pointEars(0.075, 0.15, fur, '#f9a8d4'); muzzle('#fff7ed', 1.3, 0.75, 0.7); nose('#f472b6', -0.03, 0.235, 0.02); smile(-0.085, 0.21); cheeks();
      for (const sx of [-1, 1]) for (const dy of [-0.02, 0.01]) { const w = box(0.13, 0.006, 0.006, '#57534e'); w.rotation.z = sx * dy * 8; add(w, sx * 0.15, -0.045 + dy, 0.19); }
      eye(-0.075, 0, 0.18); eye(0.075, 0, 0.18); break;
    case 'frog':
      for (const sx of [-1, 1]) add(ball(0.085, fur), sx * 0.09, 0.11, 0.09);
      eyes.position.y = 0.11; eye(-0.09, 0, 0.14, 0.07); eye(0.09, 0, 0.14, 0.07);
      smile(-0.05, 0.19, true); cheeks(-0.02, 0.18); break;
    case 'fox': {
      pointEars(0.085, 0.19, fur, '#fff7ed', dark);
      for (const sx of [-1, 1]) add(squash(ball(0.09, '#fff7ed'), 1, 0.8, 0.8), sx * 0.07, -0.07, 0.13);
      const sn = cone(0.085, 0.2, '#fff7ed'); sn.rotation.x = Math.PI / 2; add(sn, 0, -0.06, 0.25);
      nose(dark, -0.06, 0.35, 0.025); eye(-0.08, 0.01, 0.175); eye(0.08, 0.01, 0.175); break;
    }
    case 'panda':
      roundEars(dark); for (const sx of [-1, 1]) { const pch = squash(ball(0.06, dark), 0.8, 1.1, 0.5); pch.rotation.z = sx * 0.5; add(pch, sx * 0.078, 0.03, 0.17); }
      muzzle('#ffffff'); nose(); smile(); cheeks(); eye(-0.078, 0, 0.19, 0.04); eye(0.078, 0, 0.19, 0.04); break;
    case 'penguin': {
      add(squash(ball(0.17, '#f8fafc'), 1.15, 0.95, 0.7), 0, -0.03, 0.085);
      const bk = cone(0.05, 0.12, '#f59e0b'); bk.rotation.x = Math.PI / 2; add(bk, 0, -0.05, 0.26);
      cheeks(-0.06, 0.18); eye(-0.075, 0, 0.18); eye(0.075, 0, 0.18); break;
    }
    case 'rabbit':
      for (const sx of [-1, 1]) {
        const e = mesh(geo('rabear', () => new THREE.CapsuleGeometry(0.045, 0.2, 4, 10)), mat(fur)); e.rotation.z = -sx * 0.15; add(e, sx * 0.075, 0.3, 0);
        const i = squash(mesh(geo('rabear', () => new THREE.CapsuleGeometry(0.045, 0.2, 4, 10)), mat('#f9a8d4')), 0.55, 0.85, 0.4); i.rotation.z = -sx * 0.15; add(i, sx * 0.075, 0.3, 0.03);
      }
      muzzle('#ffffff', 1.2, 0.8, 0.7); nose('#f472b6', -0.03, 0.235, 0.02); smile(-0.085, 0.21);
      for (const sx of [-1, 1]) add(box(0.028, 0.035, 0.01, '#ffffff'), sx * 0.016, -0.115, 0.2);
      cheeks(); eye(-0.075, 0, 0.18); eye(0.075, 0, 0.18); break;
    case 'pig': {
      for (const sx of [-1, 1]) { const e = cone(0.06, 0.11, '#f472b6'); e.rotation.z = -sx * 0.6; e.rotation.x = 0.4; add(e, sx * 0.14, 0.18, 0.03); }
      const sn = cyl(0.07, 0.075, 0.07, '#f472b6', 20); sn.rotation.x = Math.PI / 2; add(sn, 0, -0.04, 0.21);
      for (const sx of [-1, 1]) add(ball(0.014, '#9d174d'), sx * 0.025, -0.04, 0.247);
      smile(-0.11, 0.19); cheeks(-0.06, 0.17); eye(-0.08, 0.01, 0.18); eye(0.08, 0.01, 0.18); break;
    }
  }
  return { g, eyes };
}

function makeChef(info, isMe) {
  const look = cleanLook(info.look);
  const an = CHEFS[info.chef];
  const ch = { ...an, color: chefColor({ chef: info.chef, look }) };
  const apronCol = LOOK.aprons[look.a];
  const root = new THREE.Group();
  // Anell de color de cada jugador
  const ring = new THREE.Mesh(geo('ring', () => new THREE.RingGeometry(0.34, 0.46, 40)), new THREE.MeshBasicMaterial({ color: ch.color, transparent: true, opacity: 0.95 }));
  ring.rotation.x = -Math.PI / 2; root.add(at(ring, 0, 0.015, 0));
  if (isMe) {
    const outer = new THREE.Mesh(geo('ring2', () => new THREE.RingGeometry(0.46, 0.5, 40)), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    outer.rotation.x = -Math.PI / 2; root.add(at(outer, 0, 0.016, 0));
  }
  const body = new THREE.Group(); root.add(body);       // tot el xef gira cap on mira
  const torso = mesh(geo('torso', () => new THREE.CapsuleGeometry(0.2, 0.22, 6, 16)), mat(ch.color)); body.add(at(torso, 0, 0.36, 0));
  const apron = mesh(geo('apron', () => new THREE.CylinderGeometry(0.215, 0.235, 0.3, 20, 1, true, -Math.PI / 2.2, Math.PI / 1.1)), mat(apronCol, { side: THREE.DoubleSide }));
  body.add(at(apron, 0, 0.3, 0));
  body.add(at(box(0.1, 0.06, 0.012, apronCol === '#ffffff' ? '#e7e5e4' : apronCol), 0, 0.25, 0.235)); // butxaca
  for (const y of [0.47, 0.53]) body.add(at(ball(0.017, '#f8fafc'), 0, y, 0.205));                   // botons
  const armL = ball(0.085, ch.color), armR = ball(0.085, ch.color);
  for (const a of [armL, armR]) a.add(at(ball(0.052, an.fur), 0, -0.045, 0.05));                    // mans
  body.add(at(armL, -0.23, 0.42, 0.12)); body.add(at(armR, 0.23, 0.42, 0.12));
  const shoe = () => { const f = ball(0.075, '#3f2a1d'); f.scale.set(1, 0.6, 1.35); return f; };
  const footL = at(shoe(), -0.1, 0.05, 0.03), footR = at(shoe(), 0.1, 0.05, 0.03); body.add(footL, footR);
  const top = new THREE.Group(); body.add(top);
  const head = animalHead(an.kind, an.fur); top.add(at(head.g, 0, 0.78, 0));
  addHat(top, look.h, ch.color);
  addExtra(top, body, look.x, ch.color);
  // Nom
  root.add(at(sprite(labelTex(info.name, isMe ? '#16a34a' : ch.color), 0.85), 0, 1.38, 0));
  const hand = new THREE.Group(); body.add(at(hand, 0, 0.5, 0.36));  // on porta les coses
  const knife = sprite(emojiTex('🔪'), 0.34); knife.visible = false; root.add(knife);
  root.scale.setScalar(1.15);
  return { root, body, top, hand, knife, armL, armR, footL, footR, eyes: head.eyes, blink: Math.random() * 4000, held: null, sig: '', last: null };
}
// Animació comuna: parpelleig i passes
function animateChef(c, now, walking) {
  c.eyes.scale.y = (now + c.blink) % 3700 < 120 ? 0.12 : 1;
  const st = walking ? Math.sin(now / 75) : 0;
  c.footL.position.z = 0.03 + st * 0.08; c.footR.position.z = 0.03 - st * 0.08;
  c.footL.position.y = 0.05 + Math.max(0, st) * 0.05; c.footR.position.y = 0.05 + Math.max(0, -st) * 0.05;
  c.top.rotation.x = walking ? 0.06 : Math.sin(now / 700 + c.blink) * 0.03;
}

// Barrets i complements del xef (personalització)
function addHat(root, h, color) {
  if (h === 0) { // barret de xef
    root.add(at(cyl(0.15, 0.14, 0.18, '#ffffff', 18), 0, 1.02, 0));
    const puff = ball(0.2, '#ffffff'); puff.scale.y = 0.75; root.add(at(puff, 0, 1.15, 0));
    for (const [dx, dz] of [[-0.1, 0], [0.1, 0], [0, 0.08]]) root.add(at(ball(0.11, '#ffffff'), dx, 1.18, dz));
  } else if (h === 1) { // gorra
    const capCol = color === '#f1f5f9' ? '#ef4444' : '#f8fafc';
    const top = mesh(geo('hatdome', () => new THREE.SphereGeometry(0.205, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)), mat(capCol));
    root.add(at(top, 0, 0.9, 0));
    const brim = cyl(0.13, 0.13, 0.025, capCol, 20); brim.scale.z = 1.2; root.add(at(brim, 0, 0.91, 0.2));
    root.add(at(ball(0.03, color), 0, 1.1, 0));
  } else if (h === 2) { // corona
    const gold = mat('#facc15', { metalness: 0.6, roughness: 0.3 });
    root.add(at(mesh(geo('crown', () => new THREE.CylinderGeometry(0.17, 0.16, 0.12, 20, 1, true)), gold), 0, 1.01, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, sp = mesh(geo('spike', () => new THREE.ConeGeometry(0.045, 0.1, 6)), gold);
      root.add(at(sp, Math.sin(a) * 0.15, 1.11, Math.cos(a) * 0.15));
    }
    root.add(at(ball(0.035, '#ef4444', { emissive: '#7f1d1d' }), 0, 1.02, 0.17));
  } else if (h === 3) { // barret de copa
    root.add(at(cyl(0.25, 0.25, 0.025, '#1f2937', 24), 0, 0.97, 0));
    root.add(at(cyl(0.14, 0.15, 0.28, '#1f2937', 20), 0, 1.11, 0));
    root.add(at(cyl(0.152, 0.152, 0.05, '#dc2626', 20), 0, 1.01, 0));
  }
}
function addExtra(top, body, x, color) {
  if (x === 1) { // ulleres de sol en 3D
    const frame = mat('#111827', { roughness: 0.2, metalness: 0.3 });
    for (const sx of [-1, 1]) { const l = mesh(geo('lens', () => new THREE.CylinderGeometry(0.055, 0.055, 0.02, 20)), frame); l.rotation.x = Math.PI / 2; top.add(at(l, sx * 0.076, 0.82, 0.22)); }
    top.add(at(box(0.05, 0.014, 0.014, frame), 0, 0.83, 0.225));
  } else if (x === 2) { // bigoti
    for (const sx of [-1, 1]) {
      const m = ball(0.05, '#3f2a1d'); m.scale.set(1.5, 0.55, 0.7); m.rotation.z = sx * 0.35; top.add(at(m, sx * 0.055, 0.715, 0.235));
    }
  } else if (x === 3) { // corbatí
    const red = color === '#ef4444' ? '#facc15' : '#ef4444';
    for (const sx of [-1, 1]) {
      const c = mesh(geo('bow', () => new THREE.ConeGeometry(0.06, 0.1, 4)), mat(red)); c.rotation.z = sx * Math.PI / 2; body.add(at(c, sx * 0.05, 0.57, 0.19));
    }
    body.add(at(ball(0.03, red), 0, 0.57, 0.21));
  } else if (x === 4) { // bufanda
    const sc = color === '#3b82f6' ? '#facc15' : '#2563eb';
    const ring = mesh(geo('scarf', () => new THREE.TorusGeometry(0.16, 0.05, 8, 20)), mat(sc)); ring.rotation.x = Math.PI / 2;
    body.add(at(ring, 0, 0.58, 0));
    body.add(at(box(0.08, 0.2, 0.04, sc), 0.08, 0.46, 0.19));
  }
}

// Vista prèvia del xef per a l'editor de personatge (es crea en obrir-lo i es destrueix en tancar-lo)
function createChefPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff7ed', '#7c5a3a', 1.8));
  const sun = new THREE.DirectionalLight('#ffffff', 2); sun.position.set(2, 4, 5); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 3.1, 3.1); camera.lookAt(0, 0.68, 0);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.75, 40), new THREE.MeshStandardMaterial({ color: '#e7d3b6' }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  let chef = null, raf = 0;
  function set(info) { if (chef) scene.remove(chef.root); chef = makeChef(info, false); scene.add(chef.root); }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const w = canvas.clientWidth, h = canvas.clientHeight, pr = renderer.getPixelRatio();
    if (w && h && (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr))) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    if (chef) { chef.body.rotation.y = Math.sin(now / 900) * 0.6; chef.root.position.y = Math.abs(Math.sin(now / 300)) * 0.04; animateChef(chef, now, false); }
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);
  return { set, dispose() { cancelAnimationFrame(raf); renderer.dispose(); renderer.forceContextLoss(); } };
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
  const LITE = matchMedia('(pointer: coarse)').matches; // mòbil: menys càrrega per a la GPU
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LITE || devicePixelRatio < 2, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(LITE ? 1.5 : 2, devicePixelRatio || 1));
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); console.warn('WebGL context lost'); });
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
  sun.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048);
  sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const bgDay = new THREE.Color(), bgNight = new THREE.Color('#0b1020');

  let level = -1, world = null, mapW = 1, mapH = 1, water = null;
  let stoveRings = [], ovenWindows = [];
  const items = new Map();       // clau "x,y" → { obj, sig }
  const bars = new Map();
  const chefs = new Map();       // id → xef 3D
  const mice = new Map(), fires = new Map();
  let darkK = 0;
  const fireLight = new THREE.PointLight('#ff8a3d', 0, 6, 1.5); fireLight.visible = false;
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), new THREE.MeshBasicMaterial({ map: frameTex(), transparent: true, depthWrite: false }));
  frame.rotation.x = -Math.PI / 2; frame.visible = false; frame.renderOrder = 5; scene.add(frame);

  // ---------- partícules: vapor, fum, trossets, espurnes i punts ----------
  const softTex = canvasTex('soft', (g2, w) => { const gr = g2.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, w, w); }, 64, 64);
  const starTex = canvasTex('star', (g2, w) => { g2.fillStyle = '#fff'; g2.translate(w / 2, w / 2); g2.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? w * 0.18 : w * 0.46, a = (i / 10) * Math.PI * 2 - Math.PI / 2; g2.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g2.fill(); }, 64, 64);
  const parts = [];
  function emit(x, y, z, o) {
    if (parts.length > 260) return;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: o.tex || softTex, color: o.color || '#ffffff', transparent: true, depthWrite: false, opacity: o.alpha ?? 0.8 }));
    sp.position.set(x, y, z); sp.scale.setScalar(o.size || 0.2);
    sp.userData = { vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g || 0, life: o.life || 1, t: 0, grow: o.grow || 0, a0: o.alpha ?? 0.8, size: o.size || 0.2 };
    scene.add(sp); parts.push(sp);
  }
  function stepParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const sp = parts[i], u = sp.userData;
      u.t += dt;
      if (u.t >= u.life) { scene.remove(sp); sp.material.dispose(); parts.splice(i, 1); continue; }
      u.vy -= u.g * dt;
      sp.position.x += u.vx * dt; sp.position.y += u.vy * dt; sp.position.z += u.vz * dt;
      const k = u.t / u.life;
      sp.material.opacity = u.a0 * (1 - k);
      const sc = u.size * (1 + u.grow * k); if (u.text) sp.scale.set(sc, sc * 0.375, 1); else sp.scale.setScalar(sc);
    }
  }
  // Text flotant (+punts) que puja i s'esvaeix
  function floatText(x, z, text, color) {
    const tex = canvasTex('ft:' + text + color, (g2, w, h) => {
      g2.font = 'bold 64px system-ui, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.lineWidth = 12; g2.strokeStyle = 'rgba(0,0,0,.55)'; g2.strokeText(text, w / 2, h / 2); g2.fillStyle = color; g2.fillText(text, w / 2, h / 2);
    }, 256, 96);
    emit(x, H + 0.9, z, { tex, size: 1.1, vy: 0.9, life: 1.6, alpha: 1, grow: 0.2 });
    // el sprite del text no ha de ser quadrat
    const sp = parts[parts.length - 1]; if (sp) { sp.userData.size = 1.1; sp.scale.set(1.1, 0.41, 1); sp.userData.text = true; }
  }
  function burst(kind, x, z, text) {
    if (kind === 'served') {
      for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 1.6; emit(x, H + 0.4, z, { tex: starTex, color: ['#fde047', '#facc15', '#ffffff', '#4ade80'][i % 4], size: 0.16 + Math.random() * 0.1, vx: Math.cos(a) * v, vz: Math.sin(a) * v * 0.6, vy: 2 + Math.random() * 1.5, g: 6, life: 0.9 + Math.random() * 0.4, alpha: 1 }); }
      if (text) floatText(x, z, text, '#fde047');
    } else if (kind === 'fail') {
      floatText(x, z, text || '−10', '#f87171');
    }
  }
  let lastEmit = 0;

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
    // Complicacions: neteja i prepara els llums (es creen ara per no aturar el joc més tard)
    for (const m of mice.values()) scene.remove(m.g); mice.clear();
    for (const f of fires.values()) scene.remove(f.g); fires.clear();
    darkK = 0; hemi.intensity = 1.5; sun.intensity = 2.6;
    const hzs = LEVELS[li].hazards || [];
    fireLight.visible = hzs.includes('fire'); fireLight.intensity = 0;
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
      if ('<>^v'.includes(ch)) {      // cinta transportadora
        world.add(at(box(0.96, H - 0.1, 0.96, '#475569', { metalness: 0.5, roughness: 0.4 }), cx, (H - 0.1) / 2, cz));
        const belt = mesh(geo('belt', () => new THREE.BoxGeometry(1.0, 0.06, 0.8)), mat('#1f2937', { map: beltTex(), roughness: 0.7 }));
        belt.rotation.y = { '>': 0, '<': Math.PI, '^': Math.PI / 2, 'v': -Math.PI / 2 }[ch];
        world.add(at(belt, cx, H - 0.06, cz));
        for (const s of [-1, 1]) { const rail = box(1.0, 0.1, 0.06, '#94a3b8', { metalness: 0.7, roughness: 0.3 }); rail.rotation.y = belt.rotation.y; world.add(at(rail, cx + (ch === '^' || ch === 'v' ? s * 0.43 : 0), H - 0.02, cz + (ch === '>' || ch === '<' ? s * 0.43 : 0))); }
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
        for (let k = 0; k < 3; k++) { const r = raw3D(CRATES[ch]); r.scale.setScalar(0.62); r.rotation.y = k * 2.1; world.add(at(r, cx - 0.17 + k * 0.17, H + 0.25, cz + (k === 1 ? -0.12 : 0.08))); }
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
    bgDay.copy(scene.background); scene.add(fireLight);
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
    const dt = Math.min(0.05, (now - (render.last || now)) / 1000); render.last = now;
    stepParts(dt);
    beltTex().offset.x = -(now / 1000) * 0.9;
    // Apagades: els llums baixen (i parpellegen abans)
    const hz = state.hz;
    darkK += ((hz?.dark ? 1 : 0) - darkK) * Math.min(1, dt * 3);
    const lightK = Math.min(1, darkK + (hz?.warn && Math.random() < 0.3 ? 0.7 : 0));
    hemi.intensity = 1.5 * (1 - 0.94 * lightK); sun.intensity = 2.6 * (1 - 0.97 * lightK);
    scene.background.copy(bgDay).lerp(bgNight, lightK);
    // Foc
    const fireNow = new Map(hz?.fire || []);
    for (const [k, f] of fires) if (!fireNow.has(k)) { scene.remove(f.g); fires.delete(k); }
    let fl = null;
    for (const [k, hp] of fireNow) {
      let f = fires.get(k);
      if (!f) { const [x, y] = k.split(',').map(Number); f = makeFire(); f.g.position.set(x + 0.5, H, y + 0.5); scene.add(f.g); fires.set(k, f); }
      f.parts.forEach((m, i) => { const s = (0.45 + hp * 0.75) * (0.85 + Math.sin(now / (70 + i * 23) + i) * 0.15); m.scale.set(s, s * (1 + Math.sin(now / 90 + i * 2) * 0.12), s); });
      fl = f;
    }
    if (fireLight.visible) { fireLight.intensity = fl ? 4 + Math.random() * 1.5 : 0; if (fl) fireLight.position.set(fl.g.position.x, H + 0.8, fl.g.position.z); }
    // Ratolins
    const miceNow = new Map((hz?.mice || []).map((m) => [m.id, m]));
    for (const [id, m] of mice) if (!miceNow.has(id)) { scene.remove(m.g); mice.delete(id); }
    for (const [id, s] of miceNow) {
      let m = mice.get(id);
      if (!m) { m = makeMouse(); m.g.position.set(s.x, 0, s.y); scene.add(m.g); mice.set(id, m); }
      const tx = Math.floor(s.x), ty = Math.floor(s.y), onTop = map[ty]?.[tx] && map[ty][tx] !== '.';
      const px = m.g.position.x, pz = m.g.position.z;
      m.g.position.x += (s.x - px) * Math.min(1, dt * 14); m.g.position.z += (s.y - pz) * Math.min(1, dt * 14);
      m.g.position.y += ((onTop ? H : 0) - m.g.position.y) * Math.min(1, dt * 12);
      if (Math.hypot(s.x - px, s.y - pz) > 0.01) m.body.rotation.y = Math.atan2(s.x - px, s.y - pz);
      m.body.position.y = Math.abs(Math.sin(now / 55)) * 0.04;
      const sig = s.carry ? itemSig(s.carry) : '';
      if (sig !== m.sig) { m.carry.clear(); if (s.carry) { const o = makeItem(s.carry); o.scale.setScalar(0.55); m.carry.add(o); } m.sig = sig; }
    }
    if (now - lastEmit > 90) {
      lastEmit = now;
      for (const [key, it] of objects) {
        if (it.kind !== 'ing') continue;
        const [x, y] = key.split(',').map(Number), ch = map[y][x];
        if (it.state === 'burnt') emit(x + 0.5 + (Math.random() - 0.5) * 0.2, H + 0.2, y + 0.5, { color: '#3f3f46', size: 0.25, vy: 0.7, vx: (Math.random() - 0.5) * 0.2, life: 1.6, alpha: 0.7, grow: 2 });
        else if ((ch === 'S' || ch === 'O') && Math.random() < 0.6) emit(x + 0.5 + (Math.random() - 0.5) * 0.25, H + (ch === 'O' ? 0.1 : 0.2), y + 0.5 + (ch === 'O' ? 0.45 : 0), { color: '#ffffff', size: 0.16, vy: 0.55, vx: (Math.random() - 0.5) * 0.15, life: 1.3, alpha: 0.55, grow: 1.6 });
      }
      for (const k of fires.keys()) {
        const [x, y] = k.split(',').map(Number);
        emit(x + 0.5 + (Math.random() - 0.5) * 0.4, H + 0.3, y + 0.5 + (Math.random() - 0.5) * 0.4, { color: Math.random() < 0.5 ? '#fb923c' : '#fde047', size: 0.08, vy: 1.4 + Math.random(), vx: (Math.random() - 0.5) * 0.4, life: 0.7, alpha: 1 });
        emit(x + 0.5, H + 0.8, y + 0.5, { color: '#3f3f46', size: 0.3, vy: 0.8, vx: (Math.random() - 0.5) * 0.2, life: 1.8, alpha: 0.5, grow: 2 });
      }
      for (const p of state.players) if (p.chopping) {
        const pos = p.id === me && local ? local : p;
        const [tx, ty] = targetTile(pos.x, pos.y, pos.fx, pos.fy), o = objects.get(`${tx},${ty}`);
        const col = o && INGREDIENTS[o.name]?.color ? INGREDIENTS[o.name].color[Math.random() < 0.5 ? 0 : 1] : '#ffffff';
        for (let i = 0; i < 2; i++) emit(tx + 0.5, H + 0.15, ty + 0.5, { color: col, size: 0.07, vx: (Math.random() - 0.5) * 1.4, vz: (Math.random() - 0.5) * 1, vy: 1.4 + Math.random(), g: 7, life: 0.5, alpha: 1 });
      }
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
      const key = `${info.chef}|${info.name}|${JSON.stringify(info.look)}`;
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
      const jt = c.jumpT ? (now - c.jumpT) / 450 : 1;
      c.root.position.set(pos.x, (walking ? Math.abs(Math.sin(now / 75)) * 0.06 : 0) + (jt < 1 ? Math.sin(Math.PI * jt) * 0.35 : 0), pos.y);
      animateChef(c, now, walking);
      if (darkK > 0.02 || c.lamp) { if (!c.lamp) { c.lamp = new THREE.PointLight('#ffd58a', 0, 4.5, 1.4); c.root.add(at(c.lamp, 0, 1.5, 0.2)); } c.lamp.intensity = darkK * 7; }
      if (c.emo) {
        const k = (now - c.emoT) / 2200;
        if (k >= 1) { c.root.remove(c.emo); c.emo.material.dispose(); c.emo = null; }
        else { const sc = Math.min(1, k * 7) * 0.85; c.emo.scale.set(sc, sc, 1); c.emo.position.y = 1.62 + Math.min(1, k * 3) * 0.12; c.emo.material.opacity = k > 0.8 ? (1 - k) / 0.2 : 1; }
      }
      c.body.rotation.z = walking ? Math.sin(now / 75) * 0.06 : 0;
      const swing = walking ? Math.sin(now / 75) * 0.07 : 0;
      c.armL.position.z = 0.12 + swing; c.armR.position.z = 0.12 - swing;
      c.armR.position.y = p.chopping ? 0.45 + Math.abs(Math.sin(now / 70)) * 0.12 : p.holding ? 0.5 : 0.42;
      c.armL.position.y = p.holding ? 0.5 : 0.42;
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

  // Emoticona sobre el cap d'un xef (i un saltet d'alegria)
  function emote(id, e, jump = true) {
    const c = chefs.get(id); if (!c) return;
    if (c.emo) { c.root.remove(c.emo); c.emo.material.dispose(); }
    c.emo = sprite(bubbleTex(e), 0.85); c.emo.material.depthTest = false; c.emo.renderOrder = 20;
    c.root.add(at(c.emo, 0, 1.62, 0)); c.emoT = performance.now();
    if (jump) c.jumpT = performance.now();
  }
  return { render, resize, build, burst, emote };
}

// Peces reutilitzades pel mapa de nivells 3D
export { createChefPreview, THREE, tree, bush, lantern, lilyPad, bunting, makeChef, mat, mesh, geo, box, cyl, ball, at, sprite, emojiTex, bubbleTex, grassTex, waterTex, roofTex, brickTex, woodTex, stoneTex };

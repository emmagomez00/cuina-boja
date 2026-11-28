// Cuina Boja — mapa de nivells en 3D: una illa amb un camí i una caseta per a cada cuina
import { sprite, bubbleTex, THREE, tree, bush, lantern, lilyPad, bunting, makeChef, mat, mesh, box, cyl, ball, at, waterTex, grassTex, roofTex, brickTex, woodTex, stoneTex } from './view3d.js';

const { LEVELS, HAZARDS } = window.SHARED;
// Posició de cada nivell a l'illa (x, z): Món 1 a davant (d'esquerra a dreta) i Món 2 al fons (de dreta a esquerra)
const NODES = [[-7.6, 2.3], [-2.6, 2.7], [2.6, 2.3], [7.6, 2.6], [7.9, -2.4], [2.7, -2.8], [-2.6, -2.4], [-7.8, -2.8]];

let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// ---------- casetes de cada cuina ----------
function cantina(locked) {
  const g = new THREE.Group(), c = (x) => (locked ? '#8b8f97' : x);
  g.add(at(box(1.5, 1, 1.2, mat(c('#d9a66b'), { map: woodTex() })), 0, 0.5, 0));
  const roof = mesh(new THREE.ConeGeometry(1.25, 0.8, 4), mat(c('#dc2626')));
  roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 0.95); g.add(at(roof, 0, 1.4, 0));
  g.add(at(box(0.4, 0.6, 0.05, c('#7c4a24')), 0, 0.3, 0.61));
  g.add(at(box(0.36, 0.3, 0.05, c('#fde68a'), { emissive: locked ? '#000' : '#f59e0b', emissiveIntensity: 0.6 }), -0.48, 0.6, 0.61));
  g.add(at(box(0.36, 0.3, 0.05, c('#fde68a'), { emissive: locked ? '#000' : '#f59e0b', emissiveIntensity: 0.6 }), 0.48, 0.6, 0.61));
  // tendal de ratlles
  for (let i = 0; i < 6; i++) g.add(at(box(0.26, 0.04, 0.35, i % 2 ? c('#fff') : c('#ef4444')), -0.65 + i * 0.26, 0.98, 0.75));
  return g;
}
function pizzeria(locked) {
  const g = new THREE.Group(), c = (x) => (locked ? '#8b8f97' : x);
  g.add(at(box(1.5, 1.05, 1.2, mat(c('#c26a45'), { map: brickTex() })), 0, 0.52, 0));
  const roof = mesh(new THREE.CylinderGeometry(0.01, 1.1, 0.7, 4, 1), mat(c('#ea580c'), { map: roofTex() }));
  roof.rotation.y = Math.PI / 4; roof.scale.set(1.2, 1, 0.95); g.add(at(roof, 0, 1.4, 0));
  g.add(at(cyl(0.12, 0.14, 0.7, c('#57534e'), 10), 0.45, 1.6, -0.2));
  // forn rodó a la façana
  const oven = mesh(new THREE.SphereGeometry(0.35, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(c('#9a3412')));
  g.add(at(oven, 0, 0, 0.75));
  g.add(at(mesh(new THREE.CircleGeometry(0.17, 16, 0, Math.PI), mat(c('#1c1917'), { emissive: locked ? '#000' : '#f97316', emissiveIntensity: 1.2 })), 0, 0.01, 1.08));
  g.add(at(box(0.36, 0.3, 0.05, c('#fde68a'), { emissive: locked ? '#000' : '#f59e0b', emissiveIntensity: 0.6 }), -0.45, 0.65, 0.61));
  return g;
}
function sushiBar(locked) {
  const g = new THREE.Group(), c = (x) => (locked ? '#8b8f97' : x);
  g.add(at(box(1.3, 0.85, 1.05, c('#fef3c7')), 0, 0.45, 0));
  for (const x of [-0.6, 0.6]) for (const z of [-0.48, 0.48]) g.add(at(box(0.1, 0.9, 0.1, c('#7f1d1d')), x, 0.45, z));
  // teulada de dos pisos
  const r1 = mesh(new THREE.CylinderGeometry(0.7, 1.15, 0.35, 4), mat(c('#1f2937'))); r1.rotation.y = Math.PI / 4; r1.scale.set(1.25, 1, 1); g.add(at(r1, 0, 1.05, 0));
  const r2 = mesh(new THREE.CylinderGeometry(0.2, 0.7, 0.45, 4), mat(c('#1f2937'))); r2.rotation.y = Math.PI / 4; r2.scale.set(1.25, 1, 1); g.add(at(r2, 0, 1.45, 0));
  g.add(at(box(0.6, 0.3, 0.05, c('#b91c1c')), 0, 0.62, 0.53));
  for (const x of [-0.45, 0.45]) g.add(at(ball(0.11, c('#ef4444'), { emissive: locked ? '#000' : '#ef4444', emissiveIntensity: 0.5 }), x, 0.85, 0.62));
  return g;
}
function festival(locked) {
  const g = new THREE.Group(), c = (x) => (locked ? '#8b8f97' : x);
  const tent = mesh(new THREE.ConeGeometry(1.05, 1.5, 12, 1, true), [mat(c('#ef4444'), { side: THREE.DoubleSide })]);
  // ratlles: segments alterns de colors
  const geom = new THREE.ConeGeometry(1.05, 1.5, 12, 1);
  geom.clearGroups(); const idx = geom.index.count / 12;
  for (let i = 0; i < 12; i++) geom.addGroup(i * idx, idx, i % 2);
  tent.geometry = geom; tent.material = [mat(c('#ef4444')), mat(c('#fef3c7'))];
  g.add(at(tent, 0, 0.95, 0));
  g.add(at(cyl(1.05, 1.05, 0.25, c('#facc15'), 12), 0, 0.12, 0));
  g.add(at(cyl(0.02, 0.02, 0.5, '#57534e', 6), 0, 1.9, 0));
  g.add(at(box(0.3, 0.18, 0.02, c('#3b82f6')), 0.16, 2.05, 0));
  g.add(at(box(0.5, 0.6, 0.05, c('#7c2d12')), 0, 0.3, 1.0));
  return g;
}
const BUILDERS = [cantina, pizzeria, sushiBar, festival];
// Volcà decoratiu al fons de l'illa (Món 2)
function volcano(x, z) {
  const g = new THREE.Group();
  const cone = mesh(new THREE.CylinderGeometry(0.7, 2.6, 2.6, 18, 1), mat('#57534e', { roughness: 1 })); g.add(at(cone, 0, 1.3, 0));
  const lava = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 18), mat('#f97316', { emissive: '#ea580c', emissiveIntensity: 1.6 }), false); g.add(at(lava, 0, 2.6, 0));
  for (let i = 0; i < 5; i++) { const r = mesh(new THREE.BoxGeometry(0.18, 1.2, 0.05), mat('#ea580c', { emissive: '#c2410c', emissiveIntensity: 1.2 }), false); r.rotation.y = i * 1.25; r.rotation.z = 0.35; g.add(at(r, Math.sin(i * 1.25) * 1.1, 1.7, Math.cos(i * 1.25) * 1.1)); }
  const smoke = [0, 1, 2, 3].map((i) => { const b = ball(0.35 + i * 0.08, mat('#78716c', { transparent: true, opacity: 0.75 })); g.add(b); return b; });
  return { g: at(g, x, -0.1, z), smoke };
}

function boat(x, z) {
  const g = new THREE.Group();
  const hull = box(0.9, 0.22, 0.4, '#92400e'); g.add(at(hull, 0, 0.05, 0));
  g.add(at(cyl(0.02, 0.02, 0.8, '#57534e', 6), 0, 0.5, 0));
  const sail = mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.4, 0); s.lineTo(0, 0.6); return s; })()), mat('#ffffff', { side: THREE.DoubleSide }));
  g.add(at(sail, 0.02, 0.2, 0));
  return at(g, x, 0, z);
}
function cloud(x, y, z) {
  const g = new THREE.Group();
  for (const [dx, dy, r] of [[0, 0, 0.6], [0.6, -0.1, 0.45], [-0.6, -0.1, 0.5], [0.25, 0.25, 0.45]]) {
    const b = ball(r, mat('#ffffff', { transparent: true, opacity: 0.92 })); b.castShadow = true; g.add(at(b, dx, dy, 0));
  }
  return at(g, x, y, z);
}

export function createMapView(canvas, overlay, onSelect) {
  const LITE = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LITE || devicePixelRatio < 2 });
  renderer.setPixelRatio(Math.min(LITE ? 1.5 : 2, devicePixelRatio || 1));
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2b86b8');
  scene.fog = new THREE.Fog('#2b86b8', 22, 45);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight('#fff4e0', '#2b6b8a', 1.6));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.4);
  sun.position.set(-4, 14, 8); sun.castShadow = true; sun.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 8, bottom: -8, near: 1, far: 40 });
  sun.shadow.bias = -0.001;
  scene.add(sun);

  // Aigua i illa
  const wt = waterTex();
  const water = mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.25, metalness: 0.1 }), false);
  water.rotation.x = -Math.PI / 2; water.position.y = -0.3; scene.add(water);
  const sand = mesh(new THREE.CylinderGeometry(1, 1.08, 0.4, 48), mat('#e9d29a'), false);
  sand.scale.set(11.8, 1, 6.3); sand.position.y = -0.2; scene.add(sand);
  const gt = grassTex().clone(); gt.needsUpdate = true; gt.repeat.set(8, 4);
  const grass = mesh(new THREE.CylinderGeometry(1, 1, 0.2, 48), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 }), false);
  grass.scale.set(11.2, 1, 5.8); grass.position.y = -0.02; grass.receiveShadow = true; scene.add(grass);

  // Camí de pedres entre els nivells
  const curve = new THREE.CatmullRomCurve3(NODES.map(([x, z]) => new THREE.Vector3(x, 0.09, z)));
  const st = stoneTex();
  const len = curve.getLength();
  for (let d = 0; d < len; d += 0.42) {
    const p = curve.getPointAt(d / len);
    const s = cyl(0.17, 0.19, 0.06, mat('#e7dccb', { map: st }), 10); s.castShadow = false;
    s.position.set(p.x + (rnd() - 0.5) * 0.06, 0.1, p.z + (rnd() - 0.5) * 0.06); s.rotation.y = rnd() * 3; scene.add(s);
  }

  // Decorats: arbres, arbustos amb flors, fanals, barques, nenúfars i núvols
  const near = (x, z, r) => NODES.some(([nx, nz]) => Math.hypot(nx - x, nz - z) < r) || [...Array(40)].some((_, i) => { const p = curve.getPointAt(i / 39); return Math.hypot(p.x - x, p.z - z) < 0.7; });
  for (let i = 0; i < 110 && scene.children.length < 500; i++) {
    const a = rnd() * Math.PI * 2, r = 0.3 + rnd() * 0.65, x = Math.cos(a) * 10.8 * r, z = Math.sin(a) * 5.4 * r;
    if (near(x, z, 1.7)) continue;
    scene.add(rnd() > 0.5 ? tree(x, z, 0.55 + rnd() * 0.35) : bush(x, z, '#4caf50', ['#f472b6', '#fde047', '#c084fc'][i % 3]));
  }
  for (let i = 0; i < 7; i++) { if (i === 3) continue; const p = curve.getPoint((i + 0.5) / 7); scene.add(lantern(p.x, p.z + (i < 3 ? 0.8 : -0.8), 1.1)); }
  scene.add(boat(-12.5, 6.6), boat(12.6, -6.2), boat(3, 7.4), boat(-6, -7.2));
  for (let i = 0; i < 16; i++) scene.add(lilyPad((rnd() - 0.5) * 30, (rnd() > 0.5 ? 1 : -1) * (6.8 + rnd() * 3)));
  const volc = volcano(0.2, -5.9); scene.add(volc.g);
  const clouds = [cloud(-9, 5.5, -4), cloud(3, 6, -6), cloud(10, 5.2, 2), cloud(-3, 5.8, 4)];
  clouds.forEach((c) => scene.add(c));
  scene.add(bunting(4.6, 8.2, 0.9, 1.9));

  // Plataformes i casetes (es refan quan canvia el progrés)
  const nodes = NODES.map(([x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, 0.08, z);
    const plat = cyl(1.25, 1.35, 0.2, mat(i >= 4 ? '#bfb2cf' : '#d6cfc4', { map: st }), 28); plat.castShadow = false; g.add(at(plat, 0, 0.02, 0));
    const ring = mesh(new THREE.TorusGeometry(1.32, 0.07, 8, 40), mat('#facc15', { emissive: '#f59e0b', emissiveIntensity: 0.8 }), false);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.13; ring.visible = false; g.add(ring);
    // Insígnia de la complicació (Món 2)
    if (LEVELS[i].hazards) LEVELS[i].hazards.forEach((h, k, all) => g.add(at(sprite(bubbleTex(HAZARDS[h].icon), 0.55), 1.05 + (k - (all.length - 1) / 2) * 0.5 * 0, 0.2 + k * 0.62, 0.9)));
    scene.add(g);
    return { g, ring, house: null, locked: null };
  });
  // Botons HTML (nom, estrelles, cadenat) posats damunt de cada caseta
  const labels = NODES.map((_, i) => {
    const b = document.createElement('button');
    b.className = 'map-node'; b.onclick = () => onSelect(i);
    overlay.appendChild(b); return b;
  });

  // El xef del jugador camina pel camí fins al nivell triat
  // El xef del jugador camina lliurement per l'illa (tecles, o tocant el terra)
  let chef = null, chefKey = '';
  const cp = new THREE.Vector2(), walkTo = { on: false, x: 0, z: 0 }, input = { x: 0, z: 0 };
  let moving = false, toastT = 0, follow = false;
  const onIsland = (x, z) => (x / 10.6) ** 2 + (z / 5.3) ** 2 <= 1;

  let vw = 1, vh = 1;
  function resize(w, h) {
    vw = Math.max(1, w); vh = Math.max(1, h);
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh; camera.updateProjectionMatrix();
    fit();
  }
  // Allunya la càmera fins que hi càpiga tota l'illa (amb les etiquetes)
  const target = new THREE.Vector3(0, 0, 0.5), camDir = new THREE.Vector3(0, Math.sin(1.12), Math.cos(1.12));
  let camDist = 16;
  function fit() {
    const pts = [];
    for (const x of [-10.9, 10.9]) for (const z of [-5.2, 5.6]) pts.push(new THREE.Vector3(x, 0, z));
    NODES.forEach(([x, z]) => pts.push(new THREE.Vector3(x, 2.4, z)));
    for (let i = 0; i < 8; i++) {
      camera.position.copy(target).addScaledVector(camDir, camDist); camera.lookAt(target); camera.updateMatrixWorld();
      let mx = 0, minY = 1, maxY = -1;
      for (const p of pts) { const q = p.clone().project(camera); mx = Math.max(mx, Math.abs(q.x) / 0.92); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y); }
      target.z -= ((minY + maxY) / 2) * 2.5;
      camDist *= Math.max(mx, (maxY - minY) / 2 / 0.9);
    }
  }

  // ---------- moure's pel mapa: arrossegar, roda/pinça i botons de zoom ----------
  const pan = new THREE.Vector3(), panGoal = new THREE.Vector3();
  let zoom = 0.7, wantZoom = 0.7, lastSel = -1;
  const clampPan = () => {
    panGoal.x = Math.max(-9.5 - target.x, Math.min(9.5 - target.x, panGoal.x));
    panGoal.z = Math.max(-5.2 - target.z, Math.min(5.6 - target.z, panGoal.z));
  };
  const setZoom = (z) => { wantZoom = Math.max(0.38, Math.min(1, z)); };
  const rotated = matchMedia('(orientation: portrait) and (pointer: coarse)');
  const pts = new Map();
  let pinch = null;
  canvas.style.touchAction = 'none';
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1), hit = new THREE.Vector3();
  let tap = null;
  function tapWalk(e) {
    const r = canvas.getBoundingClientRect();
    let u = (e.clientX - r.left) / r.width, w = (e.clientY - r.top) / r.height;
    if (rotated.matches) [u, w] = [(e.clientY - r.top) / r.height, (r.right - e.clientX) / r.width];   // pantalla girada amb CSS
    ndc.set(u * 2 - 1, -(w * 2 - 1)); ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(ground, hit)) return;
    let x = hit.x, z = hit.z;
    const k = Math.sqrt((x / 10.6) ** 2 + (z / 5.3) ** 2); if (k > 1) { x /= k; z /= k; }
    Object.assign(walkTo, { on: true, x, z }); follow = true; hint.classList.add('gone');
  }
  canvas.addEventListener('pointerdown', (e) => { tap = pts.size ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; canvas.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: wantZoom }; } });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    let dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()]; setZoom(pinch.z * pinch.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y))); return; }
    if (rotated.matches) [dx, dy] = [dy, -dx];         // la pantalla està girada amb CSS
    const k = (camDist * zoom * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / vh;
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10) return;
    tap = null; follow = false;
    panGoal.x -= dx * k; panGoal.z -= (dy * k) / Math.sin(1.12); clampPan();
    hint.classList.add('gone');
  });
  const up = (e) => {
    if (tap && e.type === 'pointerup' && pts.size === 1 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10 && performance.now() - tap.t < 450) tapWalk(e);
    tap = null; pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); setZoom(wantZoom * Math.exp(e.deltaY * 0.0012)); hint.classList.add('gone'); }, { passive: false });
  const zoomBox = document.createElement('div'); zoomBox.className = 'map-zoom';
  [['＋', 'Apropa', () => setZoom(wantZoom * 0.75)], ['－', 'Allunya', () => setZoom(wantZoom / 0.75)], ['⤢', 'Veure tot el mapa', () => { setZoom(1); panGoal.set(0, 0, 0); }]].forEach(([t, title, fn]) => {
    const b = document.createElement('button'); b.textContent = t; b.title = title; b.setAttribute('aria-label', title); b.onclick = fn; zoomBox.appendChild(b);
  });
  const hint = document.createElement('div'); hint.className = 'map-hint'; hint.textContent = '🚶 Camina amb WASD / fletxes o tocant el terra · ✋ arrossega per moure el mapa';
  overlay.append(zoomBox, hint);
  const focusNode = (i) => { const [x, z] = NODES[i]; panGoal.set(x - target.x, 0, z - target.z + 0.6); clampPan(); };

  let state = null;
  function update(s) {
    if (s.selected !== lastSel) { lastSel = s.selected; if (wantZoom < 0.95 && !follow) focusNode(s.selected); }
    state = s;
    s.progress && LEVELS.forEach((l, i) => {
      const locked = i > s.progress.unlocked;
      const n = nodes[i];
      if (n.locked !== locked) {
        if (n.house) n.g.remove(n.house);
        n.house = BUILDERS[i % 4](locked); n.house.position.y = 0.12; n.g.add(n.house); n.locked = locked;
      }
      n.ring.visible = i === s.selected;
      const best = s.progress.best[i] || 0, stars = l.stars.filter((x) => best >= x).length;
      labels[i].className = `map-node${locked ? ' locked' : ''}${i === s.selected ? ' sel' : ''}`;
      labels[i].innerHTML = `<span class="mn-num">${i + 1}</span><b>${l.icon}${(l.hazards || []).map((h) => HAZARDS[h].icon).join('')} <span class="mn-name">${l.name}</span></b>` +
        (locked ? `<span class="mn-stars">🔒 bloquejat</span>` : `<span class="mn-stars">${[0, 1, 2].map((k) => (k < stars ? '⭐' : '☆')).join('')}</span>`);
    });
    if (s.chef) {
      const key = `${s.chef.chef}|${s.chef.name}|${JSON.stringify(s.chef.look)}`;
      if (key !== chefKey) {
        const first = !chef;
        if (chef) scene.remove(chef.root);
        chef = makeChef(s.chef, true); chef.root.scale.setScalar(1.3); scene.add(chef.root); chefKey = key;
        if (first) { const [x, z] = NODES[s.selected]; cp.set(x, z + 1.0); }
      }
      // Triat amb el botó de l'etiqueta: el xef hi camina sol
      const [x, z] = NODES[s.selected];
      if (Math.hypot(cp.x - x, cp.y - z) > 1.6) Object.assign(walkTo, { on: true, x, z: z + 1.0 });
    }
  }
  const nearestNode = () => { let best = -1, bd = 1e9; NODES.forEach(([x, z], i) => { const d = Math.hypot(cp.x - x, cp.y - z); if (d < bd) { bd = d; best = i; } }); return [best, bd]; };
  function stepChef(dt, now) {
    let dx = input.x, dz = input.z;
    if (dx || dz) { walkTo.on = false; follow = true; hint.classList.add('gone'); }
    else if (walkTo.on) {
      dx = walkTo.x - cp.x; dz = walkTo.z - cp.y;
      if (Math.hypot(dx, dz) < 0.08) { walkTo.on = false; dx = dz = 0; }
    }
    const d = Math.hypot(dx, dz);
    moving = d > 0.001;
    if (!moving) return;
    const sp = 3.4 * dt * Math.min(1, d > 1 ? 1 : (input.x || input.z) ? d : Math.max(0.35, d));
    let nx = cp.x + (dx / d) * sp, nz = cp.y + (dz / d) * sp;
    // Les casetes són sòlides (i els nivells bloquejats encara més)
    NODES.forEach(([x, z], i) => {
      const r = state && i > state.progress.unlocked ? 1.45 : 0.8;
      const ox = nx - x, oz = nz - z, od = Math.hypot(ox, oz);
      if (od < r) {
        if (od < 1e-4) { nx = x; nz = z + r; } else { nx = x + (ox / od) * r; nz = z + (oz / od) * r; }
        if (r > 1 && now > toastT) { toastT = now + 2500; onSelect(i); }
      }
    });
    if (!onIsland(nx, nz)) { const k = Math.sqrt((nx / 10.6) ** 2 + (nz / 5.3) ** 2); nx /= k; nz /= k; }
    chef.body.rotation.y = Math.atan2(nx - cp.x, nz - cp.y) || chef.body.rotation.y;
    if (Math.hypot(nx - cp.x, nz - cp.y) < sp * 0.15 && !(input.x || input.z)) walkTo.on = false;   // encallat
    cp.set(nx, nz);
    // En arribar a una caseta, es tria aquell nivell
    const [i, bd] = nearestNode();
    if (bd < 1.55 && state && i !== state.selected && i <= state.progress.unlocked) onSelect(i);
  }

  const v = new THREE.Vector3();
  let last = performance.now();
  function render(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    wt.offset.set(now / 40000, now / 60000);
    volc.smoke.forEach((b, i) => { const k = ((now / 3200) + i / 4) % 1; b.position.set(Math.sin(k * 3 + i) * 0.3, 2.7 + k * 2.4, 0); b.scale.setScalar(0.6 + k * 1.4); b.material.opacity = 0.7 * (1 - k); });
    clouds.forEach((c, i) => { c.position.x += dt * 0.25; if (c.position.x > 16) c.position.x = -16; c.position.y += Math.sin(now / 1500 + i) * 0.002; });
    nodes.forEach((n, i) => { if (n.ring.visible) n.ring.scale.setScalar(1 + Math.sin(now / 250) * 0.03); });
    // Càmera: vista inclinada de l'illa amb un balanceig suau
    pan.lerp(panGoal, Math.min(1, dt * 8)); zoom += (wantZoom - zoom) * Math.min(1, dt * 8);
    const look = v.copy(target).add(pan);
    camera.position.copy(look).addScaledVector(camDir, camDist * zoom); camera.position.x += Math.sin(now / 6000) * 0.4 * zoom;
    camera.lookAt(look);
    // Xef caminant
    if (chef) {
      stepChef(dt, now);
      const onPlat = NODES.some(([x, z]) => Math.hypot(cp.x - x, cp.y - z) < 1.3);
      chef.root.position.set(cp.x, (onPlat ? 0.22 : 0.12) + (moving ? Math.abs(Math.sin(now / 80)) * 0.12 : Math.abs(Math.sin(now / 300)) * 0.04), cp.y);
      if (chef.eyes) chef.eyes.scale.y = now % 3700 < 120 ? 0.12 : 1;
      if (!moving) chef.body.rotation.y *= 0.92;
      if (chef.legs) chef.legs.forEach((l, k) => (l.rotation.x = moving ? Math.sin(now / 90 + k * Math.PI) * 0.6 : 0));
      // La càmera segueix el xef mentre camina (si estem apropats)
      if (moving && follow && wantZoom < 0.95) { panGoal.set(cp.x - target.x, 0, cp.y - target.z + 0.4); clampPan(); }
    }
    renderer.render(scene, camera);
    // Col·loca les etiquetes HTML sobre les casetes (en coordenades del canvas, que no es veuen afectades per la rotació CSS)
    NODES.forEach(([x, z], i) => {
      v.set(x, 1.75, z).project(camera);
      labels[i].style.left = `${((v.x + 1) / 2) * vw}px`;
      labels[i].style.top = `${((1 - v.y) / 2) * vh}px`;
    });
  }
  // Entrada del teclat (des del client): direcció en coordenades del mapa
  function move(x, z) { input.x = x; input.z = z; }
  const atSelected = () => state && Math.hypot(cp.x - NODES[state.selected][0], cp.y - NODES[state.selected][1]) < 1.8;
  return { render, resize, update, move, atSelected, debug: () => ({ cp: [cp.x, cp.y], walkTo: { ...walkTo }, input: { ...input }, moving, follow }) };
}

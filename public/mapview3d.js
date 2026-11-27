// Cuina Boja — mapa de nivells en 3D: una illa amb un camí i una caseta per a cada cuina
import { THREE, tree, bush, lantern, lilyPad, bunting, makeChef, mat, mesh, box, cyl, ball, at, waterTex, grassTex, roofTex, brickTex, woodTex, stoneTex } from './view3d.js';

const { LEVELS } = window.SHARED;
// Posició de cada nivell a l'illa (x, z)
const NODES = [[-6.3, 1.4], [-2.1, -1.3], [2.1, 1.4], [6.3, -1.2]];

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
  sand.scale.set(10.2, 1, 4.6); sand.position.y = -0.2; scene.add(sand);
  const gt = grassTex().clone(); gt.needsUpdate = true; gt.repeat.set(6, 3);
  const grass = mesh(new THREE.CylinderGeometry(1, 1, 0.2, 48), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 }), false);
  grass.scale.set(9.6, 1, 4.1); grass.position.y = -0.02; grass.receiveShadow = true; scene.add(grass);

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
  for (let i = 0; i < 70 && scene.children.length < 400; i++) {
    const a = rnd() * Math.PI * 2, r = 0.35 + rnd() * 0.6, x = Math.cos(a) * 9.2 * r, z = Math.sin(a) * 3.8 * r;
    if (near(x, z, 1.7)) continue;
    scene.add(rnd() > 0.5 ? tree(x, z, 0.55 + rnd() * 0.35) : bush(x, z, '#4caf50', ['#f472b6', '#fde047', '#c084fc'][i % 3]));
  }
  for (const [x, z] of [[-4.2, 0.3], [0, 0.4], [4.2, 0.2]]) scene.add(lantern(x, z, 1.1));
  scene.add(boat(-8.5, 4.6), boat(9.2, -4.3), boat(3, 5.5));
  for (let i = 0; i < 12; i++) scene.add(lilyPad((rnd() - 0.5) * 24, (rnd() > 0.5 ? 1 : -1) * (5 + rnd() * 3)));
  const clouds = [cloud(-7, 5, -3), cloud(3, 5.5, -5), cloud(8, 4.8, 2)];
  clouds.forEach((c) => scene.add(c));
  scene.add(bunting(4.8, 7.8, 0.2, 1.9));

  // Plataformes i casetes (es refan quan canvia el progrés)
  const nodes = NODES.map(([x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, 0.08, z);
    const plat = cyl(1.25, 1.35, 0.2, mat('#d6cfc4', { map: st }), 28); plat.castShadow = false; g.add(at(plat, 0, 0.02, 0));
    const ring = mesh(new THREE.TorusGeometry(1.32, 0.07, 8, 40), mat('#facc15', { emissive: '#f59e0b', emissiveIntensity: 0.8 }), false);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.13; ring.visible = false; g.add(ring);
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
  let chef = null, chefKey = '', chefT = 0, chefFrom = 0, chefTo = 0;
  const nodeT = NODES.map((_, i) => i / (NODES.length - 1));

  let vw = 1, vh = 1;
  function resize(w, h) {
    vw = Math.max(1, w); vh = Math.max(1, h);
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh; camera.updateProjectionMatrix();
    fit();
  }
  // Allunya la càmera fins que hi càpiga tota l'illa (amb les etiquetes)
  const target = new THREE.Vector3(0, 0, 0.5), camDir = new THREE.Vector3(0, Math.sin(0.9), Math.cos(0.9));
  let camDist = 16;
  function fit() {
    const pts = [];
    for (const x of [-9.4, 9.4]) for (const z of [-3.6, 4.2]) pts.push(new THREE.Vector3(x, 0, z));
    NODES.forEach(([x, z]) => pts.push(new THREE.Vector3(x, 2.9, z)));
    for (let i = 0; i < 8; i++) {
      camera.position.copy(target).addScaledVector(camDir, camDist); camera.lookAt(target); camera.updateMatrixWorld();
      let mx = 0, minY = 1, maxY = -1;
      for (const p of pts) { const q = p.clone().project(camera); mx = Math.max(mx, Math.abs(q.x) / 0.92); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y); }
      target.z -= ((minY + maxY) / 2) * 2.5;
      camDist *= Math.max(mx, (maxY - minY) / 2 / 0.9);
    }
  }

  let state = null;
  function update(s) {
    state = s;
    s.progress && LEVELS.forEach((l, i) => {
      const locked = i > s.progress.unlocked;
      const n = nodes[i];
      if (n.locked !== locked) {
        if (n.house) n.g.remove(n.house);
        n.house = BUILDERS[i](locked); n.house.position.y = 0.12; n.g.add(n.house); n.locked = locked;
      }
      n.ring.visible = i === s.selected;
      const best = s.progress.best[i] || 0, stars = l.stars.filter((x) => best >= x).length;
      labels[i].className = `map-node${locked ? ' locked' : ''}${i === s.selected ? ' sel' : ''}`;
      labels[i].innerHTML = `<span class="mn-num">${i + 1}</span><b>${l.icon} ${l.name}</b>` +
        (locked ? `<span class="mn-stars">🔒 bloquejat</span>` : `<span class="mn-stars">${[0, 1, 2].map((k) => (k < stars ? '⭐' : '☆')).join('')}</span>`);
    });
    if (s.chef) {
      const key = `${s.chef.chef}|${s.chef.name}|${JSON.stringify(s.chef.look)}`;
      if (key !== chefKey) { if (chef) scene.remove(chef.root); chef = makeChef(s.chef, true); chef.root.scale.setScalar(1.3); scene.add(chef.root); chefKey = key; chefFrom = chefTo = nodeT[s.selected]; chefT = 1; }
      if (nodeT[s.selected] !== chefTo) { chefFrom = currentT(); chefTo = nodeT[s.selected]; chefT = 0; }
    }
  }
  function currentT() { return chefFrom + (chefTo - chefFrom) * ease(Math.min(1, chefT)); }
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  const v = new THREE.Vector3();
  let last = performance.now();
  function render(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    wt.offset.set(now / 40000, now / 60000);
    clouds.forEach((c, i) => { c.position.x += dt * 0.25; if (c.position.x > 13) c.position.x = -13; c.position.y += Math.sin(now / 1500 + i) * 0.002; });
    nodes.forEach((n, i) => { if (n.ring.visible) n.ring.scale.setScalar(1 + Math.sin(now / 250) * 0.03); });
    // Càmera: vista inclinada de l'illa amb un balanceig suau
    camera.position.copy(target).addScaledVector(camDir, camDist); camera.position.x += Math.sin(now / 6000) * 0.4;
    camera.lookAt(target);
    // Xef caminant
    if (chef) {
      const moving = chefT < 1;
      chefT = Math.min(1, chefT + dt / 1.1);
      const t = currentT(), p = curve.getPointAt(Math.max(0, Math.min(1, t)));
      const ahead = curve.getPointAt(Math.max(0, Math.min(1, t + (chefTo >= chefFrom ? 0.01 : -0.01))));
      chef.root.position.set(p.x, 0.12 + (moving ? Math.abs(Math.sin(now / 80)) * 0.12 : Math.abs(Math.sin(now / 300)) * 0.04), p.z + (moving ? 0 : 1.0));
      if (moving) chef.body.rotation.y = Math.atan2(ahead.x - p.x, ahead.z - p.z);
      else chef.body.rotation.y *= 0.9;
    }
    renderer.render(scene, camera);
    // Col·loca les etiquetes HTML sobre les casetes (en coordenades del canvas, que no es veuen afectades per la rotació CSS)
    NODES.forEach(([x, z], i) => {
      v.set(x, 2.2, z).project(camera);
      labels[i].style.left = `${((v.x + 1) / 2) * vw}px`;
      labels[i].style.top = `${((1 - v.y) / 2) * vh}px`;
    });
  }
  return { render, resize, update };
}

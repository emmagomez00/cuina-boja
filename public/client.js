// Cuina Boja — client
const { LEVELS, CHEFS, CRATES, INGREDIENTS, STATION_PREP, MAX_PLAYERS, moveChef, targetTile, plateRecipe, recipe, keyIcon } = SHARED;
const socket = io();
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isTouch = matchMedia('(pointer: coarse)').matches;
// En un mòbil en vertical, el CSS gira les pantalles de joc 90°: cal girar també el joystick
const rotatedQuery = matchMedia('(orientation: portrait) and (pointer: coarse)');
if (isTouch) document.body.classList.add('has-touch');

let me = null, room = null, game = null;   // game = últim estat del servidor
let local = null;                           // el meu xef (posició local)
const remotes = new Map();                  // posicions suavitzades dels altres
let selectedLevel = null;

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  resize();
}

// ---------- progrés guardat al dispositiu ----------
const loadProgress = () => { try { return JSON.parse(localStorage.getItem('cuina-progress')) || null; } catch { return null; } };
function saveProgress(p) {
  const old = loadProgress() || { unlocked: 0, best: [] };
  localStorage.setItem('cuina-progress', JSON.stringify({
    unlocked: Math.max(old.unlocked, p.unlocked),
    best: LEVELS.map((_, i) => Math.max(old.best?.[i] || 0, p.best?.[i] || 0)),
  }));
}

// Al mòbil: pantalla completa i, si el navegador ho permet, bloquejar en horitzontal
async function goLandscape() {
  if (!isTouch) return;
  try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch {}
  try { await screen.orientation?.lock?.('landscape'); } catch {}
}

// =================== INICI ===================
const params = new URLSearchParams(location.search);
if (params.get('sala')) $('code').value = params.get('sala').toUpperCase();
$('name').value = localStorage.getItem('cuina-name') || '';
function join(code) {
  const name = $('name').value.trim();
  if (!name) { $('home-error').textContent = 'Escriu el teu nom primer.'; return $('name').focus(); }
  localStorage.setItem('cuina-name', name);
  goLandscape();
  socket.emit('join', { name, code, progress: loadProgress() }, (res) => {
    if (res.error) return ($('home-error').textContent = res.error);
    me = res.id;
    history.replaceState(null, '', `?sala=${res.code}`);
  });
}
$('create').onclick = () => join('');
$('join').onclick = () => join($('code').value);
['code', 'name'].forEach((id) => $(id).addEventListener('keydown', (e) => e.key === 'Enter' && join($('code').value)));

// =================== MAPA DE NIVELLS ===================
const shareUrl = () => `${location.origin}/?sala=${room.code}`;
$('copy-link').onclick = async () => {
  try { await navigator.clipboard.writeText(shareUrl()); $('copy-link').textContent = 'Copiat!'; }
  catch { prompt('Copia l\'enllaç:', shareUrl()); }
  setTimeout(() => ($('copy-link').textContent = 'Copiar enllaç'), 1500);
};
CHEFS.forEach((c, i) => {
  const b = document.createElement('button');
  b.className = 'chef'; b.dataset.i = i; b.style.setProperty('--c', c.color);
  b.textContent = c.emoji; b.title = c.name;
  b.onclick = () => socket.emit('chef', i);
  $('chefs').appendChild(b);
});

const NODES = [[140, 300], [390, 140], [630, 290], [870, 135]];
const svgNS = 'http://www.w3.org/2000/svg';
function renderWorld() {
  const pr = room.progress, isHost = room.hostId === me;
  if (selectedLevel === null || selectedLevel > pr.unlocked) selectedLevel = Math.min(pr.unlocked, room.level ?? 0);
  const road = NODES.map((p, i) => (i ? `S ${p[0] - 120} ${p[1] + (i % 2 ? 90 : -90)} ${p[0]} ${p[1]}` : `M ${p[0]} ${p[1]}`)).join(' ');
  let html = `
    <defs>
      <radialGradient id="sea" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#0369a1"/></radialGradient>
    </defs>
    <rect width="1000" height="420" fill="url(#sea)"/>
    <path d="M60 230 C 40 90 220 40 360 60 C 520 20 620 90 760 50 C 930 20 990 160 960 250 C 940 360 800 400 640 380 C 480 410 330 370 200 390 C 80 400 70 320 60 230 Z" fill="#86efac" stroke="#fde68a" stroke-width="14"/>
    ${[[230, 110, '🌳'], [520, 90, '🌲'], [760, 230, '🌳'], [300, 330, '🌼'], [480, 250, '🏠'], [920, 300, '🌴'], [110, 170, '🌲'], [700, 360, '🌳']]
      .map(([x, y, e]) => `<text x="${x}" y="${y}" font-size="34" text-anchor="middle">${e}</text>`).join('')}
    <path d="${road}" fill="none" stroke="#a16207" stroke-width="22" stroke-linecap="round"/>
    <path d="${road}" fill="none" stroke="#fde68a" stroke-width="5" stroke-dasharray="14 12" stroke-linecap="round"/>`;
  LEVELS.forEach((l, i) => {
    const [x, y] = NODES[i], locked = i > pr.unlocked, best = pr.best[i] || 0;
    const stars = l.stars.filter((s) => best >= s).length;
    html += `<g class="node ${locked ? 'locked' : ''} ${i === selectedLevel ? 'current' : ''}" data-i="${i}">
      <g class="ring">
        <circle cx="${x}" cy="${y}" r="50" fill="${locked ? '#64748b' : i === selectedLevel ? '#f59e0b' : '#ef4444'}" stroke="#fff" stroke-width="7"/>
        <text x="${x}" y="${y + 15}" font-size="44" text-anchor="middle" ${locked ? 'opacity=".35"' : ''}>${l.icon}</text>
        ${locked ? `<text x="${x + 30}" y="${y - 22}" font-size="30" text-anchor="middle">🔒</text>` : ''}
        <circle cx="${x - 38}" cy="${y - 36}" r="16" fill="#1e293b" stroke="#fff" stroke-width="3"/>
        <text x="${x - 38}" y="${y - 30}" font-size="17" font-weight="900" fill="#fff" text-anchor="middle" font-family="system-ui">${i + 1}</text>
      </g>
      <text x="${x}" y="${y + 78}" font-size="22" font-weight="900" fill="#fff" stroke="#1e293b" stroke-width="5" paint-order="stroke" text-anchor="middle" font-family="system-ui">${l.name}</text>
      <text x="${x}" y="${y + 104}" font-size="20" text-anchor="middle">${[0, 1, 2].map((k) => (k < stars ? '⭐' : '☆')).join('')}</text>
    </g>`;
  });
  $('world').innerHTML = html;
  $('world').querySelectorAll('.node').forEach((n) => (n.onclick = () => {
    const i = Number(n.dataset.i);
    if (i > room.progress.unlocked) {
      const prev = LEVELS[i - 1];
      return toast(`🔒 Aconseguiu ${prev.goal} punts a «${prev.name}» per desbloquejar-lo`, 'warn');
    }
    selectedLevel = i; renderWorld();
  }));

  const l = LEVELS[selectedLevel], best = pr.best[selectedLevel] || 0;
  const recs = [...new Set(l.recipes)].map((id) => { const r = recipe(id); return `<span>${r.icon} ${r.name}</span>`; }).join('');
  $('level-info').innerHTML = `
    <h3>${selectedLevel + 1}. ${l.icon} ${l.name}</h3>
    <p class="desc">${l.desc}</p>
    <div class="recs">${recs}</div>
    <div class="meta">🎯 Objectiu per passar: <b>${l.goal} punts</b> · ⏱️ ${Math.floor(l.time / 60)}:${String(l.time % 60).padStart(2, '0')}<br>🏆 Millor: ${best} punts</div>
    ${isHost ? `<button class="btn primary" id="play">Jugar aquest nivell 🍳</button>` : `<p class="wait">L'amfitrió tria el nivell i comença la partida</p>`}`;
  $('play')?.addEventListener('click', () => { goLandscape(); socket.emit('play', selectedLevel); });
}

function renderMap() {
  $('room-code').textContent = room.code;
  const qr = `/qr?url=${encodeURIComponent(shareUrl())}`;
  if ($('qr').getAttribute('src') !== qr) $('qr').src = qr;
  const mine = room.players.find((p) => p.id === me);
  document.querySelectorAll('.chef').forEach((el) => {
    const i = Number(el.dataset.i);
    el.classList.toggle('selected', mine?.chef === i);
    el.classList.toggle('taken', room.players.some((p) => p.chef === i));
  });
  $('team-count').textContent = `(${room.players.length}/${MAX_PLAYERS})`;
  $('players').innerHTML = room.players.map((p) =>
    `<li style="background:${CHEFS[p.chef].color}">${CHEFS[p.chef].emoji} ${esc(p.name)}${p.id === room.hostId ? ' 👑' : ''}</li>`).join('');
  renderWorld();
}

// =================== RESULTATS ===================
$('btn-next').onclick = () => socket.emit('play', room.result.level + 1);
$('btn-retry').onclick = () => socket.emit('play', room.result.level);
$('btn-map').onclick = () => socket.emit('map');
function renderResults() {
  const r = room.result, l = LEVELS[r.level];
  $('res-level').textContent = `Nivell ${r.level + 1} · ${l.name}`;
  $('res-title').textContent = r.passed ? (r.last ? '🏆 Heu completat el joc!' : '🎉 Nivell superat!') : 'Servei acabat';
  $('stars').innerHTML = [0, 1, 2].map((i) => `<span class="${i < r.stars ? '' : 'off'}">⭐</span>`).join('');
  $('final-score').textContent = r.score;
  $('final-goal').textContent = `/ objectiu ${r.goal}`;
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  $('final-detail').textContent = `${pl(r.delivered, 'plat servit', 'plats servits')} · ${pl(r.failed, 'comanda perduda', 'comandes perdudes')}`;
  const u = $('unlock');
  if (r.unlockedNow) { u.textContent = `🔓 Nova cuina desbloquejada: ${LEVELS[r.level + 1].icon} ${LEVELS[r.level + 1].name}!`; u.className = 'unlock'; }
  else if (!r.passed) { u.textContent = `Us han faltat ${r.goal - r.score} punts per passar de nivell`; u.className = 'unlock fail'; }
  else u.textContent = '';
  const isHost = room.hostId === me;
  const canNext = r.level + 1 < LEVELS.length && room.progress.unlocked >= r.level + 1;
  $('res-btns').style.display = isHost ? 'flex' : 'none';
  $('btn-next').style.display = canNext ? 'inline-block' : 'none';
  $('wait-host2').style.display = isHost ? 'none' : 'block';
}

// =================== XARXA ===================
socket.on('room', (r) => {
  const prev = room?.state;
  room = r;
  saveProgress(r.progress);
  if (r.state === 'map') { show('map'); renderMap(); }
  else if (r.state === 'over') { show('results'); renderResults(); }
  else if (r.state === 'playing') {
    if (prev !== 'playing') { local = null; game = null; remotes.clear(); lastOrderIds = ''; selectedLevel = r.level; }
    show('game');
  }
});
socket.on('state', (s) => {
  game = s;
  for (const p of s.players) {
    if (p.id === me) {
      // Primer estat de la partida, o el servidor no ha acceptat la meva posició: sincronitza
      if (!local || Math.hypot(local.x - p.x, local.y - p.y) > 1.2) local = { x: p.x, y: p.y, fx: p.fx, fy: p.fy };
      continue;
    }
    const r = remotes.get(p.id);
    if (!r) remotes.set(p.id, { x: p.x, y: p.y, tx: p.x, ty: p.y });
    else { r.tx = p.x; r.ty = p.y; }
  }
  renderOrders();
});
socket.on('toast', ({ text, kind }) => toast(text, kind));
socket.on('served', ({ recipe: id, pts, by }) => {
  const r = recipe(id);
  toast(`${r.icon} ${by} ha servit ${r.name}! +${pts}`, 'good');
});
socket.on('disconnect', () => {
  if (!me) return;
  me = null; room = null; show('home');
  $('home-error').textContent = 'S\'ha perdut la connexió. Torna a entrar.';
});

function toast(text, kind = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`; el.textContent = text;
  const box = room?.state === 'playing' ? $('toasts') : floatBox();
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), 2800);
}
// Avisos fora de la partida (mapa, resultats): una capsa flotant dins la pantalla activa
function floatBox() {
  let b = document.querySelector('.screen.active > .float-toasts');
  if (!b) { b = document.createElement('div'); b.className = 'toasts float-toasts'; b.style.left = '50%'; document.querySelector('.screen.active').appendChild(b); }
  return b;
}

// =================== COMANDES (HUD) ===================
let lastOrderIds = '';
function renderOrders() {
  const ids = game.orders.map((o) => o.id).join(',');
  if (ids !== lastOrderIds) {
    lastOrderIds = ids;
    $('orders').innerHTML = game.orders.map((o) => {
      const r = recipe(o.recipe);
      return `<div class="order" data-id="${o.id}"><div class="oh"><span>${r.icon}</span>${r.name}</div>
        <div class="ings">${r.items.map(keyIcon).join('')}</div><div class="bar"><i></i></div></div>`;
    }).join('');
  }
  for (const o of game.orders) {
    const el = $('orders').querySelector(`[data-id="${o.id}"]`);
    if (!el) continue;
    const f = Math.max(0, o.left / o.total);
    el.querySelector('i').style.width = `${f * 100}%`;
    el.classList.toggle('hurry', f < 0.25);
  }
  $('score').textContent = game.score;
  const goal = LEVELS[room.level].goal;
  $('goal').textContent = game.score >= goal ? `✅ objectiu ${goal} superat!` : `objectiu: ${goal}`;
  const t = Math.max(0, Math.ceil(game.t));
  $('timer').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  $('timer').classList.toggle('low', t <= 30);
}

// =================== CONTROLS ===================
const keys = {};
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const USE_KEYS = ['KeyF', 'ControlLeft', 'ControlRight', 'ShiftLeft'];
let useOn = false;
const setUse = (on) => { if (on !== useOn) { useOn = on; socket.emit('use', on, local); } };
// Enviem la posició amb l'acció perquè el servidor faci servir on mirem ara mateix
const grab = () => local && socket.emit('grab', local);
addEventListener('keydown', (e) => {
  if (room?.state !== 'playing') return;
  if (MOVE[e.code]) { keys[e.code] = true; e.preventDefault(); }
  if ((e.code === 'Space' || e.code === 'KeyE') && !e.repeat) { e.preventDefault(); grab(); }
  if (USE_KEYS.includes(e.code)) { e.preventDefault(); setUse(true); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; if (USE_KEYS.includes(e.code)) setUse(false); });
addEventListener('blur', () => { Object.keys(keys).forEach((k) => (keys[k] = false)); setUse(false); });

// Joystick tàctil
let stick = { x: 0, y: 0 };
if (isTouch) { $('touch').style.display = 'flex'; $('keys-help').style.display = 'none'; }
(function () {
  const el = $('stick'), knob = $('knob');
  let id = null;
  const upd = (e) => {
    const r = el.getBoundingClientRect();
    let sx = e.clientX - (r.left + r.width / 2), sy = e.clientY - (r.top + r.height / 2);
    // Si la pantalla està girada 90°, passem el moviment del dit a coordenades del joc
    let dx = sx, dy = sy;
    if (rotatedQuery.matches) { dx = sy; dy = -sx; }
    const d = Math.hypot(dx, dy), max = el.offsetWidth / 2 - 10;
    if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    stick = d < 10 ? { x: 0, y: 0 } : { x: dx / max, y: dy / max };
  };
  el.addEventListener('pointerdown', (e) => { id = e.pointerId; try { el.setPointerCapture(id); } catch {} upd(e); });
  el.addEventListener('pointermove', (e) => e.pointerId === id && upd(e));
  const end = () => { id = null; stick = { x: 0, y: 0 }; knob.style.transform = ''; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  const btn = (b, down, up) => {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('on'); down(); });
    const off = (e) => { e.preventDefault(); b.classList.remove('on'); up?.(); };
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
  };
  btn($('b-grab'), grab);
  btn($('b-use'), () => setUse(true), () => setUse(false));
})();

// =================== DIBUIX ===================
const canvas = $('canvas'), ctx = canvas.getContext('2d');
let T = 48, DPR = 1;
function resize() {
  // Mida "real" de la pantalla de joc (si està girada, amplada i alçada s'intercanvien)
  const w = rotatedQuery.matches ? innerHeight : innerWidth, h = rotatedQuery.matches ? innerWidth : innerHeight;
  document.body.classList.toggle('compact', h < 520 && w > h);
  if (!room || room.state !== 'playing') return;
  const map = LEVELS[room.level].map, stage = document.querySelector('.stage');
  // clientWidth/Height no canvien amb la rotació CSS, així que valen també quan la pantalla està girada
  DPR = Math.min(2, devicePixelRatio || 1);
  T = Math.max(12, Math.floor(Math.min(stage.clientWidth / map[0].length, stage.clientHeight / map.length)));
  canvas.width = map[0].length * T * DPR; canvas.height = map.length * T * DPR;
  canvas.style.width = map[0].length * T + 'px'; canvas.style.height = map.length * T + 'px';
}
addEventListener('resize', () => setTimeout(resize, 100));
rotatedQuery.addEventListener?.('change', () => setTimeout(resize, 150));

function emoji(c, e, x, y, size) { c.font = `${size}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, x, y + size * 0.05); }
function rrect(c, x, y, w, h, r, fill) { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }

function drawTiles(c, lvl, T, objects, now = 0) {
  const map = lvl.map, th = lvl.theme;
  for (let y = 0; y < map.length; y++) for (let x = 0; x < map[0].length; x++) {
    const ch = map[y][x], px = x * T, py = y * T;
    if (ch === '.') { c.fillStyle = th.floor[(x + y) % 2]; c.fillRect(px, py, T, T); continue; }
    c.fillStyle = '#5b3716'; c.fillRect(px, py, T, T);
    rrect(c, px + 2, py + 2, T - 4, T - 4, T * 0.12, th.counter);
    rrect(c, px + 2, py + 2, T - 4, T * 0.18, T * 0.1, 'rgba(255,255,255,.18)');
    const o = objects?.get(`${x},${y}`);
    if (CRATES[ch]) {
      rrect(c, px + T * 0.12, py + T * 0.12, T * 0.76, T * 0.76, T * 0.08, '#8b5a2b');
      c.strokeStyle = '#5b3716'; c.lineWidth = Math.max(1, T * 0.04);
      c.strokeRect(px + T * 0.18, py + T * 0.18, T * 0.64, T * 0.64);
      drawRaw(c, CRATES[ch], px + T / 2, py + T / 2, T * 0.9);
    } else if (ch === 'K') {
      rrect(c, px + T * 0.1, py + T * 0.15, T * 0.8, T * 0.7, T * 0.1, '#f5deb3');
      if (!o) emoji(c, '🔪', px + T * 0.5, py + T * 0.5, T * 0.45);
    } else if (ch === 'S') {
      rrect(c, px + T * 0.06, py + T * 0.06, T * 0.88, T * 0.88, T * 0.1, '#374151');
      const on = o && o.state !== 'burnt';
      c.strokeStyle = on ? `rgba(249,115,22,${0.6 + 0.4 * Math.sin(now / 120)})` : '#111827';
      c.lineWidth = T * 0.08; c.beginPath(); c.arc(px + T / 2, py + T / 2, T * 0.3, 0, 7); c.stroke();
    } else if (ch === 'O') {
      rrect(c, px + T * 0.06, py + T * 0.06, T * 0.88, T * 0.88, T * 0.14, '#7f1d1d');
      const on = o && o.state !== 'burnt';
      rrect(c, px + T * 0.18, py + T * 0.3, T * 0.64, T * 0.5, T * 0.25, on ? `rgba(251,146,60,${0.7 + 0.3 * Math.sin(now / 150)})` : '#1c1917');
      if (!o) emoji(c, '♨️', px + T / 2, py + T * 0.55, T * 0.4);
    } else if (ch === 'P') {
      for (let k = 0; k < 3; k++) { c.fillStyle = k === 2 ? '#fff' : '#e5e7eb'; c.beginPath(); c.arc(px + T / 2, py + T * (0.6 - k * 0.07), T * 0.32, 0, 7); c.fill(); }
    } else if (ch === 'W') {
      rrect(c, px + T * 0.06, py + T * 0.06, T * 0.88, T * 0.88, T * 0.1, '#0ea5e9');
      emoji(c, '🛎️', px + T / 2, py + T / 2, T * 0.5);
    } else if (ch === 'X') {
      c.fillStyle = '#4b5563'; c.beginPath(); c.arc(px + T / 2, py + T / 2, T * 0.36, 0, 7); c.fill();
      emoji(c, '🗑️', px + T / 2, py + T / 2, T * 0.45);
    }
  }
}

// Ingredient cru (també per a les caixes)
function drawRaw(c, name, x, y, s) {
  if (name === 'dough') { c.fillStyle = '#fde7c4'; c.beginPath(); c.arc(x, y, s * 0.27, 0, 7); c.fill(); c.strokeStyle = '#e8c48f'; c.lineWidth = 2; c.stroke(); return; }
  if (name === 'nori') { rrect(c, x - s * 0.26, y - s * 0.2, s * 0.52, s * 0.4, s * 0.05, '#14532d'); rrect(c, x - s * 0.26, y - s * 0.2, s * 0.52, s * 0.08, 2, '#166534'); return; }
  emoji(c, INGREDIENTS[name].emoji, x, y, s * 0.62);
}

function drawItem(c, it, x, y, s, now) {
  if (it.kind === 'plate') {
    c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(x, y + s * 0.06, s * 0.46, s * 0.4, 0, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, s * 0.44, 0, 7); c.fill();
    c.strokeStyle = '#d1d5db'; c.lineWidth = Math.max(1, s * 0.04); c.beginPath(); c.arc(x, y, s * 0.32, 0, 7); c.stroke();
    const r = plateRecipe(it.items);
    if (r) emoji(c, r.icon, x, y, s * 0.6);
    else it.items.forEach((k, i) => {
      const a = (i / Math.max(1, it.items.length)) * Math.PI * 2 - Math.PI / 2, d = it.items.length > 1 ? s * 0.17 : 0;
      emoji(c, keyIcon(k), x + Math.cos(a) * d, y + Math.sin(a) * d, s * 0.34);
    });
    return;
  }
  const def = INGREDIENTS[it.name];
  if (it.state === 'burnt') {
    c.fillStyle = '#1c1917'; c.beginPath(); c.ellipse(x, y, s * 0.34, s * 0.27, 0, 0, 7); c.fill();
    emoji(c, '💨', x + s * 0.15, y - s * 0.35 - Math.sin(now / 200) * s * 0.05, s * 0.35);
  } else if (it.state === 'chopped') {
    [[-0.15, -0.1], [0.14, -0.08], [0, 0.14]].forEach(([dx, dy]) => {
      c.fillStyle = def.color[0]; c.beginPath(); c.arc(x + dx * s, y + dy * s, s * 0.17, 0, 7); c.fill();
      c.fillStyle = def.color[1]; c.beginPath(); c.arc(x + dx * s, y + dy * s, s * 0.08, 0, 7); c.fill();
    });
  } else if (it.state === 'cooked' && it.name === 'meat') {
    c.fillStyle = '#7c2d12'; c.beginPath(); c.ellipse(x, y, s * 0.36, s * 0.28, 0, 0, 7); c.fill();
    c.strokeStyle = '#431407'; c.lineWidth = Math.max(1, s * 0.05);
    for (const d of [-0.12, 0, 0.12]) { c.beginPath(); c.moveTo(x - s * 0.2, y + d * s); c.lineTo(x + s * 0.2, y + d * s - s * 0.06); c.stroke(); }
  } else if (it.state === 'cooked' && it.name === 'dough') {
    c.fillStyle = '#d97706'; c.beginPath(); c.arc(x, y, s * 0.36, 0, 7); c.fill();
    c.fillStyle = '#fbbf24'; c.beginPath(); c.arc(x, y, s * 0.27, 0, 7); c.fill();
  } else if (it.state === 'cooked') emoji(c, def.doneEmoji || def.emoji, x, y, s * 0.62);
  else drawRaw(c, it.name, x, y, s);
}

function bar(c, x, y, w, f, color) {
  rrect(c, x - w / 2 - 2, y - 2, w + 4, 9, 4, 'rgba(0,0,0,.6)');
  rrect(c, x - w / 2, y, Math.max(2, w * Math.min(1, f)), 5, 3, color);
}

function render(now) {
  const lvl = LEVELS[room.level], map = lvl.map;
  const objects = new Map(game.objects);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawTiles(ctx, lvl, T, objects, now);

  // Objectes damunt dels taulells, amb barres de progrés
  for (const [key, it] of objects) {
    const [x, y] = key.split(',').map(Number), cx = (x + 0.5) * T, cy = (y + 0.5) * T;
    drawItem(ctx, it, cx, cy, T * 0.9, now);
    if (it.kind !== 'ing') continue;
    const def = INGREDIENTS[it.name], st = STATION_PREP[map[y][x]];
    if (st === 'chop' && it.state === 'raw' && it.p > 0) bar(ctx, cx, cy - T * 0.48, T * 0.7, it.p, '#3b82f6');
    if ((st === 'cook' || st === 'bake') && def.prep === st) {
      if (it.state === 'raw') bar(ctx, cx, cy - T * 0.48, T * 0.7, it.p / def.cook, '#22c55e');
      else if (it.state === 'cooked') {
        const danger = (it.p - def.cook) / (def.burn - def.cook);
        if (danger > 0.35) {
          bar(ctx, cx, cy - T * 0.48, T * 0.7, danger, '#ef4444');
          if (Math.sin(now / 90) > 0) emoji(ctx, '⚠️', cx + T * 0.35, cy - T * 0.35, T * 0.35);
        } else emoji(ctx, '✅', cx + T * 0.35, cy - T * 0.35, T * 0.3);
      }
    }
  }

  // Casella on interactuaré
  if (local) {
    const [tx, ty] = targetTile(local.x, local.y, local.fx, local.fy);
    if (map[ty]?.[tx] && map[ty][tx] !== '.') {
      ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
      ctx.strokeRect(tx * T + 3, ty * T + 3, T - 6, T - 6); ctx.setLineDash([]);
    }
  }

  // Xefs
  for (const p of game.players) {
    const info = room.players.find((pp) => pp.id === p.id);
    if (!info) continue;
    let pos;
    if (p.id === me && local) pos = local;
    else { const r = remotes.get(p.id); pos = r ? { x: r.x, y: r.y, fx: p.fx, fy: p.fy } : p; }
    drawChef(pos, p, info, now);
  }
}

function drawChef(pos, p, info, now) {
  const ch = CHEFS[info.chef], x = pos.x * T, y = pos.y * T, r = T * 0.36;
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.8, r * 0.9, r * 0.35, 0, 0, 7); ctx.fill();
  ctx.fillStyle = ch.color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = p.id === me ? '#fff' : 'rgba(0,0,0,.3)'; ctx.lineWidth = p.id === me ? 3 : 2; ctx.stroke();
  emoji(ctx, ch.emoji, x, y + r * 0.05, r * 1.25);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.roundRect(x - r * 0.5, y - r * 1.25, r, r * 0.45, 3); ctx.fill();
  ctx.beginPath(); ctx.arc(x - r * 0.28, y - r * 1.3, r * 0.3, 0, 7); ctx.arc(x + r * 0.28, y - r * 1.3, r * 0.3, 0, 7); ctx.arc(x, y - r * 1.48, r * 0.32, 0, 7); ctx.fill();
  ctx.font = `bold ${Math.max(10, T * 0.24)}px system-ui`; ctx.textAlign = 'center';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(info.name, x, y + r * 1.75);
  ctx.fillStyle = '#fff'; ctx.fillText(info.name, x, y + r * 1.75);
  if (p.holding) drawItem(ctx, p.holding, x + pos.fx * r * 1.05, y + pos.fy * r * 1.05, T * 0.62, now);
  if (p.chopping) emoji(ctx, '🔪', x + pos.fx * r * 1.3, y + pos.fy * r * 1.3 - Math.abs(Math.sin(now / 70)) * T * 0.15, T * 0.4);
}

// =================== BUCLE ===================
let lastT = performance.now(), lastSend = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (room?.state === 'playing' && game) {
    if (local) {
      let dx = 0, dy = 0;
      for (const [k, v] of Object.entries(MOVE)) if (keys[k]) { dx += v[0]; dy += v[1]; }
      dx += stick.x; dy += stick.y;
      const len = Math.hypot(dx, dy);
      if (len > 0.15) {
        dx /= Math.max(1, len); dy /= Math.max(1, len);
        [local.x, local.y] = moveChef(LEVELS[room.level].map, local.x, local.y, dx, dy, dt);
        if (Math.abs(dx) > Math.abs(dy)) { local.fx = Math.sign(dx); local.fy = 0; } else { local.fx = 0; local.fy = Math.sign(dy); }
      }
      if (now - lastSend > 50) { lastSend = now; socket.emit('pos', local); }
    }
    for (const r of remotes.values()) { const f = Math.min(1, dt * 15); r.x += (r.tx - r.x) * f; r.y += (r.ty - r.y) * f; }
    render(now);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

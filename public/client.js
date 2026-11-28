// Cuina Boja — client (mòdul ES: carrega la vista 3D)
import { createChefPreview } from './view3d.js';
import { createView } from './view3d.js';
import { createMapView } from './mapview3d.js';
import { music, sfx, toggleMute, isMuted, unlock, audioState } from './audio.js';
const { LEVELS, HAZARDS, CHEFS, LOOK, cleanLook, chefColor, CRATES, INGREDIENTS, STATION_PREP, MAX_PLAYERS, moveChef, targetTile, plateRecipe, recipe, keyIcon } = SHARED;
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
  unlock();
  goLandscape();
  socket.emit('join', { name, code, progress: loadProgress(), ...savedChef() }, (res) => {
    if (res.error) return ($('home-error').textContent = res.error);
    me = res.id;
    history.replaceState(null, '', `?sala=${res.code}`);
  });
}
$('create').onclick = () => join('');
$('join').onclick = () => join($('code').value);
['code', 'name'].forEach((id) => $(id).addEventListener('keydown', (e) => e.key === 'Enter' && join($('code').value)));

// =================== MAPA DE NIVELLS ===================
$('home-qr').src = `/qr?url=${encodeURIComponent(location.origin + '/' + location.search)}`;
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
  b.onclick = () => { socket.emit('chef', i); saveChef({ chef: i }); };
  $('chefs').appendChild(b);
});

// =================== EDITOR DEL XEF ===================
// L'elecció es guarda al dispositiu i s'envia en entrar a qualsevol cuina
function savedChef() {
  try { const s = JSON.parse(localStorage.getItem('cuina-chef')) || {}; return { chef: Number.isInteger(s.chef) ? s.chef : undefined, look: cleanLook(s.look) }; }
  catch { return { look: cleanLook(null) }; }
}
function saveChef(part) { localStorage.setItem('cuina-chef', JSON.stringify({ ...savedChef(), ...part })); }
let preview = null;
const myInfo = () => room?.players.find((p) => p.id === me);
function optButtons(id, items, cur, onPick) {
  const el = $(id); el.innerHTML = '';
  items.forEach((it, i) => {
    const b = document.createElement('button');
    b.className = 'opt' + (it.swatch ? ' swatch' : '') + (i === cur ? ' on' : '');
    if (it.swatch) b.style.background = it.swatch; else b.textContent = it.label;
    b.title = it.title || ''; b.setAttribute('aria-label', it.title || it.label || '');
    if (it.taken) b.classList.add('taken');
    b.onclick = () => { onPick(i); sfx('grab'); };
    el.appendChild(b);
  });
}
function renderCustom() {
  const p = myInfo(); if (!p) return;
  const look = cleanLook(p.look), setLook = (k, v) => { const l = { ...look, [k]: v }; socket.emit('look', l); saveChef({ look: l }); };
  optButtons('opt-animal', CHEFS.map((c) => ({ label: c.emoji, title: c.name, taken: room.players.some((q) => q.chef === CHEFS.indexOf(c) && q.id !== me) })), p.chef,
    (i) => { socket.emit('chef', i); saveChef({ chef: i }); });
  optButtons('opt-color', [{ label: CHEFS[p.chef].emoji, title: 'Color de l\'animal' }, ...LOOK.colors.map((c) => ({ swatch: c, title: c }))], look.c + 1, (i) => setLook('c', i - 1));
  optButtons('opt-apron', LOOK.aprons.map((c) => ({ swatch: c, title: 'Davantal' })), look.a, (i) => setLook('a', i));
  optButtons('opt-hat', LOOK.hats.map((h) => ({ label: h.emoji, title: h.name })), look.h, (i) => setLook('h', i));
  optButtons('opt-extra', LOOK.extras.map((h) => ({ label: h.emoji, title: h.name })), look.x, (i) => setLook('x', i));
  $('custom-name').textContent = `${CHEFS[p.chef].name} · ${LOOK.hats[look.h].name}`;
  preview?.set({ chef: p.chef, look, name: p.name });
}
function openCustom() {
  $('custom').classList.add('open');
  if (!preview) try { preview = createChefPreview($('custom3d')); } catch (e) { console.warn(e); }
  renderCustom();
}
function closeCustom() { $('custom').classList.remove('open'); preview?.dispose(); preview = null; }
$('btn-custom').onclick = openCustom;
$('custom-ok').onclick = closeCustom;
$('custom').onclick = (e) => { if (e.target === $('custom')) closeCustom(); };
$('custom-random').onclick = () => {
  const r = (n) => Math.floor(Math.random() * n);
  const l = { c: r(LOOK.colors.length + 1) - 1, a: r(LOOK.aprons.length), h: r(LOOK.hats.length), x: r(LOOK.extras.length) };
  socket.emit('look', l); saveChef({ look: l }); sfx('grab');
};

// Mapa de nivells en 3D (illa amb una caseta per a cada cuina)
const mapView = createMapView($('map3d'), $('map-nodes'), (i) => {
  if (i > room.progress.unlocked) {
    const prev = LEVELS[i - 1];
    return toast(`🔒 Aconseguiu ${prev.goal} punts a «${prev.name}» per desbloquejar-lo`, 'warn');
  }
  selectedLevel = i; renderWorld();
});
function renderWorld() {
  const pr = room.progress, isHost = room.hostId === me;
  if (selectedLevel === null || selectedLevel > pr.unlocked) selectedLevel = Math.min(pr.unlocked, room.level ?? 0);
  const mine = room.players.find((p) => p.id === me);
  mapView.update({ progress: pr, selected: selectedLevel, chef: mine && { chef: mine.chef, name: mine.name, look: mine.look } });
  if ($('custom').classList.contains('open')) renderCustom();

  const l = LEVELS[selectedLevel], best = pr.best[selectedLevel] || 0;
  const recs = [...new Set(l.recipes)].map((id) => { const r = recipe(id); return `<span>${r.icon} ${r.name}</span>`; }).join('');
  $('level-info').innerHTML = `
    <h3>${selectedLevel + 1}. ${l.icon} ${l.name}</h3>
    <p class="desc">${l.desc}</p>
    ${l.hazards ? `<div class="hzs">${l.hazards.map((h) => `<span>${HAZARDS[h].icon} ${HAZARDS[h].name}</span>`).join('')}</div>` : ''}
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
    `<li style="background:${chefColor(p)}">${CHEFS[p.chef].emoji} ${esc(p.name)}${p.id === room.hostId ? ' 👑' : ''}</li>`).join('');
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
  if (r.state !== 'playing') music(null);
  if (r.state === 'map') { show('map'); renderMap(); }
  else if (r.state === 'intro') { show('intro'); renderIntro(); }
  else if (r.state === 'over') { show('results'); renderResults(); music(null); if (prev === 'playing') sfx(r.result?.passed ? 'win' : 'lose'); }
  else if (r.state === 'playing') {
    if (prev !== 'playing') { local = null; game = null; remotes.clear(); lastOrderIds = ''; selectedLevel = r.level; }
    show('game');
    requestAnimationFrame(resize);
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
socket.on('toast', ({ text, kind }) => { toast(text, kind); if (kind === 'warn') sfx('warn'); });
// Emoticones: els xefs es comuniquen sense parar de cuinar
const EMOTES = ['👍', '😂', '😱', '❤️'];
let lastEmote = 0;
function sendEmote(i) { const t = performance.now(); if (t - lastEmote < 600) return; lastEmote = t; socket.emit('emote', i); }
EMOTES.forEach((e, i) => {
  const b = document.createElement('button'); b.textContent = e; b.title = `Emoticona (${i + 1})`;
  b.onclick = () => sendEmote(i); $('emotes').appendChild(b);
});
socket.on('emote', ({ id, i }) => { view.emote(id, EMOTES[i]); sfx('grab'); });
socket.on('sfx', (name) => {
  sfx(name);
  if (name === 'fail' && room) { const m = LEVELS[room.level].map, y = m.findIndex((r) => r.includes('W')); if (y >= 0) view.burst('fail', m[y].indexOf('W') + 0.5, y + 0.5, '−10'); }
});
socket.on('served', ({ recipe: id, pts, by, x, y }) => {
  const r = recipe(id);
  if (x != null) view.burst('served', x + 0.5, y + 0.5, `+${pts}`);
  const who = room?.players.find((q) => q.name === by); if (who) view.emote(who.id, '😋');
  toast(`${r.icon} ${by} ha servit ${r.name}! +${pts}`, 'good');
  sfx('served');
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
        <div class="ings">${r.items.map((k) => `<span>${keyIcon(k)}</span>`).join('')}</div><div class="bar"><i></i></div></div>`;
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
  $('goal').textContent = game.score >= goal ? `✅ objectiu superat!` : `objectiu ${goal}`;
  const t = Math.max(0, Math.ceil(game.t));
  $('timer').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  $('timer').classList.toggle('low', t <= 30);
  $('tbar').style.width = `${Math.max(0, Math.min(1, game.t / LEVELS[room.level].time)) * 100}%`;
  $('tbar').classList.toggle('low', t <= 30);
}

// =================== CONTROLS ===================
const keys = {};
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const USE_KEYS = ['KeyF', 'ControlLeft', 'ControlRight', 'ShiftLeft'];
let useOn = false;
const setUse = (on) => { if (on !== useOn) { useOn = on; socket.emit('use', on, local); } };
// Enviem la posició amb l'acció perquè el servidor faci servir on mirem ara mateix
const grab = () => { if (local) { socket.emit('grab', local); sfx('grab'); if (isTouch) navigator.vibrate?.(15); } };
addEventListener('keydown', (e) => {
  if (room?.state === 'map') {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('custom').classList.contains('open')) return;
    if (MOVE[e.code]) { keys[e.code] = true; e.preventDefault(); }
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && $('play') && mapView.atSelected()) { e.preventDefault(); $('play').click(); }
    return;
  }
  if (room?.state !== 'playing') return;
  if (MOVE[e.code]) { keys[e.code] = true; e.preventDefault(); }
  if ((e.code === 'Space' || e.code === 'KeyE') && !e.repeat) { e.preventDefault(); grab(); }
  if (USE_KEYS.includes(e.code)) { e.preventDefault(); setUse(true); }
  const d = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (d >= 0 && !e.repeat) sendEmote(d);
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

// =================== DIBUIX 3D ===================
const canvas = $('canvas');
const view = createView(canvas);
function resize() {
  // Mida "real" de la pantalla de joc (si està girada, amplada i alçada s'intercanvien)
  const w = rotatedQuery.matches ? innerHeight : innerWidth, h = rotatedQuery.matches ? innerWidth : innerHeight;
  document.body.classList.toggle('compact', h < 520 && w > h);
  if (room?.state === 'map') mapView.resize($('map3d').clientWidth, $('map3d').clientHeight);
  if (!room || room.state !== 'playing') return;
  // clientWidth/Height no canvien amb la rotació CSS, així que valen també quan la pantalla està girada
  view.resize(canvas.clientWidth, canvas.clientHeight);
}
addEventListener('resize', () => setTimeout(resize, 100));
resize();
rotatedQuery.addEventListener?.('change', () => setTimeout(resize, 150));

// Compte enrere 3, 2, 1 abans de començar
function renderCountdown() {
  const cd = game?.cd || 0, el = $('countdown');
  if (cd <= 0) { el.style.display = 'none'; return; }
  el.style.display = 'grid';
  const n = Math.ceil(cd);
  const txt = cd > 0.6 ? String(n) : 'A cuinar! 🍳';
  if (el.textContent !== txt) { sfx(cd > 0.6 ? 'beep' : 'go'); el.textContent = txt; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}

// =================== INSTRUCCIONS ===================
const PREP_ICON = { chop: '🔪', cook: '🔥', bake: '♨️' };
function itemHow(key) {
  const [name, st] = key.split('_'), def = INGREDIENTS[name];
  const prep = def.prep ? PREP_ICON[def.prep] : '';
  return `<span class="ing" title="${def.name}">${def.emoji === '🟩' ? '🟩' : def.emoji}${prep ? `<sub>${prep}</sub>` : ''}</span>`;
}
$('btn-ready').onclick = () => { unlock(); goLandscape(); socket.emit('ready'); };
$('btn-start').onclick = () => socket.emit('start');
$('btn-intro-map').onclick = () => socket.emit('map');
function renderIntro() {
  const l = LEVELS[room.level], map = l.map.join('');
  const has = (c) => map.includes(c);
  $('intro-level').textContent = `Nivell ${room.level + 1} · ${l.icon} ${l.name}`;
  $('intro-goal').innerHTML = `🎯 Objectiu: <b>${l.goal} punts</b> en <b>${Math.floor(l.time / 60)}:${String(l.time % 60).padStart(2, '0')}</b> per desbloquejar la cuina següent`;
  $('intro-desc').textContent = l.desc;
  const steps = (l.hazards || []).map((h) => [HAZARDS[h].icon, `<b>Complicació · ${HAZARDS[h].name}:</b> ${HAZARDS[h].text}`]);
  steps.push(
    ['📋', `Mireu les <b>comandes</b> de l'esquerra. Cada una té un temps: si s'acaba, <b>−10 punts</b>.`],
    ['📦', 'Agafeu els <b>ingredients</b> de les caixes.'],
  );
  if (has('K')) steps.push(['🔪', 'Deixeu-los a la <b>taula de tallar</b> i mantingueu <b>TALLAR</b> fins que estiguin tallats.']);
  if (has('S')) steps.push(['🔥', `La carn i l'arròs van al <b>fogó</b>. Traieu-los quan surti ✅ o <b>es cremaran</b>!`]);
  if (has('O')) steps.push(['♨️', 'La massa va al <b>forn</b>. Vigileu que no es cremi!']);
  steps.push(['🍽️', 'Agafeu un <b>plat</b> i poseu-hi tots els ingredients de la recepta.']);
  steps.push(['🛎️', 'Porteu el plat a la <b>finestra de servei</b> (blava). Si sou ràpids, hi ha propina!']);
  steps.push(['🗑️', 'Si us equivoqueu, llenceu-ho a les <b>escombraries</b>.']);
  $('intro-steps').innerHTML = steps.map(([i, t]) => `<li><span>${i}</span><p>${t}</p></li>`).join('');
  $('intro-recipes').innerHTML = [...new Set(l.recipes)].map((id) => {
    const r = recipe(id);
    return `<li><span class="rico">${r.icon}</span><div><b>${r.name}</b> <small>${r.pts} punts</small><div class="how">${r.items.map(itemHow).join('<i>+</i>')}</div></div></li>`;
  }).join('');
  $('intro-controls').innerHTML = isTouch
    ? `<li><span>🕹️</span><p><b>Joystick</b> (esquerra): moure's</p></li>
       <li><span>✋</span><p><b>AGAFAR</b>: agafar, deixar i servir</p></li>
       <li><span>🔪</span><p><b>TALLAR</b> (mantenir premut): tallar</p></li>`
    : `<li><span>⌨️</span><p><b>WASD</b> o <b>fletxes</b>: moure's</p></li>
       <li><span>✋</span><p><b>ESPAI</b> o <b>E</b>: agafar, deixar i servir</p></li>
       <li><span>🔪</span><p><b>F</b> (mantenir premut): tallar</p></li>`;
  $('intro-tip').textContent = l.hazards ? `⚠️ Nivell amb complicacions: ${l.hazards.map((h) => HAZARDS[h].icon + ' ' + HAZARDS[h].name).join(' · ')}. Coordineu-vos!` : l.name.includes('Festival') ? '💡 La cuina està partida: passeu-vos el menjar pel taulell del mig!' : '💡 Repartiu-vos la feina: un talla, un altre cuina i un altre serveix!';
  const ready = new Set(room.ready || []), isHost = room.hostId === me, imReady = ready.has(me);
  $('intro-players').innerHTML = room.players.map((p) =>
    `<li style="background:${chefColor(p)}">${ready.has(p.id) ? '✅' : '⏳'} ${CHEFS[p.chef].emoji} ${esc(p.name)}</li>`).join('');
  $('btn-ready').disabled = imReady;
  $('btn-ready').textContent = imReady ? 'Esperant els altres… ⏳' : 'Entesos, estic llest! ✅';
  $('btn-start').style.display = isHost && room.players.length > 1 ? 'inline-block' : 'none';
  $('btn-intro-map').style.display = isHost ? 'inline-block' : 'none';
}

// =================== BUCLE ===================
let lastT = performance.now(), lastSend = 0, lastTick = 0, lastChop = 0, warnWas = false;
$('mute').textContent = isMuted() ? '🔇' : '🔊';
$('mute').onclick = () => { $('mute').textContent = toggleMute() ? '🔇' : '🔊'; };
let renderErr = 0;
function loop(now) {
  requestAnimationFrame(loop); // primer: un error no atura el bucle
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (room?.state === 'playing' && game) {
    renderCountdown();
    // Música: tranquil·la durant la partida i intensa als últims 30 segons
    const live = !(game.cd > 0);
    music(live ? (game.t <= 30 ? 'intense' : 'calm') : null);
    const sec = Math.ceil(game.t);
    if (live && sec <= 10 && sec !== lastTick) { lastTick = sec; sfx('tick'); }
    if (game.hz?.warn && !warnWas) sfx('warn'); warnWas = !!game.hz?.warn;
    const mine = game.players.find((p) => p.id === me);
    if (mine?.chopping && now - lastChop > 220) { lastChop = now; sfx('chop'); }
    if (local && !(game.cd > 0)) {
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
    try { view.render(game, { me, room, local, remotes, now }); }
    catch (e) { if (renderErr++ < 3) { console.error(e); toast('Error gràfic: ' + e.message, 'bad'); socket.emit('clientError', e.stack || e.message); } }
  }
  if (room?.state === 'map') try {
    let mx = 0, mz = 0;
    for (const k in MOVE) if (keys[k]) { mx += MOVE[k][0]; mz += MOVE[k][1]; }
    const ml = Math.hypot(mx, mz); mapView.move(ml ? mx / ml : 0, ml ? mz / ml : 0);
    mapView.render(now);
  } catch (e) { if (renderErr++ < 3) socket.emit('clientError', e.stack || e.message); }
}
requestAnimationFrame(loop);
// Per a proves automàtiques des de la consola
window.__cuina = { mapView, get local() { return local; }, get game() { return game; }, get room() { return room; }, audioState };

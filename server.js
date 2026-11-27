// Cuina Boja — servidor. És l'àrbitre del món: objectes, fogons, forns, comandes, punts i progrés de nivells.
// Cada client mou el seu xef i envia la posició; les accions (agafar, tallar) les resol el servidor.
const path = require('path');
const http = require('http');
const express = require('express');
const compression = require('compression');
const QRCode = require('qrcode');
const { Server } = require('socket.io');
const S = require('./public/shared.js');

const PORT = process.env.PORT || 3000;
const TICK = 0.05;          // 20 actualitzacions per segon
const MAX_ORDERS = 4;

const app = express();
app.use(compression());
app.use(express.static(path.join(__dirname, 'public')));
// Three.js (motor 3D) servit des de node_modules
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules', 'three', 'build'), { maxAge: '7d' }));
app.get('/qr', async (req, res) => {
  try {
    res.type('image/svg+xml').send(await QRCode.toString(String(req.query.url || '').slice(0, 300), { type: 'svg', margin: 1, width: 220 }));
  } catch { res.status(400).end(); }
});
app.get('/health', (_q, res) => res.send('ok'));

const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e5 });
const rooms = new Map();

function newCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c;
  do c = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  while (rooms.has(c));
  return c;
}

const roomView = (room) => ({
  code: room.code, state: room.state, hostId: room.hostId, level: room.level,
  progress: room.progress, result: room.result, ready: room.ready ? [...room.ready] : [],
  players: room.order.map((id) => { const p = room.players.get(id); return { id, name: p.name, chef: p.chef, look: p.look }; }),
});
const sendRoom = (room) => io.to(room.code).emit('room', roomView(room));
const toast = (target, text, kind = 'info') => io.to(target).emit('toast', { text, kind });

// Progrés de l'equip: quin és l'últim nivell desbloquejat i la millor puntuació de cada nivell
function cleanProgress(p) {
  const unlocked = Math.max(0, Math.min(S.LEVELS.length - 1, Number(p?.unlocked) | 0));
  const best = S.LEVELS.map((_, i) => Math.max(0, Math.min(9999, Number(p?.best?.[i]) | 0)));
  return { unlocked, best };
}

// ---------------- partida ----------------
// Abans de cada partida: pantalla d'instruccions. Comença quan tothom està llest (o l'amfitrió ho força).
function showIntro(room, level) {
  room.state = 'intro';
  room.level = level;
  room.ready = new Set();
  room.result = null;
  sendRoom(room);
}
function checkReady(room) {
  if (room.state === 'intro' && room.order.length && room.order.every((id) => room.ready.has(id))) startGame(room, room.level);
}

function startGame(room, level) {
  const lvl = S.LEVELS[level];
  room.level = level;
  room.state = 'playing';
  room.map = lvl.map;
  room.objects = new Map();
  room.orders = [];
  room.orderSeq = 0;
  room.score = 0; room.delivered = 0; room.failed = 0;
  room.timeLeft = lvl.time;
  room.elapsed = 0;
  room.countdown = 3;      // 3, 2, 1… a cuinar!
  room.hz = { mice: [], mouseSeq: 0, mouseT: 9, fire: new Map(), beltT: 0, darkT: 0 };
  room.result = null;
  room.order.forEach((id, i) => {
    const p = room.players.get(id);
    const [x, y] = lvl.spawns[i % lvl.spawns.length];
    Object.assign(p, { x, y, fx: 0, fy: 1, holding: null, use: false, chopping: false });
  });
  addOrder(room); addOrder(room);
  room.nextOrder = 14;
  sendRoom(room);
}

function addOrder(room) {
  const pool = S.LEVELS[room.level].recipes;
  const r = S.recipe(pool[Math.floor(Math.random() * pool.length)]);
  room.orders.push({ id: ++room.orderSeq, recipe: r.id, left: r.time, total: r.time });
}

function endGame(room) {
  const lvl = S.LEVELS[room.level];
  const stars = lvl.stars.filter((s) => room.score >= s).length;
  const passed = room.score >= lvl.goal;
  const pr = room.progress;
  pr.best[room.level] = Math.max(pr.best[room.level], room.score);
  let unlockedNow = false;
  if (passed && room.level + 1 < S.LEVELS.length && pr.unlocked < room.level + 1) {
    pr.unlocked = room.level + 1;
    unlockedNow = true;
  }
  room.state = 'over';
  room.result = { level: room.level, score: room.score, delivered: room.delivered, failed: room.failed,
                  stars, passed, goal: lvl.goal, unlockedNow, last: room.level === S.LEVELS.length - 1 };
  sendRoom(room);
}

const newIng = (name) => ({ kind: 'ing', name, state: S.INGREDIENTS[name].prep ? 'raw' : 'ready', p: 0 });

function addToPlate(plate, key) {
  if (!key || plate.items.includes(key) || plate.items.length >= 4) return false;
  plate.items.push(key);
  return true;
}

// Acció d'agafar / deixar
function grab(room, p, sid) {
  const [tx, ty] = S.targetTile(p.x, p.y, p.fx, p.fy);
  const c = room.map[ty]?.[tx];
  if (!c || c === '.') return;
  const key = `${tx},${ty}`, h = p.holding, o = room.objects.get(key);
  if (room.hz?.fire.has(key)) return toast(sid, '🔥 Està cremant! Mantén TALLAR / F per apagar-ho', 'warn');

  if (S.CRATES[c]) {
    const name = S.CRATES[c];
    if (!h) p.holding = newIng(name);
    else if (h.kind === 'plate' && !S.INGREDIENTS[name].prep) addToPlate(h, name); // pa i alga van directes al plat
    return;
  }
  if (c === 'P') { if (!h) p.holding = { kind: 'plate', items: [] }; return; }
  if (c === 'X') {
    if (h?.kind === 'ing') p.holding = null;
    else if (h?.kind === 'plate') h.items = [];
    return;
  }
  if (c === 'W') {
    if (h?.kind !== 'plate' || !h.items.length) return toast(sid, 'A la finestra només s\'hi serveixen plats', 'warn');
    const r = S.plateRecipe(h.items);
    const order = r && room.orders.filter((o2) => o2.recipe === r.id).sort((a, b) => a.left - b.left)[0];
    if (!order) return toast(sid, r ? `Ningú ha demanat ${r.name}` : 'Aquest plat no és cap recepta', 'warn');
    const pts = r.pts + Math.round(r.pts * 0.5 * (order.left / order.total)); // propina per rapidesa
    room.score += pts; room.delivered++;
    room.orders = room.orders.filter((o2) => o2 !== order);
    p.holding = null;
    io.to(room.code).emit('served', { recipe: r.id, pts, by: p.name, x: tx, y: ty });
    if (room.orders.length === 0) { addOrder(room); room.nextOrder = 12; }
    return;
  }
  // Superfícies: taulell (C) i estacions (K tallar, S fogó, O forn)
  if (!h && o) { p.holding = o; room.objects.delete(key); return; }
  if (h && !o) {
    const need = S.STATION_PREP[c];
    if (need) {
      const ok = h.kind === 'ing' && S.INGREDIENTS[h.name].prep === need;
      const msg = { chop: 'A la taula de tallar només hi van coses per tallar 🔪', cook: 'Al fogó només hi va carn o arròs 🔥', bake: 'Al forn només hi va la massa ♨️' }[need];
      if (!ok) return toast(sid, msg, 'warn');
    }
    room.objects.set(key, h); p.holding = null; return;
  }
  if (h && o) {
    if (h.kind === 'plate' && o.kind === 'ing') {
      if (!S.ingKey(o)) return toast(sid, 'Primer cal preparar aquest ingredient', 'warn');
      if (addToPlate(h, S.ingKey(o))) room.objects.delete(key);
    } else if (h.kind === 'ing' && o.kind === 'plate') {
      if (!S.ingKey(h)) return toast(sid, 'Primer cal preparar aquest ingredient', 'warn');
      if (addToPlate(o, S.ingKey(h))) p.holding = null;
    }
  }
}

function tick(room) {
  if (room.countdown > 0) { room.countdown -= TICK; return emitState(room); }
  room.elapsed += TICK;
  room.timeLeft -= TICK;
  const lvl = S.LEVELS[room.level], hz = lvl.hazards || [];
  // Fogons i forns
  for (const [key, o] of room.objects) {
    if (o.kind !== 'ing' || room.hz.fire.has(key)) continue;
    const [x, y] = key.split(',').map(Number);
    const def = S.INGREDIENTS[o.name], need = S.STATION_PREP[room.map[y][x]];
    if (!need || need === 'chop' || def.prep !== need) continue;
    if (o.state === 'burnt') {      // menjar cremat al foc: acaba encenent el fogó
      if (hz.includes('fire') && (o.fireT = (o.fireT || 0) + TICK) >= 2) ignite(room, key);
      continue;
    }
    o.p += TICK;
    if (o.p >= def.burn * (lvl.burnMul || 1)) { o.state = 'burnt'; toast(room.code, `S'ha cremat: ${def.name}! 🔥`, 'bad'); io.to(room.code).emit('sfx', 'burnt'); }
    else if (o.p >= def.cook) o.state = 'cooked';
  }
  if (hz.includes('fire')) stepFire(room);
  if (hz.includes('mice')) stepMice(room, lvl);
  if (hz.includes('belt') && (room.hz.beltT += TICK) >= 0.9) { room.hz.beltT = 0; stepBelts(room); }
  if (hz.includes('dark')) room.hz.darkT += TICK;
  // Tallar
  for (const p of room.players.values()) {
    p.chopping = false;
    if (!p.use || p.holding) continue;
    const [tx, ty] = S.targetTile(p.x, p.y, p.fx, p.fy);
    const fire = room.hz.fire.get(`${tx},${ty}`);
    if (fire) {
      p.chopping = true; fire.hp -= TICK / 1.6;
      if (fire.hp <= 0) {
        room.hz.fire.delete(`${tx},${ty}`);
        const o = room.objects.get(`${tx},${ty}`); if (o?.state === 'burnt') room.objects.delete(`${tx},${ty}`);
        toast(room.code, `${p.name} ha apagat el foc! 🧯`, 'good');
      }
      continue;
    }
    if (room.map[ty]?.[tx] !== 'K') continue;
    const o = room.objects.get(`${tx},${ty}`);
    if (o?.kind === 'ing' && o.state === 'raw' && S.INGREDIENTS[o.name].prep === 'chop') {
      o.p += TICK / S.CHOP_TIME;
      p.chopping = true;
      if (o.p >= 1) { o.state = 'chopped'; o.p = 1; }
    }
  }
  // Comandes
  for (const o of room.orders) o.left -= TICK;
  const expired = room.orders.filter((o) => o.left <= 0);
  if (expired.length) {
    room.orders = room.orders.filter((o) => o.left > 0);
    room.failed += expired.length;
    room.score = Math.max(0, room.score - 10 * expired.length);
    toast(room.code, 'Una comanda ha caducat! −10', 'bad');
    io.to(room.code).emit('sfx', 'fail');
  }
  room.nextOrder -= TICK;
  if ((room.nextOrder <= 0 && room.orders.length < MAX_ORDERS) || room.orders.length === 0) {
    addOrder(room);
    room.nextOrder = Math.max(9, 16 - room.elapsed / 30);
  }
  if (room.timeLeft <= 0) return endGame(room);
  emitState(room);
}

// ---------------- complicacions ----------------
// Foc: neix en un fogó amb menjar cremat, crema el que hi ha a sobre i s'escampa als taulells veïns
function ignite(room, key) {
  if (room.hz.fire.has(key) || room.hz.fire.size >= 6) return;
  room.hz.fire.set(key, { hp: 1, t: 0, spread: 0 });
  toast(room.code, '🔥 Foc a la cuina! Mantingueu TALLAR / F davant del foc per apagar-lo', 'bad');
  io.to(room.code).emit('sfx', 'burnt');
}
function stepFire(room) {
  for (const [key, f] of [...room.hz.fire]) {
    f.t += TICK; f.spread += TICK;
    f.hp = Math.min(1, f.hp + TICK * 0.04);          // si no l'apagueu, torna a créixer
    const o = room.objects.get(key);
    if (o && f.t > 3 && o.state !== 'burnt') room.objects.delete(key);   // el que hi ha a sobre es crema
    if (f.spread >= 7) {
      f.spread = 0;
      const [x, y] = key.split(',').map(Number);
      const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy])
        .filter(([nx, ny]) => { const c = room.map[ny]?.[nx]; return c && c !== '.' && c !== 'W' && !room.hz.fire.has(`${nx},${ny}`); });
      if (next.length) ignite(room, next[Math.floor(Math.random() * next.length)].join(','));
    }
  }
}
// Ratolins: surten d'un forat, van a buscar menjar d'un taulell i se l'enduen. Si un xef s'hi acosta, fugen.
const itemName = (o) => (o.kind === 'plate' ? 'un plat' : S.INGREDIENTS[o.name].name.toLowerCase());
function mouseTarget(room) {
  const opts = [...room.objects.keys()].filter((k) => { const [x, y] = k.split(',').map(Number); const c = room.map[y][x]; return c !== 'S' && c !== 'O' && !room.hz.fire.has(k); });
  return opts.length ? opts[Math.floor(Math.random() * opts.length)] : null;
}
function stepMice(room, lvl) {
  const hz = room.hz;
  if ((hz.mouseT -= TICK) <= 0) {
    hz.mouseT = Math.max(8, 15 - room.elapsed / 25);
    const key = hz.mice.length < 2 && mouseTarget(room);
    if (key) {
      const [hx, hy] = lvl.holes[Math.floor(Math.random() * lvl.holes.length)];
      const [x, y] = key.split(',').map(Number);
      hz.mice.push({ id: ++hz.mouseSeq, x: hx, y: hy, hx, hy, tx: x + 0.5, ty: y + 0.5, key, carry: null, mode: 'in' });
    }
  }
  for (const m of [...hz.mice]) {
    // Espantat per un xef a prop
    if (m.mode !== 'flee' && [...room.players.values()].some((p) => Math.hypot(p.x - m.x, p.y - m.y) < 1.05)) {
      if (m.carry) {
        if (!room.objects.has(m.carry.from)) room.objects.set(m.carry.from, m.carry.it);
        toast(room.code, '🐭 Fora! El ratolí ho ha deixat anar', 'good');
      }
      Object.assign(m, { mode: 'flee', carry: null, tx: m.hx, ty: m.hy });
    }
    if (m.mode === 'in' && !room.objects.has(m.key)) {      // algú s'ho ha endut abans: busca una altra cosa
      const k = mouseTarget(room);
      if (k) { const [x, y] = k.split(',').map(Number); Object.assign(m, { key: k, tx: x + 0.5, ty: y + 0.5 }); }
      else Object.assign(m, { mode: 'out', tx: m.hx, ty: m.hy });
    }
    const sp = (m.mode === 'flee' ? 3.6 : 2.1) * TICK, dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
    if (d > sp) { m.x += (dx / d) * sp; m.y += (dy / d) * sp; continue; }
    m.x = m.tx; m.y = m.ty;
    if (m.mode === 'in') {
      const it = room.objects.get(m.key);
      if (it) { room.objects.delete(m.key); m.carry = { it, from: m.key }; toast(room.code, `🐭 Un ratolí s'ha endut ${itemName(it)}!`, 'bad'); }
      Object.assign(m, { mode: 'out', tx: m.hx, ty: m.hy });
    } else hz.mice.splice(hz.mice.indexOf(m), 1);            // ha arribat al forat
  }
}
// Cintes transportadores: cada pas mouen una casella el que hi ha a sobre
const BELT = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], 'v': [0, 1] };
function stepBelts(room) {
  const moves = [], claimed = new Set();
  for (const [key, o] of room.objects) {
    const [x, y] = key.split(',').map(Number), d = BELT[room.map[y][x]];
    if (!d) continue;
    const nk = `${x + d[0]},${y + d[1]}`, nc = room.map[y + d[1]]?.[x + d[0]];
    if (nc && (BELT[nc] || nc === 'C') && !room.objects.has(nk) && !claimed.has(nk) && !room.hz.fire.has(nk)) { moves.push([key, nk, o]); claimed.add(nk); }
  }
  for (const [a, b, o] of moves) { room.objects.delete(a); room.objects.set(b, o); }
}

function emitState(room) {
  io.to(room.code).volatile.emit('state', {
    t: room.timeLeft, cd: Math.max(0, room.countdown), score: room.score, orders: room.orders,
    hz: S.LEVELS[room.level].hazards ? hazardView(room) : undefined,
    objects: [...room.objects.entries()],
    players: room.order.map((id) => {
      const p = room.players.get(id);
      return { id, x: p.x, y: p.y, fx: p.fx, fy: p.fy, holding: p.holding, chopping: p.chopping };
    }),
  });
}

function hazardView(room) {
  const ph = room.hz.darkT % 26;
  return {
    dark: ph >= 18, warn: ph >= 15.5 && ph < 18,
    mice: room.hz.mice.map((m) => ({ id: m.id, x: +m.x.toFixed(2), y: +m.y.toFixed(2), carry: m.carry?.it || null, f: m.mode === 'flee' })),
    fire: [...room.hz.fire].map(([k, f]) => [k, +f.hp.toFixed(2)]),
  };
}

setInterval(() => { for (const room of rooms.values()) if (room.state === 'playing') tick(room); }, TICK * 1000);

// ---------------- connexions ----------------
io.on('connection', (socket) => {
  let room = null;

  socket.on('join', ({ name, code, progress, chef: wantChef, look }, ack) => {
    if (room) return;
    name = String(name || '').trim().slice(0, 14);
    if (!name) return ack?.({ error: 'Escriu un nom.' });
    code = String(code || '').trim().toUpperCase().slice(0, 4);
    if (code) {
      room = rooms.get(code);
      if (!room) return ack?.({ error: 'No existeix cap cuina amb aquest codi.' });
      if (room.players.size >= S.MAX_PLAYERS) { room = null; return ack?.({ error: `La cuina és plena (màxim ${S.MAX_PLAYERS} xefs).` }); }
    } else {
      code = newCode();
      // El progrés ve del navegador de qui obre la cuina (es guarda al seu dispositiu)
      room = { code, players: new Map(), order: [], hostId: socket.id, state: 'map', level: 0, result: null, progress: cleanProgress(progress) };
      rooms.set(code, room);
    }
    const taken = new Set([...room.players.values()].map((p) => p.chef));
    let chef = 0; while (taken.has(chef) && chef < S.CHEFS.length - 1) chef++;
    if (Number.isInteger(wantChef) && wantChef >= 0 && wantChef < S.CHEFS.length && !taken.has(wantChef)) chef = wantChef;
    const lvl = S.LEVELS[room.level];
    const [x, y] = lvl.spawns[room.order.length % lvl.spawns.length];
    room.players.set(socket.id, { name, chef, look: S.cleanLook(look), x, y, fx: 0, fy: 1, holding: null, use: false, chopping: false });
    room.order.push(socket.id);
    socket.join(code);
    ack?.({ ok: true, id: socket.id, code });
    toast(code, `${name} entra a la cuina 👋`);
    sendRoom(room);
  });

  socket.on('chef', (i) => {
    if (!room || room.state === 'playing') return;
    i = Number(i);
    if (i >= 0 && i < S.CHEFS.length) { room.players.get(socket.id).chef = i; sendRoom(room); }
  });
  socket.on('emote', (i) => {
    if (!room || room.state !== 'playing') return;
    i = Number(i); if (!(Number.isInteger(i) && i >= 0 && i < 6)) return;
    const p = room.players.get(socket.id), t = Date.now();
    if (p.lastEmote && t - p.lastEmote < 600) return;
    p.lastEmote = t; io.to(room.code).emit('emote', { id: socket.id, i });
  });
  socket.on('look', (l) => {
    if (!room || room.state === 'playing') return;
    room.players.get(socket.id).look = S.cleanLook(l); sendRoom(room);
  });
  // L'amfitrió tria un nivell del mapa (només si està desbloquejat)
  socket.on('play', (i) => {
    if (!room || room.hostId !== socket.id || room.state === 'playing') return;
    i = Number(i);
    if (!(i >= 0 && i <= room.progress.unlocked)) return toast(socket.id, 'Aquest nivell encara està bloquejat 🔒', 'warn');
    showIntro(room, i);
  });
  // Pantalla d'instruccions: cada xef diu que està llest; l'amfitrió pot començar igualment
  socket.on('ready', () => {
    if (room?.state !== 'intro') return;
    room.ready.add(socket.id);
    sendRoom(room);
    checkReady(room);
  });
  socket.on('start', () => {
    if (room?.state === 'intro' && room.hostId === socket.id) startGame(room, room.level);
  });
  socket.on('map', () => {
    if (room && room.hostId === socket.id && (room.state === 'over' || room.state === 'intro')) { room.state = 'map'; sendRoom(room); }
  });

  // Posició del xef: la valida el servidor (ha de ser terra i un moviment raonable)
  function applyPos(m) {
    if (!room || room.state !== 'playing' || !m) return;
    const p = room.players.get(socket.id);
    const x = +m.x, y = +m.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (Math.hypot(x - p.x, y - p.y) > 1.5 || !S.isFloor(room.map, Math.floor(x), Math.floor(y))) return;
    p.x = x; p.y = y;
    const fx = Math.sign(+m.fx || 0), fy = Math.sign(+m.fy || 0);
    if (Math.abs(fx) + Math.abs(fy) === 1) { p.fx = fx; p.fy = fy; }
  }
  socket.on('pos', applyPos);
  socket.on('clientError', (m) => console.warn('[client error]', socket.id, String(m).slice(0, 300)));
  socket.on('grab', (m) => {
    if (room?.state !== 'playing' || room.countdown > 0) return;
    applyPos(m);
    grab(room, room.players.get(socket.id), socket.id);
  });
  socket.on('use', (on, m) => {
    if (room?.state !== 'playing' || room.countdown > 0) return;
    applyPos(m);
    room.players.get(socket.id).use = !!on;
  });

  socket.on('disconnect', () => {
    if (!room) return;
    const p = room.players.get(socket.id);
    room.players.delete(socket.id);
    room.order = room.order.filter((id) => id !== socket.id);
    if (room.players.size === 0) { rooms.delete(room.code); return; }
    if (room.hostId === socket.id) room.hostId = room.order[0];
    room.ready?.delete(socket.id);
    toast(room.code, `${p?.name || 'Algú'} ha sortit de la cuina`);
    sendRoom(room);
    checkReady(room);
  });
});

// Un error en una sala no ha de tombar el servidor de tothom durant la demo
process.on('uncaughtException', (err) => console.error('Error no controlat:', err));

server.listen(PORT, () => console.log(`Cuina Boja a http://localhost:${PORT}`));

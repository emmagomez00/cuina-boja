// Cuina Boja — dades compartides entre servidor i client
(function (root) {
  // ---------- ingredients ----------
  // prep: com es prepara (chop = tallar a 🔪, cook = fogó 🔥, bake = forn ♨️, null = ja està llest)
  const INGREDIENTS = {
    tomato:   { name: 'Tomàquet',  emoji: '🍅', prep: 'chop', color: ['#dc2626', '#fca5a5'] },
    lettuce:  { name: 'Enciam',    emoji: '🥬', prep: 'chop', color: ['#16a34a', '#bbf7d0'] },
    bread:    { name: 'Pa',        emoji: '🍞', prep: null },
    meat:     { name: 'Carn',      emoji: '🥩', prep: 'cook', cook: 6, burn: 26 },
    dough:    { name: 'Massa',     emoji: '🫓', prep: 'bake', cook: 8, burn: 28 },
    cheese:   { name: 'Formatge',  emoji: '🧀', prep: 'chop', color: ['#facc15', '#fef9c3'] },
    rice:     { name: 'Arròs',     emoji: '🌾', prep: 'cook', cook: 7, burn: 26, doneEmoji: '🍚' },
    fish:     { name: 'Peix',      emoji: '🐟', prep: 'chop', color: ['#fb7185', '#ffe4e6'] },
    nori:     { name: 'Alga nori', emoji: '🟩', prep: null },
    cucumber: { name: 'Cogombre',  emoji: '🥒', prep: 'chop', color: ['#4d7c0f', '#d9f99d'] },
    mushroom: { name: 'Bolets',    emoji: '🍄', prep: 'chop', color: ['#a8a29e', '#f5f5f4'] },
  };
  const CRATES = { T: 'tomato', L: 'lettuce', B: 'bread', M: 'meat', D: 'dough', Q: 'cheese', R: 'rice', F: 'fish', N: 'nori', U: 'cucumber', H: 'mushroom' };
  const STATION_PREP = { K: 'chop', S: 'cook', O: 'bake' };

  // ---------- receptes ----------
  const RECIPES = [
    // Nivell 1: hamburgueses
    { id: 'burger',     name: 'Hamburguesa clàssica',   icon: '🍔', items: ['bread', 'meat_cooked'], pts: 30, time: 70 },
    { id: 'cheese',     name: 'Hamburguesa amb formatge', icon: '🍔', items: ['bread', 'cheese_chopped', 'meat_cooked'], pts: 40, time: 80 },
    { id: 'green',      name: 'Hamburguesa amb enciam', icon: '🍔', items: ['bread', 'lettuce_chopped', 'meat_cooked'], pts: 40, time: 80 },
    { id: 'deluxe',     name: 'Hamburguesa completa',   icon: '🍔', items: ['bread', 'lettuce_chopped', 'meat_cooked', 'tomato_chopped'], pts: 55, time: 90 },
    // Nivell 2: pizzes
    { id: 'marinara',   name: 'Pizza marinara',         icon: '🍕', items: ['dough_cooked', 'tomato_chopped'], pts: 30, time: 70 },
    { id: 'quattro',    name: 'Pizza de formatge',      icon: '🍕', items: ['cheese_chopped', 'dough_cooked'], pts: 35, time: 75 },
    { id: 'margarita',  name: 'Pizza margarita',        icon: '🍕', items: ['cheese_chopped', 'dough_cooked', 'tomato_chopped'], pts: 50, time: 90 },
    { id: 'funghi',     name: 'Pizza de bolets',        icon: '🍕', items: ['cheese_chopped', 'dough_cooked', 'mushroom_chopped', 'tomato_chopped'], pts: 65, time: 100 },
    // Nivell 3: sushi
    { id: 'sashimi',    name: 'Sashimi',              icon: '🍣', items: ['fish_chopped'], pts: 15, time: 50 },
    { id: 'nigiri',     name: 'Nigiri',               icon: '🍣', items: ['fish_chopped', 'rice_cooked'], pts: 30, time: 70 },
    { id: 'maki',       name: 'Maki de cogombre',     icon: '🍙', items: ['cucumber_chopped', 'nori', 'rice_cooked'], pts: 45, time: 85 },
  ];

  // ---------- nivells ----------
  // .  terra   > < ^ v cinta transportadora   C taulell   K taula de tallar   S fogó   O forn   P plats   W finestra   X escombraries
  // Caixes: T tomàquet  L enciam  B pa  M carn  D massa  Q formatge  R arròs  F peix  N nori  U cogombre
  const LEVELS = [
    {
      name: 'La Cantina', icon: '🍔', desc: 'Només hamburgueses: clàssica, amb formatge, amb enciam i completa.',
      theme: { floor: ['#f3e8d6', '#e7d9c4'], counter: '#b7793f' },
      map: [
        'CQTCCLCCBCCMC',
        'C...........K',
        'C...........K',
        'P...CCCCC...C',
        'C...........S',
        'P...CCCCC...S',
        'C...........C',
        'X...........W',
        'CCCCCCCCCCCCW',
      ],
      spawns: [[2.5, 2.5], [10.5, 2.5], [2.5, 6.5], [10.5, 6.5]],
      recipes: ['burger', 'burger', 'cheese', 'green', 'deluxe'],
      goal: 80, stars: [80, 160, 240], time: 150,
    },
    {
      name: 'La Pizzeria', icon: '🍕', desc: 'Només pizzes! Nou: forn ♨️, formatge i bolets.',
      theme: { floor: ['#fef2f2', '#fde2e2'], counter: '#9f5f3a' },
      map: [
        'CCDCCQCCTCCHC',
        'C...........K',
        'C...........K',
        'P...CCOCC...C',
        'C...........C',
        'P...CCOCC...X',
        'C...........C',
        'X...........W',
        'CCCCCCCCCCCCW',
      ],
      spawns: [[2.5, 2.5], [10.5, 2.5], [2.5, 6.5], [10.5, 6.5]],
      recipes: ['marinara', 'marinara', 'quattro', 'margarita', 'margarita', 'funghi'],
      goal: 90, stars: [90, 170, 250], time: 150,
    },
    {
      name: 'Sushi Bar', icon: '🍣', desc: 'Només sushi: sashimi, nigiri i maki. Cuina amb illes.',
      theme: { floor: ['#ecfeff', '#d5f3f7'], counter: '#8b6b4a' },
      map: [
        'CCRCCFCCNCCUC',
        'C...........C',
        'C.KK....SS..C',
        'C...........P',
        'C...CCCCC...P',
        'C...........C',
        'C.SS....KK..C',
        'X...........W',
        'CCCCCCCCCCCCW',
      ],
      spawns: [[4.5, 3.5], [8.5, 3.5], [4.5, 5.5], [8.5, 5.5]],
      recipes: ['sashimi', 'sashimi', 'nigiri', 'nigiri', 'maki', 'maki'],
      goal: 80, stars: [80, 150, 220], time: 150,
    },
    {
      name: 'Festival Final', icon: '🎪', desc: 'Gran final: cuina partida en dos i els millors plats de cada cuina!',
      theme: { floor: ['#f5f3ff', '#e9e4fb'], counter: '#7c5a3a' },
      map: [
        'CTCLCBCMCDCQC',
        'K.....C.....S',
        'K.....C.....S',
        'C.....C.....O',
        'X.....C.....O',
        'C.....C.....P',
        'C.....C.....P',
        'C.....C.....W',
        'CCRCFCCCCCCXW',
      ],
      spawns: [[3, 2.5], [9, 2.5], [3, 6.5], [9, 6.5]],
      recipes: ['burger', 'cheese', 'margarita', 'marinara', 'nigiri', 'sashimi'],
      goal: 100, stars: [100, 190, 280], time: 180,
    },
    // ---------- Món 2: les mateixes cuines, però amb complicacions ----------
    {
      name: 'Cantina a les Fosques', icon: '🍔', hazards: ['dark'],
      desc: 'Hamburgueses… però els llums fallen! Quan parpellegin, prepareu-vos per cuinar a les fosques.',
      theme: { floor: ['#e7e5e4', '#d6d3d1'], counter: '#7c5a3a' },
      map: [
        'CCQCCTCCLCCBC',
        'K...........C',
        'K...C...C...M',
        'C...C...C...C',
        'S...C...C...S',
        'S...........C',
        'C...CCPCC...P',
        'X...........W',
        'CCCCCCCCCCCCW',
      ],
      spawns: [[2.5, 2.5], [10.5, 2.5], [2.5, 5.5], [10.5, 5.5]],
      recipes: ['burger', 'cheese', 'green', 'deluxe', 'deluxe'],
      goal: 90, stars: [90, 170, 250], time: 150,
    },
    {
      name: 'Pizzeria dels Ratolins', icon: '🍕', hazards: ['mice'],
      desc: 'Pizzes amb visita: els ratolins roben el menjar dels taulells. Acosteu-vos-hi per espantar-los!',
      theme: { floor: ['#fef2f2', '#fde2e2'], counter: '#9f5f3a' },
      map: [
        'CCDCCQCCTCCHC',
        'C...........K',
        'C...........K',
        'P...CCOCC...C',
        'C...........C',
        'P...CCOCC...X',
        'C...........C',
        'X...........W',
        'CCCCCCCCCCCCW',
      ],
      holes: [[-0.7, 4.5], [13.7, 4.5]],
      spawns: [[2.5, 2.5], [10.5, 2.5], [2.5, 6.5], [10.5, 6.5]],
      recipes: ['marinara', 'quattro', 'margarita', 'margarita', 'funghi', 'funghi'],
      goal: 90, stars: [90, 170, 250], time: 150,
    },
    {
      name: 'Sushi en Flames', icon: '🍣', hazards: ['fire'], burnMul: 0.65,
      desc: 'Sushi amb foc: si l\'arròs es crema, el fogó s\'encén i el foc s\'escampa pels taulells!',
      theme: { floor: ['#ecfeff', '#d5f3f7'], counter: '#8b6b4a' },
      map: [
        'CCRCCFCCNCCUC',
        'C...........C',
        'C.SS....KK..C',
        'C...........P',
        'C...CCCCC...P',
        'C...........C',
        'C.KK....SS..C',
        'X...........W',
        'CCCCCCCCCCCCW',
      ],
      spawns: [[4.5, 3.5], [8.5, 3.5], [4.5, 5.5], [8.5, 5.5]],
      recipes: ['nigiri', 'nigiri', 'maki', 'maki', 'sashimi'],
      goal: 85, stars: [85, 160, 230], time: 150,
    },
    {
      name: 'Gran Caos', icon: '🌀', hazards: ['belt', 'mice', 'fire'], burnMul: 0.8,
      desc: 'La prova final: cintes transportadores, ratolins i foc alhora. Els ingredients són a l\'altra banda!',
      theme: { floor: ['#f5f3ff', '#e9e4fb'], counter: '#6b4a2b' },
      map: [
        'CBCMCDCQCTCRCFC',
        'K.............C',
        'K.............X',
        '>>>>>>>>>>>C...',
        'C..............',
        'S....CCOCC....C',
        'S.............P',
        'C....CCOCC....P',
        'CCCCCCCCCCCXCWW',
      ],
      holes: [[-0.7, 5.5], [15.7, 4.5]],
      spawns: [[3.5, 1.5], [3.5, 6.5], [10.5, 2.5], [11.5, 6.5]],
      recipes: ['burger', 'cheese', 'margarita', 'marinara', 'nigiri', 'sashimi'],
      goal: 110, stars: [110, 200, 290], time: 180,
    },
  ];

  // Complicacions dels nivells del Món 2
  const HAZARDS = {
    dark: { icon: '🌙', name: 'Apagades', text: `De tant en tant <b>s'apaguen els llums</b>. Quan parpellegin, prepareu-vos: cada xef porta un llum.` },
    mice: { icon: '🐭', name: 'Ratolins', text: `Els <b>ratolins</b> roben el que deixeu als taulells. <b>Acosteu-vos-hi</b> per espantar-los i que ho deixin anar.` },
    fire: { icon: '🔥', name: 'Foc', text: `Si el menjar <b>es crema</b>, el fogó s'encén i <b>el foc s'escampa</b>. Mantingueu <b>TALLAR / F</b> davant del foc per apagar-lo.` },
    belt: { icon: '➡️', name: 'Cintes', text: `Les <b>cintes transportadores</b> mouen el que hi deixeu: passeu els ingredients a l'altra banda.` },
  };

  const CHEFS = [
    { name: 'Ós',      emoji: '🐻', color: '#f97316', kind: 'bear',    fur: '#9a6236' },
    { name: 'Gata',    emoji: '🐱', color: '#ec4899', kind: 'cat',     fur: '#f2a65a' },
    { name: 'Granota', emoji: '🐸', color: '#0ea5e9', kind: 'frog',    fur: '#5cc46a' },
    { name: 'Guineu',  emoji: '🦊', color: '#eab308', kind: 'fox',     fur: '#f07a2a' },
    { name: 'Panda',   emoji: '🐼', color: '#64748b', kind: 'panda',   fur: '#f8fafc' },
    { name: 'Pingüí',  emoji: '🐧', color: '#3b82f6', kind: 'penguin', fur: '#27324a' },
    { name: 'Conill',  emoji: '🐰', color: '#a855f7', kind: 'rabbit',  fur: '#eef0f3' },
    { name: 'Porquet', emoji: '🐷', color: '#14b8a6', kind: 'pig',     fur: '#f9a8c9' },
  ];

  // Personalització del xef: color del vestit, davantal, barret i complement
  const LOOK = {
    colors: ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899', '#a16207', '#f1f5f9', '#334155'],
    aprons: ['#ffffff', '#fde68a', '#bfdbfe', '#fecaca', '#bbf7d0', '#292524'],
    hats: [
      { name: 'Barret de xef', emoji: '👨‍🍳' }, { name: 'Gorra', emoji: '🧢' }, { name: 'Corona', emoji: '👑' },
      { name: 'Barret de copa', emoji: '🎩' }, { name: 'Sense barret', emoji: '🚫' },
    ],
    extras: [
      { name: 'Res', emoji: '➖' }, { name: 'Ulleres de sol', emoji: '🕶️' }, { name: 'Bigoti', emoji: '🥸' },
      { name: 'Corbatí', emoji: '🎀' }, { name: 'Bufanda', emoji: '🧣' },
    ],
  };
  const int = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
  // c = -1: el color de l'animal
  const cleanLook = (l) => ({ c: int(l?.c, -1, LOOK.colors.length - 1, -1), a: int(l?.a, 0, LOOK.aprons.length - 1, 0),
                              h: int(l?.h, 0, LOOK.hats.length - 1, 0), x: int(l?.x, 0, LOOK.extras.length - 1, 0) });
  const chefColor = (p) => (p.look && p.look.c >= 0 ? LOOK.colors[p.look.c] : CHEFS[p.chef].color);

  const MAX_PLAYERS = 4;
  const CHOP_TIME = 2.5;  // s tallant
  const SPEED = 4.2;      // caselles per segon
  const RADIUS = 0.33;    // radi del xef

  // Clau d'un ingredient preparat (null si encara no es pot posar al plat)
  function ingKey(it) {
    if (!it || it.kind !== 'ing') return null;
    const def = INGREDIENTS[it.name];
    if (!def.prep) return it.name;
    if (def.prep === 'chop' && it.state === 'chopped') return it.name + '_chopped';
    if ((def.prep === 'cook' || def.prep === 'bake') && it.state === 'cooked') return it.name + '_cooked';
    return null;
  }
  const keyIcon = (k) => {
    const [name, st] = k.split('_');
    const d = INGREDIENTS[name];
    return st === 'cooked' && d.doneEmoji ? d.doneEmoji : d.emoji;
  };

  // Recepta que forma un plat (o null)
  function plateRecipe(items) {
    const k = [...items].sort().join('|');
    return RECIPES.find((r) => [...r.items].sort().join('|') === k) || null;
  }
  const recipe = (id) => RECIPES.find((r) => r.id === id);

  const isFloor = (map, x, y) => y >= 0 && y < map.length && x >= 0 && x < map[0].length && map[y][x] === '.';

  // Mou un xef amb col·lisions contra les caselles que no són terra
  function moveChef(map, x, y, dx, dy, dt) {
    const blocked = (px, py) => {
      for (const [ox, oy] of [[-RADIUS, -RADIUS], [RADIUS, -RADIUS], [-RADIUS, RADIUS], [RADIUS, RADIUS]])
        if (!isFloor(map, Math.floor(px + ox), Math.floor(py + oy))) return true;
      return false;
    };
    const nx = x + dx * SPEED * dt, ny = y + dy * SPEED * dt;
    if (!blocked(nx, y)) x = nx;
    if (!blocked(x, ny)) y = ny;
    return [x, y];
  }

  // Casella davant del xef (on interactua)
  const targetTile = (x, y, fx, fy) => [Math.floor(x + fx * 0.8), Math.floor(y + fy * 0.8)];

  const api = { INGREDIENTS, CRATES, STATION_PREP, RECIPES, LEVELS, HAZARDS, CHEFS, LOOK, cleanLook, chefColor, MAX_PLAYERS, CHOP_TIME, SPEED, RADIUS,
                ingKey, keyIcon, plateRecipe, recipe, isFloor, moveChef, targetTile };
  if (typeof module !== 'undefined') module.exports = api; else root.SHARED = api;
})(this);

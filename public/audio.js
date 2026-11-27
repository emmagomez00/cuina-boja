// Cuina Boja — so: música i efectes generats amb Web Audio (sense fitxers d'àudio)
// Música original: progressió alegre durant la partida i una versió ràpida i tensa als últims segons.

let ac = null, master = null, musicGain = null, sfxGain = null;
let muted = localStorage.getItem('cuina-mute') === '1';
let mode = null;            // null | 'calm' | 'intense'
let nextTime = 0, step = 0, timer = null;

function ensure() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC();
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ac.destination);
  musicGain = ac.createGain(); musicGain.gain.value = 0.32; musicGain.connect(master);
  sfxGain = ac.createGain(); sfxGain.gain.value = 0.7; sfxGain.connect(master);
  return ac;
}
// Els navegadors només deixen sonar l'àudio després d'un gest de l'usuari.
// Al mòbil, el gest compta quan s'aixeca el dit (touchend / click), no quan es prem.
let silentEl = null;
export function unlock() {
  // iPhone: que el so del joc soni com a "reproducció" (si no, l'interruptor de silenci el talla)
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  if (!ensure()) return;
  if (ac.state !== 'running') ac.resume().catch(() => {});
  // Truc per a iOS antics: reproduir un àudio HTML silenciós activa la sessió d'àudio
  if (!silentEl) {
    silentEl = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=');
    silentEl.setAttribute('playsinline', ''); silentEl.loop = true; silentEl.volume = 0.01;
  }
  silentEl.play?.().catch(() => {});
  // Un so buit de 1 ms per "despertar" el context dins del gest
  const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0);
}
['touchend', 'click', 'pointerup', 'keydown'].forEach((e) => addEventListener(e, unlock, { passive: true, capture: true }));
// Si l'usuari canvia d'app i torna, tornem a activar el so
document.addEventListener('visibilitychange', () => { if (!document.hidden && ac && ac.state !== 'running') ac.resume().catch(() => {}); });
export const audioState = () => (ac ? ac.state : 'none');

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  localStorage.setItem('cuina-mute', muted ? '1' : '0');
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ac.currentTime, 0.05);
  return muted;
}

const freq = (n) => 440 * Math.pow(2, (n - 69) / 12);   // nota MIDI → Hz

function tone(t, note, dur, { type = 'triangle', vol = 0.3, out = musicGain, attack = 0.005, slide = 0 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq(note), t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq(note + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.05);
}
let noiseBuf = null;
function noise(t, dur, { vol = 0.15, out = musicGain, hp = 6000 } = {}) {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.02);
}

// ---------- música ----------
// Calma: Do major, I–vi–IV–V. Intensa: La menor, més ràpida, amb baix insistent.
const SONGS = {
  calm: {
    bpm: 112,
    chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    bass: [36, 33, 29, 31],
    melody: [72, null, 76, 74, 72, null, 67, null, 69, null, 72, 69, 67, null, null, null,
             65, null, 69, 72, 74, null, 72, null, 71, null, 67, 69, 71, null, 74, null],
  },
  intense: {
    bpm: 150,
    chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]],
    bass: [33, 29, 31, 28],
    melody: [81, 79, 76, 79, 81, null, 84, 83, 81, 79, 77, 76, 77, null, 79, null,
             79, 77, 74, 77, 79, null, 83, 81, 80, 81, 83, 84, 83, null, 80, null],
  },
};
function schedule() {
  const song = SONGS[mode];
  const sixteenth = 60 / song.bpm / 4;
  while (nextTime < ac.currentTime + 0.25) {
    const t = nextTime, bar = Math.floor(step / 16) % 4, s = step % 16;
    const chord = song.chords[bar];
    if (mode === 'calm') {
      if (s % 8 === 0) tone(t, song.bass[bar], sixteenth * 7, { type: 'sine', vol: 0.5 });
      if (s % 4 === 2) chord.forEach((n) => tone(t, n, sixteenth * 2, { type: 'triangle', vol: 0.07 }));
      if (s % 4 === 0) noise(t, 0.03, { vol: 0.05 });
    } else {
      if (s % 2 === 0) tone(t, song.bass[bar] + (s % 4 === 2 ? 12 : 0), sixteenth * 1.8, { type: 'sawtooth', vol: 0.16 });
      if (s % 4 === 0) tone(t, 36, 0.12, { type: 'sine', vol: 0.6, slide: -12 });      // bombo
      if (s % 8 === 4) noise(t, 0.12, { vol: 0.12, hp: 1500 });                         // caixa
      noise(t, 0.025, { vol: 0.04 });                                                   // charles
      if (s % 4 === 2) chord.forEach((n) => tone(t, n + 12, sixteenth * 1.5, { type: 'square', vol: 0.025 }));
    }
    const m = song.melody[step % 32];
    if (m) tone(t, m, sixteenth * (mode === 'calm' ? 3 : 1.8), { type: mode === 'calm' ? 'triangle' : 'square', vol: mode === 'calm' ? 0.12 : 0.05 });
    nextTime += sixteenth; step++;
  }
}
export function music(next) {
  if (next === mode) return;
  mode = next;
  clearInterval(timer); timer = null;
  if (!mode || !ensure()) return;
  nextTime = ac.currentTime + 0.08; step = 0;
  timer = setInterval(() => {
    if (ac.state !== 'running') { nextTime = ac.currentTime + 0.08; return; }   // encara bloquejat: espera
    schedule();
  }, 60);
}

// ---------- efectes ----------
export function sfx(name) {
  if (!ensure()) return;
  if (ac.state !== 'running') { ac.resume().catch(() => {}); return; }
  const t = ac.currentTime + 0.01, o = { out: sfxGain };
  switch (name) {
    case 'served':   // comanda entregada: arpegi + moneda
      [72, 76, 79, 84].forEach((n, i) => tone(t + i * 0.07, n, 0.25, { ...o, type: 'triangle', vol: 0.35 }));
      tone(t + 0.3, 91, 0.35, { ...o, type: 'square', vol: 0.12 }); tone(t + 0.36, 96, 0.45, { ...o, type: 'square', vol: 0.1 });
      break;
    case 'fail':     // comanda perduda: baixada trista
      [67, 63, 60].forEach((n, i) => tone(t + i * 0.16, n, 0.3, { ...o, type: 'sawtooth', vol: 0.18 }));
      tone(t + 0.48, 55, 0.6, { ...o, type: 'sawtooth', vol: 0.2, slide: -3 });
      break;
    case 'burnt': noise(t, 0.6, { ...o, vol: 0.25, hp: 2500 }); tone(t, 50, 0.4, { ...o, type: 'square', vol: 0.08, slide: -5 }); break;
    case 'grab': tone(t, 79, 0.08, { ...o, type: 'sine', vol: 0.25, slide: 5 }); break;
    case 'chop': noise(t, 0.05, { ...o, vol: 0.2, hp: 3000 }); break;
    case 'beep': tone(t, 76, 0.18, { ...o, type: 'square', vol: 0.15 }); break;
    case 'go': tone(t, 84, 0.4, { ...o, type: 'square', vol: 0.18 }); tone(t, 88, 0.4, { ...o, type: 'square', vol: 0.1 }); break;
    case 'tick': tone(t, 96, 0.05, { ...o, type: 'square', vol: 0.08 }); break;
    case 'win': [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(t + i * 0.09, n, 0.5, { ...o, type: 'triangle', vol: 0.3 })); break;
    case 'lose': [64, 62, 60, 59].forEach((n, i) => tone(t + i * 0.2, n, 0.45, { ...o, type: 'triangle', vol: 0.25 })); break;
    case 'warn': tone(t, 70, 0.1, { ...o, type: 'square', vol: 0.06 }); break;
  }
}

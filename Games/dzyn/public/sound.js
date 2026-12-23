// Все звуки и музыку синтезируем сами, через микшер «Пульта». Файлов нет.
// Путь эффекта: генераторы → голос (громкость и место слева/справа) → общая шина с ограничителем → Pult.audio.sounds
const rand = (a, b) => a + Math.random() * (b - a), vary = (v, k = .06) => v * rand(1 - k, 1 + k), pick = list => list[Math.floor(Math.random() * list.length)];
const hz = m => 440 * 2 ** ((m - 69) / 12);

/* ---------- шина и голоса ---------- */
const CAP = [6, 11, 18]; // сколько голосов может звучать, когда просится мелочь, удар, главное
const MINOR = 0, HIT = 1, MAIN = 2, PULLS = 4; // PULLS: сколько замахов слышно сразу
let bus, hiss; const live = [];
function wire(c) {
  bus = c.createGain(); bus.gain.value = .85;
  const squeeze = c.createDynamicsCompressor(), trim = c.createGain(), edge = c.createWaveShaper(), curve = new Float32Array(2049);
  squeeze.threshold.value = -15; squeeze.knee.value = 6; squeeze.ratio.value = 14; squeeze.attack.value = .002; squeeze.release.value = .12;
  trim.gain.value = 1; // общая громкость эффектов
  for (let i = 0; i < curve.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .55 ? a : .55 + .25 * Math.tanh((a - .55) / .25)); } // выше .8 не выйдет ничто
  edge.curve = curve; bus.connect(squeeze).connect(trim).connect(edge).connect(Pult.audio.sounds);
  hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
// Голос это один звук игры целиком. Нет места: мелочь молчит, а главное гасит самый старый из менее важных
function voice(rank, x = 0, level = 1) {
  const c = Pult.audio.context; if (c.state !== 'running') return null; // иначе всё накопится и грянет разом
  const now = c.currentTime; for (let i = live.length; i--;) if (live[i].end <= now) live.splice(i, 1);
  if (live.length >= CAP[rank]) { const i = live.findIndex(v => v.rank < rank); if (i < 0) return null; const [old] = live.splice(i, 1); old.gain.gain.setTargetAtTime(0, now, .012); }
  const gain = c.createGain(), pan = c.createStereoPanner(); gain.gain.value = level; pan.pan.value = Math.max(-.6, Math.min(.6, x / 16)); gain.connect(pan).connect(bus);
  const v = { c, rank, gain, pan, now, end: now + .05, left: 0 }; live.push(v); return v;
}
function run(v, src, t, time, offset) { // последний генератор замолчал: отцепляем голос от шины
  v.left++; v.end = Math.max(v.end, t + time); src.onended = () => { src.disconnect(); if (!--v.left) v.pan.disconnect(); };
  offset === undefined ? src.start(t) : src.start(t, offset); src.stop(t + time + .01);
}
function tone(v, freq, time, volume, { type = 'sine', to = freq, at = 0, attack = .004, via } = {}) {
  if (!v || volume < .001) return; const { c } = v, t = v.now + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + time);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + time); o.connect(g).connect(via ?? v.gain); run(v, o, t, time);
}
function noise(v, from, to, time, volume, { at = 0, q = 1, type = 'bandpass', attack = .001 } = {}) {
  if (!v || volume < .001) return; const { c } = v, t = v.now + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = hiss; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + time); s.connect(f).connect(g).connect(v.gain); run(v, s, t, time, Math.random() * 1.9);
}

/* ---------- из чего собраны звуки ---------- */
const GLASS = [93, 96, 98, 100, 103]; let key = 0, note = 0; // звон попадает в лад музыки и не повторяет прошлую ноту
const glass = () => { note = (note + 1 + Math.floor(Math.random() * (GLASS.length - 1))) % GLASS.length; return hz(GLASS[note] + key) * rand(.985, 1.015); };
function clink(v, level, at = 0, f = glass()) {
  const ring = rand(.8, 1.25), bright = .35 + .65 * Math.min(1, level); // слабый удар глуше, сильный звонче
  for (const [k, a, t] of [[1, 1, .5], [2.32, .65 * bright, .32], [3.85, .4 * bright, .2], [5.6, .2 * bright, .1]]) if (f * k < 13000) tone(v, f * vary(k, .025), t * ring, .14 * vary(a, .25) * level, { at });
  noise(v, vary(4000, .2), 2500, .03, .3 * level, { at });
}
const snap = (v, level, at = 0) => { const f = vary(1, .25); noise(v, 1900 * f, 700 * f, vary(.07, .3), 1.1 * level, { at, q: 1.6 }); tone(v, 420 * f, .07, .4 * level, { at, type: 'triangle', to: 170 * f }); };
function smash(v) {
  noise(v, vary(6000, .2), 2200, vary(.34, .25), .42, { type: 'highpass' }); noise(v, vary(2600, .2), 1200, .09, .5); tone(v, vary(170), .14, .3, { to: 60 });
  for (let i = 0, n = 6 + Math.floor(Math.random() * 4); i < n; i++) tone(v, rand(2200, 6400), rand(.08, .2), rand(.05, .1), { at: .03 + Math.random() ** 1.5 * .42 }); // осколки
}
const splash = (v, level, at = 0) => { // плеск и пузыри
  noise(v, vary(1500, .2), 350, vary(.45, .2), .9 * level, { at, q: .7, attack: .012 }); noise(v, vary(3800, .2), 1800, vary(.3, .2), .3 * level, { at: at + .03, type: 'highpass', attack: .04 }); tone(v, vary(190), .16, .3 * level, { at, to: 70 });
  for (let i = 0, n = 4 + Math.floor(Math.random() * 3); i < n; i++) { const f = rand(280, 620); tone(v, f, rand(.05, .09), rand(.07, .13) * level, { at: at + .14 + Math.random() * .4, to: f * 1.8 }); }
};
const icy = (v, level, at = 0) => { const f = vary(1, .25); tone(v, 3600 * f, .09, .3 * level, { at, to: 480 * f, attack: .001 }); noise(v, 5200 * f, 1800, .05, .6 * level, { at, q: .8 }); if (Math.random() < .6) tone(v, 2500 * f, .13, .1 * level, { at: at + .04, to: 700 * f }); }; // лёд лопается с коротким «пиу»
const grit = (v, level, at = 0) => { const f = vary(1, .25); noise(v, 850 * f, 260, vary(.13, .3), 1.3 * level, { at, q: .8 }); tone(v, 150 * f, .09, .35 * level, { at, type: 'triangle', to: 70 }); for (let i = 0; i < 2; i++) noise(v, rand(2200, 4200), 1500, .025, .4 * level, { at: at + rand(.03, .14), q: 2 }); }; // бетон крошится
const SPLIT = { bar: snap, raft: snap, rink: icy, roof: grit };
const FALL = {
  bar: smash, raft: v => splash(v, .8),
  rink: v => { icy(v, .7); splash(v, .7, .05); for (let i = 0; i < 4; i++) tone(v, rand(2600, 5200), rand(.06, .14), rand(.04, .08), { at: .08 + Math.random() * .3 }); },
  roof: v => { const f = vary(2100, .15); for (let i = 0; i < 4; i++) { const k = .62 ** i, at = i * .17; noise(v, 2600, 1300, .09, .4 * k, { at, q: .8 }); for (const m of [1, 1.47, 2.1]) tone(v, f * vary(m, .04), .2, .11 * k, { at: at + rand(0, .02) }); } }, // далеко внизу, с эхом между домами
};
function meow(v, low = 1) { // пила через гуляющий фильтр, каждый раз другой кот; low меньше единицы: зверь покрупнее
  if (!v) return; const { c, now: t } = v, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), k = rand(.85, 1.25) * low, l = rand(.8, 1.35), top = rand(.12, .24) * l, end = .55 * l;
  o.type = 'sawtooth'; o.frequency.setValueAtTime(420 * k, t); o.frequency.linearRampToValueAtTime(vary(690, .1) * k, t + top); o.frequency.linearRampToValueAtTime(vary(370, .12) * k, t + end);
  f.type = 'bandpass'; f.Q.value = 3.5; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(vary(2100, .15), t + top); f.frequency.linearRampToValueAtTime(800, t + end);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55, t + .06); g.gain.setValueAtTime(.55, t + end * .55); g.gain.exponentialRampToValueAtTime(.0001, t + end); o.connect(f).connect(g).connect(v.gain); run(v, o, t, end);
}

/* ---------- кабацкая полька ---------- */
// Одна нота это восьмая, «-» тянет её дальше, «.» молчит. В такте восемь восьмых. Мелодия своя
const A = ['E5 C5 A4 - E5 C5 A4 -', 'C5 B4 C5 D5 E5 - . .', 'D5 B4 G#4 - D5 B4 G#4 -', 'C5 B4 A4 B4 C5 - . .', 'F5 F5 D5 - A5 - F5 -', 'E5 - - D5 C5 - A4 -', 'B4 C5 D5 B4 G#4 - E4 -', 'A4 - C5 E5 A5 - . .'];
const A2 = ['E5 C5 A4 C5 E5 C5 A4 -', 'C5 B4 C5 D5 E5 - . .', 'D5 B4 G#4 B4 D5 B4 G#4 -', 'C5 D5 C5 B4 A4 - . .', 'F5 E5 F5 A5 D5 - F5 -', 'E5 F5 E5 D5 C5 - E5 -', 'D5 C5 D5 F5 E5 - G#4 -', 'A4 - E4 - A4 - . .'];
const B = ['G5 - - E5 C5 - E5 -', 'F5 E5 D5 - B4 - D5 -', 'F5 - - D5 B4 - D5 -', 'E5 D5 C5 - G4 - - -', 'A4 C5 F5 - A5 - F5 -', 'G5 F5 E5 - C5 - - -', 'D5 E5 F5 D5 B4 - G#4 -', 'E5 D5 B4 G#4 E4 - . .'];
const C = ['. . . . E4 A4 C5 -', '. . . . F4 A4 D5 -', '. . . . E4 G#4 B4 -', '. . . . C5 B4 A4 -', '. . . . C5 A4 F4 -', '. . . . E5 C5 G4 -', 'D5 C5 A4 F4 G#4 B4 D5 -', 'E5 - D5 B4 G#4 B4 E4 -']; // туба солирует, кларнет отвечает
const MINOR_ROW = 'Am Am E Am Dm Am E Am', CHORDS = { Am: [9, 0, 4], Dm: [2, 5, 9], E: [4, 8, 11], C: [0, 4, 7], G: [7, 11, 2], F: [5, 9, 0] };
const SONG = [ // части по кругу: 40 тактов, около минуты
  { tune: A, row: MINOR_ROW, lead: 'reed' }, { tune: A2, row: MINOR_ROW, lead: 'reed' }, { tune: B, row: 'C G G C F C Dm:E E', lead: 'pipe' },
  { tune: C, row: 'Am Dm E Am F C Dm:E E', lead: 'pipe', solo: true }, { tune: [...A.slice(0, 6), ...A2.slice(6)], row: MINOR_ROW, lead: 'reed', duet: true },
];
function parse(bar) { // 'E5 - . ...' → [{ at, len, m }] в восьмых
  const list = []; bar.split(' ').forEach((s, at) => { if (s === '-') list.at(-1).len++; else if (s !== '.') { const [, n, sharp, o] = /^([A-G])(#?)(\d)$/.exec(s); list.push({ at, len: 1, m: { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[n] + (sharp ? 1 : 0) + 12 * (+o + 1) }); } }); return list;
}
const chordAt = (row, bar, half) => { const c = row.split(' ')[bar].split(':'); return CHORDS[c[half] ?? c[0]]; };
const VOICES = { reed: [1, .42, .36, .2, .16, .08], pipe: [1, .06, .5, .05, .22, .03, .08], tuba: [1, .7, .4, .18, .08] };
// Собирается по такту за раз с передышками, поэтому игра в это время не стоит
async function polka(rate, hot) {
  const step = 30 / (hot ? 172 : 146) * rate, up = hot ? 2 : 0, size = Math.round(SONG.length * 64 * step), loop = new AudioBuffer({ length: size, sampleRate: rate, numberOfChannels: 1 }), out = loop.getChannelData(0), tables = new Map(), cut = hot ? 3600 : 2900;
  const table = (kind, m) => { // один период волны, верх срезан: он оставлен звону
    const name = kind + m; if (tables.has(name)) return tables.get(name); const w = new Float32Array(1025); VOICES[kind].forEach((v, k) => { const a = v / Math.sqrt(1 + (hz(m) * (k + 1) / cut) ** 4); for (let i = 0; i < 1025; i++) w[i] += a * Math.sin(Math.PI * 2 * (k + 1) * i / 1024); }); tables.set(name, w); return w;
  };
  function play(kind, note, at, len, volume, fade = .5) { // хвост последней ноты сам переходит в начало круга
    const m = note + up, w = table(kind, m), n = Math.round((len * step) + rate * .025), start = Math.round(at * step + rand(0, rate * .004)), rise = rate * .009, fall = rate * .025, drop = fade ** (1 / n), two = kind === 'reed', go = hz(m) / rate * 1024, d1 = go * (two ? .9971 : 1), d2 = go * 1.0035;
    let p = 0, q = Math.random() * 1024, v = vary(volume, .1); if (!two) q = 0;
    for (let i = 0; i < n; i++) {
      const j = p | 0; let y = w[j] + (w[j + 1] - w[j]) * (p - j); p += d1; if (p >= 1024) p -= 1024;
      if (two) { const k = q | 0; y += w[k] + (w[k + 1] - w[k]) * (q - k); q += d2; if (q >= 1024) q -= 1024; }
      v *= drop; out[(start + i) % size] += y * v * Math.min(1, i / rise, (n - i) / fall);
    }
  }
  function brush(at, volume) { const n = Math.round(rate * .05), start = Math.round(at * step); let was = 0; for (let i = 0; i < n; i++) { const r = Math.random() * 2 - 1; out[(start + i) % size] += (r - was) * volume * .5 * (1 - i / n) ** 3; was = r; } }
  for (const [part, { tune, row, lead, solo, duet }] of SONG.entries()) for (const [bar, text] of tune.entries()) {
    const from = (part * 8 + bar) * 8;
    for (const half of [0, 1]) {
      const tones = chordAt(row, bar, half), at = from + half * 4, [root, third, fifth] = tones.map(n => 40 + (n + 8) % 12);
      if (solo && !half) { [root, third, fifth, root + 12].forEach((m, i) => play('tuba', m, at + i, .8, .2, .3)); continue; }
      play('tuba', half ? fifth : root, at, 1.5, .2, .12);
      for (const n of tones) { const m = 55 + (n + 5) % 12; play('reed', m, at + 2, .8, .03, .4); if (hot) play('reed', m, at + 3, .5, .02, .4); }
      brush(at + 2, .06); if (hot) { brush(at + 1, .03); brush(at + 3, .045); }
    }
    for (const { at, len, m } of parse(text)) {
      play(lead, m, from + at, len * .88, lead === 'reed' ? .062 : .1); if (hot) play('pipe', m + 12, from + at, len * .7, .026);
      if (duet || hot && lead === 'reed') { const tones = chordAt(row, bar, at < 4 ? 0 : 1); let low = m - 3; while (!tones.includes(low % 12)) low--; play('pipe', low, from + at, len * .85, .045); } // второй голос идёт по аккорду
    }
    await new Promise(done => setTimeout(done));
  }
  return loop;
}

// Тихая подкладка: шум через узкий гуляющий фильтр. Качания укладываются в круг целое число раз, поэтому шва нет
const AIRS = {
  raft: { low: 260, high: 1300, damp: 1.3, waves: 3, calm: .35, volume: .15 }, // волны
  rink: { low: 380, high: 950, damp: .28, waves: 2, calm: .3, volume: .1 },    // ветер подвывает
  roof: { low: 200, high: 520, damp: 1, waves: 2, calm: .55, volume: .15 },     // город внизу
};
async function air(rate, { low, high, damp, waves, calm }) {
  const size = rate * 16, loop = new AudioBuffer({ length: size, sampleRate: rate, numberOfChannels: 1 }), out = loop.getChannelData(0), warm = Math.round(rate / 2), raw = new Float32Array(size), TAU = Math.PI * 2; let l = 0, b = 0, f = 0, g = 0;
  for (let i = -warm; i < size; i++) {
    if (i % 64 === 0) { const t = (i + size) % size / size, up = (.5 + .5 * Math.sin(TAU * waves * t)) * .75 + (.5 + .5 * Math.sin(TAU * (waves * 2 + 1) * t + 2)) * .25; f = 2 * Math.sin(Math.PI * low * (high / low) ** up / rate); g = calm + (1 - calm) * up * up; }
    const j = (i + size) % size; raw[j] ||= Math.random() * 2 - 1; l += f * b; b += f * (raw[j] - l - damp * b); if (i >= 0) out[i] = b * g;
    if (i % 48000 === 0) await new Promise(done => setTimeout(done));
  }
  return loop;
}

const LEVEL = .36, FANFARES = [[72, 76, 79, 84, 88], [79, 76, 79, 84, 91], [72, 79, 76, 84, 88]], SIGHS = [[67, 64, 60], [69, 65, 60], [67, 63, 60]];

export function sounds(game) {
  const { S } = game, songs = [], airs = {}, pulls = new Map(); let song, playing, tick = 0, last = 0, loud = 0, base = LEVEL, wind, blowing = null;
  const place = () => FALL[S.arena] ? S.arena : 'bar';
  const { sampleRate } = Pult.audio.context; wire(Pult.audio.context); // шина заранее: свежий ограничитель первые мгновения глушит звук
  (async () => { songs[0] = await polka(sampleRate, false); for (const k in AIRS) airs[k] = await air(sampleRate, AIRS[k]); songs[1] = await polka(sampleRate, true); })().catch(e => console.warn('Дзынь: музыка не собралась', e));
  const beast = () => place() === 'raft' || place() === 'rink' ? .5 : 1; // в баре и на крыше кот, в море и на льду кто-то больше
  function duck(to, hold) { // музыка расступается перед главным
    if (!song) return; const t = Pult.audio.context.currentTime; song.volume.cancelScheduledValues(t); song.volume.setTargetAtTime(base * to, t, .02); song.volume.setTargetAtTime(base, t + hold, .25);
  }
  function hit(e) {
    const now = Pult.audio.context.currentTime, power = Math.min(1, e.v / 20) ** .8, level = e.block ? .9 : .22 + .78 * power;
    if (now - last < .04 && level < loud * 1.35) return; last = now; loud = level; // в свалке слышен самый сильный удар
    const heavy = Math.max(0, Math.min(1, (e.v - 12) / 12)), v = voice(heavy > .5 ? MAIN : HIT, e.x);
    if (heavy) { tone(v, vary(210), .16 + .14 * heavy, .55 * heavy, { type: 'triangle', to: 55 }); noise(v, vary(620, .2), 170, .1 + .1 * heavy, .9 * heavy, { q: .8 }); clink(v, .5 * heavy, rand(.03, .06)); if (heavy > .5) duck(.55, .15); } // полный замах: бьёт низом
    if (e.thud) { tone(v, vary(230, .12), .15, .3 * level + .1, { to: 80, type: 'triangle' }); noise(v, vary(700, .2), 300, .07, .5 * level); clink(v, .4 * level); }
    else if (e.block) { tone(v, vary(330), .25, .28, { type: 'triangle', to: 255 }); tone(v, vary(660), .12, .1, { type: 'triangle' }); clink(v, .85); }
    else clink(v, level);
  }
  // Замах: тихое натяжение ползёт вверх. Кадры не идут (пауза, 3-2-1, итоги), и через миг тон гаснет сам
  function pull() {
    const c = Pult.audio.context, t = c.currentTime; if (c.state !== 'running') return;
    for (const [m, p] of pulls) if (S.phase !== 'play' || !m.aim || m.out || !S.mugs.includes(m)) { pulls.delete(m); if (p.o) { p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime(0, t, .012); p.o.stop(t + .1); } }
    if (S.phase !== 'play') return; const sing = Math.max(1, [...pulls.values()].filter(q => q.o).length);
    for (const m of S.mugs) {
      if (!m.player || !m.aim || m.out || !(m.charge > .12)) continue; let p = pulls.get(m);
      if (!p) { p = { o: null, full: false }; pulls.set(m, p); }
      if (!p.o && [...pulls.values()].filter(q => q.o).length < PULLS) { p.o = c.createOscillator(); p.g = c.createGain(); p.o.type = 'triangle'; p.g.gain.value = 0; p.o.connect(p.g).connect(bus); p.o.onended = () => p.g.disconnect(); p.o.start(t); }
      const f = hz([57, 60, 62, 64, 67, 55, 65, 59][Math.max(0, S.seats.findIndex(s => s.id === m.id)) % 8] + key) * 2 ** m.charge; // у каждого своя нота, за замах проходит октаву
      if (p.o) { p.o.frequency.setTargetAtTime(f, t, .03); p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime((.007 + .014 * m.charge) * (p.full ? .55 : 1) / sing ** .25, t, .03); p.g.gain.setTargetAtTime(0, t + .15, .03); }
      if (m.charge >= 1 && !p.full) { p.full = true; const v = voice(MINOR, m.x); tone(v, f * 2, .07, .035, { type: 'triangle' }); tone(v, f * 3, .1, .035, { type: 'triangle', at: .06 }); } // готово
    }
  }
  function pickup(e) {
    const v = voice(MAIN, e.x), k = vary(1, .03), n = (m, at, time, volume, o) => tone(v, hz(m + key) * k, time, volume, { at, type: 'triangle', ...o });
    switch (e.kind) {
      case 'big': tone(v, 95 * k, .5, .3, { type: 'sawtooth', to: 235 * k, attack: .05 }); tone(v, 190 * k, .5, .25, { type: 'triangle', to: 470 * k, attack: .05 }); for (const at of [.42, .62]) { tone(v, 190 * k, .16, .45, { at, type: 'triangle', to: 60 }); noise(v, 420, 160, .1, .6, { at }); } break; // растёт и топает
      case 'pepper': noise(v, 2200, 7500, .5, .28, { attack: .08, q: .7 }); [69, 72, 76, 81, 84, 88].forEach((m, i) => n(m, i * .045, .09, .11, { type: 'square' })); break; // шипит и взлетает
      case 'shield': for (const from of [0, .24]) for (let i = 0; i < 5; i++) tone(v, (i % 2 ? 2350 : 2050) * k, .045, .17, { at: from + i * .034 }); n(72, .46, .4, .15); n(79, .5, .45, .15); break; // свисток спасателя
      case 'boom': noise(v, 3000, 500, .13, 1.3, { q: .6 }); tone(v, 240 * k, .2, .5, { to: 60, type: 'triangle' }); for (let i = 0; i < 9; i++) noise(v, rand(2800, 6500), 2500, .03, rand(.15, .35), { at: .1 + Math.random() * .5, q: 3 }); duck(.4, .35); break; // хлопок и конфетти
      case 'ice': [100, 96, 93, 88, 84].forEach((m, i) => { n(m, i * .07, .4, .12, { type: 'sine' }); n(m + 7, i * .07 + .01, .2, .05, { type: 'sine' }); }); noise(v, 6500, 2600, .6, .1, { attack: .1, type: 'highpass' }); break; // хрусталь вниз и холодок
      case 'swirl': [[330, 760], [760, 400], [400, 920], [920, 300]].forEach(([a, b], i) => { tone(v, a * k, .16, .16, { at: i * .14, to: b * k, type: 'triangle', attack: .02 }); tone(v, a * k * 1.06, .16, .08, { at: i * .14, to: b * k * 1.06, attack: .02 }); }); break; // туда-сюда
      default: for (let i = 0; i < 4; i++) tone(v, (230 + i * 70) * k, .09, .32, { at: i * .1, to: (430 + i * 110) * k }); clink(v, .8, .44); // наливают, и звон
    }
  }
  return {
    event(e) {
      let v;
      switch (e.type) {
        case 'intro': v = voice(MAIN); S.mugs.forEach((_, i) => clink(v, .55, .25 + i * .09 + rand(0, .03), hz(GLASS[i % 5] + key - (i < 5 ? 12 : 0)))); if (S.rule.cat && (S.arena === 'bar' || S.arena === 'rink')) Pult.after(.9, () => meow(voice(MAIN), beast())); break;
        case 'go': v = voice(MAIN); [72, 76, 84].forEach((m, i) => tone(v, hz(m + key) * vary(1, .003), .5, .15, { type: 'triangle', at: i * rand(0, .02) })); clink(v, .8); clink(v, .8, rand(.04, .07)); duck(.5, .3); break;
        case 'push': { // слабый только шуршит, полный замах срывается с места с басом
          const p = Math.max(0, Math.min(1, e.power ?? 0)), big = Math.max(0, (p - .4) / .6); v = voice(big > .3 ? HIT : MINOR, e.x, vary(1, .15)); noise(v, vary(600, .2), vary(1900 + 1300 * big, .2), vary(.14 + .14 * big, .2), .42 + .5 * big, { attack: .02 });
          if (big) { tone(v, vary(170, .1), .2, .42 * big, { type: 'triangle', to: 60 }); tone(v, vary(420, .1), .14, .13 * big, { type: 'triangle', to: 1050 }); } break;
        }
        case 'brace': v = voice(HIT, e.x); tone(v, vary(230, .1), .12, .3, { type: 'triangle', to: 130 }); noise(v, vary(900, .2), 400, .06, .35); break;
        case 'hit': hit(e); break;
        case 'drop': { // свист вниз, а тому, кто столкнул, монетка
          v = voice(MAIN, e.x); const f = vary(1150, .14); tone(v, f, place() === 'roof' ? .95 : vary(e.last ? .75 : .55, .1), .16, { type: 'triangle', to: f * rand(.2, .28), attack: .02 });
          if (e.n) for (let i = 0; i <= Math.min(3, e.n); i++) tone(v, hz([88, 93, 96, 100][i] + key) * vary(1, .004), .16, .1, { type: 'triangle', at: .1 + i * .07 }); break;
        }
        case 'smash': FALL[place()](voice(MAIN, e.x)); duck(.6, .2); break;
        case 'refill': { const f = vary(300, .1); v = voice(HIT); tone(v, f, .24, .2, { to: f * 3, type: 'triangle' }); noise(v, vary(500, .2), 1500, .22, .2, { attack: .05 }); break; }
        case 'land': v = voice(HIT, e.x); clink(v, .55); tone(v, vary(170, .1), .12, .3, { to: 85, type: 'triangle' }); break;
        case 'throw': noise(voice(MINOR, 0, vary(1, .2)), vary(1300, .2), vary(3200, .15), .11, .45, { attack: .015 }); break;
        case 'nut': v = voice(HIT, e.x); tone(v, vary(780, .12), .06, .1, { type: 'square' }); noise(v, vary(1800, .2), 900, .04, .4); clink(v, .3); break;
        case 'crack': { v = voice(MAIN); const k = vary(1, .1); [0, .34, .64, .9, 1.12, 1.3, 1.44].forEach((at, i) => { SPLIT[place()](v, .8 + i * .06, at + rand(0, .03)); if (i < 5 && SPLIT[place()] === snap) tone(v, vary(105 + i * 14) * k, .2, .1, { type: 'sawtooth', to: (150 + i * 20) * k, at: at + .05, attack: .05 }); }); duck(.35, 1.45); break; } // треск всё чаще: кольцо сейчас упадёт
        case 'ring': v = voice(MAIN); noise(v, vary(700, .15), 90, .7, .7, { type: 'lowpass' }); tone(v, vary(120, .1), .5, .45, { to: 38 }); for (let i = 0; i < 4; i++) SPLIT[place()](v, rand(.4, .75), i * .09 + rand(0, .05)); if (place() === 'raft' || place() === 'rink') splash(v, .8, .3); duck(.4, .5); break;
        case 'warn': { v = voice(MAIN); const f = vary(700, .07); [0, .2, .4, .56].forEach((at, i) => { tone(v, f * (1 + i * .12), .13, .17, { type: 'square', to: f * (1.35 + i * .12), at }); tone(v, f / 2, .13, .22, { type: 'triangle', at }); }); duck(.35, .95); break; } // «мр-мр-мр», лапа уже занесена
        case 'paw': v = voice(MAIN); noise(v, vary(400, .2), vary(1900, .15), .25, 1, { attack: .04 }); if (Math.random() < .4 && (S.arena === 'bar' || S.arena === 'rink')) meow(voice(MAIN), beast()); break;
        case 'pass': { v = voice(MAIN); const f = vary(880, .05); tone(v, f, .09, .11, { type: 'square' }); tone(v, f * 1.5, .14, .11, { type: 'square', at: .07 }); noise(v, 3000, 6000, .25, .12, { at: .05 }); break; }
        case 'boom': v = voice(MAIN); noise(v, vary(1100, .15), 70, vary(1, .15), .9, { type: 'lowpass' }); noise(v, vary(1500, .2), 300, .3, .6); tone(v, vary(130, .1), .8, .55, { to: 30 }); for (let i = 0; i < 5; i++) noise(v, rand(900, 2600), 600, .05, rand(.15, .35), { at: rand(.2, .8) }); duck(.15, .8); break;
        case 'item': { v = voice(HIT, e.x); const f = vary(1700, .1); tone(v, f, 1.05, .05, { to: f * .38, attack: .25 }); tone(v, f * 1.012, 1.05, .04, { to: f * .385, attack: .25 }); break; } // свистит, пока падает
        case 'itemland': { v = voice(HIT, e.x); const f = vary(300, .16); tone(v, f, .09, .3, { type: 'triangle', to: f * .5 }); tone(v, f * .8, .14, .22, { type: 'triangle', to: f * 1.7, at: .08 }); [88, 93].forEach((m, i) => tone(v, hz(m + key) * vary(1, .004), .16, .08, { at: .1 + i * .06 })); break; }
        case 'pick': pickup(e); break;
        case 'save': { v = voice(MAIN, e.x); const f = vary(170, .08); tone(v, f, .3, .42, { type: 'triangle', to: f * 3.6 }); tone(v, f * 3.6, .22, .2, { type: 'triangle', to: f * 2.4, at: .28 }); [79, 84, 88].forEach((m, i) => tone(v, hz(m + key), .22, .13, { type: 'triangle', at: .2 + i * .07 })); duck(.5, .35); break; } // пружина вернула
        case 'choose': v = voice(MAIN); [67, 72, 76, 79].forEach((m, i) => tone(v, hz(m) * vary(1, .003), .4, .12, { type: 'triangle', at: i * .08 })); clink(v, .5, .34); break;
        case 'vote': { const i = Math.max(0, S.seats.findIndex(s => s.id === e.id)); v = voice(HIT); const f = hz([72, 74, 76, 79, 81, 84, 86, 88][i % 8]) * vary(1, .004); tone(v, f, .12, .24, { type: 'triangle' }); tone(v, f * 2, .06, .09, { at: .02 }); break; }
        case 'arena': { v = voice(MAIN, 0, .7); const to = place(); if (to === 'raft') { snap(v, .5); splash(v, .8, .08); } else if (to === 'rink') { icy(v, .8); icy(v, .5, .13); noise(v, 900, 2400, .4, .3, { at: .1, attack: .15, q: 3 }); } else if (to === 'roof') { noise(v, 400, 1300, .7, .6, { attack: .3, q: 3 }); FALL.roof(v); } else { clink(v, 1); clink(v, .8, .1); } break; }
        case 'over': {
          v = voice(MAIN); const tune = pick(e.id ? FANFARES : SIGHS), gap = e.id ? .09 : .2;
          tune.forEach((m, i) => { const at = .35 + i * vary(gap, .05), f = hz(m + key), end = i === tune.length - 1; tone(v, f, end ? .9 : .4, .17, { type: 'triangle', at }); tone(v, f * 1.005, end ? .7 : .3, .05, { type: 'sawtooth', at }); });
          if (e.id) for (let i = 0; i < 3; i++) clink(v, .5, .9 + i * .11 + rand(0, .04)); duck(.35, 1.4); break; // победителю чокаются
        }
      }
    },
    draw(dt) {
      if (!dt) return; pull(); const now = Pult.audio.context.currentTime, level = S.phase === 'choose' ? LEVEL * .5 : LEVEL, here = airs[S.arena] ? S.arena : null; // пока выбирают место, музыка тише
      if (level !== base) { base = level; if (song) { song.volume.cancelScheduledValues(now); song.volume.setTargetAtTime(base, now, .3); } }
      if (here !== blowing) { if (wind) { wind.volume.cancelScheduledValues(now); wind.stop(.8); } blowing = here; wind = here && Pult.audio.play(airs[here], { volume: 0, loop: true, music: true }); wind?.volume.setTargetAtTime(AIRS[here].volume, now, .4); }
      const hot = S.round === S.rounds, next = songs[hot ? 1 : 0]; // не успела собраться: доиграет прежняя
      if (next && next !== playing) { if (song) { song.volume.cancelScheduledValues(Pult.audio.context.currentTime); song.stop(.3); } playing = next; key = hot ? 2 : 0; song = Pult.audio.play(next, { volume: base, loop: true, music: true }); }
      if (S.bomb && (tick -= dt) <= 0) { tick = .1 + S.bomb.left * .075; const v = voice(HIT); tone(v, 1250 + 900 * (1 - Math.min(1, S.bomb.left / 6.5)), .045, .1, { type: 'square' }); } // фитиль: чаще и выше
    },
  };
}

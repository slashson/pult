// Инструменты и звуки «Потеряшек»: считаются один раз в готовые волны, дальше только проигрываются.
// Так на каждую ноту уходит два узла, а отклик мгновенный.
const TAU = Math.PI * 2;
export const hz = midi => 440 * 2 ** ((midi - 69) / 12);

function dice(seed) { // своя случайность: волны одинаковы при каждом запуске
  let s = seed | 0;
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/* ---------- кирпичики: каждый подмешивает себя в готовый массив ---------- */

// Колебание с постоянной частотой и затуханием: tau это время, за которое громкость падает в e раз
function ring(out, sr, at, f, amp, tau, attack = .002, phase = 0) {
  if (f > sr * .45) return;
  const from = Math.round(at * sr), w = TAU * f / sr, k = 2 * Math.cos(w), fall = Math.exp(-1 / (tau * sr)), rise = Math.max(1, attack * sr);
  let a = Math.sin(phase - w), b = Math.sin(phase - 2 * w), e = amp;
  for (let i = from, n = 0; i < out.length; i++, n++) {
    const s = k * a - b; b = a; a = s;
    out[i] += s * e * (n < rise ? n / rise : 1); e *= fall;
    if (n > rise && e < 1e-5) break;
  }
}

// Огибающие считаем раз в 16 отсчётов, между ними прямая: загрузка быстрее в несколько раз
const STEP = 16;

// Скользящий тон. freq(p) и env(p), где p это доля пройденного от 0 до 1. Обертоны смягчают или заостряют голос
function slide(out, sr, at, dur, freq, env, amp, harmonics = [1]) {
  const from = Math.round(at * sr), n = Math.round(dur * sr);
  let phase = 0, f = freq(0), df = 0, e = env(0), de = 0;
  for (let i = 0; i < n && from + i < out.length; i++) {
    if (i % STEP === 0) { const p = Math.min(1, (i + STEP) / n); df = (freq(p) - f) / STEP; de = (env(p) - e) / STEP; }
    f += df; e += de; phase += f / sr;
    let last = 0, sin = Math.sin(TAU * phase), s = harmonics[0] * sin; // каждый следующий обертон из двух прошлых, без нового синуса
    if (harmonics.length > 1) { const k = 2 * Math.cos(TAU * phase); for (let h = 1; h < harmonics.length; h++) { const next = k * sin - last; last = sin; sin = next; s += harmonics[h] * sin; } }
    out[from + i] += s * amp * e;
  }
}

// Шум через полосовой фильтр, который едет вместе со временем. q около .5 это «ткань», около 5 уже свист
function hiss(out, sr, at, dur, freq, q, env, amp, seed) {
  const rnd = dice(seed), from = Math.round(at * sr), n = Math.round(dur * sr);
  let low = 0, band = 0, soft = 0, f = 0, e = env(0), de = 0;
  for (let i = 0; i < n && from + i < out.length; i++) {
    if (i % STEP === 0) { f = 2 * Math.sin(Math.PI * Math.min(freq(i / n), sr / 7) / sr); de = (env(Math.min(1, (i + STEP) / n)) - e) / STEP; }
    e += de;
    low += f * band; const high = rnd() * 2 - 1 - low - band / q; band += f * high;
    soft += Math.min(.9, f * 1.6) * (band - soft); out[from + i] += soft / Math.sqrt(q) * amp * 1.25 * e; // второй фильтр снимает песок сверху
  }
}

const pat = (sharp = 5, rise = .04) => p => Math.min(1, p / rise) * Math.exp(-sharp * p) * Math.min(1, (1 - p) * 8); // шлепок
const hill = (top = .4) => p => Math.sin(Math.PI * (p < top ? p / top / 2 : .5 + (p - top) / (1 - top) / 2)) ** 1.5; // холмик
const line = (a, b) => p => a * (b / a) ** p;

function polish(out, sr, peak, tail = .02) { // без постоянной составляющей, со спокойным концом и точной громкостью
  let x = 0, y = 0, top = 1e-9;
  const k = 1 - TAU * 28 / sr, n = Math.min(out.length, Math.round(tail * sr));
  for (let i = 0; i < out.length; i++) { const v = out[i]; y = v - x + k * y; x = v; out[i] = y; }
  for (let i = 0; i < n; i++) out[out.length - 1 - i] *= i / n;
  for (const v of out) top = Math.max(top, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i] *= peak / top;
  return out;
}

/* ---------- инструменты ---------- */

// Щипок струны: волна бегает по кольцу и глохнет. Настоящая частота получается чуть другой, её и запоминаем
function pluck(sr, f, dur, { bright, hold, spot, seed }) {
  const size = Math.max(8, Math.round(sr / f - .5)), loop = new Float32Array(size), rnd = dice(seed), out = new Float32Array(Math.round(dur * sr));
  for (let n = 1; n < Math.min(size / 2, bright * 5); n++) { // случайные фазы: без острых пиков, как у пальца, а не у молоточка
    const amp = Math.sin(n * Math.PI * spot) / n * Math.exp(-n / bright), phase = rnd() * TAU;
    for (let i = 0; i < size; i++) loop[i] += amp * Math.sin(TAU * n * i / size + phase);
  }
  const real = sr / (size + .5), keep = Math.exp(-1 / (hold * real));
  for (let i = 0, last = loop[size - 1], body = 0; i < out.length; i++) {
    const at = i % size, v = loop[at];
    loop[at] = (v + last) * .5 * keep; last = v;
    body += .35 * (v - body); out[i] = (v * .45 + body * .55) * Math.min(1, i / (sr * .0035));
  }
  return { data: out, f: real };
}

function modal(sr, f, dur, parts, knock = 0) { // ударные с высотой: у каждого призвука своё затухание
  const out = new Float32Array(Math.round(dur * sr));
  for (const [ratio, amp, tau, attack] of parts) ring(out, sr, 0, f * ratio, amp, tau, attack);
  if (knock) hiss(out, sr, 0, .03, () => Math.min(2600, f * 3), .8, pat(7), knock, 11);
  return { data: out, f };
}

function piano(sr, f, dur) {
  const parts = [], long = Math.min(1.5, 1.1 * (260 / f) ** .45);
  for (let n = 1; n <= 13; n++) {
    const ratio = n * Math.sqrt(1 + .0005 * n * n), amp = Math.abs(Math.sin(n * Math.PI / 7.3)) / n ** 1.55;
    parts.push([ratio, amp, long / (1 + .4 * n), .003]);
    if (n < 5) parts.push([ratio * 1.0011, amp * .5, long * 1.3 / (1 + .3 * n), .004]); // вторая струна чуть расстроена
  }
  return modal(sr, f, dur, parts, .12);
}

// Протяжные голоса: волна ровно в две секунды замкнута в кольцо, конец сходится с началом
function drone(sr, f, harmonics, { voices = [0], wobble = 0, rate = 5 }) {
  const N = Math.round(sr * 2), out = new Float32Array(N), table = new Float32Array(2049), cycles = Math.round(f * 2);
  for (let i = 0; i <= 2048; i++) harmonics.forEach((a, h) => { if (f * (h + 1) < sr * .4) table[i] += a * Math.sin(TAU * i / 2048 * (h + 1)); });
  voices.forEach((off, v) => {
    const step = (cycles + off) / N, w = TAU * (rate * 2 + v) / N, k = 2 * Math.cos(w); let a = Math.sin(-w), b = Math.sin(-2 * w);
    for (let i = 0; i < N; i++) {
      const s = k * a - b; b = a; a = s;
      let p = step * i + wobble * s + v * .31 + 4; p = (p - (p | 0)) * 2048;
      const j = p | 0; out[i] += table[j] + (table[j + 1] - table[j]) * (p - j);
    }
  });
  return { data: out, f: cycles / 2, loop: true };
}

// [низ, верх, шаг] в MIDI и чем считать ноту
const INSTRUMENTS = {
  pizz:    [[43, 91, 4], (sr, f) => pluck(sr, f, .9, { bright: 6, hold: .2, spot: .23, seed: 3 })],
  bass:    [[28, 62, 4], (sr, f) => pluck(sr, f, 1.5, { bright: 4, hold: .5, spot: .3, seed: 8 })],
  marimba: [[48, 96, 6], (sr, f) => modal(sr, f, .9, [[1, 1, .22 * (440 / f) ** .4, .002], [3.98, .22, .05], [9.7, .06, .018]], .1)],
  vibes:   [[53, 93, 6], (sr, f) => modal(sr, f, 2.6, [[1, 1, .8, .004], [1.0024, .35, .9, .004], [4.0, .13, .22], [10.1, .02, .05]], .03)],
  piano:   [[43, 91, 5], (sr, f) => piano(sr, f, 2.2)],
  box:     [[60, 100, 6], (sr, f) => modal(sr, f, 1.8, [[1, 1, .5, .002], [2.0, .16, .3], [3.01, .1, .18], [5.4, .1, .07], [8.9, .03, .03]], .05)],
  reed:    [[43, 91, 8], (sr, f) => drone(sr, f, [1, .07, .42, .05, .2, .03, .08, .02, .03], { wobble: .012 })],
  flute:   [[60, 96, 6], (sr, f) => drone(sr, f, [1, .24, .09, .03], { wobble: .03, rate: 5 })],
  pad:     [[45, 84, 8], (sr, f) => drone(sr, f, [1, .42, .24, .13, .07, .04, .02], { voices: [0, 1, -1], wobble: .01, rate: 3 })],
  // Кухня: кастрюля поёт почти как стальной барабан, верхние призвуки мимо нот, как у настоящей посуды
  pot:     [[53, 95, 6], (sr, f) => modal(sr, f, 1, [[1, 1, .24 * (440 / f) ** .35, .002], [1.004, .3, .3, .003], [2.01, .42, .13], [2.93, .17, .07], [4.41, .12, .04], [6.7, .06, .02]], .14)],
  // Ночник: подушка почти без верха, три голоса медленно расходятся и сходятся
  glow:    [[48, 84, 9], (sr, f) => drone(sr, f, [1, .2, .1, .03, .015], { voices: [0, 1, -1], wobble: .02, rate: 1 })],
  pulse:   [[34, 62, 7], (sr, f) => modal(sr, f, .7, [[1, 1, .16, .018], [2, .34, .1, .014], [3, .1, .05, .01]])],
  // Молоко: смычок, жужжит и тревожится
  bow:     [[38, 86, 8], (sr, f) => drone(sr, f, [1, .62, .44, .3, .2, .16, .1, .07, .05, .03], { voices: [0, 1], wobble: .02, rate: 6 })],
};

const DRUMS = {
  shaker: (sr, o) => hiss(o(.09), sr, 0, .09, () => 5200, .8, hill(.3), 1, 21),
  sweep:  (sr, o) => hiss(o(.42), sr, 0, .42, p => 2300 + 1500 * Math.sin(Math.PI * p), .6, hill(.45), 1, 22),
  brush:  (sr, o) => { const b = o(.16); hiss(b, sr, 0, .16, line(3400, 2200), .6, pat(6, .02), 1, 23); slide(b, sr, 0, .07, line(230, 170), pat(5), .25); },
  ride:   (sr, o) => { const b = o(.4); for (const [f, a] of [[3170, .5], [4390, .4], [5230, .35], [6710, .25]]) ring(b, sr, 0, f, a, .09); hiss(b, sr, 0, .08, () => 6000, .8, pat(6), .9, 24); },
  kick:   (sr, o) => { const b = o(.2); slide(b, sr, 0, .2, line(120, 52), pat(5, .03), 1); hiss(b, sr, 0, .03, () => 700, .6, pat(4), .3, 25); },
  wood:   (sr, o) => { const b = o(.12); ring(b, sr, 0, 920, 1, .018); ring(b, sr, 0, 1490, .4, .012); },
  snare:  (sr, o) => { const b = o(.12); hiss(b, sr, 0, .12, line(2800, 1700), .5, pat(7, .02), 1, 26); slide(b, sr, 0, .06, line(260, 190), pat(4), .5); },
  drip:   (sr, o) => { const b = o(.16); slide(b, sr, 0, .13, p => 700 + 900 * p ** 2.2, pat(4, .05), 1); },
  air:    (sr, o) => { const b = o(5.2); hiss(b, sr, 0, 5.2, p => 420 + 520 * Math.sin(Math.PI * p) ** 2, 1.4, hill(.5), 1, 27); },
  // Посуда: ложки стучат парой, крышка закрытая и открытая, чугунная сковорода вместо большого барабана
  spoons: (sr, o) => { const b = o(.14); for (const [t, a] of [[0, .7], [.016, 1]]) { ring(b, sr, t, 1780, a * .6, .014, .0008); ring(b, sr, t, 2930, a * .5, .02, .0008); ring(b, sr, t, 4270, a * .22, .012, .0008); hiss(b, sr, t, .02, () => 3000, .8, pat(6), a * .5, 28); } },
  lid:    (sr, o) => { const b = o(.16); for (const [f, a] of [[1870, .3], [2510, .4], [3340, .4], [4720, .3], [5930, .2]]) ring(b, sr, 0, f, a, .022, .001); hiss(b, sr, 0, .08, () => 5200, .7, pat(6, .02), .8, 29); },
  crash:  (sr, o) => { const b = o(1.1); for (const [f, a, t] of [[612, .3, .3], [1043, .4, .34], [1571, .42, .3], [2210, .34, .22], [2963, .28, .16], [4130, .2, .1]]) { ring(b, sr, 0, f, a, t, .002); ring(b, sr, 0, f * 1.006, a * .7, t * .9, .002); } hiss(b, sr, 0, .1, () => 4200, .7, pat(6, .02), .6, 30); },
  pan:    (sr, o) => { const b = o(.34); slide(b, sr, 0, .16, line(150, 74), pat(5, .03), 1); for (const [f, a, t] of [[262, .4, .07], [433, .3, .06], [791, .16, .04], [1290, .1, .03]]) ring(b, sr, 0, f, a, t, .0015); },
};

/* ---------- звуки игры ---------- */

const G4 = 67, C5 = 72, D5 = 74, E5 = 76, F5 = 77, G5 = 79, A5 = 81, C6 = 84, E6 = 88, G6 = 91;
const bell = (b, sr, at, midi, amp, tau = .28) => { const f = hz(midi); ring(b, sr, at, f, amp, tau); ring(b, sr, at, f * 2, amp * .18, tau * .6); ring(b, sr, at, f * 3.98, amp * .12, tau * .2); };
const cloth = (b, sr, at, dur, a, z, amp, seed) => hiss(b, sr, at, dur, line(a, z), .6, hill(.3), amp, seed);
const ratchet = (b, sr, n, gap, amp) => { for (let i = 0; i < n; i++) { ring(b, sr, i * gap, 780 + i * 70, amp * (.6 + .4 * i / n), .009); hiss(b, sr, i * gap, .02, () => 2100, .7, pat(5), amp * .5, 60 + i); } };
const creak = (b, sr, at, dur, from, to, amp) => { // скрип: струна цепляется и срывается, срывы всё чаще
  let t = 0, i = 0;
  while (t < dur) { const p = t / dur; ring(b, sr, at + t, 640 + 260 * p + (i % 3) * 23, amp * Math.sin(Math.PI * Math.min(1, p + .08)), .006); ring(b, sr, at + t, 1510 + 300 * p, amp * .35, .004); t += 1 / line(from, to)(p); i++; }
};

// имя: [длина, громкость пика, тональный ли, как сделать]. Тональные подстраиваются под музыку
const crumbs = (b, sr, at, dur, n, amp, from, to, seed) => { // россыпь: крупинки гуще в начале, каждая своей высоты
  const rnd = dice(seed);
  for (let i = 0; i < n; i++) { const p = (i + rnd()) / n, t = at + dur * p ** 1.5, f = line(from, to)(p) * (.7 + .6 * rnd()), a = amp * (1 - .8 * p) * (.4 + .6 * rnd()); hiss(b, sr, t, .012 + .02 * rnd(), () => f, 1.2, pat(5, .06), a, seed + i); ring(b, sr, t, f * .8, a * .3, .005); }
};
const roll = (b, sr, at, dur, from, to, amp) => { // подшипник: шарики стучат, from и to это стуков в секунду в начале и в конце
  for (let t = 0, i = 0; t < dur; t += 1 / line(from, to)(t / dur), i++) { const a = amp * (.75 + .25 * (i % 2)) * Math.min(1, (dur - t) / dur * 3); ring(b, sr, at + t, 1460 + (i % 3) * 170, a, .006); ring(b, sr, at + t, 520, a * .5, .008); }
};

const SOUNDS = {
  jump:      [.17, .25, 0, (b, sr) => { cloth(b, sr, 0, .12, 600, 2100, .5, 31); slide(b, sr, 0, .15, line(250, 500), pat(3.4, .06), .8, [1, .16, .05]); }],
  land:      [.14, .27, 0, (b, sr) => { slide(b, sr, 0, .12, line(175, 78), pat(4.5, .03), 1, [1, .2]); cloth(b, sr, 0, .09, 1200, 450, .7, 32); }],
  step:      [.06, .085, 0, (b, sr) => { hiss(b, sr, 0, .05, line(1300, 600), .6, pat(5, .08), .8, 33); slide(b, sr, 0, .05, line(210, 130), pat(4, .06), .5); }],
  grip:      [.15, .22, 0, (b, sr) => { cloth(b, sr, 0, .06, 700, 1100, .8, 34); cloth(b, sr, .055, .08, 1000, 500, .8, 35); slide(b, sr, .01, .1, line(300, 235), pat(4), .7, [1, .3, .1]); }],
  hook:      [.3, .3, 0, (b, sr) => { ring(b, sr, 0, 830, .9, .02); ring(b, sr, .035, 1180, .9, .024); ring(b, sr, .035, 2360, .16, .09); slide(b, sr, .03, .09, line(210, 150), pat(4), .6); cloth(b, sr, 0, .07, 900, 600, .3, 36); }],
  release:   [.13, .2, 0, (b, sr) => { ring(b, sr, 0, 1040, .7, .013); slide(b, sr, .005, .1, line(330, 520), pat(4), .55, [1, .2]); cloth(b, sr, 0, .1, 900, 1900, .5, 37); }],
  yank:      [.34, .33, 0, (b, sr) => { slide(b, sr, 0, .32, p => p < .45 ? 170 * (3.6) ** (p / .45) : 612 - 90 * (p - .45) + 34 * Math.sin(p * 60) * (1 - p), pat(2.6, .08), .8, [1, .35, .16, .06]); cloth(b, sr, 0, .2, 600, 2600, .7, 38); }],
  taut:      [.42, .22, 0, (b, sr) => { creak(b, sr, 0, .24, 34, 80, .8); for (const [n, a] of [[1, .5], [2, .3], [3, .16], [4, .07]]) ring(b, sr, .16, 233 * n, a, .09 / n ** .4, .004); }],
  pop:       [.46, .33, 0, (b, sr) => { slide(b, sr, 0, .05, line(420, 1100), hill(.6), .9); slide(b, sr, .05, .38, p => 620 * .3 ** p * (1 + .07 * Math.sin(p * 44)), pat(2.4, .06), .55, [1, .3, .1]); cloth(b, sr, .02, .2, 1600, 500, .4, 39); }],
  respawn:   [.5, .28, 0, (b, sr) => { [330, 440, 590].forEach((f, i) => slide(b, sr, i * .085, .12, line(f * .8, f * 1.25), pat(3.4, .08), .7, [1, .15])); cloth(b, sr, .2, .2, 500, 2000, .5, 40); ring(b, sr, .27, 1175, .22, .06); }],
  spoolHalf: [.6, .27, 1, (b, sr) => { ratchet(b, sr, 4, .045, .6); bell(b, sr, .19, G5, .7, .12); }],
  spool:     [1.3, .36, 1, (b, sr) => { ratchet(b, sr, 6, .035, .45); [C5, E5, G5, C6].forEach((m, i) => bell(b, sr, .2 + i * .085, m, .6, i === 3 ? .3 : .2)); }],
  button:    [.75, .28, 1, (b, sr) => { bell(b, sr, 0, G5, .5, .07); bell(b, sr, .07, E6, .75, .17); ring(b, sr, .07, hz(E6) * 2.76, .12, .05); }],
  plateDown: [.2, .3, 0, (b, sr) => { slide(b, sr, 0, .13, line(250, 125), pat(4, .03), 1, [1, .25]); ring(b, sr, .028, 690, .5, .014); cloth(b, sr, 0, .07, 700, 400, .4, 41); }],
  plateUp:   [.16, .2, 0, (b, sr) => { slide(b, sr, 0, .13, line(150, 300), pat(4, .05), 1, [1, .2]); ring(b, sr, .02, 930, .35, .011); }],
  door:      [.62, .3, 0, (b, sr) => { let t = 0, i = 0; while (t < .5) { const p = t / .5; hiss(b, sr, t, .016, () => 1300 + 1900 * p, 1.1, pat(4, .1), .75 * (.55 + .45 * Math.sin(Math.PI * p)), 70 + i++); t += 1 / (42 + 85 * p); } ring(b, sr, .52, 760, .8, .016); slide(b, sr, .515, .09, line(230, 140), pat(4), .7); }],
  bounce:    [.36, .34, 0, (b, sr) => { cloth(b, sr, 0, .09, 500, 1300, .5, 42); slide(b, sr, 0, .34, p => 150 * 3 ** Math.min(1, p * 1.7) * (1 + .11 * Math.sin(p * 40) * (1 - p)), pat(2.8, .05), 1, [1, .3, .12]); }],
  headstep:  [.19, .28, 0, (b, sr) => { slide(b, sr, 0, .17, p => 520 + 480 * Math.sin(Math.PI * Math.min(1, p * 1.25)) ** .8, hill(.3), .7, [1, .55, .3, .14, .05]); slide(b, sr, 0, .08, line(190, 110), pat(4), .7); }],
  swoosh:    [.36, .2, 0, (b, sr) => { hiss(b, sr, 0, .34, p => 420 + 1500 * Math.sin(Math.PI * p * .8), 1.1, hill(.4), 1, 43); }],
  robot:     [.42, .24, 0, (b, sr) => { slide(b, sr, 0, .13, () => 370, hill(.25), .8, [1, 0, .4, 0, .16]); slide(b, sr, .15, .22, p => 494 + 60 * p + 14 * Math.sin(p * 40), hill(.2), .8, [1, 0, .4, 0, .16]); slide(b, sr, 0, .4, () => 92, hill(.4), .3, [1, .6, .4, .3]); }],
  exitOne:   [.8, .28, 1, (b, sr) => { slide(b, sr, 0, .1, line(200, 120), pat(4), .8, [1, .2]); bell(b, sr, .06, E5, .5, .15); bell(b, sr, .15, G5, .55, .18); }],
  exitBoth:  [1.5, .36, 1, (b, sr) => { [[0, G4], [.09, C5], [.18, E5], [.27, G5]].forEach(([t, m]) => bell(b, sr, t, m, .45, .22)); for (const m of [E5, G5, C6]) bell(b, sr, .4, m, .42, .32); }],
  // Победа и рассвет это тот же напев: три прыжка, каждый выше
  win:       [2.7, .42, 1, (b, sr) => {
    [[0, G4], [.13, E5], [.26, D5], [.39, G4], [.52, F5], [.65, E5], [.78, G4], [.91, A5], [1.04, G5]].forEach(([t, m]) => { bell(b, sr, t, m, .55, .16); bell(b, sr, t, m - 12, .2, .12); });
    for (const m of [60, G4, E5, G5, C6]) bell(b, sr, 1.24, m, .38, .42);
    [E6, G6].forEach((m, i) => bell(b, sr, 1.4 + i * .1, m, .16, .3));
  }],
  dawn:      [5.2, .38, 1, (b, sr) => {
    for (const [m, a] of [[48, .22], [55, .18], [64, .15], [G4, .12]]) slide(b, sr, 0, 5.1, () => hz(m) * 1, p => Math.sin(Math.PI * Math.min(1, p * 1.05)) ** 1.4, a, [1, .3, .12, .05]);
    [[.3, G4], [.6, E5], [1.05, D5], [1.35, G4], [1.65, E5], [2.1, C5], [2.4, G4], [2.7, C6], [3.15, G5], [3.45, E5]].forEach(([t, m]) => bell(b, sr, t, m, .5, .42));
    for (const m of [C5, G5, E6]) bell(b, sr, 3.8, m, .24, .42);
  }],
  tick:      [.05, .15, 0, (b, sr) => { ring(b, sr, 0, 1180, .8, .008); ring(b, sr, 0, 620, .5, .01); }],
  choose:    [.45, .28, 1, (b, sr) => { ring(b, sr, 0, 640, .5, .012); bell(b, sr, .01, C5, .5, .08); bell(b, sr, .075, G5, .6, .12); }],
  // Вторая очередь: вертушка, канатка, тостер, качели, печенье, кубик
  spinHook:  [.46, .31, 0, (b, sr) => { cloth(b, sr, 0, .06, 800, 1200, .5, 101); ring(b, sr, .012, 830, .9, .02); ring(b, sr, .012, 1245, .6, .05); slide(b, sr, .01, .09, line(220, 150), pat(4), .6); roll(b, sr, .06, .34, 52, 15, .5); }],
  boost:     [.32, .24, 0, (b, sr) => { cloth(b, sr, 0, .24, 500, 2300, .8, 102); slide(b, sr, 0, .26, p => 260 * 2.3 ** (p ** .7), pat(3, .1), .7, [1, .22, .06]); }],
  ready:     [.62, .26, 1, (b, sr) => { bell(b, sr, 0, C6, .5, .07); bell(b, sr, .055, G6, .7, .17); ring(b, sr, .055, hz(G6) * 1.5, .1, .12); }],
  launch:    [.7, .37, 0, (b, sr) => { ring(b, sr, 0, 1040, .5, .012); slide(b, sr, 0, .1, line(190, 90), pat(4), .7); hiss(b, sr, 0, .62, p => 500 + 1900 * Math.sin(Math.PI * Math.min(1, p * 1.15)) ** 1.2, .8, hill(.28), 1, 103); slide(b, sr, .02, .5, p => 240 + 560 * Math.sin(Math.PI * .5 * Math.min(1, p * 1.5)) - 150 * p * p, pat(2.4, .12), .7, [1, .3, .1]); }],
  toastDown: [.5, .3, 0, (b, sr) => { ratchet(b, sr, 5, .034, .4); slide(b, sr, 0, .18, line(330, 190), hill(.6), .4, [1, .3, .15]); ring(b, sr, .18, 610, .9, .025); ring(b, sr, .18, 1330, .4, .03); slide(b, sr, .175, .12, line(200, 95), pat(4), 1, [1, .25]); [311, 467, 702].forEach((f, i) => ring(b, sr, .19, f, .16 / (i + 1), .1)); }],
  toast:     [.95, .41, 1, (b, sr) => { slide(b, sr, 0, .2, line(210, 62), pat(4, .02), 1.1, [1, .3]); slide(b, sr, .01, .5, p => 180 * 2.6 ** Math.min(1, p * 2.4) * (1 + .13 * Math.sin(p * 62) * (1 - p)), pat(2.8, .04), .8, [1, .4, .22, .1]); cloth(b, sr, 0, .3, 700, 2800, .6, 104); bell(b, sr, .035, E6, .62, .24); }],
  crack:     [.24, .27, 0, (b, sr) => { [[0, .8], [.03, 1], [.075, .6], [.12, .4]].forEach(([t, a], i) => { hiss(b, sr, t, .03, line(2700 - i * 260, 1200), .9, pat(6, .04), a, 105 + i); ring(b, sr, t, 540 - i * 60, a * .5, .012); }); }],
  crumble:   [.72, .31, 0, (b, sr) => { slide(b, sr, 0, .16, line(220, 90), pat(4), .4, [1, .25]); hiss(b, sr, 0, .3, line(1500, 500), .6, pat(4, .04), .5, 110); crumbs(b, sr, .01, .62, 26, .9, 2400, 1100, 111); }],
  rideStart: [.42, .28, 0, (b, sr) => { ring(b, sr, 0, 760, .8, .02); ring(b, sr, .02, 1130, .5, .04); slide(b, sr, 0, .08, line(210, 140), pat(4), .6); slide(b, sr, .04, .34, line(85, 230), hill(.6), .5, [1, .5, .36, .2, .1]); roll(b, sr, .04, .32, 18, 60, .35); }],
  rideStop:  [.44, .28, 0, (b, sr) => { slide(b, sr, 0, .22, line(230, 80), pat(2.4, .06), .5, [1, .5, .36, .2, .1]); roll(b, sr, 0, .2, 60, 24, .35); ring(b, sr, .2, 690, 1, .024); ring(b, sr, .2, 1420, .4, .04); slide(b, sr, .195, .1, line(190, 100), pat(4), .9); }],
  saw:       [.4, .33, 0, (b, sr) => { slide(b, sr, 0, .13, line(165, 82), pat(4.5, .03), 1, [1, .25]); [[247, .5, .05], [418, .4, .04], [692, .22, .025]].forEach(([f, a, t]) => ring(b, sr, 0, f, a, t)); ring(b, sr, .004, 1960, .14, .11); creak(b, sr, .07, .2, 26, 60, .3); }],
  push:      [.26, .19, 0, (b, sr) => { crumbs(b, sr, 0, .2, 16, .8, 1500, 1000, 140); hiss(b, sr, 0, .24, p => 700 + 260 * Math.sin(p * 9), .7, hill(.35), .7, 141); slide(b, sr, 0, .2, () => 118, hill(.3), .1, [1, .4, .2]); }],
  splash:    [.8, .35, 0, (b, sr) => { slide(b, sr, 0, .12, line(330, 105), pat(3.4, .04), 1, [1, .2]); hiss(b, sr, .01, .42, line(1700, 600), .5, pat(4, .05), .8, 142); slide(b, sr, .12, .16, p => 190 + 420 * p ** 1.6, hill(.4), .75, [1, .12]); [[.3, 620], [.41, 840], [.52, 720]].forEach(([t, f], i) => slide(b, sr, t, .08, p => f * (.8 + .6 * p * p), pat(3.6, .1), .34 - i * .08)); }],
  creak:     [.12, .1, 0, (b, sr) => creak(b, sr, 0, .1, 38, 70, 1)], // зёрнышко для натянутой нитки, снаружи не зовут
};
export const SOUND_NAMES = Object.keys(SOUNDS).filter(n => n !== 'creak');

function hum(sr) { // пылесос: мотор, воздух и ленивое «уау». Кольцо 3 с, шов спрятан наплывом
  const N = sr * 3, over = Math.round(sr * .4), raw = new Float32Array(N + over), out = new Float32Array(N);
  hiss(raw, sr, 0, (N + over) / sr, () => 620, .7, () => 1, .5, 51); hiss(raw, sr, 0, (N + over) / sr, () => 1900, 2, () => 1, .12, 52);
  for (let i = 0; i < N; i++) {
    const p = i < over ? i / over : 1; out[i] = raw[i] * Math.sin(p * Math.PI / 2) + (i < over ? raw[N + i] * Math.cos(p * Math.PI / 2) : 0);
    const t = i / sr, bend = .5 * Math.sin(TAU * t * 2 / 3); // целое число качаний в кольце
    out[i] += .34 * Math.sin(TAU * 98 * t + bend) + .24 * Math.sin(TAU * 196 * t + 2 * bend) + .16 * Math.sin(TAU * 294 * t) + .1 * Math.sin(TAU * 588 * t + 3 * bend);
    out[i] *= 1 + .18 * Math.sin(TAU * t * 7);
  }
  let top = 0; for (const v of out) top = Math.max(top, Math.abs(v));
  return out.map(v => v / top);
}

// Кольцо на две секунды: шум наплывает началом на лишний хвост, шва нет. shape(шум, i, сек) доделывает каждый отсчёт
function ringOf(sr, noise, shape) {
  const N = sr * 2, over = Math.round(sr * .3), raw = new Float32Array(N + over), out = new Float32Array(N); let top = 0;
  noise(raw, (N + over) / sr);
  for (let i = 0; i < N; i++) { const p = Math.min(1, i / over) * Math.PI / 2; out[i] = shape(raw[i] * Math.sin(p) + (i < over ? raw[N + i] * Math.cos(p) : 0), i / sr); top = Math.max(top, Math.abs(out[i])); }
  return out.map(v => v / top);
}
// Раскрутка: воздух свистит, как в горлышке бутылки, и набегает раз в полкруга. Чистого тона нет, поэтому не сирена
const whirl = sr => ringOf(sr, (raw, dur) => { for (const [f, q, a, seed] of [[640, 9, 1, 151], [960, 11, .55, 152], [1300, .7, .5, 153]]) hiss(raw, sr, 0, dur, () => f, q, () => 1, a, seed); }, (v, t) => v * (.5 + .5 * Math.sin(Math.PI * t) ** 2));
// Ролик по тросу: мягкое «ж-ж-ж», дробь колеса и шорох железа. Все частоты целые на кольцо
function rope(sr) {
  const buzz = Float32Array.from({ length: 1024 }, (_, i) => { let s = 0; for (let h = 1; h < 8; h++) s += Math.sin(TAU * h * i / 1024 + h * h) / h ** 1.25; return s; });
  return ringOf(sr, (raw, dur) => { hiss(raw, sr, 0, dur, () => 1500, 1.2, () => 1, .3, 161); hiss(raw, sr, 0, dur, () => 420, .7, () => 1, .3, 162); }, (v, t) => {
    const beat = Math.sin(TAU * 13 * t) ** 2, p = (118 * t + .03 * Math.sin(TAU * t * 1.5) + 1) % 1 * 1024, j = p | 0;
    return v * (.5 + .5 * beat) + .22 * (buzz[j] + (buzz[(j + 1) % 1024] - buzz[j]) * (p - j)) * (.62 + .38 * beat);
  });
}

function room(sr, dur, tau, seed) { // отзвук комнаты: два независимых канала затухающего шума, верх глохнет раньше
  return [seed, seed + 1].map(s => {
    const rnd = dice(s), out = new Float32Array(Math.round(sr * dur)); let soft = 0;
    for (let i = 0; i < out.length; i++) { const t = i / sr; soft += (.5 * Math.exp(-t * 2.4) + .06) * (rnd() * 2 - 1 - soft); out[i] = soft * Math.exp(-t / tau) * Math.min(1, t / .008) * Math.min(1, (dur - t) * 20); }
    return out;
  });
}

const ready = {}; // частота дискретизации → готовые волны: AudioBuffer к одному контексту не привязан
export const bake = context => ready[context.sampleRate] ??= cook(context);

function cook(context) {
  const sr = context.sampleRate;
  const half = 24000; // инструменты мягкие, выше 12 кГц у них ничего нет: вдвое меньше считать при загрузке
  const wave = (channels, rate = sr) => { const b = context.createBuffer(channels.length, channels[0].length, rate); channels.forEach((c, i) => b.copyToChannel(c, i)); return b; };
  const instruments = {}, drums = {}, sounds = {};
  for (const [name, [[from, to, step], make]] of Object.entries(INSTRUMENTS)) {
    instruments[name] = [];
    for (let m = from; m <= to; m += step) {
      const { data, f, loop = false } = make(half, hz(m));
      if (loop) { let top = 0; for (const v of data) top = Math.max(top, Math.abs(v)); for (let i = 0; i < data.length; i++) data[i] *= .6 / top; } else polish(data, half, .8, .08);
      instruments[name].push({ midi: m, f, loop, buffer: wave([data], half) });
    }
  }
  for (const [name, make] of Object.entries(DRUMS)) { let b; make(sr, s => b = new Float32Array(Math.round(s * sr))); drums[name] = wave([polish(b, sr, .8)]); }
  for (const [name, [dur, peak, tonal, make]] of Object.entries(SOUNDS)) { const b = new Float32Array(Math.round(dur * sr)); make(b, sr); sounds[name] = { buffer: wave([polish(b, sr, peak, Math.min(.08, dur / 4))]), tonal: !!tonal, dur }; }
  return { instruments, drums, sounds, hum: wave([hum(half)], half), whirl: wave([whirl(half)], half), rope: wave([rope(half)], half), whine: instruments.flute.find(z => z.midi === 72), hall: wave(room(sr, 1.8, .38, 81)), nook: wave(room(sr, .5, .1, 91)) };
}

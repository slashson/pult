// Звуки и музыка «Экипажа». Файлов нет: струны, взрывы и кита рисуем один раз при загрузке в OfflineAudioContext.
const RATE = 44100, hz = note => 440 * 2 ** ((note - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a);

/* ---------- мастерская ---------- */
const tape = (seconds, numberOfChannels = 1) => new AudioBuffer({ length: Math.round(seconds * RATE), numberOfChannels, sampleRate: RATE });
function hiss(seconds) { const b = tape(seconds), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd(-1, 1); return b; }
function hall(seconds) { const b = tape(seconds, 2); for (const ch of [0, 1]) { const d = b.getChannelData(ch); let low = 0, sum = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length; low += (.75 - .6 * u) * (rnd(-1, 1) - low); d[i] = low * (1 - u) ** 3; sum += d[i] ** 2; } for (let i = 0; i < d.length; i++) d[i] *= 1.2 / Math.sqrt(sum); } return b; }
let noise, room;                                        // один шум и одно эхо на всех
const CURVE = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(3 * (i / 512 - 1)) / Math.tanh(3));

// Голос: источник → фильтр → перегруз → огибающая → панорама → выход и эхо. curve и filter.curve это точки [секунда, герцы]
function studio(c, out = c.destination) {
  noise ??= hiss(3); room ??= hall(1.9); const echo = new ConvolverNode(c, { buffer: room, disableNormalization: true }); echo.connect(out);
  const run = (param, t, len, f, to, curve, glide = len) => { if (curve) { param.setValueAtTime(curve[0][1], t); for (const [at, v] of curve.slice(1)) param.exponentialRampToValueAtTime(v, t + at); } else { param.setValueAtTime(f, t); if (to !== f) param.exponentialRampToValueAtTime(to, t + glide); } };
  return function play(wave, { at = 0, f = 440, to = f, glide, curve, len = .3, attack = .004, hold = 0, v = .5, pan = 0, send = 0, filter, vib, growl, fm, hot = 0, rate = 1 } = {}) {
    const buffer = wave === 'noise' ? noise : typeof wave === 'object' ? wave : null, lfo = (r, depth, param, type = 'sine') => { const o = new OscillatorNode(c, { type, frequency: r }), g = new GainNode(c, { gain: depth }); o.connect(g).connect(param); o.start(at); o.stop(at + len); };
    const src = buffer ? new AudioBufferSourceNode(c, { buffer, loop: buffer === noise, playbackRate: rate }) : new OscillatorNode(c, { type: wave });
    if (!buffer) { run(src.frequency, at, len, f, to, curve, glide); if (vib) lfo(vib[0], vib[1], src.detune); if (fm) { const m = new OscillatorNode(c, { frequency: f * fm[0] }), g = new GainNode(c, { gain: f * fm[1] }); g.gain.setValueAtTime(f * fm[1], at); g.gain.exponentialRampToValueAtTime(1, at + len * .8); m.connect(g).connect(src.frequency); m.start(at); m.stop(at + len); } }
    let node = src; const pass = next => { node = node.connect(next); };
    if (filter) { const q = new BiquadFilterNode(c, { type: filter.type ?? 'lowpass', Q: filter.q ?? .8, frequency: filter.f ?? filter.curve[0][1] }); run(q.frequency, at, len, filter.f, filter.to ?? filter.f, filter.curve, filter.glide); pass(q); }
    if (growl) { const g = new GainNode(c, { gain: 1 - growl[1] / 2 }); lfo(growl[0], growl[1] / 2, g.gain, growl[2] ?? 'sawtooth'); pass(g); }
    if (hot) { pass(new GainNode(c, { gain: hot })); pass(new WaveShaperNode(c, { curve: CURVE })); }
    const amp = new GainNode(c, { gain: 0 }), { gain } = amp; gain.setValueAtTime(0, at); gain.linearRampToValueAtTime(v, at + attack); gain.setValueAtTime(v, at + attack + hold); gain.exponentialRampToValueAtTime(v * .001, at + len); pass(amp);
    if (pan) pass(new StereoPannerNode(c, { pan })); node.connect(out); if (send) { const s = new GainNode(c, { gain: send }); node.connect(s).connect(echo); }
    src.start(at, buffer === noise ? rnd(0, 2.5) : 0); src.stop(at + len + .01);
  };
}

// Струна по Карплусу и Стронгу: щипок шума бегает по кольцу и гаснет. Из неё и гитара, и бас
function string(note, seconds, bright, sustain) {
  const b = tape(seconds), d = b.getChannelData(0), n = d.length, ring = RATE / hz(note) - .5, whole = Math.floor(ring), part = ring - whole, long = Math.ceil(ring), pick = Math.max(1, Math.round(ring * .16)), raw = new Float32Array(long);
  let low = 0, was = 0, top = 0; for (let i = 0; i < long; i++) { low += bright * (rnd(-1, 1) - low); raw[i] = low; }
  for (let i = 0; i < n; i++) { const s = (i >= whole ? d[i - whole] : 0) * (1 - part) + (i > whole ? d[i - whole - 1] : 0) * part; d[i] = sustain * .5 * (s + was) + (i < long ? raw[i] - (i >= pick ? raw[i - pick] : 0) : 0); was = s; top = Math.max(top, Math.abs(d[i])); }
  for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / 400) / top; return b;
}

/* ---------- оркестр: космический сёрф ---------- */
const strings = new Map();
function band(play) {
  const pluck = (note, bright, sustain, long) => { const key = `${note}/${bright}`; if (!strings.has(key)) strings.set(key, string(note, long, bright, sustain)); return strings.get(key); };
  const saws = (note, o) => { for (const [cents, pan] of [[-9, -.35], [0, 0], [8, .35]]) play('sawtooth', { ...o, f: hz(note) * 2 ** (cents / 1200), v: o.v / 3, pan }); };
  return {
    kick(at, v = .95) { play('sine', { at, f: 165, to: 47, glide: .1, len: .26, v }); play('noise', { at, len: .012, v: v * .35, filter: { type: 'highpass', f: 2600 } }); },
    snare(at, v = .5) { play('noise', { at, len: .17, v, send: .16, filter: { type: 'bandpass', f: 2300, to: 1500, q: .6 } }); play('triangle', { at, f: 235, to: 165, len: .11, v: v * .9 }); },
    hat(at, v = .13, open = false) { play('noise', { at, len: open ? .2 : .045, v, pan: .28, filter: { type: 'highpass', f: 7800 } }); },
    tom(at, f, v = .6) { play('sine', { at, f, to: f * .55, len: .3, v, send: .2 }); play('noise', { at, len: .03, v: v * .3, filter: { f: 1800 } }); },
    clap(at, v = .4) { for (const d of [0, .012, .026]) play('noise', { at: at + d, len: d ? .16 : .03, v, send: .3, filter: { type: 'bandpass', f: 1500, q: 1.1 } }); },
    bass(at, note, len, v = .62) { play(pluck(note, .32, .996, 1), { at, len, v, hold: len * .6, hot: .8, filter: { f: 1500, to: 520 } }); play('sine', { at, f: hz(note), len, hold: len * .5, v: v * .42 }); },
    guitar(at, note, len, v = .5, pan = -.25) { play(pluck(note, .85, .9975, 1.4), { at, len, v, hold: len * .45, pan, send: .42, hot: .75, filter: { f: 5200, to: 2400 } }); },
    organ(at, note, len, v = .13, pan = .32) { play('square', { at, f: hz(note), len, hold: len * .5, v, pan, vib: [6.5, 10], filter: { f: 2600, to: 1100 } }); play('sine', { at, f: hz(note + 12), len, hold: len * .5, v: v * .7, pan }); },
    brass(at, note, len, v = .5, send = .3) { saws(note, { at, len, attack: .025, hold: len * .55, v, send, filter: { curve: [[0, 500], [.06, 3200], [len, 900]], q: .9 } }); },
    // Терменвокс: одна линия без разрывов, ноты перетекают
    theremin(notes, v = .26) { const [at] = notes[0], last = notes.at(-1), curve = []; notes.forEach(([t, note], i) => { const p = t - at, f = hz(note); if (i) curve.push([p, hz(notes[i - 1][1])]); curve.push([p + (i ? .09 : 0), f]); }); const len = last[0] - at + last[2]; for (const [k, a] of [[1, 1], [2, .16], [3, .05]]) play('sine', { at, curve: curve.map(([t, f]) => [t, f * k]), len, attack: .12, hold: len - .4, v: v * a, vib: [5.8, 26], send: .7 }); },
  };
}

const BPM = 144, STEP = 60 / BPM / 4, BARS = 16, LOOP = BARS * 16 * STEP, CHORDS = { Em: [40, 64, 67, 71], C: [36, 64, 67, 72], B7: [35, 63, 66, 69], Am: [33, 64, 69, 72], G: [43, 62, 67, 71], F: [41, 65, 69, 72] };
const SONG = ['Em', 'Em', 'C', 'B7', 'Em', 'Em', 'Am', 'B7', 'Em', 'G', 'Am', 'C', 'Em', 'C', 'F', 'B7'];
const RIFF = [ // такт за тактом: шестнадцатая и нота
  [[0, 64], [3, 67], [6, 71], [8, 70], [10, 71], [13, 67]], [[0, 64], [3, 62], [6, 64], [8, 59], [11, 62], [13, 63]], [[0, 64], [3, 67], [6, 72], [8, 71], [10, 72], [13, 67]], [[0, 66], [3, 69], [6, 71], [8, 75], [11, 71], [13, 69]],
  [[0, 64], [3, 67], [6, 71], [8, 70], [10, 71], [13, 67]], [[0, 64], [2, 66], [4, 67], [6, 69], [8, 70], [10, 71], [12, 74], [14, 75]], [[0, 76], [3, 72], [6, 69], [8, 68], [10, 69], [13, 72]], [[0, 71], [2, 69], [4, 66], [6, 63], [8, 59], [10, 63], [12, 66], [14, 69]],
];
const TUNE = [[8, 0, 83], [8, 12, 81], [9, 0, 79], [9, 8, 74], [10, 0, 76], [10, 6, 81], [10, 12, 79], [11, 0, 76], [12, 0, 83], [12, 8, 88], [13, 0, 84], [13, 12, 83], [14, 0, 81], [14, 8, 84], [15, 0, 83], [15, 8, 87]];

// Один такт. hot: слой паники, он включается, когда корабль плох
function measure(play, bar, hot) {
  const b = band(play), at = s => s * STEP, [root, ...tones] = CHORDS[SONG[bar]], second = bar >= 8, last = bar % 8 === 7;
  if (hot) { for (let s = 0; s < 16; s++) { b.organ(at(s), [...tones, tones[0] + 12][[0, 1, 2, 3, 2, 1][s % 6]] + 12, STEP * .8, s % 4 ? .1 : .15); if (s % 4 === 2) b.hat(at(s), .2, true); if (bar % 4 === 3 && s >= 8) b.snare(at(s), .1 + (s - 8) * .035); } return; }
  for (const [i, up] of [0, 0, 12, 0, 7, 0, 12, 7].entries()) b.bass(at(i * 2), root + up, STEP * 1.9);
  for (const s of second ? [0, 4, 8, 12] : [0, 8, 10]) b.kick(at(s)); for (const s of last ? [4] : second ? [4, 12] : [4, 6, 12]) b.snare(at(s), s === 6 ? .3 : .5);
  for (let s = 0; s < 16; s += second ? 1 : 2) b.hat(at(s), s % 4 ? .08 : .14);
  if (last) for (let i = 0; i < 8; i++) b.tom(at(8 + i), [210, 175, 140, 110][i >> 1], .34 + i * .05);
  if (!second) for (const [s, note] of RIFF[bar]) b.guitar(at(s), note, STEP * 3.2);
  else { for (let s = 0; s < 16; s++) b.guitar(at(s), tones[s % 8 < 6 ? s % 3 : 2] - 12, STEP * 1.1, [0, 3, 6, 8, 11, 14].includes(s) ? .3 : .13, .3); for (const s of [6, 14]) for (const note of tones) b.brass(at(s), note, STEP * 1.8, .16); }
}
const melody = play => band(play).theremin(TUNE.map(([bar, s, note], i) => [((bar - 8) * 16 + s) * STEP, note, i === TUNE.length - 1 ? STEP * 8 : 0]));

// Праздник после посадки: труба, барабаны, толпа
function party(play) {
  const b = band(play), at = (bar, s) => 1.72 + (bar * 16 + s) * STEP;
  for (const [t, notes, len] of [[0, [67, 71, 74], .16], [.2, [67, 71, 74], .16], [.4, [67, 71, 74], .16], [.6, [72, 76, 79], .4], [1.02, [74, 78, 81], .4], [1.42, [79, 83, 86], .9]]) for (const note of notes) b.brass(t, note, len, .34, .4);
  b.tom(1.42, 130, .9); for (let i = 0; i < 7; i++) b.snare(1 + i * .06, .1 + i * .05); crowd(play, .5, 6.6, 1.2);
  ['G', 'C', 'D', 'G'].forEach((name, bar) => {
    const [root, ...tones] = { G: [43, 67, 71, 74], C: [36, 67, 72, 76], D: [38, 69, 74, 78] }[name], end = bar === 3;
    for (const [i, up] of [0, 0, 12, 0, 7, 0, 12, 7].entries()) if (!end || i < 5) b.bass(at(bar, i * 2), root + up, STEP * 1.9);
    for (const s of end ? [0, 8] : [0, 8, 10]) b.kick(at(bar, s)); for (const s of end ? [4, 6] : [4, 6, 12]) { b.snare(at(bar, s), .42); if (s !== 6) b.clap(at(bar, s), .3); } for (let s = 0; s < (end ? 8 : 16); s += 2) b.hat(at(bar, s), .12);
    for (const [s, i, up] of end ? [[0, 0, 0], [2, 1, 0], [4, 2, 0], [6, 1, 0], [8, 0, 12]] : [[0, 2, 0], [3, 1, 0], [6, 0, 0], [8, 1, 0], [10, 2, 0], [13, 0, 12]]) b.guitar(at(bar, s), tones[i] + up, end && s === 8 ? 1.3 : STEP * 3, .5);
    if (end) for (const note of tones) b.brass(at(3, 8), note, 1.2, .4, .4);
  });
}
function crowd(play, at, len, v) {
  play('noise', { at, len, attack: .4, hold: len * .45, v: v * .13, send: .3, filter: { type: 'bandpass', f: 1100, q: .7 } }); play('noise', { at, len, attack: .6, hold: len * .4, v: v * .06, pan: .3, filter: { type: 'bandpass', f: 2400, q: .9 } });
  for (let i = 0; i < 11; i++) { const f = rnd(260, 620), long = rnd(.5, 1.1); play('sawtooth', { at: at + rnd(0, len * .5), curve: [[0, f], [long * .4, f * rnd(1.25, 1.6)], [long, f * rnd(.9, 1.2)]], len: long, attack: .12, hold: long * .35, v: v * rnd(.03, .07), pan: rnd(-.8, .8), send: .4, vib: [rnd(5, 7), 30], filter: { type: 'bandpass', f: rnd(800, 1300), q: 2.4 } }); }
  for (let i = 0; i < len * 22; i++) play('noise', { at: at + rnd(.2, len), len: .03, v: v * rnd(.03, .1), pan: rnd(-.9, .9), filter: { type: 'bandpass', f: rnd(1100, 2000), q: 1.4 } });
}

/* ---------- звуки: сколько длится, как громко, как сделан ---------- */
const debris = (p, n, from, len, v, send = .4) => { for (let i = 0; i < n; i++) p('triangle', { at: rnd(0, 1) ** 1.6 * len + .03, f: rnd(from, from * 5), len: rnd(.09, .34), v: v * rnd(.4, 1), pan: rnd(-.7, .7), send, fm: [rnd(1.3, 2.7), 1.6] }); };
const blow = (p, { from = 2600, sub = 120, len = 1.3, at = 0, v = 1 }) => { p('noise', { at, len, attack: .003, v: .85 * v, send: .35, hot: 1.6, filter: { f: from, to: 85, q: .7, glide: len * .6 } }); p('sine', { at, f: sub, to: 28, glide: len * .3, len: len * .75, v, hot: 1.2 }); p('noise', { at, len: .04, v: .7 * v, filter: { type: 'highpass', f: 1800 } }); };
const bell = (p, f, at = 0, k = 1) => { p('triangle', { at, f, len: .42 * k, v: .55, send: .2 }); p('sine', { at, f: f * 2.01, len: .3 * k, v: .26, send: .2 }); p('sine', { at, f: f * 5.4, len: .07 * k, v: .16 }); };
const wah = (p, at, note, len, last) => p('sawtooth', { at, curve: last ? [[0, hz(note)], [len * .55, hz(note) * .995], [len, hz(note - 2.4)]] : [[0, hz(note) * .97], [.05, hz(note)], [len, hz(note) * .985]], len, attack: .03, hold: len * .6, v: .7, send: .3, vib: last ? [5.4, 42] : undefined, filter: { curve: [[0, 320], [len * .35, 1500], [len, 300]], q: 2.4 } });
export const SOUNDS = {
  order: [.5, .34, p => { p('triangle', { f: 880, len: .07, v: .6 }); p('triangle', { at: .075, f: 1318, len: .13, v: .6, send: .1 }); p('noise', { at: .2, len: .05, v: .1, filter: { type: 'bandpass', f: 2600, q: 2 } }); }],
  fix: [.8, .5, p => { bell(p, 659); p('noise', { len: .014, v: .5, filter: { type: 'highpass', f: 4200 } }); p('sine', { f: 230, to: 150, len: .07, v: .6 }); }],
  both: [1.2, .6, p => { [659, 988, 1318].forEach((f, i) => bell(p, f, i * .055)); p('noise', { len: .4, attack: .2, v: .2, filter: { type: 'bandpass', f: 900, to: 5000, q: 1.2 } }); p('sine', { f: 230, to: 130, len: .09, v: .7 }); }],
  phew: [.85, .3, p => p('sine', { curve: [[0, 900], [.08, 1500], [.4, 620]], len: .4, attack: .03, hold: .15, v: .6, send: .2, vib: [9, 30] })],
  boom: [1.9, .95, p => { blow(p, {}); debris(p, 8, 320, .8, .13); }],
  crash: [1.9, .95, p => { blow(p, { from: 1900, sub: 96, len: 1.5 }); blow(p, { from: 3200, sub: 150, len: .5, at: .09, v: .45 }); debris(p, 10, 240, 1, .14); }],
  bang: [1.1, .7, p => blow(p, { from: 2200, sub: 140, len: .6 })],
  big: [4.2, 1, p => { blow(p, { from: 4200, sub: 92, len: 3 }); blow(p, { from: 2600, sub: 70, len: 2, at: .16, v: .8 }); p('noise', { len: 3.4, attack: .02, hold: .5, v: .4, send: .8, growl: [13, .5], filter: { f: 900, to: 60 } }); debris(p, 26, 260, 2.4, .12, .7); }],
  honk: [.5, .3, p => { for (const [at, f] of [[0, 311], [.19, 293]]) p('sawtooth', { at, f, len: .16, hold: .1, v: .6, filter: { f: 1500 } }); }],
  groan: [1.8, .6, p => { p('sawtooth', { curve: [[0, 66], [.45, 98], [1.4, 52]], len: 1.45, attack: .16, hold: .6, v: .8, send: .4, growl: [23, .6], filter: { type: 'bandpass', curve: [[0, 380], [.5, 900], [1.4, 300]], q: 5 } }); p('sawtooth', { at: .1, curve: [[0, 131], [.5, 170], [1.2, 88]], len: 1.2, attack: .2, hold: .4, v: .3, send: .4, filter: { type: 'bandpass', f: 1300, to: 600, q: 7 } }); }],
  rip: [2.7, .6, p => { p('noise', { len: .55, v: .9, growl: [31, .8], filter: { type: 'bandpass', f: 700, to: 2600, q: 1.6 } }); p('sawtooth', { curve: [[0, 140], [.3, 220], [.52, 90]], len: .54, attack: .02, hold: .3, v: .6, growl: [27, .6], filter: { f: 1800 } }); p('sine', { at: .34, curve: [[0, 1250], [.22, 1700], [2, 300]], len: 2.1, attack: .05, hold: 1.5, v: .55, send: .25, vib: [7, 22] }); }], // рвётся железо, и кусок со свистом улетает
  zap: [.85, .6, p => { for (let i = 0; i < 11; i++) p('noise', { at: i * .032 + rnd(0, .014), len: .03, v: rnd(.4, 1), pan: rnd(-.5, .5), filter: { type: 'bandpass', f: rnd(2400, 6500), q: 3 } }); p('sawtooth', { f: 110, len: .4, hold: .22, v: .4, hot: 2, growl: [57, 1, 'square'], filter: { type: 'bandpass', f: 1400, q: 1 } }); p('square', { at: .3, f: 640, to: 48, len: .45, v: .3, filter: { f: 1700 } }); }],
  half: [.6, .4, p => bell(p, 988, 0, .6)], unhalf: [.3, .3, p => p('triangle', { f: 700, to: 330, len: .22, v: .5 })],
  tick: [.08, .3, p => { p('sine', { f: 1350, to: 950, len: .045, v: .9 }); p('noise', { len: .008, v: .4, filter: { type: 'highpass', f: 5000 } }); }],
  count: [.75, .5, p => { p('square', { f: 523, len: .17, hold: .09, v: .5, send: .25, filter: { f: 2300 } }); p('sine', { f: 131, to: 90, len: .16, v: .7 }); }],
  now: [1.2, .6, p => { for (const f of [523, 784, 1046]) p('sawtooth', { f, len: .5, hold: .14, v: .28, send: .3, filter: { f: 4200, to: 700 } }); p('sine', { f: 180, to: 60, len: .3, v: .8 }); }],
  laser: [.75, .5, p => { p('sawtooth', { f: 2700, to: 170, len: .26, v: .7, send: .15, filter: { f: 5200, to: 900 } }); p('square', { f: 1300, to: 88, len: .22, v: .3 }); p('noise', { len: .08, v: .3, filter: { type: 'highpass', f: 4200 } }); }],
  fly: [4.6, .75, p => { p('noise', { len: 4.5, attack: 3.9, v: .9, growl: [9, .3, 'sine'], filter: { f: 85, to: 950, q: 1.1, glide: 3.9 } }); p('sine', { f: 46, to: 84, len: 4.4, attack: 3.7, v: .8 }); }],
  near: [2.7, .75, p => { p('noise', { len: 2.7, attack: 2.2, v: .9, growl: [11, .3, 'sine'], filter: { f: 110, to: 1100, q: 1.1, glide: 2.2 } }); p('sine', { f: 52, to: 92, len: 2.6, attack: 2.1, v: .8 }); }],
  shatter: [2.2, .95, p => { blow(p, { from: 5200, sub: 130, len: 1.2 }); for (let i = 0; i < 30; i++) p('sine', { at: rnd(0, 1) ** 1.7, f: rnd(1300, 5600), len: rnd(.05, .24), v: rnd(.04, .16), pan: rnd(-.8, .8), send: .35 }); debris(p, 8, 500, .9, .12); }],
  yes: [1.6, .5, p => [659, 784, 988, 1318].forEach((f, i) => bell(p, f, i * .085, 1.4))],
  snore: [4, .55, p => { p('noise', { len: 1.4, attack: .95, v: .9, growl: [21, .95], filter: { type: 'bandpass', f: 230, to: 430, q: 2.4 } }); p('noise', { len: 1.35, attack: .9, v: .3, growl: [21, .9], filter: { type: 'bandpass', f: 1100, q: 1.6 } }); p('sine', { at: 1.75, curve: [[0, 560], [.3, 760], [1.5, 400]], len: 1.6, attack: .2, hold: .7, v: .26, send: .4, vib: [7, 28] }); p('noise', { at: 1.7, len: 1.7, attack: .3, v: .16, filter: { type: 'bandpass', f: 900, to: 500, q: .8 } }); }],
  whale: [6, .6, p => { for (const [k, v, at] of [[1, .6, 0], [2.01, .22, .03], [3.02, .08, .06]]) p('sine', { at, curve: [[0, 98 * k], [.9, 156 * k], [1.7, 131 * k], [2.8, 208 * k], [4, 87 * k]], len: 4.3, attack: .6, hold: 2.4, v, send: .9, vib: [4.3, 22] }); }],
  roar: [3, 1, p => { for (const [k, v, pan] of [[1, .8, 0], [1.49, .45, -.4], [2.03, .3, .4]]) p('sawtooth', { curve: [[0, 46 * k], [.28, 96 * k], [1.2, 72 * k], [2.3, 36 * k]], len: 2.35, attack: .06, hold: 1.2, v, pan, send: .5, hot: 1.6, growl: [31, .8], filter: { type: 'bandpass', curve: [[0, 260], [.35, 980], [1.3, 620], [2.3, 220]], q: 1 } }); p('noise', { len: 1.9, attack: .1, hold: .6, v: .4, growl: [27, .7], filter: { f: 1400, to: 300 } }); blow(p, { from: 900, sub: 80, len: 1.2, v: .6 }); }],
  whoosh: [1.2, .7, p => { p('noise', { len: .95, attack: .42, v: .9, send: .2, filter: { type: 'bandpass', f: 240, to: 3400, q: 1.1 } }); p('sine', { f: 52, to: 110, len: .8, attack: .3, v: .7 }); }],
  ignite: [3.8, .9, p => { [0, .17, .33].forEach((at, i) => { p('triangle', { at, f: 420 + i * 90, len: .06, v: .5, fm: [2.4, 2] }); p('noise', { at, len: .012, v: .5, filter: { type: 'highpass', f: 3000 } }); }); p('noise', { at: .5, len: 3.2, attack: 1.1, hold: .7, v: 1, hot: 1.4, growl: [17, .4], filter: { curve: [[0, 70], [1.2, 900], [3.2, 160]], q: .9 } }); p('sine', { at: .5, f: 38, to: 74, len: 3, attack: 1, hold: .5, v: .9 }); p('sawtooth', { at: .5, f: 55, to: 220, len: 1.5, attack: 1.1, v: .14, filter: { f: 700 } }); }],
  hammer: [.65, .5, p => { for (const [at, k] of [[0, 1], [.14, 1.06]]) { p('triangle', { at, f: 620 * k, len: .16, v: .7, send: .2, fm: [2.31, 2.6] }); p('noise', { at, len: .01, v: .6, filter: { type: 'highpass', f: 3000 } }); } }],
  ratchet: [.4, .45, p => { for (let i = 0; i < 8; i++) { p('noise', { at: i * .036, len: .014, v: .8, filter: { type: 'bandpass', f: 3100 + i * 130, q: 2.5 } }); p('triangle', { at: i * .036, f: 900, len: .02, v: .4 }); } }],
  tape: [.45, .4, p => p('noise', { len: .34, attack: .02, hold: .2, v: .8, growl: [46, .7], filter: { type: 'bandpass', f: 1500, to: 4600, q: 1.4 } })],
  hiss: [3.2, .7, p => { p('noise', { len: 2.9, attack: .03, hold: .7, v: .7, filter: { type: 'highpass', f: 1100, to: 6000 } }); p('sine', { at: .1, curve: [[0, 1900], [.7, 2300], [2.4, 260]], len: 2.4, attack: .1, hold: .9, v: .3, growl: [19, .8, 'sine'] }); }],
  air: [1.4, .6, p => { p('noise', { len: 1.1, attack: .55, v: .8, filter: { type: 'bandpass', f: 500, to: 2700, q: .8 } }); p('sine', { at: .62, f: 260, to: 90, len: .12, v: .9 }); }],
  heart: [.6, .8, p => { p('sine', { f: 98, to: 52, len: .18, v: 1, attack: .012, hot: 2.4 }); p('sine', { at: .22, f: 84, to: 46, len: .16, v: .66, attack: .012, hot: 2.4 }); }],
  inhale: [1.5, .34, p => p('noise', { len: 1.35, attack: 1, v: .8, filter: { type: 'bandpass', f: 800, to: 1700, q: 1.1 } })],
  exhale: [1.8, .34, p => p('noise', { len: 1.7, attack: .12, hold: .2, v: .8, filter: { type: 'bandpass', f: 760, to: 320, q: 1 } })],
  puff: [.3, .42, p => { p('noise', { len: .2, v: .9, filter: { f: 1300, to: 180 } }); p('sine', { f: 95, to: 48, len: .12, v: .6 }); }],
  fall: [7.8, .3, p => { p('sine', { curve: [[0, 1750], [2.5, 1350], [7.4, 360]], len: 7.6, attack: .4, hold: 6.6, v: .7, vib: [5, 14] }); p('sine', { curve: [[0, 3500], [2.5, 2700], [7.4, 720]], len: 7.6, attack: .4, hold: 6.6, v: .1 }); }],
  thud: [2, .95, p => { blow(p, { from: 900, sub: 92, len: .9 }); debris(p, 9, 210, .7, .17, .3); p('noise', { at: .05, len: 1.5, attack: .1, v: .3, filter: { f: 1600, to: 300 } }); }],
  wah: [3.6, .7, p => [62, 61, 60].forEach((n, i) => wah(p, i * .44, n, .38)) ?? wah(p, 1.36, 59, 1.7, true)],
  sos: [2.9, .26, p => { let at = 0; for (const s of '...---...') { const len = s === '.' ? .085 : .25; p('sine', { at, f: 830, len: len + .02, hold: len - .02, v: .6, send: .35 }); at += len + .085; } }],
  hello: [1.1, .5, p => { bell(p, 659); bell(p, 988, .15); }], bye: [1.1, .5, p => { bell(p, 659); bell(p, 440, .15); }],
  deal: [.7, .5, p => { for (let i = 0; i < 9; i++) p('noise', { at: i * .042, len: .022, v: .7, pan: i / 9 - .5, filter: { type: 'bandpass', f: 2600 + i * 240, q: 1.8 } }); p('sine', { at: .42, f: 240, to: 120, len: .09, v: .8 }); }],
  title: [2.2, .6, p => { for (const [f, v] of [[82.4, .5], [123.5, .4], [164.8, .4], [196, .34], [247, .24]]) p('sawtooth', { f, len: 1.5, attack: .015, hold: .25, v, send: .5, filter: { curve: [[0, 300], [.07, 2100], [1.5, 260]], q: 1 } }); p('sine', { f: 88, to: 52, len: .8, v: .9, send: .3 }); }],
  row: [.12, .34, p => { p('triangle', { f: 520, to: 420, len: .06, v: .7 }); p('noise', { len: .012, v: .4, filter: { type: 'highpass', f: 3500 } }); }],
  klaxon: [1.2, .24, p => { p('sawtooth', { curve: [[0, 300], [.12, 440], [.5, 420]], len: .6, attack: .02, hold: .35, v: .6, send: .3, filter: { type: 'bandpass', f: 900, q: 1 } }); }],
  pop: [1, .42, p => { p('sine', { f: 260, to: 70, len: .14, v: .9 }); p('noise', { len: .5, v: .5, send: .5, filter: { f: 2800, to: 260 } }); for (let i = 0; i < 12; i++) p('noise', { at: rnd(.22, .7), len: .012, v: rnd(.1, .4), pan: rnd(-.8, .8), filter: { type: 'highpass', f: 4500 } }); }],
};

/* ---------- сводим ---------- */
const sides = b => [0, 1].slice(0, b.numberOfChannels).map(i => b.getChannelData(i));
// top: какой быть самой громкой точке. fade: сколько секунд гаснет конец
function level(b, top, fade = 0) { let max = 0; const all = sides(b), long = fade * RATE; for (const d of all) for (let i = 0; i < long; i++) d[d.length - 1 - i] *= i / long; for (const d of all) for (const x of d) max = Math.max(max, Math.abs(x)); if (max) for (const d of all) for (let i = 0; i < d.length; i++) d[i] *= top / max; return b; }
// Кусок рисуется в своём коротком контексте: тысяча нот в одном длинном считается в десять раз дольше
const queue = []; let busy = 0;
const next = () => { while (busy < 6 && queue.length) { const [seconds, draw, done, fail] = queue.shift(); busy++; const c = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE); draw(studio(c)); c.startRendering().then(done, fail).finally(() => { busy--; next(); }); } };
const cut = (seconds, draw) => new Promise((done, fail) => { queue.push([seconds, draw, done, fail]); next(); });
// Музыка по кругу без шва: хвост последнего такта звучит поверх первого
async function loop(parts, top) {
  const out = tape(LOOP, 2), to = sides(out), n = out.length;
  await Promise.all(parts.map(async ([at, len, draw]) => { const from = sides(await cut(len, draw)), start = Math.round(at * RATE); from.forEach((d, ch) => { for (let i = 0; i < d.length; i++) to[ch][(start + i) % n] += d[i]; }); }));
  return level(out, top);
}
// Гул двигателя: шум, который бродит, а не скачет. Концы сведены
function hum() {
  const fade = RATE, b = tape(5), d = b.getChannelData(0), n = d.length, raw = new Float32Array(n + fade); let x = 0;
  for (let i = 0; i < raw.length; i++) { x = x * .996 + rnd(-1, 1) * .06; raw[i] = x; } for (let i = 0; i < n; i++) { const u = Math.min(1, i / fade); d[i] = raw[i] * u + (i < fade ? raw[n + i] * (1 - u) : 0); } return level(b, .9);
}
export async function record() {
  const bar = 16 * STEP, bars = hot => SONG.map((_, i) => [i * bar, bar + 2, play => measure(play, i, hot)]), cuts = {};
  const [base, hot, win] = await Promise.all([
    loop([...bars(false), [8 * bar, 8 * bar + 2, melody]], .9), loop(bars(true), .5), cut(9.6, party).then(b => level(b, .9, .5)),
    ...Object.entries(SOUNDS).map(async ([name, [seconds, volume, draw]]) => { cuts[name] = { buffer: level(await cut(seconds, draw), .9, Math.min(.12, seconds / 4)), volume }; }),
  ]);
  return { base, hot, win, cuts, hum: hum() };
}

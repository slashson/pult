// Инструменты с высотой: каждый считается в несколько готовых нот, остальные получаются сменой скорости.
import { bump, clamp, drive, env, fall, filter, make, mix, noise, osc, pluck, polish, ring, shape, SINE, speak, table, TAU } from './sound-dsp.js';

const semi = n => 2 ** (n / 12);
const vibe = (rate, cents, from, seed = 0) => t => 1 + cents / 1731 * clamp((t - from) / .35) * Math.sin(TAU * rate * t + seed);

const wobble = (f, rate, cents) => { const w = vibe(rate, cents, .28); return t => f * w(t); };

function modal(sr, f, dur, parts, { knock = 0, tone = 2500, soft = .0012 } = {}) { // бруски, язычки, колокольчики: у каждого призвука своё затухание
  const out = make(sr, dur); for (const [ratio, amp, tau] of parts) ring(out, sr, f * ratio, amp, tau, { rise: soft });
  if (knock) noise(out, sr, { dur: .03, level: fall(.006), cut: Math.min(tone, 9000), q: .7, gain: knock, seed: 7 });
  return out;
}
// Медь: чем громче, тем ярче, поэтому фильтр едет вместе с дыханием
function brass(sr, f, dur, { cut, voices = [0], bell, bellGain = 6, rise = .03, scoop = .7, vib = 9, tame = 1, hot = 1.4 }) {
  const out = make(sr, dur), wave = table(sr, f, n => 1 / n ** tame);
  voices.forEach((cents, v) => { const wob = vibe(5 + v * .4, vib, .35, v * 2), late = v * .006; osc(out, sr, wave, { at: late, phase: v * .37, f: t => f * semi(cents / 100 - scoop * Math.exp(-t / .022)) * wob(t), level: env([[0, 0], [rise, 1], [.16, .82], [dur, .74]]) }); });
  const open = env([[0, .12], [rise * 1.3, 1], [.14, .62], [.5, .56], [dur, .5]]); filter(out, sr, 'lp', t => f * 1.2 + cut * open(t), .85); filter(out, sr, 'lp', t => f * 2 + cut * 1.6 * open(t), .6);
  bump(out, sr, bell, 1.1, bellGain); let top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); for (let i = 0; i < out.length; i++) out[i] /= top;
  drive(out, hot); noise(out, sr, { dur: .05, level: fall(.014, .006), cut: bell * 1.6, q: 1, gain: .12, seed: 3 }); return out;
}
function bowed(sr, f, dur, { voices, rise, cut, vib = 14, bow = .05, body = 1 }) {
  const out = make(sr, dur), wave = table(sr, f, n => 1 / n, 11000);
  voices.forEach((cents, v) => { const wob = vibe(5.3 + v * .31, vib, voices.length > 1 ? 0 : .22, v * 1.9); osc(out, sr, wave, { phase: v * .29, level: env([[0, 0], [rise * (1 + v * .12), 1], [dur, .9]]), f: t => f * semi(cents / 100 - (voices.length > 1 ? 0 : .35 * Math.exp(-t / .03))) * wob(t) }); });
  if (bow) noise(out, sr, { dur, level: env([[0, 0], [rise * .5, 1], [rise * 3, .4], [dur, .3]]), cut: 2600, q: .6, gain: bow * voices.length, seed: 9 });
  if (body) for (const [at, q, db] of [[290, 2, 4], [480, 2.5, 4], [1150, 2, -4], [2700, 1.4, 6]]) bump(out, sr, at, q, db * body);
  filter(out, sr, 'hp', 170, .6); return filter(out, sr, 'lp', t => cut * (.55 + .45 * clamp(t / (rise * 2))), .6);
}
const wood = (x, sr, list) => { for (const [f, q, db] of list) bump(x, sr, f, q, db); return x; };
const long = (f, base, k = .5) => base * (220 / f) ** k; // низкие звучат дольше

function fm(sr, f, dur, parts) { // [несущая, модулятор, глубина, её спад, громкость, спад]
  const out = make(sr, dur);
  for (const [c, m, depth, dTau, amp, tau] of parts) { let d = depth, a = amp; const kd = Math.exp(-1 / (dTau * sr)), ka = Math.exp(-1 / (tau * sr)), wc = TAU * f * c / sr, wm = TAU * f * m / sr; for (let i = 0; i < out.length; i++) { out[i] += a * Math.min(1, i / 40) * Math.sin(wc * i + d * Math.sin(wm * i)); d *= kd; a *= ka; } }
  return out;
}
function saws(sr, f, dur, { cents, cut, level, q = .7, sub = 0, square = 0, push = 0 }) {
  const out = make(sr, dur), wave = table(sr, f, n => 1 / n), box = square ? table(sr, f, n => n & 1 ? 1 / n : 0) : null;
  cents.forEach((c, v) => osc(out, sr, wave, { f: f * semi(c / 100), phase: (v * .381 + .13) % 1, level: 1 / Math.sqrt(cents.length) }));
  if (box) osc(out, sr, box, { f, level: square }); filter(out, sr, 'lp', cut, q); filter(out, sr, 'lp', t => cut(t) * 1.4, .6);
  if (sub) osc(out, sr, SINE, { f, level: sub }); if (push) drive(out, push); return shape(out, sr, level);
}

// [низ, верх, шаг] и чем считать ноту. Рамки в полутонах MIDI
const TONES = {
  tuba: [[28, 52, 4], (sr, f) => brass(sr, f, 1.7, { cut: 620, bell: 230, bellGain: 5, rise: .026, vib: 3, scoop: .5, tame: .95, hot: 1.7 })],
  horn: [[46, 71, 5], (sr, f) => brass(sr, f, 2.4, { cut: 1700, voices: [-5, 6], bell: 520, bellGain: 6, rise: .036, scoop: .8, vib: 6 })],
  trumpet: [[57, 87, 5], (sr, f) => brass(sr, f, 2.2, { cut: 4300, voices: [-7, 4, 9], bell: 1350, bellGain: 5, rise: .022, scoop: .9, vib: 12, tame: .85 })],
  flute: [[60, 91, 5], (sr, f) => {
    const out = make(sr, 2.2), wave = table(sr, f, n => [0, 1, .42, .2, .07, .03, .012][n] ?? 0), wob = vibe(5.1, 16, .2); osc(out, sr, wave, { f: t => f * semi(-.5 * Math.exp(-t / .02)) * wob(t), level: t => Math.min(1, t / .035) * (.9 + .12 * clamp((t - .2) / .3) * Math.sin(TAU * 5.1 * t)) });
    noise(out, sr, { dur: 2.2, level: env([[0, 0], [.012, 1], [.09, .3], [2.2, .22]]), cut: Math.min(f * 2.1, 5200), q: 1.4, gain: .3, seed: 4 }); return out;
  }],
  clarinet: [[50, 81, 5], (sr, f) => {
    const out = make(sr, 2.2), wave = table(sr, f, n => (n & 1 ? 1 / n ** .95 : .1 / n ** .5)), wob = vibe(5, 8, .3); osc(out, sr, wave, { f: t => f * semi(-.4 * Math.exp(-t / .02)) * wob(t), level: env([[0, 0], [.028, 1], [2.2, .85]]) });
    filter(out, sr, 'lp', env([[0, 900], [.05, 3600], [.4, 2900]]), .7); bump(out, sr, 1500, 1.4, 4); noise(out, sr, { dur: .06, level: fall(.02, .01), cut: 1900, gain: .1 }); return out;
  }],
  whistle: [[65, 91, 5], (sr, f) => {
    const out = make(sr, 2.4), wob = vibe(5.5, 24, .28), wave = table(sr, f, n => [0, 1, .035, .02][n] ?? 0); osc(out, sr, wave, { f: t => f * semi(-1.1 * Math.exp(-t / .028)) * wob(t), level: env([[0, 0], [.045, 1], [2.4, .86]]) });
    noise(out, sr, { dur: 2.4, level: env([[0, 0], [.02, 1], [.12, .5], [2.4, .42]]), cut: f, q: 7, gain: .75, seed: 6 }); noise(out, sr, { dur: 2.4, level: env([[0, 0], [.03, 1], [.2, .4]]), cut: 5200, q: .7, gain: .05, seed: 8 }); return out;
  }],
  accordion: [[48, 81, 6], (sr, f) => {
    const out = make(sr, 2.4), wave = table(sr, f, n => 1 / n ** .72 * (n % 4 ? 1 : .5), 7000); [-9, 0, 10].forEach((c, v) => osc(out, sr, wave, { f: f * semi(c / 100), phase: v * .31, level: env([[0, 0], [.03 + v * .008, 1], [.15, .85], [2.4, .8]]) }));
    wood(out, sr, [[700, 1.2, 4], [1900, 1.5, 4]]); filter(out, sr, 'lp', 5200, .6); return out;
  }],
  fiddle: [[55, 91, 4], (sr, f) => bowed(sr, f, 2.3, { voices: [0], rise: .045, cut: 6500, bow: .07 })],
  strings: [[43, 91, 6], (sr, f) => bowed(sr, f, 2.8, { voices: [-13, -5, 2, 8, 15], rise: .05, cut: 6000, vib: 9, bow: .03, body: .6 })],
  choir: [[45, 77, 5], (sr, f) => speak(sr, 2.6, { f: wobble(f, 5.2, 16), level: env([[0, 0], [.07, 1], [2.6, .85]]), mouth: [[0, 'o'], [.12, 'a']], breath: .1, voices: [-11, -4, 3, 12], tilt: 1.05, seed: 3 })],
  ooh: [[45, 77, 6], (sr, f) => speak(sr, 2.8, { f: wobble(f, 4.8, 14), level: env([[0, 0], [.16, 1], [2.8, .85]]), mouth: [[0, 'u'], [1, 'o'], [2.8, 'u']], breath: .16, voices: [-9, 0, 10], tilt: 1.4, seed: 5 })],

  marimba: [[43, 91, 6], (sr, f) => modal(sr, f, clamp(long(f, 1.1), .35, 1.8), [[1, 1, clamp(long(f, .3), .08, .5)], [3.93, .3, long(f, .06)], [9.3, .12, .02]], { knock: .5, tone: f * 3, soft: .002 })],
  kalimba: [[55, 91, 5], (sr, f) => { const x = modal(sr, f, 1.4, [[1, 1, long(f, .5, .35)], [2.01, .1, .12], [5.42, .2, .07], [6.3, .1, .05]], { knock: .5, tone: 1300, soft: .0025 }); noise(x, sr, { at: .004, dur: .2, level: fall(.05), cut: f * 6, q: 5, gain: .05 }); return x; }],
  box: [[60, 103, 5], (sr, f) => modal(sr, f, 2, [[1, 1, long(f, 1.1, .45)], [2.003, .12, .5], [3.01, .16, .3], [6.27, .2, .12], [.998, .3, 1]], { knock: .18, tone: 5200 })],
  glock: [[72, 105, 6], (sr, f) => modal(sr, f, 1.7, [[1, 1, long(f, 1.5, .5)], [2.76, .42, .3], [5.4, .22, .13], [8.93, .1, .06]], { knock: .16, tone: 7000 })],
  vibes: [[52, 86, 6], (sr, f) => shape(modal(sr, f, 2.4, [[1, 1, long(f, 1.2, .4)], [4, .24, .4], [9.8, .07, .08]], { knock: .2, tone: 1800, soft: .002 }), sr, t => .84 + .16 * Math.cos(TAU * 5.4 * t))],
  log: [[43, 79, 6], (sr, f) => { const x = make(sr, .6); osc(x, sr, SINE, { f: t => f * (1 + .1 * Math.exp(-t / .012)), level: fall(clamp(long(f, .13), .07, .2)) }); ring(x, sr, f * 2.71, .3, .05); ring(x, sr, f * 5.1, .12, .02); return noise(x, sr, { dur: .03, level: fall(.006), cut: 1500, gain: .7 }); }],
  timp: [[36, 60, 5], (sr, f) => { const x = make(sr, 1.8); osc(x, sr, SINE, { f: t => f * (1 + .035 * Math.exp(-t / .05)), level: fall(.6, .002) }); for (const [r, a, tau] of [[1.5, .55, .42], [1.99, .4, .3], [2.44, .22, .2], [2.9, .12, .14], [.62, .35, .06]]) ring(x, sr, f * r, a, tau); return noise(x, sr, { dur: .06, level: fall(.014), cut: 420, gain: 1.2 }); }],
  bell: [[55, 91, 6], (sr, f) => modal(sr, f, 2.8, [[.5, .4, 1.6], [1, 1, 1.2], [1.19, .3, .8], [1.5, .22, .6], [2, .7, .8], [2.52, .3, .4], [3.01, .25, .35], [4.1, .2, .22], [5.45, .14, .12], [6.8, .08, .07]], { knock: .3, tone: 4000 })],

  nylon: [[40, 81, 4], (sr, f) => wood(pluck(sr, f, 2, { bright: .5, hold: long(f, 2.4), spot: .17, soft: 2300, seed: 11 }), sr, [[110, 2, 3], [215, 2, 4], [2600, 1, -3]])],
  steel: [[40, 85, 4], (sr, f) => wood(mix(pluck(sr, f, 2.2, { bright: .82, hold: long(f, 3.2), spot: .13, soft: 5200, seed: 12 }), pluck(sr, f * 1.0009, 2.2, { bright: .8, hold: long(f, 2.6), spot: .21, soft: 4200, seed: 13 }), sr, .6), sr, [[120, 2, 2], [230, 2, 3], [3600, 1, 3]])],
  mute: [[40, 78, 5], (sr, f) => { const x = wood(pluck(sr, f, .4, { bright: .45, hold: .26, spot: .12, soft: 3200, seed: 14 }), sr, [[140, 1.4, 4], [900, 1, 2]]); return noise(x, sr, { dur: .02, level: fall(.004), cut: 2400, gain: .25 }); }],
  pizz: [[36, 86, 5], (sr, f) => { const x = wood(pluck(sr, f, .9, { bright: .3, hold: long(f, .6, .35), spot: .24, soft: 1700, seed: 15 }), sr, [[280, 1.6, 5], [520, 2, 3]]); return noise(x, sr, { dur: .02, level: fall(.004), cut: 900, gain: .3 }); }],
  upright: [[28, 55, 4], (sr, f) => { const x = wood(pluck(sr, f, 1.5, { bright: .34, hold: 1.7, spot: .22, soft: 900, seed: 16 }), sr, [[95, 1.2, 4], [220, 1.5, 3], [700, 1.2, 4]]); return noise(x, sr, { dur: .03, level: fall(.005), cut: 1300, gain: .16 }); }],
  uke: [[57, 86, 5], (sr, f) => wood(pluck(sr, f, 1, { bright: .48, hold: long(f, .8, .4), spot: .2, soft: 2700, seed: 17 }), sr, [[350, 1.8, 5], [640, 2, 3]])],
  cimb: [[48, 89, 5], (sr, f) => { const x = mix(pluck(sr, f, 1.8, { bright: .9, hold: long(f, 2, .4), spot: .11, soft: 7000, seed: 18 }), pluck(sr, f * 1.0014, 1.8, { bright: .88, hold: long(f, 1.7, .4), spot: .09, soft: 6000, seed: 19 }), sr, .8); wood(x, sr, [[400, 1.2, 3], [2900, 1, 3]]); return noise(x, sr, { dur: .02, level: fall(.003), cut: 3200, gain: .4 }); }],

  clav: [[43, 79, 5], (sr, f) => { const x = pluck(sr, f, 1, { bright: .93, hold: long(f, 1, .4), spot: .07, soft: 9000, seed: 20 }); filter(x, sr, 'hp', f * .8, .6); wood(x, sr, [[1100, 1, 5], [2400, 1.2, 5]]); return drive(x, 1.6); }],
  chop: [[52, 81, 5], (sr, f) => { const x = pluck(sr, f, .3, { bright: .8, hold: .13, spot: .1, soft: 7000, seed: 21 }); noise(x, sr, { dur: .03, level: fall(.007), cut: 3300, q: .9, gain: .7 }); filter(x, sr, 'hp', 420, .7); return bump(x, sr, 2200, 1, 5); }],
  epiano: [[43, 84, 6], (sr, f) => { const x = fm(sr, f, 2.4, [[1, 1, 1.1, .5, 1, long(f, 1, .4)], [1, 14, .22, .08, .35, .3], [2, 1, .3, .2, .14, .4]]); return shape(x, sr, t => 1 - .1 * Math.sin(TAU * 4.6 * t)); }],
  piano: [[36, 91, 6], (sr, f) => { const x = make(sr, 2); for (let n = 1; n < 15; n++) { const r = n * Math.sqrt(1 + .0004 * n * n), a = Math.abs(Math.sin(n * Math.PI / 7.6)) / n ** 1.25, tau = clamp(long(f, 1.1, .45), .25, 1.6) / (1 + .28 * n); ring(x, sr, f * r, a, tau, { phase: n }); if (n < 7) ring(x, sr, f * r * 1.0012, a * .6, tau * 1.4, { phase: n * 2 }); } return noise(x, sr, { dur: .03, level: fall(.007), cut: 1400, gain: .5 }); }],
  organ: [[48, 84, 6], (sr, f) => { const x = make(sr, 1.6), wave = table(sr, f / 2, n => [0, .7, 1, .45, .7, 0, .4, 0, .35, 0, 0, 0, .12, 0, 0, 0, .16][n] ?? 0); osc(x, sr, wave, { f: t => f / 2 * (1 + .003 * Math.sin(TAU * 6.4 * t)), level: env([[0, 0], [.004, 1], [.12, .75], [1.6, .7]]) }); ring(x, sr, f * 3, .5, .05); noise(x, sr, { dur: .012, level: fall(.003), cut: 4200, gain: .4 }); return drive(x, 1.5); }],
  saw: [[52, 91, 5], (sr, f) => filter(saws(sr, f, 2.3, { cents: [-19, -12, -5, 0, 6, 13, 21], cut: env([[0, 9000], [.25, 6200], [2.3, 5200]]), level: env([[0, 0], [.006, 1], [.12, .86], [2.3, .8]]) }), sr, 'hp', 200, .6)],
  synth: [[55, 96, 6], (sr, f) => saws(sr, f, .9, { cents: [-6, 7], square: .4, cut: t => 500 + f + 5200 * Math.exp(-t / .07), q: 1.4, level: fall(.24, .002) })],
  sbass: [[28, 53, 4], (sr, f) => saws(sr, f, 1.3, { cents: [-5, 6], square: .4, sub: .9, cut: t => 190 + 2300 * Math.exp(-t / .075), q: 1.8, push: 1.8, level: env([[0, 0], [.003, 1], [.25, .8], [1.3, .7]]) })],
  acid: [[31, 67, 5], (sr, f) => saws(sr, f, .6, { cents: [0], cut: t => 160 + f + 2700 * Math.exp(-t / .09), q: 5.5, push: 1.5, level: env([[0, 0], [.003, 1], [.4, .6], [.6, 0]]) })],
  pad: [[43, 79, 7], (sr, f) => { const x = saws(sr, f, 3, { cents: [-9, 0, 10], cut: t => 520 + f * .8 + 420 * Math.sin(Math.min(1, t / 2.6) * Math.PI), level: env([[0, 0], [.32, 1], [3, .9]]) }); return filter(x, sr, 'hp', 110, .6); }],
};

export const TONE_NAMES = Object.keys(TONES);
export function bakeTone(name, sr) { // → [{ midi, data }]
  const [[low, high, step], make] = TONES[name], zones = [];
  for (let m = low; m <= high; m += step) { const f = 440 * 2 ** ((m - 69) / 12); zones.push({ midi: m, data: polish(make(sr, f), sr) }); }
  return zones;
}

// Голоса без единой записи: гортань, рот из четырёх резонансов и шумные согласные.
import { clamp, dice, drive, env, fall, filter, make, mix, noise, polish, shape, speak, TAU } from './sound-dsp.js';

const WHO = { // f высота голоса, scale длина рта (больше единицы: маленький)
  tara: { f: 385, scale: 1.27, breath: .14, rough: 0, tilt: .62 }, ram: { f: 172, scale: .92, breath: .14, rough: .18, tilt: .68 },
  tsyk: { f: 560, scale: 1.45, breath: .1, rough: .1, tilt: .55 }, boss: { f: 88, scale: .8, breath: .3, rough: .7, tilt: .6 },
};
const h = (x, sr, at, dur, w, gain = 1) => { noise(x, sr, { at, dur, level: env([[0, 0], [dur * .5, 1], [dur, .5]]), cut: 1350 * w.scale, q: 1.1, gain: .5 * gain, seed: 31 }); return noise(x, sr, { at, dur, level: env([[0, 0], [dur * .5, 1], [dur, .3]]), cut: 2900 * w.scale, q: 1.4, gain: .22 * gain, seed: 32 }); };
const p = (x, sr, at, w, gain = 1) => { noise(x, sr, { at, dur: .03, level: fall(.007), type: 'lp', cut: 900 * w.scale, gain: 1.5 * gain, seed: 33 }); return noise(x, sr, { at: at + .006, dur: .07, level: fall(.02), cut: 1700 * w.scale, q: .8, gain: .25 * gain, seed: 34 }); };
const t = (x, sr, at, w, gain = 1) => noise(x, sr, { at, dur: .035, level: fall(.008), cut: 3600 * w.scale, q: .8, gain: .8 * gain, seed: 35 });
const s = (x, sr, at, dur, w, gain = 1) => { noise(x, sr, { at, dur, level: env([[0, 0], [.012, 1], [dur * .7, .8], [dur, 0]]), cut: clamp(6100 * w.scale, 4600, 8200), q: 1.6, gain: .75 * gain, seed: 36 }); return noise(x, sr, { at, dur, level: env([[0, 0], [.02, 1], [dur, 0]]), type: 'hp', cut: 7800, gain: .22 * gain, seed: 37 }); };
const ts = (x, sr, at, dur, w, gain = 1) => { t(x, sr, at, w, gain); return s(x, sr, at + .004, dur, w, gain); };
const say = (x, sr, at, dur, w, o, gain = 1) => mix(x, speak(sr, dur, { ...w, ...o, f: q => w.f * o.f(q) }), sr, gain, at);
const lift = (...points) => env(points);

const WORDS = {
  hap: [3, (sr, w, v) => { const x = make(sr, .36), k = [1, 1.14, .92][v]; h(x, sr, 0, .07, w, 1.1); say(x, sr, .045, .13, w, { f: lift([0, .92 * k], [.09, 1.28 * k], [.13, 1.2 * k]), level: env([[0, 0], [.018, 1], [.105, .95], [.125, 0]]), mouth: [[0, 'a'], [.1, 'a'], [.13, 'o']], seed: v }); return p(x, sr, .2, w); }],
  op: [2, (sr, w, v) => { const x = make(sr, .3), k = [1, 1.2][v]; say(x, sr, 0, .13, w, { f: lift([0, 1.1 * k], [.1, 1.4 * k]), level: env([[0, 0], [.012, 1], [.1, .9], [.125, 0]]), mouth: [[0, 'o'], [.13, 'o']], seed: v + 4 }); return p(x, sr, .15, w); }],
  ye: [3, (sr, w, v) => { const x = make(sr, .5), k = [1.05, 1.22, .95][v]; return say(x, sr, 0, .42, w, { f: lift([0, 1.05 * k], [.12, 1.45 * k], [.24, 1.38 * k], [.42, .98 * k]), level: env([[0, 0], [.02, 1], [.22, .9], [.42, 0]]), mouth: [[0, 'i'], [.035, 'i'], [.1, 'e'], [.42, 'e']], seed: v + 8, wide: 1.1 }); }],
  oy: [3, (sr, w, v) => { const x = make(sr, .46), k = [1.2, 1.4, 1.05][v]; return say(x, sr, 0, .38, w, { f: lift([0, 1.05 * k], [.08, 1.42 * k], [.2, 1.1 * k], [.38, .72 * k]), level: env([[0, 0], [.012, 1], [.2, .85], [.38, 0]]), mouth: [[0, 'o'], [.13, 'o'], [.25, 'i'], [.38, 'i']], seed: v + 12 }); }],
  wow: [2, (sr, w, v) => { const x = make(sr, .95), k = [1, 1.15][v]; return say(x, sr, 0, .9, w, { f: q => k * lift([0, .8], [.16, 1.05], [.5, 1.75], [.9, 1.5])(q) * (1 + .035 * clamp((q - .35) * 5) * Math.sin(TAU * 7.5 * q)), level: env([[0, 0], [.05, .8], [.3, 1], [.62, .8], [.9, 0]]), mouth: [[0, 'u'], [.1, 'u'], [.3, 'a'], [.6, 'a'], [.9, 'o']], seed: v + 16 }); }],
  laugh: [2, (sr, w, v) => { const x = make(sr, .75), high = w.f > 250; for (let i = 0; i < 4; i++) { const at = i * (.135 + v * .012), k = [1.35, 1.5, 1.32, 1.1][i]; h(x, sr, at, .05, w, .6); say(x, sr, at + .035, .085, w, { f: lift([0, k * 1.08], [.085, k * .9]), level: env([[0, 0], [.014, 1 - i * .13], [.085, 0]], 1.4), mouth: [[0, high ? 'i' : 'e'], [.085, high ? 'i' : 'a']], seed: i + v * 5 }); } return x; }],
  mee: [2, (sr, w, v) => { const x = make(sr, .72), k = [1.2, 1.35][v]; const y = speak(sr, .66, { ...w, f: q => w.f * k * lift([0, .95], [.1, 1.12], [.45, 1.05], [.66, .85])(q) * (1 + .05 * Math.sin(TAU * 10.5 * q)), level: env([[0, 0], [.05, .45], [.1, 1], [.42, .8], [.66, 0]]), mouth: [[0, 'm'], [.07, 'm'], [.12, 'ae'], [.66, 'ae']], seed: v + 20 }); shape(y, sr, q => q < .12 ? 1 : .68 + .32 * Math.sin(TAU * 10.5 * q)); return mix(x, y, sr); }],
  yell: [1, (sr, w) => chant(sr, w, [0, 5, 1], [.115, .12, .62])], // «Та-ра-РАМ!» на трёх нотах темы
  tsyts: [2, (sr, w, v) => { const x = make(sr, .5), long = w.f < 150 ? 1.7 : 1; ts(x, sr, 0, .06 * long, w); say(x, sr, .05 * long, .12 * long, w, { f: lift([0, 1.15 - v * .1], [.05, 1.3], [.12 * long, .85]), level: env([[0, 0], [.01, 1], [.08 * long, .9], [.115 * long, 0]]), mouth: [[0, 'y'], [.2, 'y']], seed: v + 24 }); return ts(x, sr, .185 * long, .1 * long, w, .9); }],
  shh: [2, (sr, w, v) => { const x = make(sr, .6); t(x, sr, 0, w); return s(x, sr, .005, .42 + v * .1, w); }],
  aah: [2, (sr, w, v) => { const x = make(sr, .8); return say(x, sr, 0, .75, w, { f: q => lift([0, 1.75], [.75, .62])(q) * (1 + .06 * Math.sin(TAU * 9 * q)), level: env([[0, 0], [.03, 1], [.4, .7], [.75, 0]]), mouth: [[0, 'a'], [.4, 'a'], [.75, 'u']], seed: v + 28 }); }],
};
// Пропеть слоги «та-ра-рам» по полутонам от своей высоты
function chant(sr, w, steps, longs) {
  const x = make(sr, .12 + longs.reduce((a, b) => a + b, 0)); let at = 0;
  steps.forEach((n, i) => {
    const d = longs[i], last = i === steps.length - 1, k = 2 ** (n / 12) * 1.12; if (!i) t(x, sr, at, w); else noise(x, sr, { at: at - .008, dur: .02, level: fall(.006), cut: 1900 * w.scale, gain: .25, seed: i });
    say(x, sr, at + (i ? .004 : .014), d - .006, w, { f: lift([0, k * .94], [.03, k], [d * .6, k], [d, k * (last ? .86 : 1)]), level: env(last ? [[0, 0], [.014, 1], [d * .55, .9], [d, 0]] : [[0, 0], [.012, .85], [d - .03, .8], [d - .01, .1]]), mouth: last ? [[0, 'r'], [.03, 'a'], [d * .6, 'a'], [d * .8, 'm'], [d, 'm']] : [[0, i ? 'r' : 'a'], [.025, 'a'], [d, 'a']], seed: i }); at += d;
  }); return x;
}
export const VOICE_NAMES = ['tara', 'ram'].flatMap(w => ['hap', 'op', 'ye', 'oy', 'wow', 'laugh', 'yell', w === 'ram' ? 'mee' : 'aah'].map(n => `${w}.${n}`)).concat(['tsyk.tsyts', 'tsyk.shh', 'tsyk.oy', 'tsyk.aah', 'boss.tsyts', 'boss.oy', 'boss.laugh', 'boss.aah']);
export function bakeVoice(id, sr) { const [who, word] = id.split('.'), [n, build] = WORDS[word]; return Array.from({ length: n }, (_, v) => ({ data: polish(build(sr, WHO[who], v), sr, { low: 70 }) })); }

/* ---------- толпа ---------- */
export function crowd(sr, word, v) {
  const x = make(sr, word === 'hoo' ? 1.1 : .62), rnd = dice(v * 5 + (word === 'hey' ? 200 : 300)), n = word === 'hush' ? 5 : 7;
  for (let i = 0; i < n; i++) {
    const high = i / (n - 1), w = { f: 128 * 2 ** (high * 1.45) * (.95 + rnd() * .1), scale: .88 + high * .36, breath: .22, rough: .18 * (1 - high), tilt: .62 }, at = rnd() * .022, g = .7 + rnd() * .4;
    if (word === 'hey') { h(x, sr, at, .05, w, .5); say(x, sr, at + .03, .4, w, { f: lift([0, 1.08], [.09, 1.4], [.4, 1.02]), level: env([[0, 0], [.02, 1], [.17, .85], [.4, 0]]), mouth: [[0, 'e'], [.14, 'e'], [.26, 'i'], [.4, 'i']], seed: i + v * 9, wide: 1.2 }, g); }
    if (word === 'hoo') say(x, sr, at, 1, w, { f: lift([0, .85], [.35, 1.7], [1, 1.15]), level: env([[0, 0], [.12, 1], [.5, .85], [1, 0]]), mouth: [[0, 'u'], [.25, 'o'], [.55, 'a'], [1, 'u']], seed: i + v * 9 }, g);
    if (word === 'tsyts') { ts(x, sr, at, .055, w, .5 * g); say(x, sr, at + .045, .11, w, { f: lift([0, 1], [.11, .94]), level: env([[0, 0], [.01, 1], [.08, .9], [.105, 0]]), mouth: [[0, 'y'], [.11, 'y']], seed: i + v * 9 }, g); ts(x, sr, at + .16, .08, w, .5 * g); }
    if (word === 'hush') { t(x, sr, at, w, .5 * g); s(x, sr, at + .004, .4 + rnd() * .1, w, g); }
  }
  return drive(polish(x, sr, { low: 70 }), 1.3);
}

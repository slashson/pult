// Заготовки звуков действий: удары, пружины, вата, трубы. Как они складываются по событиям, решает sound-play.js.
import { bump, clamp, dice, drive, env, fall, filter, make, mix, noise, osc, pluck, polish, ring, shape, SINE, table, TAU } from './sound-dsp.js';

const sweep = (x, sr, f, level, at = 0, dur = 9, wave = SINE) => osc(x, sr, wave, { f, level, at, dur });
const soft = sr => table(sr, 300, n => [0, 1, .3, .12, .05][n] ?? 0);
const thump = (x, sr, from, to, tau, gain = 1, speed = .02) => osc(x, sr, SINE, { f: t => to + (from - to) * Math.exp(-t / speed), level: t => gain * Math.min(1, t / .001) * Math.exp(-t / tau) });
const click = (x, sr, cut, gain, seed) => noise(x, sr, { dur: .012, level: fall(.002, .0003), cut, q: .8, gain, seed });
const crumbs = (x, sr, n, from, to, cut, gain, seed, tau = .006) => { const r = dice(seed); for (let i = 0; i < n; i++) noise(x, sr, { at: from + (to - from) * r() ** 1.6, dur: .04, level: fall(tau * (.5 + r()), .0004), cut: cut * (.5 + r() * 1.2), q: 1.6, gain: gain * (.3 + r() * .7), seed: seed * 50 + i }); return x; };
// Петля без шва: хвост вплавляется в начало
const loop = (sr, seconds, build) => { const over = .25, x = build(make(sr, seconds + over)), n = Math.round(seconds * sr), m = x.length - n, out = x.slice(0, n); for (let i = 0; i < m; i++) { const p = i / m; out[i] = x[i] * Math.sqrt(p) + x[n + i] * Math.sqrt(1 - p); } return out; };

const FX = {
  // Шаги по мирам
  stepWood: [4, (sr, s) => { const x = make(sr, .12), f = [196, 220, 208, 233][s]; ring(x, sr, f, .9, .016); ring(x, sr, f * 2.4, .4, .008); return noise(x, sr, { dur: .05, level: fall(.01), cut: 900 + s * 120, gain: .5, seed: s }); }],
  stepRock: [4, (sr, s) => { const x = make(sr, .13); thump(x, sr, 150, 100, .012, .5); return crumbs(x, sr, 7, 0, .05, 2600, .8, s + 11); }],
  stepRubber: [4, (sr, s) => { const x = make(sr, .13); sweep(x, sr, t => (230 + s * 18) * (1 + .7 * t / .05), fall(.018, .002)); return noise(x, sr, { at: .012, dur: .05, level: fall(.01, .004), cut: 1300 + s * 150, q: 3, gain: .5, seed: s }); }],
  stepPillow: [4, (sr, s) => noise(make(sr, .16), sr, { dur: .14, level: env([[0, 0], [.012, 1], [.14, 0]], 2), type: 'lp', cut: 520 + s * 60, seed: s + 21 })],
  stepSoft: [3, (sr, s) => { const x = make(sr, .1); ring(x, sr, 300 + s * 25, .6, .012); return noise(x, sr, { dur: .04, level: fall(.008), cut: 1500, gain: .4, seed: s }); }],
  // Прыжок: пружинка вверх (конец около фа второй октавы) и воздух за ней
  fwip: [3, (sr, s) => { const x = make(sr, .3), top = [698, 698, 698][s], up = [.13, .115, .15][s]; sweep(x, sr, t => top * (.36 + .64 * clamp(t / up) ** 1.7), env([[0, 0], [.006, .8], [up * .8, 1], [up + .06, 0]]), 0, .3, soft(sr)); thump(x, sr, 190, 90, .03, .55); return noise(x, sr, { dur: .22, level: env([[0, 0], [.03, .9], [.22, 0]], 1.6), cut: t => 900 + 9000 * t, q: 1.1, gain: .45, seed: s + 3 }); }],
  thud: [3, (sr, s) => { const x = make(sr, .4); thump(x, sr, 190, 76 + s * 4, .06, .9, .02); ring(x, sr, 250 + s * 14, .5, .03); noise(x, sr, { dur: .16, level: fall(.03, .002), cut: 900, q: .5, gain: 1, seed: s + 6 }); return click(x, sr, 2200, .5, s); }],
  // Бац: воздух, потом шлепок отдельно (его даёт slap)
  swoosh: [3, (sr, s) => { const x = make(sr, .36); noise(x, sr, { dur: .3, level: env([[0, 0], [.02, .7], [.07, 1], [.3, 0]], 1.8), cut: env([[0, 500], [.06, 3000 + s * 350], [.3, 700]]), q: 1.3, gain: 1.2, seed: s + 9 }); sweep(x, sr, t => 150 + 320 * Math.exp(-((t - .05) ** 2) / .0016), env([[0, 0], [.02, .7], [.16, 0]]), 0, .3, soft(sr)); return thump(x, sr, 140, 70, .05, .6); }],
  smack: [3, (sr, s) => { const x = make(sr, .5); thump(x, sr, 280, 72, .06, 1, .02); ring(x, sr, 420 + s * 40, .8, .03); ring(x, sr, 940 + s * 80, .6, .018); noise(x, sr, { dur: .06, level: fall(.012, .0004), cut: 1700 + s * 200, q: .6, gain: 2.6, seed: s + 12 }); noise(x, sr, { dur: .4, level: fall(.07, .004), cut: 1000, q: .5, gain: .3, seed: s }); return drive(x, 1.9); }],
  bonk: [2, (sr, s) => { const x = make(sr, .5), f = [311, 294][s]; for (const [r, a, t] of [[1, 1, .09], [1.51, .5, .05], [2.76, .5, .035], [4.1, .25, .02]]) ring(x, sr, f * r, a, t); thump(x, sr, 180, 70, .06, 1); click(x, sr, 2600, .8, s); return drive(x, 1.4); }],
  whip: [2, (sr, s) => { const x = make(sr, .35); noise(x, sr, { dur: .06, level: env([[0, 0], [.03, .4], [.045, 1], [.06, 0]]), cut: t => 1500 + 60000 * t, q: 1.4, gain: .8, seed: s + 14 }); noise(x, sr, { at: .045, dur: .1, level: fall(.012, .0003), cut: 3300, q: .6, gain: 1.6, seed: s + 15 }); return noise(x, sr, { at: .05, dur: .25, level: fall(.06), cut: 1800, q: .6, gain: .25, seed: s + 16 }); }],
  dive: [1, (sr) => { const x = make(sr, .55); sweep(x, sr, t => 1250 * Math.exp(-Math.max(0, t - .06) * 3.4), env([[0, 0], [.03, .8], [.4, 1], [.52, 0]]), 0, .55, soft(sr)); return noise(x, sr, { dur: .5, level: env([[0, 0], [.35, 1], [.5, 0]]), cut: env([[0, 2800], [.5, 700]]), q: 1.2, gain: .5, seed: 17 }); }],
  slam: [2, (sr, s) => { const x = make(sr, .95); thump(x, sr, 230, 48 + s * 3, .16, 1.2, .035); ring(x, sr, 138, .6, .1); ring(x, sr, 330, .5, .05); noise(x, sr, { dur: .08, level: fall(.018, .0004), cut: 1300, q: .5, gain: 2.6, seed: s + 18 }); noise(x, sr, { dur: .8, level: fall(.16, .006), cut: t => 900 - 700 * clamp(t / .5), q: .5, gain: .8, seed: s + 19 }); crumbs(x, sr, 14, .05, .5, 2400, .25, s + 20); return drive(x, 2); }],
  roll: [2, (sr, s) => { const x = make(sr, .32); sweep(x, sr, t => (520 + s * 40) * Math.exp(-t * 6) + 60 * Math.sin(TAU * 26 * t), env([[0, 0], [.01, 1], [.2, .5], [.28, 0]]), 0, .3, soft(sr)); return noise(x, sr, { dur: .25, level: t => .5 + .5 * Math.sin(TAU * 26 * t), cut: 1300, q: 1.2, gain: .35, seed: s + 23 }); }],
  pop: [3, (sr, s) => { const x = make(sr, .2), f = [480, 560, 420][s]; sweep(x, sr, t => f * (1 + 2.4 * Math.min(1, t / .03)), fall(.022, .001)); return noise(x, sr, { dur: .03, level: fall(.004, .0003), cut: 2400, gain: .8, seed: s + 26 }); }],
  // Боинг: варган. Основной тон ля большой октавы, рот гуляет
  twang: [3, (sr, s) => {
    const x = make(sr, 1), f = 110, w = [10.5, 12, 9][s]; osc(x, sr, table(sr, f, n => 1 / n ** .55, 8000), { f: t => f * (1 + .55 * Math.exp(-t / .028)) * (1 + .13 * Math.exp(-t / .22) * Math.sin(TAU * w * t)), level: t => Math.min(1, t / .002) * (.75 * Math.exp(-t / .2) + .25 * Math.exp(-t / .06)) });
    const y = Float32Array.from(x); filter(x, sr, 'bp', t => 520 + 1500 * (.5 - .5 * Math.cos(TAU * w * t)) * Math.exp(-t / .5), 3.6); for (let i = 0; i < x.length; i++) x[i] = x[i] * 1.6 + y[i] * .16; thump(x, sr, 260, 75, .06, .8); return x;
  }],
  squeak: [3, (sr, s) => { const x = make(sr, .24), f = [820, 940, 720][s]; return sweep(x, sr, t => f * (1 + .7 * Math.sin(Math.PI * clamp(t / .15)) + .02 * Math.sin(TAU * 60 * t)), env([[0, 0], [.012, 1], [.09, .8], [.19, 0]]), 0, .22, table(sr, 800, n => 1 / n ** 1.1, 9000)); }],
  cannon: [1, (sr) => { const x = make(sr, 1.2); thump(x, sr, 260, 46, .18, 1.3, .045); ring(x, sr, 260, .5, .07); noise(x, sr, { dur: .1, level: fall(.022, .0005), cut: 1000, q: .5, gain: 2.6, seed: 30 }); noise(x, sr, { at: .02, dur: 1, level: env([[0, 0], [.05, 1], [1, 0]], 2.2), cut: env([[0, 700], [.18, 3800], [1, 900]]), q: 1.1, gain: .8, seed: 31 }); return drive(x, 1.8); }],
  bricks: [2, (sr, s) => { const x = make(sr, 1.1); thump(x, sr, 210, 58, .1, 1, .03); ring(x, sr, 370, .5, .05); noise(x, sr, { dur: .08, level: fall(.018, .0004), cut: 1500, q: .5, gain: 2.4, seed: s + 32 }); crumbs(x, sr, 34, .01, .8, 1500, .7, s + 33, .012); noise(x, sr, { dur: .9, level: fall(.2, .01), cut: 600, q: .4, gain: .45, seed: s + 34 }); return drive(x, 1.5); }],
  puff: [3, (sr, s) => { const x = make(sr, .42); noise(x, sr, { dur: .4, level: env([[0, 0], [.012, 1], [.4, 0]], 3), type: 'lp', cut: t => 1700 * Math.exp(-t / .1) + 260 + s * 40, seed: s + 36, gain: 1.4 }); return thump(x, sr, 120, 72, .05, .7); }],
  rip: [2, (sr, s) => { const x = make(sr, .5); crumbs(x, sr, 46, 0, .3, 2600, .55, s + 38, .004); return noise(x, sr, { dur: .34, level: env([[0, 0], [.03, 1], [.34, 0]], 1.4), cut: t => 1400 + 5200 * t, q: .9, gain: .7, seed: s + 39 }); }],
  crack: [3, (sr, s) => { const x = make(sr, .22); return crumbs(x, sr, 7, 0, .12, 2100, 1, s + 41, .005); }],
  slurp: [1, (sr) => { const x = make(sr, .5); noise(x, sr, { dur: .42, level: env([[0, 0], [.25, .7], [.38, 1], [.42, 0]]), cut: t => 380 * 9 ** (t / .42), q: 3, gain: 1.3, seed: 43 }); return sweep(x, sr, t => 130 * 5 ** (t / .4), env([[0, 0], [.3, .6], [.4, 0]]), 0, .42, soft(sr)); }],
  suck: [1, (sr) => { const x = make(sr, .37); noise(x, sr, { dur: .355, level: t => (t / .355) ** 1.8, cut: t => 500 * 14 ** (t / .355), q: 1.1, gain: 1.2, seed: 44 }); return sweep(x, sr, t => 180 * 4.5 ** (t / .35), t => .5 * (t / .355) ** 1.5, 0, .35, soft(sr)); }],
  blast: [1, (sr) => { const x = make(sr, 2.6); thump(x, sr, 190, 38, .45, 1.4, .08); thump(x, sr, 460, 105, .1, 1.1, .03); noise(x, sr, { dur: .12, level: fall(.03, .0004), cut: 1700, q: .5, gain: 2.6, seed: 45 }); noise(x, sr, { dur: 2.4, level: fall(.5, .01), cut: t => 5200 * Math.exp(-t / .5) + 300, q: .5, gain: 1, seed: 46 }); return drive(x, 2.1); }],
  sag: [1, (sr) => { const x = make(sr, .8); sweep(x, sr, t => 620 * Math.exp(-t * 2.6) * (1 + .03 * Math.sin(TAU * 8 * t)), env([[0, 0], [.02, 1], [.5, .5], [.75, 0]]), 0, .8, soft(sr)); return noise(x, sr, { dur: .7, level: env([[0, 0], [.05, 1], [.7, 0]], 1.5), cut: env([[0, 3800], [.7, 400]]), q: .9, gain: .5, seed: 47 }); }],
  blub: [2, (sr, s) => { const x = make(sr, .5); for (let i = 0; i < 4; i++) sweep(x, sr, t => (300 + i * 90 + s * 40) * (1 + 5 * t), env([[0, 0], [.012, .9 - i * .12], [.06, 0]]), i * .075, .07); return noise(x, sr, { dur: .35, level: env([[0, 0], [.05, 1], [.35, 0]]), cut: 900, q: 3, gain: .2, seed: s + 48 }); }],
  tape: [1, (sr) => { const x = make(sr, .85), v = env([[0, .2], [.12, 1], [.62, 1], [.8, .1]]); osc(x, sr, table(sr, 300, n => 1 / n ** .8, 9000), { f: t => (260 + 900 * v(t)) * (1 + .18 * Math.sin(TAU * 13 * t) + .1 * Math.sin(TAU * 29 * t)), level: env([[0, 0], [.03, .55], [.7, .5], [.83, 0]]) }); noise(x, sr, { dur: .83, level: env([[0, 0], [.05, 1], [.7, .8], [.83, 0]]), cut: t => 1200 + 3800 * v(t) * (.7 + .3 * Math.sin(TAU * 13 * t)), q: 1.4, gain: .7, seed: 50 }); return filter(x, sr, 'hp', 300, .6); }],
  paper: [2, (sr, s) => noise(make(sr, .2), sr, { dur: .17, level: env([[0, 0], [.05, .9], [.075, .5], [.1, 1], [.17, 0]]), cut: t => 2200 + 9000 * t, q: .8, seed: s + 52 })],
  wings: [2, (sr, s) => { const x = noise(make(sr, .5), sr, { dur: .48, level: t => (.5 + .5 * Math.sin(TAU * (22 + s * 4) * t)) ** 2 * (1 - t / .48), cut: 1500, q: .8, seed: s + 54 }); return x; }],
  bristle: [2, (sr, s) => { const x = make(sr, .4), r = dice(s + 56); for (let i = 0; i < 9; i++) mix(x, pluck(sr, 500 + r() * 900, .15, { bright: .7, hold: .08, soft: 5000, seed: i + s * 10 }), sr, .5 + r() * .5, r() * .16); return x; }],
  creak: [2, (sr, s) => { const x = make(sr, .5); osc(x, sr, table(sr, 90, n => 1 / n ** .5, 5000), { f: t => 34 + (40 + s * 10) * t + 9 * Math.sin(t * 40), level: env([[0, 0], [.05, .8], [.3, 1], [.48, 0]]) }); filter(x, sr, 'bp', 900 + s * 200, 2.5); return x; }],
  // Петли
  zip: [1, (sr) => loop(sr, 1.6, x => { const s = pluck(sr, 220, 1.85, { bright: .97, hold: 40, spot: .1, soft: 7000, seed: 60 }); mix(x, s, sr, .8); noise(x, sr, { dur: 1.85, level: t => .7 + .3 * Math.sin(TAU * 20 * t), cut: 2900, q: 2, gain: .5, seed: 61 }); return bump(x, sr, 1760, 3, 8); })],
  flutter: [1, (sr) => loop(sr, 1.5, x => { noise(x, sr, { dur: 1.75, level: t => .45 + .55 * (.5 + .5 * Math.sin(TAU * 14 * t + 1.5 * Math.sin(TAU * 2 * t))) ** 2, cut: t => 900 + 260 * Math.sin(TAU * 2 * t), q: .7, seed: 62 }); return x; })],
  rumble: [1, (sr) => loop(sr, 2, x => { noise(x, sr, { dur: 2.25, level: t => .65 + .35 * Math.sin(TAU * 4 * t), type: 'lp', cut: 130, q: 1.2, gain: 3, seed: 63 }); osc(x, sr, table(sr, 55, n => 1 / n, 900), { f: 55, level: t => .3 + .2 * Math.sin(TAU * 4 * t) }); return noise(x, sr, { dur: 2.25, level: t => (.5 + .5 * Math.sin(TAU * 1 * t)) ** 2, cut: 6200, q: 1.4, gain: .1, seed: 64 }); })],
};
const LOUD = { stepWood: .12, stepRock: .12, stepRubber: .12, stepPillow: .12, stepSoft: .12 }; // остальные .22, как инструменты
export const FX_NAMES = Object.keys(FX);
export function bakeFx(name, sr) { const [n, build] = FX[name], round = ['zip', 'flutter', 'rumble'].includes(name); return Array.from({ length: n }, (_, s) => ({ data: polish(build(sr, s), sr, { loud: LOUD[name] ?? .22, tail: round ? 0 : .03 }) })); }

// Комната: редкие ранние отражения, потом хвост, который темнеет
export function bakeSpace(name, sr) {
  const [seconds, dark, gain] = { hall: [1.9, 3600, .5], room: [.8, 5200, .7] }[name];
  return [0, 1].map(side => {
    const x = make(sr, seconds), r = dice(70 + side); for (let i = 0; i < 9; i++) x[Math.round((.006 + r() * .05) * sr)] += (r() < .5 ? -1 : 1) * (.8 - i * .06);
    const tail = make(sr, seconds); for (let i = 0; i < tail.length; i++) { const t = i / sr; tail[i] = (r() * 2 - 1) * Math.min(1, t / .012) * Math.exp(-t * 6.9 / seconds); } filter(tail, sr, 'lp', t => dark * Math.exp(-t * 1.3) + 500, .6); mix(x, tail, sr, 1.6); filter(x, sr, 'hp', 190, .6);
    let e = 0; for (const v of x) e += v * v; const g = gain / Math.sqrt(e); for (let i = 0; i < x.length; i++) x[i] *= g; return { data: x };
  });
}

// Ударные, хлопки, пластинки: у каждого несколько вариантов, чтобы подряд не звучало одно и то же.
import { clamp, dice, drive, env, fall, filter, make, mix, noise, osc, polish, ring, shape, SINE, table, TAU } from './sound-dsp.js';
import { crowd } from './sound-voices.js';

const drop = (sr, dur, from, to, speed, tau, rise = .001) => osc(make(sr, dur), sr, SINE, { f: t => to + (from - to) * Math.exp(-t / speed), level: fall(tau, rise), phase: .02 });
const metal = (sr, dur, base, cut, level, seed) => { // тарелочный звон: шесть нестройных прямоугольников
  const x = make(sr, dur); [1, 1.342, 1.523, 1.791, 2.106, 2.637].forEach((r, i) => osc(x, sr, table(sr, base * r, n => n & 1 ? 1 / n : 0, 18000), { f: base * r, phase: i * .17 + seed * .1, level: .4 }));
  noise(x, sr, { dur, type: 'hp', cut: cut * .8, gain: .5, seed }); filter(x, sr, 'hp', cut, .8); filter(x, sr, 'hp', cut * .8, .7); return shape(x, sr, level);
};
const skin = (sr, dur, f, tau, slap, seed, bend = .25) => { // кожа под ладонью
  const x = drop(sr, dur, f * (1 + bend), f, .018, tau); for (const [r, a, k] of [[1.59, .45, .5], [2.14, .3, .35], [2.65, .18, .25], [3.5, .1, .15]]) ring(x, sr, f * r, a, tau * k);
  return noise(x, sr, { dur: .05, level: fall(.009), cut: 2600, q: .6, gain: slap, seed });
};
const wire = (sr, dur, f, tau, snap, seed, body = 1) => { // малый барабан с пружиной
  const x = drop(sr, dur, f * 1.5, f, .012, tau * .7); for (let i = 0; i < x.length; i++) x[i] *= body; ring(x, sr, f * 1.78, .45 * body, tau * .5); ring(x, sr, f * 2.6, .2 * body, tau * .3);
  noise(x, sr, { dur, level: fall(tau), type: 'hp', cut: 1700, q: .6, gain: snap, seed }); return noise(x, sr, { dur: .02, level: fall(.003), cut: 4200, gain: .7, seed: seed + 1 });
};
const hands = (sr, n, spread, tone, seed, tau = .012) => { // n человек хлопают почти вместе
  const x = make(sr, .32), rnd = dice(seed);
  for (let i = 0; i < n; i++) { const at = i ? rnd() * spread : 0; noise(x, sr, { at, dur: .12, level: fall(tau * (.7 + rnd() * .7), .0006), cut: tone * (.75 + rnd() * .6), q: 1.1, gain: .5 + rnd() * .5, seed: seed * 31 + i }); }
  return noise(x, sr, { at: spread * .6, dur: .24, level: fall(.05), cut: tone * 1.1, q: .7, gain: .16, seed });
};
const scratch = (sr, seed, path) => { // иголку дёрнули: шум и тон пластинки едут вместе с рукой
  const x = make(sr, .26), v = env(path), wave = table(sr, 220, n => 1 / n ** .7, 9000); osc(x, sr, wave, { f: t => 60 + 900 * v(t), level: t => Math.min(1, v(t) * 1.6) * .6 });
  noise(x, sr, { dur: .26, level: t => Math.min(1, v(t) * 1.4), cut: t => 500 + 4200 * v(t), q: 1.3, gain: 1, seed }); return filter(x, sr, 'bp', 1500, .5);
};
const bubble = (sr, f, up, seed) => { const x = make(sr, .22); osc(x, sr, SINE, { f: t => f * (1 + up * (t / .12) ** 1.6), level: env([[0, 0], [.012, 1], [.1, .7], [.13, 0], [1, 0]]) }); osc(x, sr, SINE, { at: .1, f: t => f * 2.1 * (1 + up * t * 9), level: fall(.02), }); return noise(x, sr, { dur: .1, level: fall(.03, .01), cut: f * 2, q: 3, gain: .12, seed }); };

const DRUMS = {
  kickWood: [1, (sr) => { const x = drop(sr, .5, 150, 58, .022, .13); ring(x, sr, 188, .6, .045); ring(x, sr, 412, .35, .02); noise(x, sr, { dur: .03, level: fall(.006), cut: 1700, gain: 1.3 }); return drive(x, 1.9); }],
  kickRoom: [1, (sr) => { const x = drop(sr, .5, 170, 52, .02, .15); ring(x, sr, 210, .45, .035); noise(x, sr, { dur: .03, level: fall(.005), cut: 2800, gain: 1.4 }); noise(x, sr, { dur: .2, level: fall(.05, .004), cut: 260, gain: .5 }); return drive(x, 2.1); }],
  kickHouse: [1, (sr) => { const x = drop(sr, .55, 240, 49, .026, .19); ring(x, sr, 165, .5, .05); noise(x, sr, { dur: .02, level: fall(.0035), cut: 3300, gain: 1.8 }); return drive(x, 3); }],
  kickBig: [1, (sr) => { const x = drop(sr, 1.1, 120, 44, .035, .3); ring(x, sr, 96, .5, .16); ring(x, sr, 205, .5, .07); noise(x, sr, { dur: .3, level: fall(.06), cut: 360, gain: 1.2 }); noise(x, sr, { dur: .03, level: fall(.007), cut: 1900, gain: 1.5 }); return drive(x, 2.3); }],
  stomp: [2, (sr, s) => { const x = drop(sr, .4, 130, 66 + s * 5, .02, .08); noise(x, sr, { dur: .16, level: fall(.03), cut: 420 + s * 60, gain: 1, seed: s + 3 }); return noise(x, sr, { dur: .03, level: fall(.006), cut: 1700, gain: .3, seed: s }); }],
  snare: [2, (sr, s) => wire(sr, .4, 186 + s * 5, .11, .7, s + 40)],
  march: [3, (sr, s) => wire(sr, .24, 232 + s * 7, .06, .85, s + 50, .8)],
  rim: [1, (sr) => { const x = make(sr, .15); ring(x, sr, 820, 1, .018); ring(x, sr, 1710, .8, .01); return noise(x, sr, { dur: .02, level: fall(.003), cut: 3500, gain: .5 }); }],
  clap: [2, (sr, s) => { const x = make(sr, .4); [0, .011, .021, .032].forEach((at, i) => noise(x, sr, { at, dur: .06, level: fall(i === 3 ? .02 : .004, .0005), cut: 1250 + s * 80, q: 1.2, seed: s * 9 + i })); return noise(x, sr, { at: .032, dur: .3, level: fall(.07), cut: 1500, q: .8, gain: .4, seed: s + 2 }); }],
  palms: [4, (sr, s) => hands(sr, 5, .017, 1450 + s * 90, s + 11)],
  palm: [3, (sr, s) => hands(sr, 2, .004, 1900 + s * 160, s + 21, .008)],
  snap: [2, (sr, s) => { const x = make(sr, .2); ring(x, sr, 1650 + s * 90, .5, .012, { rise: .002 }); return noise(x, sr, { dur: .12, level: fall(.014, .001), cut: 2300, q: 2, gain: 1.3, seed: s + 5 }); }],
  hat: [3, (sr, s) => metal(sr, .12, 330 + s * 9, 7000, fall(.022), s + 1)],
  hatOpen: [1, (sr) => metal(sr, .5, 330, 6500, fall(.14), 4)],
  ride: [1, (sr) => { const x = metal(sr, .9, 410, 5200, fall(.26), 6); for (let i = 0; i < x.length; i++) x[i] *= .5; ring(x, sr, 3170, .3, .2); return ring(x, sr, 4810, .2, .12); }],
  crash: [1, (sr) => { const x = metal(sr, 2, 290, 3000, t => Math.min(1, t / .002) * (.65 * Math.exp(-t / .5) + .35 * Math.exp(-t / .08)), 8); return noise(x, sr, { dur: 2, level: fall(.42), type: 'hp', cut: 3600, gain: .6, seed: 12 }); }],
  swell: [1, (sr) => { const x = metal(sr, 1.6, 300, 3000, env([[0, 0], [.8, .12], [1.35, .5], [1.57, 1], [1.6, 0]]), 9); return noise(x, sr, { dur: 1.6, level: env([[0, 0], [1, .2], [1.57, 1], [1.6, 0]]), cut: t => 900 + 3600 * (t / 1.6) ** 2, q: .7, gain: .8, seed: 13 }); }],
  shaker: [3, (sr, s) => noise(make(sr, .12), sr, { dur: .11, level: env([[0, 0], [.022 + s * .004, 1], [.05, .35], [.11, 0]]), cut: 6200 + s * 350, q: 1, seed: s + 60 })],
  tamb: [2, (sr, s) => { const x = make(sr, .3), rnd = dice(s + 70); for (let i = 0; i < 9; i++) ring(x, sr, 5200 + rnd() * 6200, .4 * rnd() + .2, .03 + rnd() * .05, { at: rnd() * .012, phase: rnd() * 6 }); return noise(x, sr, { dur: .1, level: fall(.02), type: 'hp', cut: 6000, gain: .7, seed: s }); }],
  congaHi: [2, (sr, s) => skin(sr, .35, 330 + s * 4, .075, .35, s + 80, .12)],
  congaLo: [2, (sr, s) => skin(sr, .5, 204 + s * 3, .13, .25, s + 82, .12)],
  slap: [2, (sr, s) => skin(sr, .22, 420 + s * 8, .028, 1.3, s + 84, .2)],
  tupan: [1, (sr) => { const x = skin(sr, .9, 74, .24, .3, 90, .35); noise(x, sr, { dur: .12, level: fall(.02), cut: 700, gain: .6, seed: 91 }); return drive(x, 1.5); }],
  switch: [2, (sr, s) => noise(make(sr, .1), sr, { dur: .06, level: fall(.009), cut: 3400 + s * 300, q: 1.2, seed: s + 92 })], // прутик по краю тупана
  tomLo: [1, (sr) => skin(sr, .7, 92, .2, .35, 95, .3)], tomMid: [1, (sr) => skin(sr, .6, 132, .17, .35, 96, .3)], tomHi: [1, (sr) => skin(sr, .5, 186, .13, .35, 97, .3)],
  blockHi: [2, (sr, s) => { const x = make(sr, .16), f = 1080 + s * 12; ring(x, sr, f, 1, .022); ring(x, sr, f * 1.51, .5, .014); return noise(x, sr, { dur: .01, level: fall(.002), cut: 2600, gain: .4 }); }],
  blockLo: [2, (sr, s) => { const x = make(sr, .18), f = 720 + s * 9; ring(x, sr, f, 1, .028); ring(x, sr, f * 1.51, .5, .017); return noise(x, sr, { dur: .01, level: fall(.002), cut: 2000, gain: .4 }); }],
  cow: [1, (sr) => { const x = make(sr, .35); for (const f of [562, 845]) osc(x, sr, table(sr, f, n => n & 1 ? 1 / n : 0, 9000), { f, level: t => .7 * Math.exp(-t / .02) + .3 * Math.exp(-t / .09) }); return filter(x, sr, 'bp', 900, .8); }],
  brush: [2, (sr, s) => { const x = noise(make(sr, .28), sr, { dur: .26, level: t => Math.min(1, t / .003) * (.7 * Math.exp(-t / .02) + .3 * Math.exp(-t / .08)), cut: 3300 + s * 300, q: .6, seed: s + 101 }); return ring(x, sr, 210, .12, .05); }],
  sweep: [1, (sr) => noise(make(sr, .5), sr, { dur: .48, level: env([[0, 0], [.16, 1], [.3, .6], [.48, 0]]), cut: env([[0, 2200], [.25, 4300], [.48, 2600]]), q: .7, seed: 103 })],
  tick: [2, (sr, s) => { const x = make(sr, .14); ring(x, sr, 2350 + s * 40, 1, .01); ring(x, sr, 1240, .6, .016); return noise(x, sr, { dur: .01, level: fall(.0015), cut: 5000, gain: .6 }); }],
  tock: [2, (sr, s) => { const x = make(sr, .16); ring(x, sr, 1620 + s * 30, 1, .012); ring(x, sr, 830, .8, .022); return noise(x, sr, { dur: .01, level: fall(.0015), cut: 3600, gain: .5 }); }],
  ting: [1, (sr) => { const x = make(sr, 1.4); for (const [f, a, t] of [[2210, .5, .5], [3890, .8, .45], [5630, .5, .3], [8110, .3, .2]]) ring(x, sr, f, a, t); return x; }],
  gong: [1, (sr) => { const x = make(sr, 3.2), rnd = dice(110); for (let i = 0; i < 22; i++) { const f = 88 * (1 + i * .47 + rnd() * .2); ring(x, sr, f, (i ? .7 : 1.4) / (1 + i * .16), 1.5 / (1 + i * .09), { rise: .004 + i * .011, phase: rnd() * 6 }); } return noise(x, sr, { dur: 1.6, level: env([[0, 0], [.12, 1], [1.6, 0]], 2), cut: 2400, q: .5, gain: .3, seed: 111 }); }],
  zap: [2, (sr, s) => { const x = make(sr, .4), wave = table(sr, 900, n => n < 4 ? 1 / n ** 1.5 : 0); osc(x, sr, wave, { f: t => 170 + (1500 + s * 380) * Math.exp(-t / .06), level: fall(.11, .002) }); return x; }],
  scratch: [3, (sr, s) => scratch(sr, s + 120, [[[0, 0], [.04, .9], [.09, 0], [.13, .7], [.2, 0]], [[0, 0], [.05, .5], [.1, .1], [.13, 1], [.2, 0]], [[0, 0], [.09, 1], [.12, .5], [.24, 0]]][s])],
  bloop: [3, (sr, s) => bubble(sr, [260, 340, 200][s], [.9, 1.3, .7][s], s + 130)],
  riser: [1, (sr) => { const x = make(sr, 3.4); noise(x, sr, { dur: 3.4, level: t => (t / 3.4) ** 2.2, cut: t => 300 * 26 ** (t / 3.4), q: 1.6, seed: 140 }); osc(x, sr, table(sr, 400, n => 1 / n, 9000), { f: t => 110 * 8 ** (t / 3.4), level: t => .16 * (t / 3.4) ** 2 }); return x; }],
  boom: [1, (sr) => { const x = drop(sr, 1.9, 105, 33, .3, .55, .003); noise(x, sr, { dur: .7, level: fall(.16), cut: 240, gain: .9, seed: 141 }); return drive(x, 1.9); }],
  crackle: [1, (sr) => { const x = make(sr, 4), rnd = dice(142); for (let i = 0; i < 60; i++) noise(x, sr, { at: rnd() * 3.9, dur: .012, level: fall(.0012, .0003), cut: 1500 + rnd() * 5000, q: 1, gain: .3 + rnd() ** 3, seed: i }); return noise(x, sr, { dur: 4, level: .05, cut: 900, q: .5, seed: 143 }); }],
  hey: [3, (sr, s) => crowd(sr, 'hey', s)], hoo: [2, (sr, s) => crowd(sr, 'hoo', s)], tsyts: [3, (sr, s) => crowd(sr, 'tsyts', s)], hush: [2, (sr, s) => crowd(sr, 'hush', s)],
};
export const DRUM_NAMES = Object.keys(DRUMS);
export function bakeDrum(name, sr) { const [n, build] = DRUMS[name]; return Array.from({ length: n }, (_, s) => ({ data: polish(build(sr, s), sr) })); }

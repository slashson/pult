// Концовки поверх песни: победа (тема целиком, в мажоре) и промах (валторна разводит руками)
import { above, chord, rung } from './sound-score.js';

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export function win(play, band) {
  const { home } = band.here(), q = .148, at = .12, f = above(home + 7, 65), key = above(home, 60), ch = n => chord(NAMES[(home + n) % 12]), I = ch(0), IV = ch(5), V = ch(7), { fx, tone } = play;
  // Доли в восьмых: та-ра-РАМ, та-ра-РАМ, та-ра-ра-ра-ра-РАМ и «Та-ра-рам!» всем оркестром
  const tune = [[0, 0, 1, I], [1, 5, 1, I], [2, 2, 3.4, IV], [6, 0, 1, IV], [7, 5, 1, V], [8, 7, 3.4, V], [12, 0, 1, V], [13, 5, 1, V], [14, 9, 1, I], [15, 7, 1, I], [16, 5, 1, I], [17, 2, 1, IV], [18, 5, 3, I], [22, 5, .8, I], [23, 5, .8, I], [24, 12, 7, I]];
  for (const [b, n, d, c] of tune) { const t = at + b * q, dur = d * q * .92, last = b === 24; tone('trumpet', f + n, { at: t, v: .5, dur, wet: .25, from: d > 2 ? .84 : 0 }); let m = f + n - 3; while (!c.tones.includes(m % 12)) m--; tone('horn', m, { at: t, v: .4, dur, wet: .25, pan: -.3 }); tone('glock', f + n + 12, { at: t, v: last ? .3 : .16, wet: .3, pan: .3 }); if (last) for (const j of [0, 1, 2]) tone('trumpet', rung(I, 65, j), { at: t, v: .26, dur, wet: .3, pan: .3 }); }
  for (const [b, c, d, v] of [[2, IV, 3.5, 1], [8, V, 3.5, 1], [14, I, 2.6, .8], [18, I, 3, 1], [22, I, .8, .9], [23, I, .8, .9], [24, I, 8, 1.2]]) {
    const t = at + b * q; tone('tuba', above(c.root, 33), { at: t, v: .55 * v, dur: d * q * .8 }); tone('timp', above(c.root, 38), { at: t, v: .6 * v }); fx('kickWood', { at: t, v: .5 * v }); for (let j = 0; j < 4; j++) { tone('strings', rung(c, 60, j), { at: t, v: .17 * v, dur: d * q, wet: .3 }); if (b >= 18) tone('choir', rung(c, 57, j), { at: t, v: .15 * v, dur: d * q, wet: .35 }); }
  }
  for (let i = 0; i < 24; i++) if (i >= 2) fx('march', { at: at + i * q, v: i % 4 === 2 ? .3 : i > 19 ? .2 + (i - 19) * .06 : .15 });
  for (const [t, v] of [[2, .3], [18, .35], [24, .6]]) fx('crash', { at: at + t * q, v }); for (let j = 0; j < 9; j++) tone('glock', rung(I, 72, j), { at: at + (18.4 + j * .36) * q, v: .14, pan: j / 9 - .5, wet: .35 });
  fx('hey', { at: at + 24 * q, v: .7 }); fx('hoo', { at: at + 25 * q, v: .35 }); play.say('tara', 'ye', { gap: 0, at: at + 24.6 * q, v: .55, pan: -.35 }); play.say('ram', key % 2 ? 'ye' : 'laugh', { gap: 0, at: at + 27 * q, v: .5, pan: .35 }); return { long: at + 33 * q, chord: I };
}
export function lose(play, band) {
  const { home } = band.here(), r = above(home, 50), { fx, tone } = play;
  [[7, 0, .26], [6, .34, .26], [5, .68, .26], [3, 1.04, .95]].forEach(([n, at, dur], i) => { const last = i === 3; tone('horn', r + n, { at: .1 + at, v: .5, dur, from: .88, slide: last ? .86 : 0, wet: .25 }); tone('clarinet', r + n + 12, { at: .1 + at, v: .2, dur, slide: last ? .86 : 0, wet: .25 }); tone('tuba', r + n - 12 - (i ? 4 : 0) + (last ? 1 : 0), { at: .1 + at, v: .34, dur: dur * .6 }); fx('congaLo', { at: .1 + at, v: .4, rate: .9 - i * .06 }); });
  fx('sag', { at: 1.2, v: .35, rate: .8 }); fx('tsyk.tsyts', { at: 2.05, v: .5 }); fx('tsyk.shh', { at: 2.4, v: .35 }); tone('box', r + 19, { at: 2.7, v: .22, wet: .4 }); tone('box', r + 15, { at: 2.95, v: .16, wet: .4 }); return { long: 3.3 };
}

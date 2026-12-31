// Голос двери «Зала» (dver.js). Всё считается до открытия игры (bake), записей нет.
// progib: ручка пружинит под одним, davyat: идёт вниз под двоими, shchelk: язычок замка, petli: скрипят, пока дверь едет, bum: упёрлась. Свет и звуки итога общие, из itog-zvuk.js. Громкости в LOUD
import { take } from './zapas.js';
import { LOUD as COMMON, about, clamp, clang, hump, made, makeGolos, thud, voices as common } from './itog-zvuk.js';
export const LOUD = { progib: .3, davyat: .5, shchelk: .7, petli: .42, bum: .6, ...COMMON };
const { sin, exp, min, floor, random, PI } = Math;

// Железо и дерево скрипят щелчками: зацепилось, сорвалось. Каждый щелчок отзывается в двери, и чем чаще они идут, тем выше скрип
const SPRING = [[640, .02, 1], [1180, .016, .7], [2050, .01, .45], [3320, .006, .3]], HINGE = [[410, .016, .7], [930, .018, 1], [1610, .013, .7], [2480, .008, .42], [3900, .004, .2]];
function creak(d, rate, tones, { from = 0, last, hz, loud = () => 1, size = 1, loose = .1 }) {
  let t = from; while (t < from + last) { const u = (t - from) / last, f = hz(u) * about(loose), a = loud(u) * (.6 + .4 * random()), at = floor(t * rate), n = min(d.length - at, floor(.08 * rate)), k = size * about(.012); for (const [w, fade, q] of tones) { const s = 2 * PI * w * k / rate, e = exp(-1 / (fade * rate)); let g = a * q; for (let i = 0; i < n; i++) { d[at + i] += g * sin(s * i); g *= e; } } t += 1 / f; }
}
const own = rate => { const make = (secs, f) => made(rate, secs, f); return {
  progib: make(.42, d => { creak(d, rate, SPRING, { last: .2, hz: u => 70 + 90 * u, loud: u => .3 + .7 * u, size: .92 }); creak(d, rate, SPRING, { from: .22, last: .12, hz: u => 150 - 70 * u, loud: u => .4 * (1 - u), size: .84 }); }),
  davyat: make(.62, d => { creak(d, rate, SPRING, { last: .52, hz: u => 46 + 130 * u * u, loud: u => .35 + .65 * u, size: .78 }); creak(d, rate, HINGE, { last: .5, hz: u => 30 + 40 * u, loud: u => .35 * u, size: .7 }); }),
  shchelk: make(.7, d => { const lock = [[1240, .03, 1], [2130, .022, .8], [3460, .014, .55], [610, .05, .5]]; clang(d, rate, 0, .55, lock); thud(d, rate, .004, { hz: 170, last: .03, loud: .7 }); clang(d, rate, .075, .8, lock.map(([h, f, q]) => [h * .72, f * 1.5, q])); thud(d, rate, .078, { hz: 96, last: .07, loud: 1.3 }); }),
  // Петли поют вместе с ходом двери: разогналась и притихла
  petli: make(2.7, d => { creak(d, rate, HINGE, { from: .05, last: 2.45, hz: u => 34 + 150 * sin(PI * clamp(u * 1.08)) ** 1.6 * (1 + .1 * sin(u * 31)), loud: u => hump(u, .12, .3) * (.55 + .45 * sin(u * 23 + 1) ** 2), loose: .05 }); creak(d, rate, HINGE, { from: .7, last: 1.1, hz: u => 210 + 120 * sin(PI * u), loud: u => .28 * sin(PI * u) ** 2, size: 1.32, loose: .03 }); }),
  bum: make(.9, d => { thud(d, rate, 0, { hz: 74, last: .1, loud: 1.4 }); for (const [at, loud] of [[.12, .5], [.2, .3], [.26, .17]]) thud(d, rate, at, { hz: 120 + 90 * random(), last: .035, loud }); }),
}; };
export const voices = rate => ({ ...own(rate), ...common(rate) });

// dver: дверь, news: что случилось, список чистит этот файл, mid: где ручка
export function makeZvuk(dver, news, mid) {
  const G = makeGolos(LOUD, rate => take('свои', 'dver-zvuk.js', () => own(rate)), mid), { one } = G; let stamp = false;
  const SAY = { progib: (v, n) => one('progib', v, n.n > 1 ? 1 : .8, about(.06) * (n.n > 1 ? .9 : 1)), davyat: v => one('davyat', v, 1, about(.03)), shchelk: v => { one('shchelk', v); one('petli', v, 1, about(.03)); one('svet'); }, bum: v => one('bum', v), itog: () => { stamp = false; one('itog'); }, dalshe: () => one('dalshe') };
  function hear(men, dt, yaw = null) { G.bake(); const list = news.splice(0); if (!G.live() || !G.ready) return; const v = G.spot(men, yaw); for (const n of list) SAY[n.e]?.(v, n); if (dver.mode === 'card' && dver.fresh && !stamp && dver.time > 1.2) { stamp = true; one('shtamp'); } }
  return { hear, quiet: G.quiet, bake: G.bake };
}

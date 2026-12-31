// Голос часов «Золотого часа» (strelka.js). Всё считается до открытия игры (bake), записей нет.
// tik: застрявшая стрелка дёргается, hod: щелчок на каждой минуте, пока её крутят, быстрее крутят, выше и чаще, skrip: первый раз пошла туго, upor: упёрлась в 10:09, veter: свистит на лету (по кругу), boy: прошла через двенадцать, один удар боя,
// zvon: будильник звенит (по кругу), gluho: сел на колокол, zalp: салют за окном, сперва удар, потом треск, botinok: задел напарника ногами. Свет и звуки итога общие, из itog-zvuk.js. Громкости в LOUD
import { take } from './zapas.js';
import { LOUD as COMMON, about, bell, clamp, clang, hump, made, makeGolos, noise, thud, voices as common } from './itog-zvuk.js';
export const LOUD = { tik: .1, hod: .2, skrip: .5, upor: .4, veter: .4, boy: .62, zvon: .5, gluho: .6, zalp: .6, botinok: .6, ...COMMON };
const { sin, exp, min, max, abs, floor, random, PI } = Math;
const WHEEL = [[2310, .012, 1], [3870, .008, .6], [1180, .018, .5], [6100, .004, .3]], BRASS = [[930, .9, 1], [2170, .5, .55], [3420, .3, .34], [5060, .16, .2]]; // колёсико внутри и колокол будильника

const own = rate => { const make = (secs, f, loop) => made(rate, secs, f, loop); return {
  tik: make(.09, d => { clang(d, rate, 0, .8, WHEEL); clang(d, rate, .032, .35, WHEEL.map(([h, f, q]) => [h * .8, f, q])); }),
  hod: make(.07, d => { clang(d, rate, 0, .9, WHEEL); thud(d, rate, 0, { hz: 420, last: .008, loud: .5 }); }),
  // Прикипевшая ось: срывается и снова цепляется, всё чаще
  skrip: make(1.25, d => { let t = .01, f = 0, lo = 0, mid = 0; while (t < 1.15) { const u = t / 1.15, n = floor(t * rate), long = floor(.03 * rate), hz = 310 + 260 * u + 60 * random(); for (let i = 0; i < long && n + i < d.length; i++) { const e = i / rate; d[n + i] += (sin(2 * PI * hz * e) + .5 * sin(2 * PI * hz * 2.7 * e)) * exp(-e / .009) * (.4 + .6 * hump(u, .1, .5)); } t += 1 / (26 + 60 * u * u) * about(.25); } for (let i = 0; i < d.length; i++) { f = 2 * sin(PI * 1500 / rate); lo += f * mid; mid += f * (d[i] - lo - .5 * mid); d[i] = d[i] * .5 + mid * .8; } }),
  upor: make(.5, d => { thud(d, rate, 0, { hz: 150, last: .05, loud: 1.2 }); clang(d, rate, 0, .5, BRASS.map(([h, f, q]) => [h * .7, f * .14, q])); }),
  veter: make(2, d => { let lo = 0, mid = 0; const f = 2 * sin(PI * 560 / rate); for (let k = 0; k < 2; k++) for (let i = 0; i < d.length; i++) { lo += f * mid; mid += f * (random() * 2 - 1 - lo - .55 * mid); d[i] = mid * (.85 + .15 * sin(2 * PI * 2 * i / d.length)); } }, true),
  // Сперва зажужжал механизм, потом удар
  boy: make(3.4, d => { for (let i = 0; i < 7; i++) clang(d, rate, i * .024, .1 + i * .02, WHEEL); bell(d, rate, .17, 392, 1); bell(d, rate, .17, 196, .5, 1.15); thud(d, rate, .17, { hz: 170, last: .03, loud: .5 }); }),
  // Два колокола по очереди, двадцать ударов в секунду. Хвосты заворачиваем в начало, чтобы крутилось без шва
  zvon: make(1, d => { const long = new Float32Array(2 * rate); for (let i = 0; i < 20; i++) { const k = i % 2 ? 1.12 : 1; clang(long, rate, i / 20 * about(.004), .5, BRASS.map(([h, f, q]) => [h * k, f * .5, q])); thud(long, rate, i / 20, { hz: 240, last: .006, loud: .4 }); } for (let i = 0; i < long.length; i++) d[i % d.length] += long[i]; }, true),
  gluho: make(.7, d => { thud(d, rate, 0, { hz: 125, last: .06, loud: 1.4 }); clang(d, rate, 0, .5, BRASS.map(([h, f, q]) => [h * .94, f * .08, q])); for (let i = 0; i < 3; i++) clang(d, rate, .06 + i * .055, .2 / (i + 1), BRASS.map(([h, f, q]) => [h * .9, f * .05, q])); }),
  // За стеклом: глухой удар, а треск сыплется позже
  zalp: make(2.4, d => { thud(d, rate, 0, { hz: 56, last: .2, loud: 1.5 }); noise(d, rate, { last: .7, hz: u => 520 - 340 * u, loud: u => 1.5 * (1 - u) ** 2.4, band: .9 }); for (let i = 0; i < 90; i++) { const u = random(), at = .34 + 1.7 * u ** 1.3, n = floor(at * rate), l = floor(.012 * rate), g = .5 * (1 - u) * random(); for (let j = 0; j < l && n + j < d.length; j++) d[n + j] += (random() * 2 - 1) * g * exp(-j / rate / .003); } let lo = 0; const f = 1 - exp(-2 * PI * 2300 / rate); for (let i = 0; i < d.length; i++) { lo += (d[i] - lo) * f; d[i] = lo; } }),
  botinok: make(.4, d => { thud(d, rate, 0, { hz: 96, last: .05, loud: 1.4 }); noise(d, rate, { last: .16, hz: () => 900, loud: u => (1 - u) ** 2, band: .8 }); }),
}; };
export const voices = rate => ({ ...own(rate), ...common(rate) });

// S: стрелка, news: что случилось, список чистит этот файл, mid: где часы
export function makeZvuk(S, news, mid) {
  const G = makeGolos(LOUD, rate => take('свои', 'strelka-zvuk.js', () => own(rate)), mid, { full: 9, per: 11 }), { one } = G; let stamp = false, last = null, odd = false, deaf = 1;
  const SAY = { tik: (v, n) => { one('tik', v, n.big ? 1 : .6, about(.04)); if (n.big) one('gluho', v, .24, 1.7); }, skrip: (v, n) => one('skrip', v, .35 + .65 * n.rust, .9 + .25 * (1 - n.rust)), upor: (v, n) => one('upor', v, clamp(n.fast / 5, .3, 1), about(.05)), boy: v => one('boy', v), polnoch: v => { one('upor', v, .8, 1.25); deaf = 1; }, sel: (v, n) => { deaf = n.n > 1 ? 0 : .5; one('gluho', v, 1, n.n > 1 ? .88 : 1); }, botinok: v => one('botinok', v, 1, about(.06)),
    zalp: (v, n) => one('zalp', { near: max(.6, v.near), side: clamp((n.x + 14) / 26, -.7, .5) }, .5 + .5 * n.r, 1.12 - .28 * n.r + .1 * random()), itog: () => { stamp = false; one('itog'); }, dalshe: () => one('dalshe') };
  function hear(men, dt, yaw = null) {
    G.bake(); const list = news.splice(0); if (!G.live() || !G.ready) return; const v = G.spot(men, yaw), { clock, mode, time } = S; for (const n of list) SAY[n.e]?.(v, n);
    // Щёлкает на каждой минуте, но не чаще раза в кадр
    const minute = floor(clock.min / (PI / 30)), by = last === null ? 0 : minute - last, fast = S.fast ?? 0; last = minute; if (by && mode === 'day' && abs(by) < 20) { odd = !odd; one('hod', v, .5 + .5 * clamp(fast / 14), (odd ? 1 : .86) * (1 + .5 * clamp(fast / 20))); }
    const wind = mode === 'day' ? clamp((fast - 3) / 15) : 0; G.loop('veter', v, wind ** 1.4, .7 + .9 * wind, .07); G.loop('zvon', v, mode === 'ring' ? clock.ring * (deaf < 1 ? .6 : 1) : 0, deaf < 1 ? .9 : 1, .015);
    if (mode === 'card' && S.fresh && !stamp && time > 1.2) { stamp = true; one('shtamp'); }
  }
  return { hear, quiet: () => { last = null; G.quiet(); }, bake: G.bake };
}

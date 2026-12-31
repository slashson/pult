// Голос банки «Погреба» (banka.js). Всё считается до открытия игры (bake), записей нет.
// udar: по жестяной крышке, с каждым ударом по очереди на ступеньку выше, vzlet: напарника подбросило, burlit и shipit: внутри бродит и сипит из-под крышки (по кругу, громче с каждым ударом), drozhit: раздувает, крышка дребезжит,
// tiho: в тишине один пузырь, hlop: сорвало, struya: струя рассола, fortochka: рама распахнулась, и дунуло. Свет и звуки итога общие, из itog-zvuk.js. Громкости в LOUD
import { take } from './zapas.js';
import { LOUD as COMMON, about, bubble, clamp, clang, hump, made, makeGolos, noise, thud, voices as common } from './itog-zvuk.js';
export const LOUD = { udar: .62, vzlet: .34, burlit: .42, shipit: .2, drozhit: .6, tiho: .4, hlop: .95, struya: .62, fortochka: .6, ...COMMON };
const { sin, exp, min, floor, random, PI } = Math, STEPS = [0, 2, 4, 7, 9, 12, 14]; // на сколько полутонов выше каждый следующий удар
const TIN = [[392, .16, 1], [823, .2, .7], [1290, .13, .5], [1985, .09, .34], [2870, .05, .22]], GLASS = [[540, .3, .5], [1247, .2, .22], [2130, .12, .1]];

const own = rate => { const make = (secs, f, loop) => made(rate, secs, f, loop); return {
  // Крышка промялась, хлопнула обратно, и отозвалась вся банка
  udar: make(1.1, d => { thud(d, rate, 0, { hz: 118, last: .055, loud: 1.3 }); clang(d, rate, .001, .5, TIN); clang(d, rate, .004, .4, GLASS); let a = 0; for (let i = 0; i < d.length; i++) { const t = i / rate, f = 150 + 210 * (1 - exp(-t / .05)) + 26 * sin(2 * PI * 13 * t) * exp(-t / .16); a += 2 * PI * f / rate; d[i] += .55 * sin(a) * exp(-t / .17) * min(1, t / .01); } for (let i = 0; i < 7; i++) bubble(d, rate, .08 + .5 * random(), { hz: 330 + 500 * random(), last: .03 + .03 * random(), loud: .12 }); }),
  vzlet: make(.5, d => { noise(d, rate, { last: .46, hz: u => 420 + 2300 * u, loud: u => 1.6 * hump(u, .12, .75), band: .6 }); let a = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; a += 2 * PI * (190 + 520 * t / .4) / rate; d[i] += .5 * sin(a) * exp(-t / .13) * min(1, t / .004); } }),
  burlit: make(4, d => { for (let i = 0; i < 74; i++) { const big = random(); bubble(d, rate, 4 * random(), { hz: 210 + 620 * (1 - big) ** 1.5, last: .02 + .06 * big, loud: .25 + .75 * random() ** 2 }); } }, true),
  shipit: make(2, d => { let lo = 0, mid = 0; for (let k = 0; k < 2; k++) for (let i = 0; i < d.length; i++) { const f = 2 * sin(PI * .17); lo += f * mid; mid += f * (random() * 2 - 1 - lo - 1.2 * mid); d[i] = mid * (.8 + .2 * sin(2 * PI * 3 * i / d.length)); } }, true),
  // Чайник закипает: дребезг чаще и громче, свист ползёт вверх и обрывается
  drozhit: make(1.02, d => { const last = .97; let t = .02; while (t < last) { const u = t / last; clang(d, rate, t, .16 + .5 * u * u, TIN.map(([h, f, q]) => [h * about(.02) * 1.3, f * .22, q])); t += 1 / (15 + 26 * u) * about(.12); } let a = 0; for (let i = 0; i < last * rate; i++) { const u = i / rate / last; a += 2 * PI * (260 + 900 * u * u) / rate; d[i] += (sin(a) + .4 * sin(2 * a + 1)) * .7 * u * u * min(1, (1 - u) / .02); } noise(d, rate, { last, hz: u => 700 + 3200 * u, loud: u => 1.5 * u * u * min(1, (1 - u) / .02), band: .7 }); }),
  tiho: make(.4, d => { bubble(d, rate, .13, { hz: 470, last: .06, loud: 1 }); }),
  // Пробка: тугой хлопок, жесть закувыркалась, рассол хлестнул
  hlop: make(1.5, d => { thud(d, rate, 0, { hz: 58, last: .16, loud: 1.6 }); thud(d, rate, .004, { hz: 190, last: .05, loud: 1 }); for (let i = 0; i < .02 * rate; i++) d[i] += (random() * 2 - 1) * 1.3 * exp(-i / rate / .006); noise(d, rate, { from: .01, last: 1.1, hz: u => 2600 - 2000 * u ** .5, loud: u => 1.9 * (1 - u) ** 2, band: .9 }); clang(d, rate, .05, .3, TIN.map(([h, f, q]) => [h * 1.12, f * 1.6, q])); clang(d, rate, .21, .16, TIN.map(([h, f, q]) => [h * 1.18, f, q])); }),
  struya: make(2.6, d => { noise(d, rate, { last: 2.6, hz: u => 620 + 700 * sin(PI * min(1, u * 1.2)), loud: u => 1.5 * hump(u, .03, .5) * (.75 + .25 * sin(u * 97)), band: .8 }); noise(d, rate, { last: 2.6, hz: () => 3300, loud: u => .5 * hump(u, .02, .7), band: 1.1 }); for (let i = 0; i < 46; i++) bubble(d, rate, 2.1 * random(), { hz: 260 + 700 * random(), last: .02 + .03 * random(), loud: .3 }); for (let i = floor(2.5 * rate); i < d.length; i++) d[i] *= (d.length - i) / (.1 * rate); }),
  fortochka: make(1.6, d => { thud(d, rate, 0, { hz: 140, last: .045, loud: 1.2 }); thud(d, rate, .15, { hz: 105, last: .07, loud: 1.1 }); for (let i = 0; i < 9; i++) clang(d, rate, .15 + i * .034 + .01 * random(), .22 * (1 - i / 10), [[2350, .03, 1], [3480, .02, .7], [5120, .012, .4]].map(([h, f, q]) => [h * about(.03), f, q])); noise(d, rate, { from: .06, last: 1.5, hz: u => 380 + 520 * sin(PI * u), loud: u => 1.3 * hump(u, .2, .6), band: .5 }); }),
}; };
export const voices = rate => ({ ...own(rate), ...common(rate) });

// banka: банка, news: что случилось, список чистит этот файл, mid: где она
export function makeZvuk(banka, news, mid) {
  const G = makeGolos(LOUD, rate => take('свои', 'banka-zvuk.js', () => own(rate)), mid, { full: 7, per: 9 }), { one } = G; let stamp = false;
  const SAY = { udar: (v, n) => { const up = STEPS[clamp(n.n - 1, 0, STEPS.length - 1)]; one('udar', v, .82 + .045 * n.n, 2 ** (up / 12) * about(.008)); }, vzlet: (v, n) => one('vzlet', v, .8 + .06 * n.n, .9 + .07 * n.n), drozhit: v => one('drozhit', v), tiho: v => one('tiho', v, 1, about(.05)), hlop: v => { one('hlop', v); one('struya', v); }, fortochka: () => { one('fortochka'); one('svet', undefined, 1, 1.12); }, itog: () => { stamp = false; one('itog'); }, dalshe: () => one('dalshe') };
  function hear(men, dt, yaw = null) {
    G.bake(); const list = news.splice(0); if (!G.live() || !G.ready) return; const v = G.spot(men, yaw), { mode, brew, time } = banka, k = mode === 'swell' && time > banka.E.hush ? 0 : brew.boil; for (const n of list) SAY[n.e]?.(v, n);
    G.loop('burlit', v, .1 * (mode === 'calm') + .9 * k, .8 + .5 * k, mode === 'swell' && !k ? .02 : .12); G.loop('shipit', v, k * k, .9 + .3 * k, mode === 'swell' && !k ? .02 : .12); // стоит нетронутая: тихо булькает, так её и находят
    if (mode === 'card' && banka.fresh && !stamp && time > 1.2) { stamp = true; one('shtamp'); }
  }
  return { hear, quiet: G.quiet, bake: G.bake };
}

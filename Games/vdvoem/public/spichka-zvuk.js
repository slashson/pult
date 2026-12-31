// Звуки спички и свечи (spichka.js). Всё считается до открытия игры (bake), записей нет.
// vzyali: взялись за дерево, stuk: задела фигуру, legla: упала на доску, chirk: головка едет по тёрке (по кругу, чем быстрее, тем выше), vspyh: сера занялась, ogon: живой огонь (по кругу), veter: пламя на бегу (по кругу), pshik: задуло, skvoznyak: потянуло из щели, svecha: фитиль загорелся и комната потеплела, korobok: выехал ящик. Громкости в LOUD
import { about, bell, clamp, clang, hump, made, makeGolos, noise, thud } from './itog-zvuk.js';
import { take } from './zapas.js';
export const LOUD = { vzyali: .3, stuk: .5, legla: .5, chirk: .5, vspyh: .8, ogon: .22, veter: .3, pshik: .5, skvoznyak: .5, svecha: .5, korobok: .4 };
const { sin, cos, exp, min, max, floor, random, PI } = Math;
const WOOD = [[392, .045, 1], [861, .028, .7], [1540, .016, .42], [2630, .009, .25]]; // сухая палка: коротко и звонко

const own = rate => { const make = (secs, f, loop) => made(rate, secs, f, loop), knock = (d, at, k, loud) => { thud(d, rate, at, { hz: 170 * k, last: .02, loud: .7 * loud }); clang(d, rate, at, loud, WOOD.map(([h, f, q]) => [h * k * about(.02), f, q])); }; return {
  vzyali: make(.32, d => { knock(d, 0, 1.12, .7); knock(d, .085, .96, 1); noise(d, rate, { from: .02, last: .16, hz: () => 1500, loud: u => .5 * hump(u, .2, .7), band: 1.1 }); }),
  stuk: make(.4, d => { knock(d, 0, .8, 1); knock(d, .05, 1.05, .3); }),
  legla: make(.95, d => { let t = 0, gap = .19, loud = 1; for (let i = 0; i < 7; i++) { knock(d, t, .86 + .1 * (i % 2) + .02 * i, loud); t += gap; gap *= .68; loud *= .62; } noise(d, rate, { from: .3, last: .4, hz: () => 700, loud: u => .18 * hump(u, .2, .6) }); }),
  // Сера по тёрке: зернистый скрежет, каждое зерно отдельно
  chirk: make(1.1, d => { for (let i = 0; i < 900; i++) { const at = floor(random() * d.length), l = floor((.0012 + .004 * random()) * rate), g = .25 + .75 * random() ** 3; for (let j = 0; j < l; j++) d[(at + j) % d.length] += (random() * 2 - 1) * g * exp(-j / l * 3); } let lo = 0, mid = 0; const f = 2 * sin(PI * 3100 / rate); for (let k = 0; k < 2; k++) for (let i = 0; i < d.length; i++) { lo += f * mid; mid += f * (d[i] - lo - .7 * mid); if (k) d[i] = d[i] * .35 + mid; } }, true),
  // Занялась: щелчок, шипит всё ниже, под этим хлопок воздуха и треск
  vspyh: make(1.9, d => { thud(d, rate, 0, { hz: 64, last: .14, loud: 1.1 }); noise(d, rate, { last: 1.8, hz: u => 5200 - 3600 * u ** .5, loud: u => 1.5 * min(1, u / .012) * (1 - u) ** 2.6, band: .9 }); noise(d, rate, { last: .9, hz: u => 420 - 240 * u, loud: u => 1.6 * hump(u, .06, .9) ** 2, band: .9 }); for (let i = 0; i < 46; i++) { const at = floor((.01 + .8 * random() ** 2) * rate), l = floor(.004 * rate), g = 1.1 * random() ** 2; for (let j = 0; j < l && at + j < d.length; j++) d[at + j] += (random() * 2 - 1) * g * exp(-j / l * 4); } }),
  ogon: make(3, d => { let lo = 0, mid = 0; const w = []; for (let i = 0; i < 24; i++) w.push(.45 + .55 * random()); const f = 2 * sin(PI * 210 / rate); for (let k = 0; k < 2; k++) for (let i = 0; i < d.length; i++) { const p = i / d.length * w.length, a = floor(p), u = p - a, s = u * u * (3 - 2 * u), g = w[a] * (1 - s) + w[(a + 1) % w.length] * s; lo += f * mid; mid += f * (random() * 2 - 1 - lo - .8 * mid); if (k) d[i] += mid * g * 1.4; } for (let i = 0; i < 26; i++) { const at = floor(random() * d.length), l = floor(.003 * rate), g = .55 * random() ** 2; for (let j = 0; j < l; j++) d[(at + j) % d.length] += (random() * 2 - 1) * g * exp(-j / l * 4); } }, true),
  veter: make(2, d => { let lo = 0, mid = 0; const f = 2 * sin(PI * 340 / rate); for (let k = 0; k < 2; k++) for (let i = 0; i < d.length; i++) { lo += f * mid; mid += f * (random() * 2 - 1 - lo - .7 * mid); if (k) d[i] = mid * (.8 + .2 * sin(2 * PI * 9 * i / d.length)); } }, true),
  pshik: make(.7, d => { noise(d, rate, { last: .22, hz: u => 700 - 300 * u, loud: u => 1.4 * hump(u, .1, .8), band: .8 }); noise(d, rate, { from: .06, last: .6, hz: () => 6200, loud: u => .5 * (1 - u) ** 3, band: .8 }); }),
  skvoznyak: make(2.2, d => { noise(d, rate, { last: 2.1, hz: u => 330 + 420 * sin(PI * u) ** 2, loud: u => 1.2 * hump(u, .35, .6) ** 1.5, band: .35 }); noise(d, rate, { last: 1.6, hz: () => 180, loud: u => hump(u, .3, .6), band: .9 }); }),
  // Фитиль подхватил, и тепло пошло по комнате: мягкий мажор снизу вверх
  svecha: make(3.8, d => { noise(d, rate, { last: .7, hz: u => 500 + 900 * u, loud: u => .9 * hump(u, .25, .7), band: .8 }); for (const [i, hz] of [196, 293.7, 392, 493.9, 587.3, 784].entries()) bell(d, rate, .1 + i * .09, hz, .42 - .045 * i, .9); }),
  korobok: make(.95, d => { noise(d, rate, { last: .4, hz: u => 900 + 500 * u, loud: u => hump(u, .2, .25), band: .7 }); thud(d, rate, .4, { hz: 210, last: .02, loud: .6 }); noise(d, rate, { from: .55, last: .3, hz: u => 1300 - 400 * u, loud: u => .8 * hump(u, .2, .3), band: .7 }); thud(d, rate, .86, { hz: 180, last: .025, loud: .9 }); }),
}; };
export { own as voices };

// S: спичка, news: что случилось, список чистит этот файл, mid: где свеча
export function makeZvuk(S, news, mid) {
  const at = { x: mid.x, y: 1, z: mid.z }, G = makeGolos(LOUD, rate => take(`свои ${rate}`, 'spichka-zvuk.js', () => own(rate)), at, { full: 8, per: 12 }), { one } = G;
  const SAY = { vzyal: (r, c, n) => one('vzyali', r, 1, n.n > 1 ? 1.1 : 1), stuk: (r, c, n) => one('stuk', r, clamp(n.v / 5, .3, 1), about(.08)), upersya: r => one('stuk', r, .5, .8), vspyh: r => one('vspyh', r, 1, about(.03)), zadulo: r => one('pshik', r), oy: r => one('pshik', r, .8, 1.2), upala: r => one('legla', r, 1, about(.05)), novaya: r => one('korobok', r), skvoznyak: (r, c) => { one('skvoznyak', { ...c, near: max(.7, c.near) }); one('pshik', c, .8); }, zadul: (r, c) => one('pshik', c), svecha: (r, c) => one('svecha', { ...c, near: max(.7, c.near) }) };
  function hear(men, dt, yaw = null) {
    G.bake(); const list = news.splice(0); if (!G.live() || !G.ready) return; const R = S.fire.rod, p = S.point(S.E.len - R.burn); Object.assign(at, { x: p.x, y: p.y, z: p.z }); const r = G.spot(men, yaw); Object.assign(at, { x: mid.x, y: 4, z: mid.z }); const c = G.spot(men, yaw); for (const n of list) SAY[n.e]?.(r, c, n);
    const rub = R.rub ? clamp(R.rub.v / 5) : 0, fast = clamp(Math.hypot(R.vx, R.vz) / 5); G.loop('chirk', r, rub ** .7, .7 + .5 * rub + .35 * R.hot, .03); G.loop('ogon', r, R.lit * (1 + R.flare), 1, .08); G.loop('veter', r, R.lit * fast * fast, .8 + .5 * fast, .12);
  }
  return { hear, quiet: () => G.quiet(), bake: G.bake };
}

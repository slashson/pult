// Звуки молнии и вывески (tok.js). Всё считается до открытия игры (bake), записей нет.
// vybilo: щёлкнуло, гул сел, буквы погасли по одной, tknul: взялся за конец батарейки, udar: молния встала, duga: гудит, пока держится (по кругу, чем длиннее, тем выше), tresk: потрескивает (по кругу), porvalas: лопнула,
// bac: отбросило друг от друга, luzha: ушла в воду, nakal: нитка в лампе разгорается (по кругу), ogonek: огонёк летит от лампы к вывеске, bukva: занялась буква, gorit: вся вывеска. Громкости в LOUD
import { about, bell, bubble, clamp, hump, made, makeGolos, noise, thud } from './itog-zvuk.js';
import { take } from './zapas.js';
export const LOUD = { vybilo: .7, tknul: .4, udar: .75, duga: .26, tresk: .3, porvalas: .5, bac: .65, luzha: .7, nakal: .2, ogonek: .45, bukva: .5, gorit: .55 };
const { sin, exp, min, max, floor, random, PI } = Math;

const own = rate => {
  const make = (secs, f, loop) => made(rate, secs, f, loop), put = (d, i, v) => { if (i >= 0 && i < d.length) d[i] += v; };
  // Электрический треск: шум, который рубит сетевая сотня герц
  const zap = (d, from, last, loud, hz = 5200, cut = 100) => { const a = floor(from * rate), n = floor(last * rate); let lo = 0, mid = 0; const f = 2 * sin(PI * hz / rate); for (let i = 0; i < n; i++) { const t = i / rate, u = i / n, gate = max(0, sin(2 * PI * cut * t)) ** 6; lo += f * mid; mid += f * (random() * 2 - 1 - lo - .7 * mid); put(d, a + i, mid * gate * loud * min(1, u / .02) * (1 - u) ** 1.6); } };
  const snap = (d, at, loud) => { const a = floor(at * rate), l = floor(.0025 * rate); for (let j = 0; j < l * 4; j++) put(d, a + j, (random() * 2 - 1) * loud * exp(-j / l)); };
  const hum = (d, from, last, hz, loud) => { const a = floor(from * rate), n = floor(last * rate); let p = 0; for (let i = 0; i < n; i++) { const u = i / n; p += 2 * PI * hz(u) / rate; put(d, a + i, loud(u) * (sin(p) + .5 * sin(2 * p) + .34 * sin(3 * p + 1) + .22 * sin(5 * p) + .12 * sin(7 * p))); } };
  return {
    vybilo: make(1.7, d => { snap(d, 0, 1.4); thud(d, rate, 0, { hz: 86, last: .06, loud: 1.2 }); zap(d, 0, .5, 2); hum(d, 0, 1.35, u => 100 - 62 * u ** .7, u => .42 * (1 - u) ** 1.5); for (const t of [.3, .5, .7, .86]) { snap(d, t, .8); zap(d, t - .06, .1, 1.1); } }),
    tknul: make(.3, d => { snap(d, 0, 1); zap(d, 0, .26, 2.2, 6000); hum(d, 0, .2, () => 100, u => .2 * (1 - u)); }),
    udar: make(1.1, d => { snap(d, 0, 2.4); snap(d, .018, 1.2); thud(d, rate, 0, { hz: 58, last: .11, loud: 1.4 }); noise(d, rate, { last: .5, hz: u => 5200 - 4400 * u ** .5, loud: u => 1.5 * (1 - u) ** 2.2, band: .8 }); zap(d, .04, .9, 1.7, 4600); }),
    duga: make(2, d => { let lo = 0, mid = 0; const f = 2 * sin(PI * 2600 / rate); for (let k = 0; k < 2; k++) for (let i = 0; i < d.length; i++) { const t = i / rate, g = max(0, sin(2 * PI * 100 * t)) ** 3; lo += f * mid; mid += f * (random() * 2 - 1 - lo - .8 * mid); if (k) d[i] = .5 * (sin(2 * PI * 100 * t) + .6 * sin(2 * PI * 200 * t + .4) + .42 * sin(2 * PI * 300 * t + 1.1) + .3 * sin(2 * PI * 500 * t) + .2 * sin(2 * PI * 700 * t + 2)) * (.85 + .15 * sin(2 * PI * 4 * t)) + mid * g * 1.5; } }, true),
    tresk: make(3, d => { for (let i = 0; i < 90; i++) { const a = floor(random() * d.length), l = floor((.0008 + .003 * random()) * rate), g = .2 + .8 * random() ** 4; for (let j = 0; j < l * 5; j++) d[(a + j) % d.length] += (random() * 2 - 1) * g * exp(-j / l); } }, true),
    porvalas: make(.75, d => { snap(d, 0, 1.6); hum(d, 0, .5, u => 780 * exp(-u * 2.6) + 60, u => .6 * (1 - u) ** 2); zap(d, .02, .5, 1.2, 5200, 60); }),
    bac: make(.6, d => { snap(d, 0, 2); thud(d, rate, 0, { hz: 92, last: .07, loud: 1.5 }); zap(d, 0, .34, 2.4, 5600, 140); }),
    luzha: make(1.5, d => { snap(d, 0, 2); thud(d, rate, 0, { hz: 66, last: .1, loud: 1.2 }); noise(d, rate, { last: .5, hz: u => 1300 - 700 * u, loud: u => 1.5 * hump(u, .04, .9), band: .9 }); zap(d, 0, .7, 1.8, 4200); noise(d, rate, { from: .2, last: 1.2, hz: () => 6400, loud: u => .5 * (1 - u) ** 2.4, band: .9 }); for (let i = 0; i < 9; i++) bubble(d, rate, .15 + .9 * random(), { hz: 380 + 700 * random(), last: .02, loud: .25 * random() }); }),
    nakal: make(1, d => { for (let i = 0; i < d.length; i++) { const t = i / rate; d[i] = sin(2 * PI * 440 * t) + .5 * sin(2 * PI * 882 * t) + .25 * sin(2 * PI * 1323 * t) + .16 * sin(2 * PI * 50 * t); } }, true),
    ogonek: make(.95, d => { snap(d, 0, .9); zap(d, 0, .2, 1.4, 5200); hum(d, .02, .8, u => 260 + 900 * u ** 1.6, u => .3 * hump(u, .92, .08)); noise(d, rate, { last: .85, hz: u => 1500 + 3600 * u * u, loud: u => .9 * hump(u, .9, .1) ** 1.6, band: .5 }); }),
    // Неон занимается: три коротких моргания, потом чистая нота
    bukva: make(2.2, d => { for (const [t, l] of [[0, .07], [.16, .06], [.27, .09]]) { snap(d, t, .9); zap(d, t, l, 1.8, 5200); } snap(d, .42, 1.1); zap(d, .42, .5, .6, 4200); bell(d, rate, .42, 523.25, .7, .8); }),
    gorit: make(4.2, d => { snap(d, 0, 1.2); zap(d, 0, .6, 1, 4600); hum(d, 0, 1.6, u => 50 + 50 * u, u => .3 * hump(u, .4, .5)); for (const [i, hz] of [261.6, 392, 523.25, 659.3, 784, 1046.5].entries()) bell(d, rate, .08 + i * .075, hz, .5 - .05 * i, 1); }),
  };
};
export { own as voices };

// S: молния, news: что случилось, список чистит этот файл, mid: середина комнаты
export function makeZvuk(S, news, mid) {
  const at = { x: mid.x, y: 1, z: mid.z }, G = makeGolos(LOUD, rate => take(`свои ${rate}`, 'tok-zvuk.js', () => own(rate)), at, { full: 9, per: 14 }), { one } = G, NOTE = [1, 1.26, 1.498, 2];
  const wide = c => ({ ...c, near: max(.7, c.near) }), SAY = { vybilo: (r, c) => one('vybilo', wide(c)), tknul: (r, c) => one('tknul', c, 1, about(.05)), molniya: r => one('udar', r, 1, about(.04)), porvalas: r => one('porvalas', r, 1, about(.05)), ischezla: r => one('porvalas', r, .4, .8), bac: r => one('bac', r, 1, about(.06)), luzha: r => one('luzha', r, 1, about(.04)), zazhglas: (r, c, n) => one('ogonek', r, 1, (NOTE[n.n - 1] ?? 1) ** .5), bukva: (r, c, n) => one('bukva', wide(c), 1, NOTE[n.n - 1] ?? 1), gorit: (r, c) => one('gorit', wide(c)) };
  function hear(men, dt, yaw = null) {
    G.bake(); const list = news.splice(0); if (!G.live() || !G.ready) return; const a = S.tok.arc; if (a) Object.assign(at, { x: (a.a.x + a.b.x) / 2, y: (a.a.y + a.b.y) / 2, z: (a.a.z + a.b.z) / 2 }); const r = G.spot(men, yaw); Object.assign(at, { x: mid.x, y: 5, z: mid.z }); const c = G.spot(men, yaw); for (const n of list) SAY[n.e]?.(r, c, n);
    const far = clamp((S.long ?? 0) / S.E.far), on = a ? 1 : 0, hot = S.through >= 0 ? S.heat[S.through] : 0; G.loop('duga', r, on * (.55 + .45 * far), .82 + .5 * far ** 2, .04); G.loop('tresk', r, on * (.5 + .8 * far * far), 1, .05); G.loop('nakal', r, hot, .7 + .75 * hot, .05);
  }
  return { hear, quiet: () => G.quiet(), bake: G.bake };
}

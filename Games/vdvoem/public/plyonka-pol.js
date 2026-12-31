// Как плёнка держит ноги. Тело у неё в движке плоское и жёсткое, а прогибается она здесь: у каждого деда своя пружина, и things.js ставит его ступни ниже верха плёнки на sink(t, o). Экрана здесь нет, проверяет tools/plyonka.mjs.
// Плёнка это вещь с film: true. Пока вниз по ней не ударили, она пол. Ударили: тела больше нет, есть t.broken (things.js), а лоскуты только нарисованы и никого не держат.
import { FEEL, HALF, TALL } from './sim.js';
const { min, max, abs, hypot, exp, sin, cos, sqrt } = Math, rise = ([a, b], v) => { const k = min(1, max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
export const SAG = {
  deep: .17, both: .05,  // насколько ниже стоит дед посередине и насколько ещё ниже, когда напарник рядом
  edge: [.5, 1.5],       // от края окна: ближе первого не прогибается совсем (бок деда уже над рамой), со второго в полную силу
  near: [.9, 2.6],       // напарник ближе первого совсем рядом, дальше второго его не чувствуешь
  soft: .2, most: .32,   // глубже soft тянется всё туже и до most не доходит никогда: это меньше порожка (FEEL.step), поэтому на раму с плёнки просто шагают
  beat: 19, calm: .27,   // упругость: радиан в секунду и доля затухания. Качнулся два раза и встал
  land: .25,             // какая часть скорости приземления уходит в прогиб
};
const feet = new WeakMap(); // дед: { t какая плёнка под ним, y глубина посередине окна, v её скорость, air был ли в воздухе }
// Дед в осях самой плёнки, от её середины, и сколько ему до ближних краёв окна. На столе она лежит косо
const into = (t, o) => { const c = cos(t.turn), s = sin(t.turn), x = o.x - t.at[0], z = o.z - t.at[2]; return [x * c - z * s, x * s + z * c]; }, gaps = (t, o) => into(t, o).map((v, i) => t.size[i * 2] / 2 - abs(v)), over = (t, o, more = 0) => gaps(t, o).every(g => g > -more), top = t => t.at[1] + t.size[1] / 2;
const rim = (t, o) => gaps(t, o).reduce((k, g) => k * rise(SAG.edge, g), 1), tight = y => y < SAG.soft ? max(0, y) : SAG.soft + (SAG.most - SAG.soft) * (1 - exp((SAG.soft - y) / (SAG.most - SAG.soft)));

// На сколько ступни этого деда ниже верха плёнки t. Не стоит на ней: 0. tread: на какой они высоте, без дрожи луча в последних знаках
export function sink(t, o) { const s = feet.get(o); return s?.t === t ? tight(s.y) * rim(t, o) : 0; }
export const tread = (t, o) => top(t) - sink(t, o);

// Раз в шаг, до того как деды сдвинулись. Пружину считаем точно, а не по шагам, поэтому от частоты кадров она не зависит, а успокоилась: стоит как вкопанная
export function step(films, heroes, h) {
  if (!films.length) return;
  for (const o of heroes) {
    let s = feet.get(o); if (!s) feet.set(o, s = { t: null, y: 0, v: 0, air: true }); const t = o.ground && !o.dead && !o.seat && o.on?.thing.film ? o.on.thing : null;
    if (t && t !== s.t) Object.assign(s, s.air ? { y: 0, v: o.hit * SAG.land } : { y: rim(t, o) ? 0 : SAG.deep, v: 0 }); // прилетел: ныряет. Пришёл с рамы: у края прогиба нет, и пружина уже стоит, глубже становится само, пока он идёт к середине
    s.t = t; s.air = !o.ground; slip(films, o, h);
  }
  const c = SAG.calm * SAG.beat, w = SAG.beat * sqrt(1 - SAG.calm ** 2), e = exp(-c * h), S = sin(w * h), C = cos(w * h);
  for (const o of heroes) {
    const s = feet.get(o); if (!s.t) continue; const goal = SAG.deep + SAG.both * heroes.reduce((k, q) => q !== o && feet.get(q).t === s.t ? max(k, 1 - rise(SAG.near, hypot(q.x - o.x, q.z - o.z))) : k, 0);
    const u = s.y - goal, b = (s.v + c * u) / w, d = e * (u * C + b * S), v = e * (w * (b * C - u * S) - c * (u * C + b * S)), still = abs(d) < 2e-4 && abs(v) < 4e-3; s.y = still ? goal : goal + d; s.v = still ? 0 : v;
  }
}
// Бьёт вниз над самым краем окна: плёнка порвалась бы, а его за бок поймала бы рама. Поэтому на лету сносит к середине, не больше чем на пол-деда, и к плёнке он приходит уже отвесно
function slip(films, o, h) {
  if (!o.slam || o.ground || o.dead || o.seat || o.held) return; const t = films.find(t => t.body && over(t, o) && o.y > top(t) - SAG.most); if (!t) return;
  const [x, z] = into(t, o).map((v, i) => { const far = abs(v) - (t.size[i * 2] / 2 - HALF - .02); return far > 0 ? -Math.sign(v) * far : 0; }), k = 1 / max(h, (o.y - top(t)) / FEEL.slam - h * 2), c = cos(t.turn), s = sin(t.turn); o.vx = (x * c + z * s) * k; o.vz = (z * c - x * s) * k;
}

// Кто-то торчит сквозь её место: ноги под ней, голова над ней. Такого целая плёнка ждёт, а кто стоит на раме или уже внутри, тот не мешает
export const astride = (t, o) => over(t, o, HALF) && o.y < top(t) - .05 && o.y + 1.2 > top(t) - t.size[1];
// Снизу сквозь целую не прыгнуть: упирается в неё макушкой. head: где макушка окажется, tall: рост для столкновений, сам дед на .3 выше
export const lid = (films, o, head, tall) => films.reduce((low, t) => { const y = top(t) - t.size[1] - 1.2 + TALL; return t.body && y < low && y < head && y > o.y + tall - .05 && over(t, o, HALF) ? y : low; }, Infinity);

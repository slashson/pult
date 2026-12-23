// «На взводе». Всё натянуто до звона: тетивы стреляют вверх, друг летит снарядом, в колодцах прыгают от стены к стене.
// Рассказ: разминка на тетиве → каскад → съезд по струне или кувырком → моли → кегельбан из друга → балкон → колодец →
// перелёт с тетивы на тетиву → «подсади меня» → большой спуск → башня крест-накрест → последняя, самая большая тетива.
import { Build } from './build.js';

const b = new Build({ id: 'gory-2', n: 2, name: 'На взводе', world: 'gory', song: 'gory', bpm: 126, hint: 'Свайп вверх на тугой струне, и она закинет ещё выше' });
const ISLE = { round: 1.1 };

// Ноты по полёту с тетивы: c, h это середина струны; tilt и w как у неё самой
const fling = (c, h, { tilt = 0, w = 3, power = 7, drop = 0, ...more } = {}) => {
  const a = Math.atan(-tilt / w); b.trail('drum', c - (tilt ? 0 : .4), h - .73, { power: power * Math.cos(a) ** 2, dir: a, drop: drop + .73, every: 1.9, ...more });
};
// Глыба: верхний и нижний край по точкам слева направо
const rock = (top, low, more) => b.solid([...top, ...low.slice().reverse()], more);

/* 1. Разминка: с горки вниз, поперёк ямы лежит тетива, мимо не пробежать */
b.flat(9).start(4).sign('run', 6).curve(14, -4.5).flat(3).line(12, .4, 23, -3.6, 6);
{
  const { c, h } = b.mark(); b.step(-2.4).flat(5).step(7); b.sling(c + 1, h - .5, 3); fling(c + 2.5, h - .5, { last: 5 });
}
{ // наверху мостки для тех, кто смахнул на струне, внизу дорожка с ватой
  const { c, h } = b.mark(); b.ledge(c + 4, h + 4.6, 5, { bow: .3 }).ledge(c + 10.5, h + 5, 5, { bow: .3 }).line(c + 5, h + 6, c + 15, h + 6.3, 6);
  b.flat(4).slope(4, 1.4).flat(2).slope(5, -2.4).flat(6).foe('tsyk', c + 9, null).put('wall', c + 17, null, { w: 1, h: 3.2 }).line(c + 12, h + .9, c + 15, h - .1, 3);
}
{ // вторая тетива уже над пропастью
  const { c, h } = b.mark(); b.gap(9, 3.4); b.sling(c + 2.6, h - .8, 3); fling(c + 4.1, h - .8, { last: 6 });
}
b.flat(5).checkpoint(b.mark().c - 1.5);

/* 2. Каскад: три тетивы лесенкой, а под ними колодец для тех, кто любит от стены к стене */
b.curve(8, -4).flat(1);
{
  const { c, h } = b.mark(); b.flat(9).hill(8, .9).flat(9).step(13);
  b.sling(c + 3, h + 1.4, 3).sling(c + 9.6, h + 5.7, 3).sling(c + 16, h + 10, 3);
  fling(c + 4.5, h + 1.4, { last: 5 }); fling(c + 11.1, h + 5.7, { last: 5 }); fling(c + 17.5, h + 10, { last: 6 });
  b.island(c + 20.2, h + 9.4, 1.8, 6.2, { round: .7, mat: 'alt' }).put('cage', c + 21.1, h + 9.4, { voice: 0 });
  b.line(c + 24, h + 3, c + 24, h + 11, 4); b.foe('tsyk', c + 12, null).foe('tsyk', c + 17, null);
}
b.flat(9).checkpoint(b.mark().c - 6);

/* 3. Съезд: верхом по струне или клубком сквозь толпу */
{
  const { c, h } = b.mark(); b.sign('ball', c - 2).slope(12, -6).flat(2).slope(9, -6).flat(3);
  b.string([[c + 1.5, h + 2.2], [c + 8, h - .4], [c + 16, h - 3.4], [c + 25, h - 6.8], [c + 34, h - 6]], { speed: 820 });
  b.line(c + 6, h + 1.4, c + 30, h - 5, 7); for (const d of [5, 8, 11, 16, 19]) b.foe('tsyk', c + d, null, { to: c + d + 1.6 });
  const m = b.mark(); b.gap(11, -1.5); b.jumpTrail(m.c - .5, m.h, { glide: true, drop: -1, every: 2, last: 8 });
}
b.flat(6).hill(10, 2.4).foe('ezh', b.mark().c - 5).flat(2).slope(6, -3).flat(5).checkpoint(b.mark().c - 3);
{ // моли над ущельем: отскок, отскок, и на той стороне
  const { c, h } = b.mark(); b.gap(20, 1); b.foe('mol', c + 6, h + .6).foe('mol', c + 13.5, h + .8); b.jumpTrail(c - .4, h, { last: 4 });
  b.arc(c + 6.8, h + 2.6, c + 12.8, h + 2.8, 4, { high: 2.2 }); b.arc(c + 14.4, h + 2.8, c + 19.4, h + 2.8, 3, { high: 2.2 });
  b.island(c + 8.2, h + 7.4, 3.6, 1.7, ISLE).put('cage', c + 10, h + 7.4, { voice: 1 });
}

/* 4. Кегельбан: друг клубком, бац, и он сносит две толстые стены и всех, кто между ними */
{
  const { c, h } = b.mark(); b.flat(16).sign('shot', c + 10).put('wall', c + 15, h, { w: 1.4, h: 4.6, hard: true }).flat(16);
  rock([[c + 9, h + 8.6], [c + 12, h + 10.6], [c + 19, h + 12], [c + 27, h + 11], [c + 32, h + 9]], [[c + 11, h + 6.6], [c + 13.6, h + 4.6], [c + 16, h + 4.6], [c + 20, h + 5.4], [c + 24, h + 4.4], [c + 27.4, h + 4.6], [c + 31, h + 6.8]]);
  for (const d of [18, 20, 22]) b.foe('tsyk', c + d, h); b.foe('pod', c + 24, h).put('wall', c + 27, h, { w: 1.4, h: 4.55, hard: true });
  b.line(c + 17.5, h + 1.6, c + 25, h + 1.6, 5); b.note(c + 30, h + 1.6, { big: true });
}
b.slope(6, -2.4).flat(4).checkpoint(b.mark().c - 2);

/* 5. Балкон: выдох и дальний вид. Под мостками спрятан звучик */
{
  const { c, h } = b.mark(); b.ledge(c, h, 5, { bow: -.35 }).ledge(c + 7.5, h + .4, 5, { bow: -.35 }).island(c + 3.6, h - 3.6, 5, 1.8, ISLE).put('cage', c + 6.4, h - 3.6, { voice: 2 });
  b.gap(15, .6); b.line(c + 1, h + .7, c + 4, h + .7, 3); b.line(c + 6.2, h + 1.4, c + 6.2, h - .8, 3); b.line(c + 9, h + 1.1, c + 12, h + 1.1, 3);
}
b.flat(3).slope(3, -1).flat(1);

/* 6. Колодец: шестнадцать клеток вверх, от стены к стене */
{
  const { c, h } = b.mark(); b.flat(12).step(16);
  rock([[c - 1, h + 11], [c + 1.5, h + 13], [c + 7.4, h + 13]], [[c - .4, h + 7.4], [c + 3, h + 4.2], [c + 6, h + 3.4], [c + 7.4, h + 3.4]]);
  b.sling(c + 8.2, h + 1.2, 3); b.line(c + 9.7, h + 3, c + 9.7, h + 7, 3);
  for (const [x, y] of [[8.3, 8.6], [11, 10.4], [8.3, 12.2], [11, 14]]) b.note(c + x, h + y);
  b.put('cage', c + 2.6, h + 13, { voice: 3 }).line(c + 4.4, h + 13.9, c + 6.8, h + 13.9, 2);
}
b.flat(9).checkpoint(b.mark().c - 6);

/* 7. Перелёт: с тетивы на тетиву над облаками. Кто сорвался, скачет понизу по камням */
{
  const { c, h } = b.mark(), w = 3.4, tilt = -.9; b.gap(44, -8);
  b.jumpTrail(c - .5, h, { drop: -2, every: 2, last: 4 });
  for (const [x, y] of [[7.4, -3], [18, -5], [28.6, -7]]) { b.sling(c + x, h + y, w, { tilt }); fling(c + x + 1.7, h + y - .45, { tilt, w, drop: -1 }); }
  b.island(c + 2, h - 6.4, 4, 1.8, ISLE).island(c + 12.6, h - 8.6, 4, 1.8, ISLE).island(c + 23.2, h - 10.6, 4, 1.8, ISLE).island(c + 34, h - 11.4, 4.4, 1.8, ISLE);
}
{ // привал: звучик высоко, дотянуться можно только с друга
  const { c, h } = b.mark(); b.flat(4).hill(7, 1.4).flat(3).foe('tsyk', c + 3, h).slope(5, -2).flat(9).checkpoint(b.mark().c - 8);
  b.island(c + 12.6, h + 6, 3.4, 1.7, ISLE).put('cage', c + 14.3, h + 6, { voice: 4 });
}

/* 8. Подсади меня: один взлетает с друга, наверху звонит, и для друга раскрываются ступени */
{
  const { c, h } = b.mark(); b.sign('boing', c - 4.6).flat(3).step(9.6); const x = c + 3;
  b.put('bloom', x - 4.8, h + 3.4, { w: 3, bell: 'steps' }).put('bloom', x - 1.7, h + 6.7, { w: 3, bell: 'steps' }).flat(11).put('bell', x + 3, h + 10.4, { gate: 'steps' });
  b.line(c + .2, h + 8, c + .2, h + 11, 3);
}

/* 9. Большой спуск: понизу клубком сквозь толпу, а поверху друг летит снарядом через всё ущелье */
{
  const { c, h } = b.mark(); b.sign('shot', c - 4).curve(12, -6).flat(3).slope(11, -7).flat(2).curve(6, 1.2);
  b.foe('tsyk', c + 6).foe('tsyk', c + 9).foe('pod', c + 14).foe('tsyk', c + 19).foe('tsyk', c + 22).line(c + 2, h + .6, c + 11, h - 5, 5);
  b.island(c + 16.6, h - .4, 8.6, 2, ISLE).put('wall', c + 17.8, h - .4, { w: 1.4, h: 3.4, hard: true }).note(c + 21, h + 1, { big: true }).line(c + 22.6, h + .8, c + 24.4, h + .8, 2);
}

/* 10. Башня: тетивы крест-накрест, двое разминаются в воздухе */
{
  const { c, h } = b.mark(), tilt = .8; b.flat(11).step(22.4);
  rock([[c - 3.6, h + 17], [c - 2.6, h + 20], [c - .4, h + 20]], [[c - 3.4, h + 9.4], [c - 1.8, h + 6.2], [c - .4, h + 5.6]]);
  [[1.2, 1.2, -1], [7.2, 5.6, 1], [1.2, 10, -1], [7.2, 14.4, 1], [1.2, 18.6, -1]].forEach(([x, y, way], i) => {
    b.sling(c + x, h + y - tilt * way / 2, 3, { tilt: tilt * way }); fling(c + x + 1.5, h + y, { tilt: -tilt, back: way > 0, skip: 1, last: 4 + (i > 3 ? 1 : 0) });
  });
  b.ledge(c + 4.1, h + 7.6, 3).ledge(c + 4.1, h + 16.4, 3);
}
b.flat(9).checkpoint(b.mark().c - 6);

/* 11. Самая большая тетива: на неё прыгают вдвоём */
{
  const { c, h } = b.mark(); b.gap(36, -3); b.sling(c + 1.5, h - 1.6, 6, { power: 11 }); fling(c + 3.5, h - 1.6, { power: 11, w: 6, glide: true, every: 2.8, last: 14 });
  for (const x of [10, 19, 28]) b.island(c + x - 2.3, h - 7, 4.6, 1.9, ISLE).sling(c + x - 1.5, h - 5.6, 3); // понизу: три тетивы для тех, кто не долетел
  b.note(c + 35, h + 2, { big: true });
}
b.flat(14).gong(b.mark().c - 6.5).step(5).flat(4);
export default b.done();

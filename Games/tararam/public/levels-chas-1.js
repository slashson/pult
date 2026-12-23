// «Не будить!». Логово Цыца: ночь, вата, всё ходит на цыпочках. А вы двое, и у вас есть ТАРАРАМ.
// Рассказ: на цыпочках мимо сонь → подушки над бездной → кувырком через толпу → ватная пещера в два этажа → маятники →
// пушка: один улетел и открыл мост другому → труба → две дороги, два колокола, один удар → толпа →
// ТАРАРАМ в запертом коридоре → бегом, пока звенит смелость.
import { Build } from './build.js';

const b = new Build({ id: 'chas-1', n: 1, name: 'Не будить!', world: 'chas', song: 'chas', bpm: 100, hint: 'Сила полна? Встаньте рядом и дайте пять. Стены не устоят' });
const ISLE = { round: 1.1 }, PILLOW = { mat: 'soft', round: .9 };
const rock = (top, low, more) => b.solid([...top, ...low.slice().reverse()], more);
// Маятник: площадка на дуге, внизу она на высоте h. Соседние качаются навстречу
const swing = (c, h, more) => b.put('mover', 0, 0, { w: 3.4, path: [[-5, 1.5], [-3.6, .7], [-1.9, .2], [0, 0], [1.9, .2], [3.6, .7], [5, 1.5]].map(([x, y]) => [c + x, h + y]), beats: 8, ...more });

/* 1. На цыпочках: сони вповалку, над ними ватный потолок. Хочешь, прокатись под ним и разбуди всех */
b.flat(7).start(4).curve(9, -3).flat(1.4).line(9, .7, 17, -2, 4);
{
  const { c, h } = b.mark(); b.hill(8, 1.3).foe('tsyk', c + 4).crawl(8, { thick: 2.6, mat: 'soft' }).line(c + 10, h + .6, c + 14, h + .6, 3).line(c + 10, h + 5, c + 14, h + 5, 3).flat(4).foe('tsyk', c + 17.6);
}

/* 2. Подушки над бездной, а поверху моли: с моли на моль, не касаясь ничего */
{
  const { c, h } = b.mark(); b.gap(34, 1); [[4, 0], [12, .8], [20.4, -.4], [28.2, .5]].forEach(([x, y], i) => b.island(c + x, h + y, 4.6, 2, PILLOW).note(c + x + 2.3, h + y + 1).note(c + x + 6.2, h + y + 3.4));
  for (const [x, y] of [[8.4, 3.4], [16.4, 4.4]]) b.foe('mol', c + x, h + y); b.arc(c + 9.6, h + 6.2, c + 15.2, h + 6.6, 3, { high: 1.6 });
  b.island(c + 21.6, h + 6, 5, 1.8, PILLOW).put('cage', c + 24.4, h + 6, { voice: 0 }).zone('kill', c + 17, h - 15, 34, 7);
}
b.flat(5).checkpoint(b.mark().c - 3);

/* 3. Кувырком! Две горки, полный дом сонь, вата внизу и прыжок с разгона */
{
  const { c, h } = b.mark(); b.slope(11, -4.6).flat(4).slope(11, -4.8).flat(8); for (const d of [4, 6.4, 8.8, 17.6, 20, 22.4, 25.4]) b.foe('tsyk', c + d); b.line(c + 1.4, h + .5, c + 11, h - 3.6, 4).line(c + 17, h - 4.6, c + 25, h - 8, 4);
  b.ledge(c + 7, h + .6, 5, { bow: .3 }).ledge(c + 15, h - 1, 5, { bow: .3 }).ledge(c + 23, h - 3.4, 5, { bow: .3 }).line(c + 8, h + 2, c + 11, h + 2, 2).line(c + 16, h + .4, c + 19, h + .4, 2).line(c + 24, h - 2, c + 27, h - 2, 2);
  b.put('wall', c + 31, null, { w: 1.4, h: 4 }).curve(6, 1.8); const m = b.mark(); b.gap(9, -.8).jumpTrail(m.c - .5, m.h, { glide: true, drop: -.8, every: 1.8, last: 6 });
}
b.flat(5).checkpoint(b.mark().c - 3);

/* 4. Ватная пещера горбом: внизу щель только для клубка, наверху ежи. В потолке карман, а в кармане звучик */
{
  const { c, h } = b.mark(), hump = x => 1.8 * (.5 - .5 * Math.cos(Math.PI * 2 * Math.min(1, Math.max(0, (x - 8) / 24)))), over = (x, y) => [c + x, h + hump(x) + y], xs = [10.5, 13, 15, 17, 19, 21, 23, 25, 27, 29.5];
  b.flat(8).hill(24, 1.8).flat(8);
  b.solid([over(9, 2.7), ...xs.map(x => over(x, 3.2)), over(31, 2.7), ...[30.4, ...xs.slice().reverse(), 9.6].map(x => over(x, 1.42))], { mat: 'soft' });
  rock([[c + 1, h + 12], [c + 4, h + 14.4], [c + 33, h + 14.4], [c + 36.4, h + 12]], [[c + 1.6, h + 9], [c + 5, h + 7], over(13, 7), over(19, 7), over(20, 11), over(26.4, 11), over(27.4, 7.4), [c + 33, h + 6.8], [c + 36, h + 9]], { mat: 'soft' });
  b.foe('ezh', c + 15, h + hump(15) + 3.2).foe('ezh', c + 24.6, h + hump(24.6) + 3.2).arc(c + 12.6, h + 5.2, c + 17.4, h + 5.8, 3, { high: 1.4 }).ledge(c + 21.4, h + 8.9, 4.4).put('cage', c + 24.2, h + 8.9, { voice: 1 });
  for (const d of [13, 18, 25]) b.foe('tsyk', c + d); for (const d of [11.6, 14.6, 17.6, 20.6, 23.6]) b.note(c + d, h + hump(d) + .6); b.put('wall', c + 33.6, h, { w: 1.2, h: 4 }).note(c + 36.4, h + 1.4, { big: true });
}
b.checkpoint(b.mark().c - 1.6);

/* 5. Маятники: качаются навстречу друг другу. Внизу островок, с него возвращает барабан */
{
  const { c, h } = b.mark(); b.gap(45, .6); [0, 1, 2].forEach(i => swing(c + 8 + i * 14.4, h - .8, { phase: i % 2 * .5 })); 
  for (const i of [0, 1, 2]) b.arc(c + 4 + i * 14.4, h + 2.2, c + 12 + i * 14.4, h + 2.2, 4, { high: -1.2 });
  b.island(c + 19.4, h - 6.6, 7.6, 2, ISLE).put('drum', c + 25, h - 6.6, { w: 2, power: 7.6 }).put('cage', c + 21.4, h - 6.6, { voice: 2 }).line(c + 25, h - 3.6, c + 25, h, 3).zone('kill', c + 22.5, h - 17, 45, 7);
}

/* 6. Пушка бросает одного на балкон, там колокол, и для второго раскрывается мост */
{
  const { c, h } = b.mark(); b.flat(10).checkpoint(c + 1.4).sign('shot', c + 4).put('cannon', c + 7.4, null, { deg: 55, power: 14 }); const x = c + 10;
  b.gap(23); b.island(x + 9, h + 6, 11, 1.7, ISLE).put('bell', x + 14.4, h + 6.5, { gate: 'fly' }).line(x + 1.4, h + 4, x + 7, h + 7.8, 4);
  for (const [i, d] of [2.8, 7.6, 12.4, 17.2, 21.2].entries()) b.put('bloom', x + d, h + (i % 2 ? .4 : 0), { w: 3, bell: 'fly' }).note(x + d, h + (i % 2 ? 1.4 : 1));
  b.island(x + 22.4, h + 9.4, 5, 1.7, PILLOW).put('cage', x + 25.2, h + 9.4, { voice: 3 });
}

/* 7. Труба: нырнул здесь, вынырнул этажом выше */
{
  const { c, h } = b.mark(); b.flat(14).foe('tsyk', c + 4).step(11);
  b.pipe([[c + 7.6, h + .85], [c + 10, h + .95], [c + 11.6, h + 3], [c + 9.6, h + 5.4], [c + 8.6, h + 8], [c + 10.6, h + 11], [c + 13, h + 12.8], [c + 15, h + 13]], { vx: 560, vy: -420 }).line(c + 16.6, h + 14.6, c + 20, h + 12.4, 3);
}
b.flat(7).checkpoint(b.mark().c - .9);

/* 8. Две дороги, два колокола, один удар. Наверх забрасывает барабан */
{
  const { c, h } = b.mark(); b.flat(17).pit(6, 1.6).flat(3).hill(9, 1).flat(8).put('drum', c + 2.6, h, { w: 2, power: 8 });
  b.solid([[c + 5, h + 6.6], [c + 6, h + 7], [c + 15, h + 7], [c + 16, h + 6.6], [c + 15.4, h + 5], [c + 5.6, h + 5]], { mat: 'soft' }).solid([[c + 23, h + 6.6], [c + 24, h + 7], [c + 34, h + 7], [c + 35, h + 6.6], [c + 34.4, h + 5], [c + 23.6, h + 5]], { mat: 'soft' });
  b.put('crumble', c + 18, h + 7, { w: 2.2 }).put('crumble', c + 21, h + 7, { w: 2.2 }).foe('tsyk', c + 11, h + 7).foe('tsyk', c + 27, h + 7).put('bell', c + 32, h + 7.6, { gate: 'dream', duo: true }).line(c + 8, h + 8.2, c + 14, h + 8.2, 3).line(c + 18, h + 8.2, c + 21, h + 8.2, 2);
  b.sign('bac', c + 8.4, h).put('bell', c + 15, h + .6, { gate: 'dream', duo: true }).put('thorns', c + 20, h - 1.6, { w: 5, h: .8 }).arc(c + 17.6, h + 2, c + 22.4, h + 2, 3, { high: 2 }).foe('pod', c + 30).line(c + 26, h + 1.6, c + 34, h + 1.6, 4);
  rock([[c + 38, h + 12], [c + 39.4, h + 13], [c + 43, h + 13]], [[c + 38.4, h + 7], [c + 39.8, h + 4.8], [c + 43, h + 4.8]], { mat: 'alt' }); b.put('gate', c + 41.4, h, { id: 'dream', w: 1, h: 4.8 }).put('drum', c + 36.8, h, { w: 2, power: 8 }); // второй барабан: добежали оба понизу, наверх можно и отсюда
}

/* 9. Толпа! Барабаны по краям, сони кучей, а звучик так высоко, что без друга никак */
{
  const { c, h } = b.mark(); b.curve(9, -4).flat(21).curve(8, 3); for (const d of [12.4, 15, 17.4, 21.6, 24]) b.foe('tsyk', c + d); b.foe('pod', c + 19.6);
  b.put('drum', c + 10.2, h - 4, { w: 2, power: 5 }).put('drum', c + 28.6, h - 4, { w: 2, power: 5 }).note(c + 10.2, h + 1.6, { big: true }).note(c + 28.6, h + 1.6, { big: true });
  b.island(c + 16.6, h + 5.6, 5, 1.8, PILLOW).put('cage', c + 19.1, h + 5.6, { voice: 4 }).line(c + 19.1, h - 1, c + 19.1, h + 2.4, 3).sign('plukh', c + 13.4, h - 4).checkpoint(c + 26, h - 4);
}

/* 10. Тупик. Четыре толстые подушки и толпа за ними. Дайте пять! */
{
  const { c, h } = b.mark(); b.slope(6, -2).flat(27); const g = h - 2; b.sign('five', c + 8).note(c + 5, g + 3.4, { big: true }).note(c + 12, g + 3.4, { big: true });
  rock([[c + 10, g + 10], [c + 13, g + 12], [c + 32, g + 12], [c + 35, g + 9]], [[c + 11, g + 6.6], [c + 14, g + 4.8], [c + 31, g + 4.8], [c + 34, g + 7]], { mat: 'alt' });
  for (const d of [15.4, 20, 24.6, 29.2]) b.put('wall', c + d, g, { w: 1.6, h: 4.8, hard: true }); for (const d of [17.6, 18.6, 22.2, 23.2, 26.8, 27.8]) b.foe('tsyk', c + d, g);
}

/* 11. БЕГОМ, пока звенит! Всё, что стояло на пути, летит в стороны */
{
  const { c, h } = b.mark(); b.slope(14, -6).flat(7).checkpoint(c + 15); for (const d of [4, 6.4, 8.8, 11.2]) b.foe('tsyk', c + d); b.line(c + 1.4, h + .4, c + 13, h - 4.6, 5).put('wall', c + 18.6, null, { w: 1.2, h: 3.6 });
  const m = b.mark(); b.gap(7).jumpTrail(m.c - .5, m.h, { every: 1.8 }).flat(12).foe('tsyk', m.c + 10.4, m.h).put('thorns', m.c + 14.4, m.h, { w: 2.4, h: .8 }).note(m.c + 13, m.h + 2.4).note(m.c + 15.8, m.h + 2.4);
}
{
  const { c, h } = b.mark(); b.gap(22, 1.4); for (const d of [7.4, 15.4]) b.foe('mol', c + d, h - .9 + d * .04); b.jumpTrail(c - .5, h, { last: 4, every: 1.7 }).arc(c + 9, h + 2, c + 14, h + 2.2, 3, { high: 2 }).arc(c + 17, h + 2.4, c + 21.6, h + 3, 3, { high: 2 });
}
{
  const { c, h } = b.mark(); b.flat(2).slope(11, -4.6).flat(13); for (const d of [3.4, 5.8, 8.2, 10.6]) b.foe('tsyk', c + d); b.line(c + 3, h + .6, c + 12, h - 3, 4).gong(c + 19).step(5).flat(4);
}
export default b.done();

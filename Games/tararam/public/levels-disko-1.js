// «Заело пластинку». Всё крутится и всё в такт: пластинки везут, цветки раскрываются волной ровно со скоростью бега.
// Рассказ: пластинки-кочки → колёса в яме → волна цветков (а внизу конвейер пластинок) → зал с парными колоколами → шестерни вверх →
// крыша → трамваи и моли → цепная реакция: снаряд, стена, колокол, мост → разгон по кочкам → самая большая пластинка на свете.
import { Build } from './build.js';

const b = new Build({ id: 'disko-1', n: 1, name: 'Заело пластинку', world: 'disko', song: 'disko', bpm: 120, hint: 'Бегите в такт: цветки раскрываются волной' });
const ISLE = { round: 1.1 }, STEP = 10.33; // STEP: столько клеток бегущий пролетает за две доли

const rock = (top, low, more) => b.solid([...top, ...low.slice().reverse()], more);
// Пластинка: top это высота её макушки
const disc = (c, top, r, beats = 8) => b.put('disc', c, top - r, { r, beats });
// Ноты по дуге над пластинкой, от угла до угла в градусах
const over = (c, top, r, n, from = -42, to = 42) => { for (let i = 0; i < n; i++) { const a = (from + (to - from) * i / (n - 1)) * Math.PI / 180; b.note(c + Math.sin(a) * (r + .9), top - r + Math.cos(a) * (r + .9)); } };

/* 1. Разминка: пластинки торчат из земли кочками и подгоняют */
b.flat(8).start(4).sign('run', 6).curve(10, -3).flat(8).hill(7, 1.2).flat(7).curve(6, 2);
disc(22, -2.1, 3.2); over(22, -2.1, 3.2, 5); disc(36.4, -2.4, 2.1, 4); over(36.4, -2.4, 2.1, 3); b.foe('tsyk', 29.5).line(11, .6, 17, -1.6, 4);
b.flat(4).foe('tsyk', b.mark().c - 1.5);

/* 2. Колёса в яме: одно везёт вперёд, второе заело, крутится назад. Поверху мостки и первый звучик */
{
  const { c, h } = b.mark(); b.pit(21, 3.2);
  disc(c + 5, h - .2, 2.9); disc(c + 13.4, h + .2, 2.9, -8); over(c + 5, h - .2, 2.9, 4); over(c + 13.4, h + .2, 2.9, 4);
  b.ledge(c + 2, h + 3.7, 5, { bow: .3 }).ledge(c + 9.6, h + 4.6, 4.4, { bow: .3 }).island(c + 16.4, h + 5.2, 4, 1.7, ISLE).put('cage', c + 18.6, h + 5.2, { voice: 0 }).line(c + 3, h + 5, c + 12.6, h + 6, 5);
}
b.flat(9).checkpoint(b.mark().c - 7.4);

/* 3. Волна цветков: каждый раскрывается на две доли позже соседа, бежит вместе с вами. Кто упал, тому внизу конвейер */
{
  const { c, h } = b.mark(), low = h - 6.4; b.gap(53, -6.4);
  for (let i = 0; i < 5; i++) { b.put('bloom', c + 8.8 + i * STEP, h + (i % 2 ? .8 : 0), { w: 4.2, beats: 8, phase: -.25 * i }); b.jumpTrail(c - .5 + i * STEP, h + (i % 2 ? .8 : 0), { every: 2.1, skip: 1, last: 5 }); }
  disc(c + 4, low, 3); b.island(c + 8.8, low - .2, 4.4, 1.8, ISLE); disc(c + 18, low + .3, 3.4); b.island(c + 23, low, 5.4, 1.8, ISLE).foe('tsyk', c + 26, low);
  disc(c + 32.6, low + .2, 3, -8); disc(c + 41, low + .4, 3.8, 6); b.island(c + 46.2, low - .3, 4.4, 1.8, ISLE);
  b.island(c + 30.4, low + 3.7, 3.6, 1.4, ISLE).put('cage', c + 32.2, low + 3.7, { voice: 1 }); over(c + 18, low + .3, 3.4, 3); over(c + 41, low + .4, 3.8, 3);
}
{ // нижняя дорога кончается барабаном
  const { c, h } = b.mark(); b.flat(7).put('drum', c + 5.4, h, { w: 2, power: 8 }).step(6.4);
}
b.flat(8).checkpoint(b.mark().c - 6.6);

/* 4. Зал: два колокола, один на балконе, другой у ворот. Бить вместе */
{
  const { c, h } = b.mark(); b.curve(6, -2).flat(26); const f = h - 2;
  rock([[c + 1, h + 9], [c + 9, h + 12.4], [c + 32, h + 12.4]], [[c + 3, h + 7], [c + 7, h + 6.6], [c + 12, h + 8], [c + 20, h + 7.4], [c + 26, f + 5.5], [c + 32, f + 5.5]]);
  disc(c + 9, f + 2.2, 2.4); b.ledge(c + 12, f + 5, 6, { bow: .25 }).put('bell', c + 15, f + 5.6, { gate: 'hall', duo: true }).put('bell', c + 29.4, f + 1, { gate: 'hall', duo: true });
  b.sign('bac', c + 23.5, f).put('gate', c + 31.4, f, { id: 'hall', w: 1, h: 5.5 }).foe('tsyk', c + 20, f).foe('tsyk', c + 26, f).line(c + 13, f + 6.4, c + 17, f + 6.4, 3);
}

/* 5. Шестерни: каждая подбрасывает к следующей. С верхней можно шагнуть назад, на крышу зала */
{
  const { c, h } = b.mark(); b.flat(14).step(15);
  disc(c + 5, h + 3.4, 3); disc(c + 10, h + 7, 2.5, -8); disc(c + 4.4, h + 10.8, 2.6); b.put('cage', c - 7, h + 14.4, { voice: 2 }).line(c - 5, h + 15.3, c - 1.6, h + 15.3, 3); b.line(c + 7, h + 5.4, c + 8.6, h + 8.4, 3).line(c + 7.6, h + 10, c + 6, h + 12.4, 3).arc(c + 6.6, h + 13.6, c + 13, h + 16.6, 4, { high: 1.2 });
}
b.flat(9);

/* 6. Крыша: выдох. Звучик висит высоко, без друга не достать */
{
  const { c, h } = b.mark(); b.curve(8, -1.6).checkpoint(b.mark().c - 1).flat(7).slope(5, -2).flat(5); b.island(c + 10, h + 5.8, 3.6, 1.7, ISLE).put('cage', c + 11.8, h + 5.8, { voice: 4 }).sign('boing', c + 8.4);
  b.foe('tsyk', c + 13).foe('tsyk', c + 16).line(c + 2, h + .8, c + 8, h - .6, 4);
}

/* 7. Трамваи: сходятся на каждую четвёртую долю, шагни с одного на другой. Поверху скачут по молям */
{
  const { c, h } = b.mark(); b.gap(49, -2.4);
  for (let i = 0; i < 4; i++) b.put('mover', 0, 0, { w: 3.4, path: [[c + 2.3 + i * 12, h - i * .7], [c + 10 + i * 12, h - i * .7]], beats: 8, phase: i % 2 * .5 });
  for (const [x, y] of [[6, .9], [14, 2.6], [22, 3.8]]) b.foe('mol', c + x, h + y); b.island(c + 27.6, h + 4, 5, 1.7, ISLE).put('cage', c + 31, h + 4, { voice: 3 });
  b.foe('mol', c + 38.6, h + 3.2).arc(c + 7, h + 3.4, c + 13, h + 4.6, 3, { high: 1.6 }).arc(c + 15, h + 5, c + 21, h + 5.8, 3, { high: 1.6 }).line(c + 28.2, h + 4.9, c + 29.6, h + 4.9, 2).arc(c + 33, h + 5.4, c + 38, h + 5, 3, { high: 2 }).arc(c + 39.6, h + 5, c + 47, h + 2.6, 4, { high: 1.6 });
}
b.flat(3).checkpoint(b.mark().c - 1.4).step(2.4).flat(5);

/* 8. Цепная реакция: друг снарядом через пропасть, стена в пух, он же с лёту бьёт в колокол, и для второго раскрывается мост */
{
  const { c, h } = b.mark(); b.flat(8).sign('shot', c + 1.6); const x = c + 8; b.gap(12.4).flat(17.6); // перед стеной пятачок: кто перелетел вдвоём, бросит друга уже оттуда
  b.put('wall', x + 16.2, h, { w: 1.5, h: 5, hard: true }).put('bell', x + 19.8, h + 1.4, { gate: 'chain' });
  rock([[x + 13.8, h + 10.6], [x + 17, h + 12.6], [x + 27, h + 12.6], [x + 29.6, h + 11]], [[x + 14.2, h + 6.6], [x + 15.2, h + 5], [x + 17.2, h + 5], [x + 20, h + 6.4], [x + 24, h + 6], [x + 27, h + 6.6], [x + 29, h + 9]], { mat: 'alt' });
  for (const [i, d] of [2.2, 6.2, 10.2].entries()) b.put('bloom', x + d, h + (i === 1 ? .7 : .2), { w: 3, bell: 'chain' }).note(x + d, h + (i === 1 ? 1.7 : 1.2));
  b.trail('shot', x - 3, h, { every: 2.4, last: 6 }).foe('tsyk', x + 27, h, { to: x + 29 }).note(x + 26.6, h + 1.2, { big: true });
}

/* 9. Разгон: под горку, быстрые пластинки подгоняют, вата и цыки летят в стороны */
{
  const { c, h } = b.mark(); b.checkpoint(c - 1.5, h).slope(9, -3.4).flat(8).slope(7, -2.6).flat(8).curve(7, 2.4).flat(4);
  disc(c + 13, h - 2.7, 2.4, 4); disc(c + 28, h - 5.3, 2.4, 4); over(c + 13, h - 2.7, 2.4, 3); over(c + 28, h - 5.3, 2.4, 3);
  b.foe('tsyk', c + 5).foe('tsyk', c + 8).put('wall', c + 17.4, null, { w: 1, h: 3.4 }).foe('tsyk', c + 21).foe('pod', c + 32.6).line(c + 2, h + .1, c + 8, h - 2.2, 4);
  b.ledge(c + 14.6, h + .8, 6, { bow: .3 }).ledge(c + 23, h - .6, 5, { bow: .3 }).line(c + 15.6, h + 2, c + 19.6, h + 2, 3).line(c + 24, h + .6, c + 27, h + .6, 2).checkpoint(c + 41);
}

/* 10. Пластинки всё больше, больше, и вот она, самая большая на свете. Наверху тихо, и видно весь зал */
{
  const { c, h } = b.mark(); b.gap(44.6, 2.6); disc(c + 4.4, h + .4, 2.3); disc(c + 11.6, h + 2, 3.2); disc(c + 20.4, h + 4.4, 4.3, 12); disc(c + 35, h + 9, 9, 16);
  over(c + 4.4, h + .4, 2.3, 3); over(c + 11.6, h + 2, 3.2, 3); over(c + 20.4, h + 4.4, 4.3, 4); over(c + 35, h + 9, 9, 13, -46, 46);
  b.island(c + 33, h + 14.4, 4, 1.7, ISLE).note(c + 35, h + 15.9, { big: true }).zone('cam', c + 33, h - 8, 26, 30, { high: 1500 });
}
b.curve(12, -5).flat(13).gong(b.mark().c - 6).step(5).flat(4);
export default b.done();

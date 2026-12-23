// «Эквалайзер». Пол живой: столбики ходят волной, возят вверх и подбрасывают. Качели бросают того, кто сел первым.
// Рассказ: столбики в канаве → волна над бездной → качели и звучик → два колокола на двух лифтах → наверх в противоход →
// спуск → «ты вниз, я вверх»: качели, колокол, ворота → тишина → погоня, где всё это повторяется бегом.
import { Build } from './build.js';

const b = new Build({ id: 'disko-2', n: 2, name: 'Эквалайзер', world: 'disko', song: 'disko', bpm: 120, hint: 'Один сел на край качелей, другой плюхнулся на второй' });
const ISLE = { round: 1.1 };
const rock = (top, low, more) => b.solid([...top, ...low.slice().reverse()], more);
// Столбик: ходит между высотами lo и hi, foot это низ, он уходит в землю или в темноту
const bar = (c, foot, lo, hi, { w = 2.6, beats = 8, phase = 0 } = {}) => b.put('eq', c, foot, { w, h: hi - foot, low: (lo - foot) / (hi - foot), beats, phase });

/* 1. Разминка: три столбика в канаве, упасть не страшно */
b.flat(8).start(4).sign('run', 6).curve(9, -3).flat(3).line(11, .5, 18, -2.2, 4);
{
  const { c, h } = b.mark(); b.pit(17, 3); for (const [i, x] of [3.2, 8.5, 13.8].entries()) { bar(c + x, h - 3, h - 2.4, h + 1.4, { phase: -.2 * i }); b.note(c + x, h + 2.6).note(c + x + 2.6, h + 3.4); }
}
b.flat(3).hill(9, 1.8).foe('tsyk', b.mark().c - 4.5).flat(5).checkpoint(b.mark().c - 3);

/* 2. Волна: столбики бегут вместе с вами, прыгай с гребня на гребень. С гребня же достать верхние мостки */
{
  const { c, h } = b.mark(); b.gap(44, -2.4);
  for (let i = 0; i < 5; i++) { bar(c + 5.4 + i * 8.4, h - 13, h - 3.4, h + 2, { w: 2.8, phase: -.21 * i }); b.arc(c + 6.6 + i * 8.4, h + 3.4, c + 12 + i * 8.4, h + 3.4, i === 2 ? 2 : 3, { high: i % 4 ? .5 : 1.6 }); }
  b.ledge(c + 15.4, h + 5.4, 4.6, { bow: .3 }).island(c + 23.6, h + 6, 5, 1.7, ISLE).put('cage', c + 26.6, h + 6, { voice: 0 }).ledge(c + 32, h + 5.2, 4.6, { bow: .3 }).line(c + 16.4, h + 6.7, c + 19, h + 6.7, 2).line(c + 33, h + 6.5, c + 35.6, h + 6.5, 2);
}
b.flat(2.6).step(2.4).flat(7).checkpoint(b.mark().c - 1);

/* 3. Качели: сел на край, друг плюхнулся на другой, и ты под потолком */
{
  const { c, h } = b.mark(); b.sign('plukh', c - 4.6).flat(14).put('seesaw', c + 7, h + .9, { half: 3.2 });
  b.island(c + 9.4, h + 8, 4, 1.7, ISLE).put('cage', c + 11.6, h + 8, { voice: 4 }).line(c + 9.8, h + 2.6, c + 9.8, h + 6, 3);
}
b.curve(8, 1.4).foe('tsyk', b.mark().c - 1.5).foe('tsyk', b.mark().c - 3.5).flat(2);

/* 4. Зал с двумя лифтами: каждый едет на своём и наверху бьёт в свой колокол. Вместе */
{
  const { c, h } = b.mark(); b.flat(30);
  bar(c + 5, h, h + .8, h + 7, { w: 3 }); bar(c + 21, h, h + .8, h + 7, { w: 3 }); b.put('bell', c + 5, h + 7.4, { gate: 'hall', duo: true }).put('bell', c + 21, h + 7.4, { gate: 'hall', duo: true });
  rock([[c + 1, h + 13], [c + 3, h + 15], [c + 30, h + 15]], [[c + 1.6, h + 12], [c + 5, h + 11], [c + 10, h + 9.6], [c + 16, h + 9.6], [c + 21, h + 11], [c + 25, h + 9], [c + 27, h + 5.4], [c + 30, h + 5.4]]);
  b.sign('bac', c + 12.4, h).put('gate', c + 28, h, { id: 'hall', w: 1, h: 5.4 }).foe('tsyk', c + 9, h).foe('tsyk', c + 16, h).line(c + 5, h + 3, c + 5, h + 6.2, 3).line(c + 21, h + 3, c + 21, h + 6.2, 3);
}

/* 5. Навстречу: два столбика в противоход, пересаживайся повыше. Слева на крыше зала спрятан звучик */
{
  const { c, h } = b.mark(); b.flat(12).step(15.4);
  bar(c + 3.4, h, h + 1, h + 8, { w: 3 }); bar(c + 8.6, h, h + 5, h + 12.6, { w: 3, phase: .5 }); b.line(c + 3.4, h + 9.4, c + 3.4, h + 12, 2).line(c + 8.6, h + 13.6, c + 8.6, h + 16.4, 2);
  b.put('cage', c - 8, h + 15, { voice: 1 }).line(c - 6, h + 15.9, c - 2, h + 15.9, 3);
}
b.flat(9).checkpoint(b.mark().c - 7);

/* 6. Спуск на полном ходу, поверху мостки для прыгучих */
{
  const { c, h } = b.mark(); b.slope(12, -5).flat(3).slope(10, -5.4).flat(3); for (const d of [4, 7, 10, 18, 21]) b.foe('tsyk', c + d); b.line(c + 1.4, h + .8, c + 12, h - 3.6, 5);
  b.ledge(c + 8, h + .8, 5).ledge(c + 16, h - .4, 5).line(c + 9, h + 2, c + 12, h + 2, 2).line(c + 17, h + .8, c + 18.2, h + .8, 2).put('cage', c + 19.8, h - .4, { voice: 2 }); const m = b.mark(); b.gap(9, -1.4).jumpTrail(m.c - .5, m.h, { drop: -1.4, every: 1.8 }).flat(6).checkpoint(b.mark().c - 4.4);
}

/* 7. Ты вверх, я понизу: качели забрасывают на крышу, там колокол, он отпирает ворота внизу */
{
  const { c, h } = b.mark(); b.sign('plukh', c - .6).flat(41).put('seesaw', c + 6, h + .9, { half: 3.2 }).line(c + 8.8, h + 3, c + 8.8, h + 9, 4);
  rock([[c + 11, h + 9], [c + 20, h + 9], [c + 24, h + 7.6], [c + 34, h + 7.6], [c + 36, h + 6.6]], [[c + 11, h + 4.6], [c + 16, h + 4.6], [c + 22, h + 4], [c + 30, h + 4.6], [c + 34.4, h + 4.6]], { mat: 'alt' });
  b.put('gate', c + 12.4, h, { id: 'low', w: 1, h: 4.6 }).put('bell', c + 15, h + 9.6, { gate: 'low' }).foe('tsyk', c + 27, h + 7.6).foe('tsyk', c + 30.6, h + 7.6).line(c + 18, h + 10.4, c + 23, h + 9, 3).note(c + 33.4, h + 9.2, { big: true });
  b.foe('tsyk', c + 19, h).foe('pod', c + 26, h).foe('tsyk', c + 31, h).line(c + 15, h + 1.4, c + 24, h + 1.4, 4).note(c + 34, h + 1.4, { big: true });
}

/* 8. Тихо... Звучик под мостками, а впереди что-то большое и беззвучное */
{
  const { c, h } = b.mark(); b.gap(13, .6); b.ledge(c + 1, h, 5, { bow: -.3 }).ledge(c + 7.6, h + .3, 4.6, { bow: -.3 }).island(c + 3.6, h - 3.6, 5, 1.8, ISLE).put('cage', c + 6.4, h - 3.6, { voice: 3 }).line(c + 6.8, h + 1.6, c + 6.8, h - .8, 3);
}
b.flat(9).checkpoint(b.mark().c - 3).sign('run', b.mark().c - 6.6);

/* 9. ПОГОНЯ. Всё, чему научились, на бегу */
const hunt = b.mark().c + 4;
{ // под горку, пропасть, столбики
  const { c, h } = b.mark(); b.slope(13, -5).flat(4); for (const d of [7, 10]) b.foe('tsyk', c + d); b.line(c + 2, h + .2, c + 12, h - 3.8, 5);
  const m = b.mark(); b.gap(6, 0).jumpTrail(m.c - .5, m.h, { every: 2 }).flat(7); const e = b.mark(); b.gap(28, 0);
  for (let i = 0; i < 3; i++) { bar(e.c + 5.4 + i * 8, e.h - 12, e.h - 1.6, e.h + 1.2, { w: 3, phase: -.2 * i }); b.arc(e.c + 7 + i * 8, e.h + 3, e.c + 11.6 + i * 8, e.h + 3, 3, { high: 2 }); }
}
{ // качели над ямой, потом туннель с ватой
  const { c, h } = b.mark(); b.checkpoint(c + 4.4, h).flat(6).gap(17, 0); b.put('seesaw', c + 10.6, h - .2, { half: 3 }).put('seesaw', c + 18.4, h - .2, { half: 3 }).line(c + 9, h + 1.2, c + 12, h + 1.2, 3).line(c + 17, h + 1.2, c + 20, h + 1.2, 3).flat(20);
  const x = c + 28; rock([[x - .6, h + 8], [x + 2, h + 9.4], [x + 15, h + 9.4], [x + 17, h + 8]], [[x, h + 5.6], [x + 2, h + 3.8], [x + 13, h + 3.8], [x + 16.4, h + 6]], { mat: 'alt' });
  b.put('wall', x + 4, h, { w: 1, h: 3.8 }).foe('tsyk', x + 7, h).put('wall', x + 11, h, { w: 1, h: 3.8 }).line(x + 5.4, h + 1, x + 9.6, h + 1, 3);
}
{ // развилка: барабан наверх, на мостки, или вниз кувырком
  const { c, h } = b.mark(); b.flat(1.5).slope(12, -6).flat(8.4).slope(7, 3); for (const d of [7, 10, 13, 21]) b.foe('tsyk', c + d); b.line(c + 5, h - .2, c + 14, h - 4.8, 4);
  b.ledge(c + 6.4, h + 1.4, 5).ledge(c + 14, h + .6, 5).ledge(c + 21.6, h + .2, 5).line(c + 7.4, h + 2.6, c + 10.4, h + 2.6, 2).line(c + 15, h + 1.8, c + 18, h + 1.8, 2).line(c + 22.6, h + 1.4, c + 25.6, h + 1.4, 2);
}
{ // столбики лесенкой вверх, и последний полёт
  const { c, h } = b.mark(); b.flat(7).checkpoint(c + 1.6, h).gap(21, 7); [0, 1, 2, 3].forEach(i => { bar(c + 9.4 + i * 5, h - 12, h - .4 + i * 1.9, h + 1.4 + i * 1.9, { w: 3, phase: .25 * i, beats: 4 }); b.note(c + 9.4 + i * 5, h + 2.8 + i * 1.9).note(c + 11.9 + i * 5, h + 5 + i * 1.9); });
  const m = b.mark(); b.flat(6).foe('tsyk', m.c + 4, m.h).gap(21, -7).trail('jump', m.c + 5.5, m.h, { glide: true, drop: -3.4, every: 2.2 });
}
b.chase({ from: hunt, to: b.mark().c + 2, speed: 450, dir: 'right' });
b.flat(5).curve(6, 2).flat(11).gong(b.mark().c - 5.6).step(5).flat(4);
export default b.done();

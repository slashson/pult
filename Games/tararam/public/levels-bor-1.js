/* «Подъём!»: первый уровень. Сверху вниз с горы: от тихого холма через лес к шумному спуску сквозь толпу.
   Сцены: тихий холм, ступеньки, ямы, вата и первый цык, два обрыва, барабаны, нора клубком, батут из друга, пробка в скале, котёл с толпой и ТАРАРАМ, спуск, гонг. */
import { Build } from './build.js';

const b = new Build({ id: 'bor-1', n: 1, name: 'Подъём!', world: 'bor', song: 'bor', bpm: 112, h: 9, hint: 'Весь бор проспал. Разбудите его!' });

/* ---------- мелкие помощники ---------- */
// Ноты вдоль земли, на высоте пояса
const path = (c0, c1, n, up = 1) => { for (let i = 0; i < n; i++) { const c = c0 + (c1 - c0) * i / Math.max(1, n - 1); b.note(c, b.on(c) + up); } return b; };
// Плавная линия через точки
const soft = pts => pts.flatMap(([c, h], i) => {
  const next = pts[i + 1]; if (!next) return [[c, h]]; const n = Math.max(1, Math.round((next[0] - c) / 1.2));
  return Array.from({ length: n }, (_, k) => [c + (next[0] - c) * k / n, h + (next[1] - h) * (.5 - .5 * Math.cos(Math.PI * k / n))]);
});
// Кусок леса в воздухе: сверху холмик, снизу свод
const mass = (top, under, more) => b.solid([...soft(top), ...soft(under).reverse()], more);

/* ---------- 1. Тихий холм: просто бежать ---------- */
b.flat(8).start(3.5).sign('run', 7).curve(13, -5).hill(9, 1.8).dip(8, 1.2).slope(4, 1);
path(11, 19, 4);
// Поверху брёвна, понизу ложбина: первая развилка, и упасть тут некуда
b.ledge(27, 9, 4, { bow: .25 }).ledge(34, 10.2, 4.5, { bow: .3 });
b.line(28.2, 10.5, 29.9, 10.5, 2).note(32.4, 12).line(35.4, 11.9, 37.2, 11.9, 2);

/* ---------- 2. Ступеньки: первый прыжок ---------- */
b.flat(3).sign('jump', 43.4).step(1.8).slope(6, .4).flat(6).block(51, 7.2, 6, 2.2).step(4.7).flat(8);
b.jumpTrail(43, 5, { drop: 1.8, every: 4 }).jumpTrail(49, 7.2, { drop: 2.2, every: 4 }).jumpTrail(55, 9.4, { drop: 2.5, every: 4 });

/* ---------- 3. Ямы: три понарошку, четвёртая настоящая ---------- */
b.pit(4.5, 1.8).jumpTrail(64.6, 11.9, { every: 4 }).slope(9.5, -.7).checkpoint(75.6);
for (const [n, dh, w, up, deep] of [[4, -.5, 9, .9, 2.4], [4.6, .3, 7.5, .5, 2.7], [4.8, -1, 2, 0]]) { const { c, h } = b.mark(); (deep ? b.step(-deep).flat(n).step(deep + dh) : b.gap(n, dh)).flat(1).hill(w - 1, up).jumpTrail(c - .6, h, { drop: dh, every: 4.8 }); }

/* ---------- 4. Вата и первый цык ---------- */
{
  const { c, h } = b.mark();
  b.flat(15); // ворота в корнях: понизу вата, поверху для прыгучих
  mass([[c + 2.5, h + 6.6], [c + 6, h + 7.6], [c + 10, h + 6.9]], [[c + 2.5, h + 4.6], [c + 5, h + 4], [c + 8, h + 4], [c + 10, h + 4.8]]);
  b.ledge(c - 6, h + 3.6, 4.5, { bow: .25 }).note(c - 3.8, h + 5).line(c + 4.6, h + 8.8, c + 8, h + 8.8, 2);
  b.sign('bac', c + 2.2).put('wall', c + 6.4, h, { w: 1.4, h: 4.02 }).put('cage', c + 11.2, h, { voice: 0 });
  b.curve(9, -2.4).flat(3).foe('tsyk', c + 15.5, null, { to: c + 18.5 }).foe('tsyk', c + 22).foe('tsyk', c + 25);
  b.checkpoint(c + 26.4);
}

/* ---------- 5. Два обрыва: парим ---------- */
{
  const { c, h } = b.mark();
  b.curve(6, 2).flat(2.5).sign('glide', c + 6.4);
  const top = h + 2, e = c + 8.5; // первый: внизу мягкая долина, можно и пешком
  b.step(-4.6).flat(3).hill(9, 1).foe('tsyk', e + 4).foe('tsyk', e + 12, null, { to: e + 15 }).flat(4).curve(7, 1.6).flat(3);
  b.trail('jump', e - .5, top, { glide: true, drop: -2.4, every: 5 });
}
{
  const { c, h } = b.mark(); // второй: настоящая пропасть, внизу островок с барабаном вернёт наверх
  b.gap(11, -1).flat(7); b.trail('jump', c - .6, h, { glide: true, drop: -1, every: 4.4 });
  b.island(c + 1.4, h - 6, 7.8, 2.2, { round: 1.3 }).put('drum', c + 7.3, h - 6, { w: 3, power: 8 }).note(c + 7.3, h - 1.8);
  b.zone('kill', c + 5.5, h - 12, 11, 2);
}

/* ---------- 6. Барабаны ---------- */
{
  const { c, h } = b.mark();
  b.checkpoint(c - 4).flat(6).sign('plukh', c + 1.4).put('drum', c + 4.1, h, { w: 2.6, power: 5 }).line(c + 4.1, h + 4.4, c + 4.1, h + 7.4, 2).step(6.5).flat(5);
  const g = b.mark(), top = g.h; // овраг с брёвнами: палец вправо, и барабаны перекидывают сами
  b.step(-3.6).flat(4).hill(9, 1).hill(9, 1).flat(4.5).step(3.2).foe('tsyk', g.c + 8).foe('tsyk', g.c + 19);
  for (const [i, d] of [4, 12.4, 20.8].entries()) { b.ledge(g.c + d - 1.8, top, 3.6).put('drum', g.c + d, top, { w: 2.4, power: 4 }); b.trail('drum', g.c + d, top, { power: 4, every: 6, drop: i < 2 ? .7 : -.4 }); }
  b.put('cage', g.c + 12.4, top + 7.7, { voice: 1 });
}

/* ---------- 7. Нора: клубком ---------- */
{
  const { c, h } = b.mark();
  b.flat(6).sign('ball', c + 4.4).curve(10, -5);
  const a = b.mark(), f = a.h;
  b.flat(7).curve(4, -1).flat(7).curve(4, -1).flat(6).curve(10, -4.4).flat(3); b.checkpoint(c + 2);
  // слева свод над входом, в пещере колодец наверх, справа второй лаз. Поверху тоже дорога, но до неё надо допрыгнуть
  mass([[a.c - 3.4, f + 6.6], [a.c + 3.5, f + 7.6], [a.c + 12.2, f + 5.8]], [[a.c - 3.4, f + 4.6], [a.c - 2, f + 3.6], [a.c + .6, f + 1.32], [a.c + 6.8, f + 1.32], [a.c + 9, f + 3.3], [a.c + 12.2, f + 3.6]]);
  mass([[a.c + 16, f + 5.8], [a.c + 21, f + 6.6], [a.c + 31, f + 2.4]], [[a.c + 16, f + 2.8], [a.c + 18.5, f + 2.2], [a.c + 21.8, f - .68], [a.c + 28, f - .68], [a.c + 31, f + .2]]);
  path(a.c + 2, a.c + 6, 2, .6); b.line(a.c + 14.1, f + 1.4, a.c + 14.1, f + 4.4, 2).put('cage', a.c + 14.1, f + 7.6, { voice: 3 });
  path(a.c + 23, a.c + 27, 2, .6); b.line(a.c + 1, f + 8.5, a.c + 6, f + 8.5, 2).line(a.c + 19, f + 8, a.c + 25, f + 6.8, 2);
  for (const d of [35, 37.4, 39.8]) b.foe('tsyk', a.c + d);
}

/* ---------- 8. Батут из друга ---------- */
{
  const { c, h } = b.mark();
  b.curve(7, 1.2).flat(9).curve(6, -1.4).hill(8, 1.2).curve(5, 1.4).checkpoint(c + 7.6); const f = h + 1.2;
  b.sign('boing', c + 10).island(c + 14.5, f + 8, 6, 2.2, { round: 1.4 }).trail('boing', c + 10.6, f, { drop: 8, every: 2.8 }).note(c + 16.4, f + 9.4, { big: true }).put('cage', c + 19, f + 8, { voice: 2 });
  for (const [d, up, w] of [[23.6, 6.6, 3.4], [30, 5.8, 3.4]]) b.ledge(c + d, f + up, w, { bow: .2 }).note(c + d + w / 2, f + up + 1.5);
}

/* ---------- 9. Пробка в скале: снаряд ---------- */
let up;
{
  const { c, h } = b.mark();
  b.flat(13).slope(15, -1).flat(12).sign('shot', c + 4); up = h - 1;
  mass([[c + 8.5, h + 15], [c + 18, h + 16.5], [c + 27.5, h + 13]], [[c + 8.5, h + 4.6], [c + 11, h + 4.2], [c + 25, h + 3.6], [c + 27.5, h + 4]]);
  b.put('wall', c + 11, h, { w: 1.6, h: 4.22, hard: true });
  for (const d of [15, 18, 21]) b.foe('tsyk', c + d); b.put('wall', c + 24.6, null, { w: 1.4, h: 4.4 }); path(c + 14, c + 23, 3, 2);
}

/* ---------- 10. Дупло: наверх, а оттуда видно всю толпу ---------- */
{
  const { c, h } = b.mark(); // шахта от c - 12.5 до c
  b.step(9.4).flat(5); const l = c - 12.5;
  b.ledge(l + 7.2, h + 3, 4.6).ledge(l, h + 5.8, 5).ledge(l + 7.8, h + 8, 4.7, { bow: -.2 }).put('drum', l + 4, h, { w: 2.6, power: 6 });
  b.line(l + 4, h + 2.6, l + 4, h + 12, 6).line(l + 8.4, h + 4.2, l + 10.8, h + 4.2, 2).line(l + 9, h + 9.2, l + 11.4, h + 9.2, 2).note(l + 1.2, h + 7.4, { big: true }).put('cage', l + 1.6, h + 12.2, { voice: 4 });
  b.checkpoint(c + 1.4);
}

/* ---------- 11. Котёл: толпа и ТАРАРАМ ---------- */
{
  const { c, h } = b.mark(), f = h - 4.6;
  b.sign('five', c - 1).curve(7, -4.6).flat(9.5).curve(4, 1.8).flat(8.5);
  b.note(c - 1, h + 3.2, { big: true }).note(c + 4, h + 2.6, { big: true }).zone('cam', c + 8, f - 1, 20, 12, { high: 1380, dy: 40 });
  b.island(c + 7.4, f + 3.6, 3.6, 1.5, { mat: 'soft', round: .7 }).island(c + 13.4, f + 3.6, 3.6, 1.5, { mat: 'soft', round: .7 }).ledge(c + 10.1, f + 7, 4.2, { bow: .3 }).note(c + 12.2, f + 8.9, { big: true });
  for (const d of [6.6, 8, 9.6, 11.2, 12.8, 14.4, 16, 18.6]) b.foe('tsyk', c + d); b.foe('tsyk', c + 9.2, f + 3.6).foe('tsyk', c + 15.2, f + 3.6).foe('tsyk', c + 12.2, f + 7.3);
  const g = c + 19.6; mass([[g + .5, f + 9.6], [g + 4, f + 10.4], [g + 8, f + 7]], [[g + .5, f + 6.6], [g + 2.4, f + 6], [g + 5, f + 6], [g + 8, f + 6.6]]);
  b.put('wall', g + 2.8, f + 1.8, { w: 1.6, h: 4.22, hard: true });
}

/* ---------- 12. Спуск: кураж ---------- */
{
  const { c, h } = b.mark();
  b.checkpoint(c - .8).curve(10, -3.6).hill(7, 1.2).curve(10, -4).hill(8, 1.6).curve(9, -3.4).flat(3).curve(6, 2.4).flat(3);
  path(c + 2, c + 50, 30);
  for (const d of [8, 10, 12.6, 21, 23, 25, 36, 38, 40.4, 46]) b.foe('tsyk', c + d);
}
{
  const { c, h } = b.mark(); // последний барабан перекинет через овраг прямо к гонгу
  b.put('drum', c - 1.6, null, { w: 3, power: 7, deg: 24 }).gap(8, -4).trail('drum', c - 1.6, h, { power: 7, dir: 24 * Math.PI / 180, drop: -4, every: 2 });
  b.flat(9).hill(7, 1.3).curve(6, 1.8).flat(11); path(c + 17.6, c + 26, 5); b.note(c + 21, b.on(c + 21) + 3.6, { big: true }).gong(c + 35.6);
}

export default b.done();

// «Золотой час». Стол часовщика. Координаты в клетках игры, z вперёд.
// Вид и столкновения берут размеры из одного списка. Рост деда 1.2, стопки 2.9, как в зале.
import { makeKomnaty } from './komnaty.js';
import { makeStrelka, makeTime } from './strelka.js';
import { makeFire, makeSpichka } from './spichka.js';
import { makeTok, makeMolniya } from './tok.js';

export function makeChas(X, Z) {
  const room = { x0: X - 22, x1: X + 22, z0: Z - 22, z1: Z + 22 };
  const solids = [], models = [];
  function box(x, z, w, d, y, h, color, a = 0) {
    const s = { x0: X + x - w / 2, x1: X + x + w / 2, z0: Z + z - d / 2, z1: Z + z + d / 2, y0: y, y1: y + h, hidden: true, color };
    if (a) s.turn = { a: -a }; // у turn плюс по часовой, у картинки против
    solids.push(s);
  }
  function round(x, z, r, h, color, y = 0) {
    // Три полосы вместо квадратного угла у круглой вещи.
    for (let i = -1; i <= 1; i++) box(x, z + i * r * .64, r * (i ? 1.46 : 1.98), r * .64, y, h, color);
  }
  function book(x, z, y, w, d, h, a, color) {
    models.push({ type: 'book', x, z, y, w, d, h, a, color });
    box(x, z, w, d, y, h, color, a);
  }
  box(0, 0, 48, 48, -1, 1, '#985638');
  // Между книгами оставлена прямая дорожка от чертежа до циферблата.
  book(-10.8, 1, 0, 10.1, 6.8, 1.6, .18, '#813227');
  book(-11.5, 1.8, 1.6, 8.7, 6.2, 1.45, -.11, '#12645c');
  book(-12.2, 2.7, 3.05, 7.6, 5.3, 1.23, .09, '#a74625');
  book(10, -1.7, 0, 10.3, 6.3, 1.3, -.24, '#126469');
  book(11, -1, 1.3, 8.9, 6, 1.85, .09, '#822532');
  book(7.5, 5.5, 0, 7.1, 5, 1.15, -.15, '#813224');
  book(-4.9, 11, 0, 7.4, 5.1, 1.65, .25, '#15474a');
  book(-16.5, -12, 0, 9.1, 6.2, 1.8, -.41, '#224a66');
  book(14, -15.5, 0, 9.5, 6, 2.1, .2, '#833325');

  const clock = { type: 'clock', x: 2.7, z: 14.5, a: -.13 };
  models.push(clock);
  box(clock.x, clock.z, 6.15, 2.4, 0, 6.75, '#257e76', clock.a);
  for (const dx of [-2, 2]) box(clock.x + dx, clock.z, 2.15, 1.8, 6.75, 1.3, '#d59b48', clock.a);
  const lamp = { type: 'lamp', x: 14.5, z: 11 };
  models.push(lamp);
  round(lamp.x, lamp.z, 2.65, .8, '#b67938');
  box(lamp.x, lamp.z, .8, .8, .8, 9.5, '#b67938');
  round(lamp.x - 4, lamp.z - 1, 2.9, 2.5, '#26785b', 7.2);
  for (const [x, z] of [[3.8, -8.8], [-7.3, -6.5]]) {
    models.push({ type: 'glass', x, z });
    round(x, z, 1.05, 2.9, '#c7e4ea');
  }
  for (const [x, z, r, h, color] of [[-13, 14, 3.6, 5.3, '#ab482a'], [19, -6.5, 2.45, 4.1, '#1e8883']]) {
    models.push({ type: 'plant', x, z, r, h, color });
    round(x, z, r, h, color);
    round(x, z, r, r * 2.6, color, h); // листья: рисунок их знал, а физика и камера нет, и куст прятал деда. Верх выше, чем он допрыгнет
  }
  for (const [x, z, r, h, color] of [[-4.1, 4.9, 1.55, 3.4, '#af2622'], [-15, -6, 1.8, 4.9, '#186b76'], [8, -14, 1.3, 3.1, '#f79121'], [-8.7, 16, 1.55, 3.8, '#ab3320'], [16.5, 2.5, 1.65, 4.2, '#bd5723']]) {
    models.push({ type: 'spool', x, z, r, h, color });
    round(x, z, r * .91, h, color);
  }
  for (const [x, z, a, length, color] of [[-4.6, -8.5, .82, 7.2, '#c32b1a'], [8.1, 2.48, -.037, 6.7, '#fac147'], [-13.3, 7.7, .12, 8, '#174441'], [4, -17.4, .25, 8.4, '#186262']]) {
    models.push({ type: 'pencil', x, z, a, length, color });
    box(x, z, length - .45, .38, 0, .45, color, a);
  }
  const gears = [
    [-3,-11.7,1.22,.018],[-1.28,-12.15,.59,.018],[2.25,-13.1,1.23],[-.35,-4.9,1.15],
    [1.32,-4.43,.68],[3.3,1.2,1.67],[-4.5,10,1.19,1.66],[8,5.5,1.85,1.17],
    [-2,1.65,.83],[-3.3,1.7,.67],[-14,-14,1.3,1.81],[1.7,9.3,1.7],[.3,7.53,.76],
    [-10,2,1.69,4.30],[11,-16,1.77,2.12],[-12.6,-7.8,1.12],[-10,9,.79],[14,-9,2.05],
    [-11,-18,1.4],[2.2,-19,1.45],[10.5,15,1.79],[-16,18.9,1.64]
  ];
  // Верх зубьев ниже обычной ступеньки. По крупным колёсам идут, как по дощечке.
  for (const [x,z,r,y=0] of gears) {
    models.push({ type: 'gear', x, z, r, y });
    box(x,z,r*1.68,r*1.68,y,Math.min(.14,.19*r),'#be8741');
  }
  // Комнаты вокруг стола: у каждой свой час и свой свет. Стены для камеры с проёмами тоже там (komnaty.js)
  const komnaty = makeKomnaty(X, Z), { box: b } = komnaty; Object.assign(room, { x0: X + b.x0, x1: X + b.x1, z0: Z + b.z0, z1: Z + b.z1 }); solids.push(...komnaty.solids);
  // Будильник: на его стрелке висят и крутят время до полуночи (strelka.js). time рисует chas-vremya.js
  const time = makeTime(X, Z), strelka = makeStrelka({ X, Z, time });
  // «Час свечи»: погасла свеча, и огонь к ней несут вдвоём, одной спичкой (spichka.js). fire рисуют комнаты
  const fire = makeFire(X, Z), spichka = makeSpichka({ fire, solids: komnaty.solids });
  // «Неоновый час»: выбило свет, и вывеску зажигают молнией, которая тянется между дедами (tok.js). tok рисуют комнаты
  const tok = makeTok(X, Z), molniya = makeMolniya({ tok, solids: komnaty.solids });
  return { X, Z, room, solids, signs: [], models, rails: komnaty.rails, komnaty, time, fire, tok, hooks: [strelka.hook], mechs: [strelka, spichka, molniya], lessons: strelka.lessons, start: [[X - 1.02, 0, Z - 10], [X + 1.19, 0, Z - 10]] };
}

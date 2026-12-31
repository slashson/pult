// Зал целиком, первая комната первой локации: стол из stol.js, вокруг него пол, стены и мебель. Тоже кубики и по одному цвету, чтобы побегать и понять пространство.
// Вид сверху, как на схеме: вправо это z, вниз это x. Стол слева вверху, справа от него табуретка, ёлка в правом верхнем углу, под ней шкаф, внизу диван, дверь и кресло.
// Здесь дорога и большая мебель, а всё, чем комната обжита (стенка, пианино, вешалка, мелочь на полу), в obstanovka.js.
// Пол смертельный: по нему ездит робот-пылесос (pylesos.js) и засасывает упавшего за секунду. Ходят по вещам, до пола не дотрагиваясь: круг по всей комнате проверяет tools/zal.mjs, часть ostrova. Макушка ёлки гнётся от чиха (elka.js), дверь открывается, когда на ручку встали оба (dver.js).
// Дорога: стол, табуретка, коробка, подарки, ёлка. Обратно: книга, кубик, газеты, ящик, коробка, табуретка, стул, книги, стол. Седой по крюкам на ёлку, бородатый на чихах по ящикам на шкаф, оттуда по лыжам на макушку.
// Всё ниже в клетках при размере 2, y от пола. Ступени рассчитаны на этот размер: прыжок берёт 3 клетки, со вторым 5, чих 8, зуб достаёт на 12
import { makeStol, SCALE } from './stol.js';
import { furnish } from './obstanovka.js';
import { makeRobot } from './pylesos.js';
import { makeElka } from './elka.js';
import { hole, makeDver } from './dver.js';
import { makeShkaf } from './shkaf.js';

const ROOM = { x0: -80, x1: 102, z0: -90, z1: 130, tall: 100 }, TREE = [-50, 100];
const C = { floor: ['#8a6a4c', '#6f5239'], wall: ['#d3d8c4', '#8f9d92'], plinth: '#e4ddcd', door: '#8a5a34', steel: '#aab2ba', wood: '#b9854e', dark: '#7a4f33', rug: '#a5383a', rugIn: '#8a2a35', gold: '#d9b36a', robot: '#2f343c', red: '#e0402f', paper: '#dcd8c8', crate: '#c2502f', carton: '#c79b62', green: ['#2f7d46', '#3f9457'], trunk: '#6b4a2f', star: '#ffd23f', tv: '#2f333b', screen: '#7fa7c4', cabinet: '#6a4a34', closet: '#80583a', drawer: '#ab7a45', ski: '#2f6fb5', sofa: '#47648f', seat: ['#5d7fb0', '#5475a4'], chair: '#7b5a94', chairSeat: '#9472b0', pillow: '#e0a84a', night: '#24365c', moon: '#ffe7a3', frame: '#efece2', drape: '#b8455a', heat: '#dedace', dust: '#9a958c' };

export function makeZal(X = 0, Z = 0, size = SCALE, zone = 'zal') {
  const k = size / 2, table = makeStol(X, Z, size, zone), solids = [...table.solids], list = [...table.list], signs = [...table.signs], hooks = [], decor = [], lights = [];
  // x, z: середина от середины стола, w, d, h: ширина по x, глубина по z, высота, y: низ от пола
  const box = (x, z, w, d, h, color, y = 0, more) => { solids.push({ x0: X + (x - w / 2) * k, x1: X + (x + w / 2) * k, z0: Z + (z - d / 2) * k, z1: Z + (z + d / 2) * k, y0: y * k, y1: (y + h) * k, color, ...more }); };
  const span = (x0, x1, z0, z1, y0, y1, color, more) => box((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y1 - y0, color, y0, more), flat = (...a) => span(...a, { shade: false });
  const thing = (x, y, z, more) => { const t = { zone, look: 'plain', at: [X + x * k, y * k, Z + z * k], turn: 0, mass: 20, rub: .5, bounce: .05, spin: .35, ...more }; if (t.size) t.size = t.size.map(v => v * k); for (const q of ['r', 'h']) if (t[q]) t[q] *= k; if (t.neck) t.neck = { ...t.neck, r: t.neck.r * k, h: t.neck.h * k }; list.push(t); };
  // paint: ящик только нарисован, glow: огонёк, который мигает или двигается (ogonki.js)
  const paint = (x0, x1, z0, z1, y0, y1, color, more) => decor.push({ x0: X + x0 * k, x1: X + x1 * k, z0: Z + z0 * k, z1: Z + z1 * k, y0: y0 * k, y1: y1 * k, color, ...more }), glow = (x, y, z, size, color, more) => lights.push({ x: X + x * k, y: y * k, z: Z + z * k, size: size.map(v => v * k), color, s: k, ...more });
  const cube = (x, z, w, d, h, color, mass, more = {}) => { const { y = 0, ...rest } = more; thing(x, y + h / 2, z, { shape: 'box', size: [w, h, d], color, mass, grab: true, big: h > 1.5, ...rest }); };
  const ball = (x, y, z, r, color, mass, more) => thing(x, y, z, { shape: 'ball', r, color, mass, roll: true, big: r > .8, ...more });
  const sign = (text, x, y, z, more) => signs.push({ text, x: X + x * k, y: y * k, z: Z + z * k, ...more }), legs = (x0, x1, z0, z1, h, w, color) => { for (const x of [x0 + w / 2, x1 - w / 2]) for (const z of [z0 + w / 2, z1 - w / 2]) box(x, z, w, w, h, color); };
  const { x0, x1, z0, z1, tall } = ROOM, [dim, lit] = C.wall;

  // Пол из досок, стены, плинтус. Тени стены не бросают, иначе накроют весь зал. Те, что спиной к свету, светлее, на вид все одинаковые
  for (let x = x0, i = 0; x < x1 - .01; x += 8, i++) flat(x, Math.min(x1, x + 8), z0, z1, -1, 0, C.floor[i % 2]);
  flat(x0 - 1, x0, z0, z1, 0, tall, dim); flat(x0, x1, z0 - 1, z0, 0, tall, dim); span(x1, x1 + 1, z0, z1, 0, tall, lit, { shade: false, hidden: true, door: 'wall' }); flat(x0, x1, z1, z1 + 1, 0, tall, lit); // стену с проёмом рисует dver-vid.js
  for (const [a, b, c, d] of [[x0, x0 + .36, z0, z1], [x1 - .36, x1, z0, z1], [x0, x1, z0, z0 + .36], [x0, x1, z1 - .36, z1]]) paint(a, b, c, d, 0, 4, C.plinth, { shade: false }); // плинтус только нарисован: по нему обошли бы весь зал, не касаясь пола
  // Дверь посередине нижней стены. Ручка торчит так, что на ней можно стоять. Рамку, дверь и ручку рисует dver-vid.js, потому что она открывается
  span(x1 - .9, x1, 5, 39, 0, 82, C.plinth, { shade: false, hidden: true, door: 'frame' }); span(x1 - 1.4, x1, 7.5, 36.5, 0, 79, C.door, { shade: false, hidden: true, door: 'leaf' }); span(x1 - 4, x1, 28, 34.5, 38, 39.6, C.steel, { hidden: true, door: 'handle' }); sign('Дверь', x1 - 2, 50, 22, { near: 76 });

  // Табуретка у дальнего края стола. Сзади к ней ступеньки, рядом стул с книгами: по ним обратно на стол
  box(-11, 50, 16, 15, 1.6, C.wood, 17.4); box(-11, 50, 15.9, 14.9, 4, C.wood, 13.4); legs(-18.2, -3.8, 43.3, 56.7, 17.4, 1.8, C.wood); sign('Табуретка', -11, 22, 50, { near: .01 }); // имя не видно: на столе имён нет, а это просвечивало с края сквозь бутылку
  box(.5, 66, 8, 7, 4.5, C.paper); box(-9, 64.5, 9, 8, 9.2, C.crate); box(-19.5, 62.4, 9.5, 9, 14, C.carton); sign('Газеты', .5, 6.4, 66, { near: 22 }); sign('Пустая тара', -9, 11.2, 64.5, { near: 12 }); // ближе, чем у других: с табуретки имя висело поверх плана
  box(10, 50, 16, 15, 1.6, C.dark, 17.4); box(10, 50, 15.9, 14.9, 4, C.dark, 13.4); legs(2.8, 17.2, 43.3, 56.7, 17.4, 1.8, C.dark); for (const x of [2.8, 17.2]) box(x, 56.8, 1.5, 1.4, 25, C.dark, 19); for (const y of [27, 37]) box(10, 56.8, 12.9, .9, 4, C.dark, y);
  box(13.6, 46.2, 7, 6.5, 2.2, '#3f74b5', 19); box(13.4, 46.2, 6.4, 6.1, 1.8, '#c9a23a', 21.2); for (const [i, c] of ['#4f8f5a', '#b5483f', '#4a4f8f', '#d8cfb8'].entries()) box(6 + (i % 2) * .3, 45.7, 6.8 - i * .15, 6.2 - i * .1, 2, c, 19 + i * 2); sign('Книги', 6, 29, 45.7, { near: 14 });

  // Стулья придвинуты к столу, сиденья под ним. Спинки сплошные и выше второго прыжка с торта и с ящика: вокруг больших вещей по краю стола не обойти
  for (const [no, [s, z, c]] of [[-1, -26, '#8c4a4a'], [-1, -7.5, '#4f6f63'], [1, 10, '#8c4a4a']].entries()) { const more = { part: 'stul', no }; box(s * 23.55, z, 1.5, 18, 22.8, c, 19, more); box(s * 16.2, z, 16.2, 17, 1.6, c, 17.4, more); for (const x of [23.5, 9.2]) for (const q of [-1, 1]) box(s * x, z + q * 7.6, 1.6, 1.6, x > 20 ? 19 : 17.4, C.dark, 0, more); }

  // Ковёр. По полу ездит робот-пылесос (pylesos.js), из-за него внизу долго не простоять
  box(53, 38, 50, 80, .2, C.gold); box(53, 38, 45, 75, .28, C.rug); box(53, 38, 22, 46, .34, C.rugIn);


  // Телевизор у верхней стены на тумбе. Сбоку кассеты и колонка: с них забираются выше
  span(x0, -61, -6, 39, 0, 14, C.cabinet); span(x0, -62, 0, 36, 14, 35, C.tv); span(-62, -61.6, 3, 26, 17, 33, C.screen); span(-62, -61.7, 28, 34, 17, 33, '#8a8f98'); for (const y of [28, 23]) box(-61.4, 31, .6, 2, 2, C.tv, y); for (const z of [12, 24]) box(-72, z, .5, .5, 13, C.steel, 35); sign('Телевизор', -68, 43, 18, { near: 62 });
  box(-56, 34, 6, 8, 4.6, '#3a3f48'); box(-56, 25, 6, 9, 9.2, '#4b515c'); span(x0, -66, 39.4, 51, 0, 22, '#4a372b'); span(x0, -72, 39.4, 48, 22, 30.5, '#4a372b');

  // Ёлка. Ветки это плиты крест-накрест, между ними можно ходить вокруг ствола. Над каждой торчит ветка подлиннее, на её конце крюк для зуба: с одного этажа виден следующий
  const [cx, cz] = TREE, floors = [[8, 20], [18.4, 16.4], [28.8, 13], [39.2, 9.8], [49.4, 7], [59.4, 4.6]]; box(cx, cz, 9, 9, 5, '#8a5a3c'); box(cx, cz, 3.2, 3.2, 41, C.trunk); box(cx, cz, 2, 2, 18, C.trunk, 41);
  floors.forEach(([y, r], i) => { const c = C.green[i % 2]; box(cx, cz, r * 2, r * 1.24, .9, c, y - .9); box(cx, cz, r * 1.24, r * 2, .88, c, y - .9); box(cx, cz, r * 1.3, r * 1.3, 1.8, C.green[(i + 1) % 2], y - 2.7); // край тонкий: качнулся под ветку, и нитка за неё не цепляется
    const x = cx + (i % 2 ? -1 : 1) * (i > 3 ? 1.8 : 3), z = cz - r - 1.5; span(x - .5, x + .5, z - .6, cz, y + 3.3, y + 3.8, C.trunk); hooks.push({ x: X + x * k, y: (y + 1.5) * k, z: Z + z * k });
    for (const [n, [a, b]] of [[-.5, -1], [.5, -1], [1, -.45], [1, .45]].entries()) if (r > 5) box(cx + a * (r - 1.6), cz + b * (r - 1.6), 2, 2, 2, ['#d63a3a', '#e8b13a', '#3a78d6', '#d85fa0'][(n + i) % 4], y - 2.9); });
  box(cx, cz, 5.2, 3.4, 4.8, C.green[0], 59.4); box(cx, cz, 3.4, 5.2, 4.78, C.green[0], 59.4); box(cx, cz, 2.4, 2.4, 3, C.star, 64.2); sign('Ёлка', cx, 72, cz, { near: 92 }); // звезда: на ней и стоят
  for (const [x, z, w, d, h, c, tape] of [[-63, 77, 8, 7, 5.4, '#d84f7a', C.star], [-66, 87, 7, 7, 3.4, '#4fa3d8', '#ffffff'], [-41, 71, 6, 6, 4.4, '#8ac04f', C.red], [-57, 70, 5, 5, 3, '#8f6ad0', C.star]]) { box(x, z, w, d, h, c); box(x, z, w + .16, 1, h + .1, tape); box(x, z, 1, d + .16, h + .08, tape); } sign('Подарки', -60, 8, 76, { near: 26 });

  // Шкаф: ящики лесенкой, сначала все задвинуты. Седой вытягивает их зубом по одному, снизу вверх, а бородатый взлетает на каждый чихом (shkaf.js, рисует их shkaf-vid.js). К первому ведут две коробки. Сверху лыжи: по ним бородатый подходит к самой макушке, прямо напротив угла
  const boxes = [12, 20.4, 28.8, 37.2, 45.6, 54].map((y, i) => { box(i % 2 ? -12.6 : -23.4, 75.2, 10.4, 5.6, 4, C.drawer, y - 4, { hidden: true }); return solids.at(-1); }); box(-18, 89, 22, 22, 62, C.closet); sign('Шкаф', -18, 70, 89, { near: 76 });
  box(-33, 68.5, 6, 6, 4.2, '#c9b48a'); box(-33, 75.5, 6, 6, 8.2, '#b5563f'); span(-47.2, -8.5, 95.4, 97.8, 62, 62.7, C.ski); span(-41, -8.5, 92.2, 94.6, 62, 62.7, C.ski); box(-14, 84, 12, 8, 4.4, '#7a3f33', 62); sign('Лыжи', -34, 65.5, 95, { near: 30 });

  // Угол за ёлкой: окно, под ним батарея, над ним карниз. За него потом цепляться зубом
  span(-72, -34, 129, z1, 27, 82, C.frame, { shade: false }); for (const [a, b] of [[-70.5, -54], [-52, -35.5]]) span(a, b, 128.7, 129.4, 29, 80.5, C.night, { shade: false }); box(-43, 128.6, 5, .5, 5, C.moon, 68, { shade: false }); span(-75, -31, 120.5, z1, 26.4, 28, C.frame); span(-70, -36, 126.5, z1, 4, 21, C.heat);
  span(-79, -27, 125.6, 126.8, 86, 87.2, C.gold); for (const x of [-79, -27]) box(x + (x < -50 ? 0 : 1), 126.2, 2.2, 2.2, 2.2, C.gold, 85.5); for (const [a, b] of [[-78.6, -72], [-34, -27.4]]) span(a, b, 125, 127.4, .8, 86, C.drape); sign('Карниз', -53, 91, 126, { near: 70 });

  // Диван у нижней стены: под ним бегают, на него ведёт пуфик, по подушкам на спинку. Над ним ковёр на стене
  legs(66, 101, -86, -8, 4.6, 3, C.dark); box(67.5, -47, 3, 3, 4.6, C.dark); span(66, x1, -86, -8, 4.6, 12, C.sofa); [-66.33, -47, -27.67].forEach((z, i) => box(78, z, 24, 19.3, 5, C.seat[i % 2], 12)); span(90, x1, -86, -8, 12, 34, C.sofa); for (const z of [-82, -12]) span(66, 90, z - 4, z + 4, 12, 25, C.sofa); sign('Диван', 80, 40, -47, { near: 60 });
  box(82, -21.5, 10, 9, 4.3, C.pillow, 17); box(85, -12, 8, 7.6, 4.6, C.pillow, 25); box(57, -26, 12, 13, 8.8, '#9c6b8f'); box(60.4, -26, 5, 8, 4.2, C.pillow, 8.8); box(56, -14.6, 8, 7, 4.4, C.paper);
  flat(x1 - .5, x1, -82, -12, 42, 86, C.gold); flat(x1 - .7, x1, -78, -16, 45, 83, C.rug); flat(x1 - .9, x1, -64, -30, 53, 75, C.rugIn);
  // Кресло напротив ёлки
  legs(68, 101, 92, 124, 4, 3, C.dark); span(68, x1, 92, 124, 4, 12, C.chair); box(79.5, 108, 23, 18, 5, C.chairSeat, 12); span(91, x1, 92, 124, 12, 34, C.chair); for (const z of [95.5, 120.5]) span(68, 91, z - 3.5, z + 3.5, 12, 24, C.chair); sign('Кресло', 80, 40, 108, { near: 70 });
  box(80, 103, 8, 8, 4, C.pillow, 17); box(86, 95.5, 8, 6.6, 5, '#5aa39a', 24); box(59, 103, 12, 11, 8.8, C.carton); box(63, 103, 4, 7, 4.2, '#5aa39a', 8.8); box(58, 113, 8, 7, 4.4, C.paper);

  // Валяется на полу: шарик с ёлки, тапок, под диваном пыль
  for (const [x, z, c] of [[-34, 58, '#d63a3a'], [-72, 66, '#3a78d6'], [22, 68, '#e8b13a']]) ball(x, 1.6, z, 1.6, c, 25); for (const [x, z] of [[56, -65.8], [42.5, -59]]) { box(x, z, 11, 4.4, 2, '#5b7f9c'); paint(x - 5.6, x + .6, z - 2.3, z + 2.3, 1, 3.4, '#47687f'); } sign('Тапки', 49, 5, -62, { near: 24 }); for (const [x, z, r] of [[82, -40, .9], [88, -58, 1.2], [76, -70, .8], [92, -24, 1]]) ball(x, r, z, r, C.dust, 2, { air: .8 });

  furnish({ span, box, legs, thing, ball, sign, paint, glow, ROOM, TREE });

  // Макушка гнётся: её ящики, крюки и огоньки отдаём elka.js. Рисует их elka-vid.js, поэтому hidden
  const ex = X + cx * k, ez = Z + cz * k, mine = q => q.x > ex - 12 && q.x < ex + 12 && q.z > ez - 12 && q.z < ez + 12, part = s => s.y0 === 41 ? 'trunk' : s.y0 > 44 && s.y0 < 50 ? 'p5' : s.y0 > 52 && s.y0 < 53 ? 'b5' : s.y0 > 56 && s.y0 < 59 ? 'p6' : s.y0 > 59 && s.y0 < 64 ? 'crown' : s.y0 > 64 && s.y0 < 68 ? 'star' : null;
  const parts = solids.filter(s => mine({ x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2 }) && s.y0 >= 41 && part(s) && s.x1 - s.x0 < 16).map(s => { s.hidden = true; return { s, n: part(s) }; });
  const elka = makeElka({ tree: { x: ex, z: ez }, parts, zone, list, near: { x: X, z: Z }, ski: { x: X - 46.6 * k, y: 62.7 * k, z: Z + 96.6 * k }, door: { x: X + 100 * k, y: 39.6 * k, z: [Z + 29.8 * k, Z + 32.7 * k] }, hooks: hooks.slice(-2).map((h, i) => ({ h, n: i ? 'crown' : 'b5', at: [h.x - ex, h.y + 1.8, h.z - ez] })) });
  for (const l of lights) if (mine(l) && l.y > 46) { const { play, x, y, z } = l, n = y > 55 ? 'p6' : 'p5'; l.play = (t, q) => { elka.put(n, x - ex, y - 41 - elka.NODE[n].s, z - ez, q); return play?.(t, q); }; }

  const room = { x0: X + x0 * k, x1: X + x1 * k, z0: Z + z0 * k, z1: Z + z1 * k }, plate = { zone, x: X + 23 * k, z: Z + 57 * k, y: 1.46 * k, r: 1.1 }; sign('Всё на место', 23, 2.6, 57, { near: 9 });
  const robot = makeRobot({ solids, room, k, at: [X + 48 * k, Z + 24 * k], zone }); list.push(robot.deck); sign('Пылесос', 48, 7, 24, { near: 30 }); robot.sign = signs.at(-1); const blind = [{ x0: X - 22 * k, x1: X + 22 * k, z0: Z - 40 * k, z1: Z + 24 * k, y0: 0, y1: 29 * k }]; // под столом на сиденьях стульев: оттуда по вещам не выйти, туда не возвращаем
  // Дверь: её ящики отдаём dver.js, а обои и плинтус в проёме вырезаем
  const doors = Object.fromEntries(solids.filter(s => s.door).map(s => [s.door, s])), { leaf } = doors; hole(decor, { x1: leaf.x1, z0: leaf.z0, z1: leaf.z1, top: leaf.y1 }); const dver = makeDver({ boxes: doors, room, start: table.start, signs });
  // Ящики шкафа отдаём shkaf.js, он их и задвигает. way: по каким вещам к шкафу подходят, от дальней к ближней, с предпоследней коробки видно все ручки. После пылесоса: тот запоминает потолки, когда всё ещё открыто
  const at = (x, y, z) => [X + x * k, y * k, Z + z * k], way = [at(-13, 19, 53), at(-19.5, 14, 62.4), at(-33, 4.2, 68.5), at(-33, 8.2, 75.5)], shkaf = makeShkaf({ boxes, face: Z + 78 * k, top: { x: X - 18 * k, y: 62 * k, z: Z + 89 * k }, way, post: way[1], start: table.start, tree: { x: ex, z: ez }, list, zone });
  // На табуретке салфетка: деды нарисовали на ней, как выбраться. Дорогу она показывает, а твёрдого в ней ничего нет
  const plan = { name: 'план', at: [X - 10.4 * k, 19 * k, Z + 49.9 * k], size: 11.8 * k, turn: .08, vid: () => import('./plan-vid.js') };
  // Зуб и чих на столе не нужны, впервые они нужны здесь: седому под крюками ёлки, бородатому в ящиках шкафа. Подсказка на экране: podskazki.js
  const skills = [['zub', 0, -70, -36, 64, 81, 2, 6.4], ['zub', 0, -62, -38, 80, 94, 7.6, 9.4], ['zub', 0, -40, -2.5, 36, 78, 0, 32, () => shkaf.asks(), ['Наведи на ящик', 'Отпусти']], ...boxes.map((d, i) => ['chih', 1, -28.8, -7.2, 72, 78, d.y1 / k - .4, d.y1 / k + 1, () => !shkaf.all[i + 1] || shkaf.isOpen(shkaf.all[i + 1])])].map(([e, kind, x0, x1, z0, z1, y0, y1, when, next]) => ({ e, kind, phone: 'lie', x0: X + x0 * k, x1: X + x1 * k, z0: Z + z0 * k, z1: Z + z1 * k, y0: y0 * k, y1: y1 * k, ...when && { when, big: true }, ...next && { next } })); // у шкафа: седому, когда бородатый ждёт ящик, бородатому, когда следующий уже открыт
  const { start, yaw, rails, lamps, lessons, school, roads } = table; return { room, start, yaw, solids, decor, lights, list, plates: [...table.plates, plate], signs, hooks, rails, lamps, roads, lessons: [...lessons, robot.lesson, ...skills], school, robot, blind, mechs: [robot.mech, shkaf, elka, dver, plan] };
}

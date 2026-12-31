// Уровни по порядку. Стрелки влево и вправо на компьютере листают этот список прямо во время игры, начинаем с первого.
// Новый уровень это ещё одна строка и свой файл. tilt: наклон камеры в начале, меньше значит видно дальше. make(X, Z) строит его вокруг этой точки и отдаёт { room, start, solids, signs, list, plates }, остальное если нужно: top и table (край, с которого падают), rails, lamps, keep, deadly, hooks, moving, devices (точки взаимодействия, tochki.js), soft (ткань, верёвки, вода: zhivoe.js), mechs (свои механики, каждая в своём файле: mehaniki.js)
const REAL = true; // настоящие материалы на площадке (materialy.js, naryad.js, витрина). Стиль «Матовые материалы» выбрал заказчик 30 декабря. Первый, где всё блестело, он отверг: «дёшево»
const LEVELS = [
  { name: 'zal', title: 'Зал', make: makeZal, tilt: .4 }, // стол внутри него, из stol.js
  { name: 'yard', title: 'Тестовая площадка', make: makeYard, home: true, real: REAL }, // home: стоит в начале координат, на этих числах держатся проверки
  { name: 'pogreb', title: 'Погреб', make: makePogreb, tilt: pogrebTilt, at: 1200 }, // at: своё место в мире, чтобы остальные уровни не сдвинулись
  { name: 'chas', title: 'Золотой час', make: makeChas, tilt: .24 },
  { name: 'chernovik', title: 'Черновик', make: makeChernovik, tilt: chernovikTilt, at: chernovikAt }, // тетрадь с пробными идеями, у каждой свой файл ideya-*.js
];
// Все уровни стоят в одном мире далеко друг от друга: перейти можно за один кадр. Дальше про них знают places.js и main.js. Площадка в общих списках первая: проверки берут её крюки по номеру
export function makeLevel() {
  let far = 0; const places = LEVELS.map(({ name, title, make, home, at, real = false, tilt = VIEW.pitch }) => ({ name, title, tilt, real, ...make(home ? 0 : at ?? (far += 400), 0) })), yard = places.find(p => p.name === 'yard'), all = k => [yard, ...places.filter(p => p !== yard)].flatMap(p => p[k] ?? []); for (const p of places) for (const q of p.signs) q.place = p.name;
  for (const p of places) for (const s of p.solids) if (s.turn && s.turn.c === undefined) turnBox(s); // хватит написать turn, остальное посчитает povorot.js
  for (const p of places) for (const m of p.mechs ?? []) m.place = p.name;
  const { room, start } = yard, level = { room, start, places, solids: all('solids'), signs: all('signs'), rails: all('rails'), roads: places.flatMap(p => (p.roads ?? []).map((q, i) => makeRoad(q, p.solids, p.rails, p.yaw, undefined, `${p.name} ${i}`))), lamps: all('lamps'), deadly: all('deadly'), hooks: all('hooks'), moving: all('moving'), devices: all('devices'), soft: all('soft'), stuff: { list: all('list'), plates: all('plates'), keep: all('keep') } }; level.mechs = makeMechs(level, places.flatMap(p => p.mechs ?? [])); return level;
}

// Большая тестовая площадка: свободно бегать и пробовать всё, что деды умеют. Ничего не нужно решать, внизу везде пол.
// Прыжок берёт 3 клетки вверх и до 5 вперёд, со вторым прыжком 5 вверх и до 8 вперёд.
// На юге, у старта, двор с предметами: что лежит и сколько весит, написано в stuff.js. Севернее места для прыжков.
import { makeRoad } from './operator.js';
import { makeRail, VIEW } from './eye.js';
import { makeStuff } from './stuff.js';
import { makeToothPlace } from './zub-mesto.js';
import { makeChas } from './chas.js';
import { make as makePogreb, tilt as pogrebTilt } from './pogreb.js';
import { at as chernovikAt, make as makeChernovik, tilt as chernovikTilt } from './chernovik.js';
import { makeZal } from './zal.js';
import { makeToys } from './zabavy.js';
import { makeStekla } from './stekla.js';
import { makeDvor } from './dvor.js';
import { makePlyonkaMesto } from './plyonka-mesto.js';
import { makeVitrina } from './vitrina.js';
import { turnBox } from './povorot.js';
import { makeMechs } from './mehaniki.js';

export const CRAWL = .82; // высота трубы, по которой ползут: стоя не войти
// Труба по ломаной из прямых углов: непрозрачные стены и крыша, внутри середина, по которой едет камера
function tube(points, { wide, high, top, look, thick = .5, rail = true }) {
  const inner = [], outer = [], half = wide / 2, solids = [];
  for (let i = 1; i < points.length; i++) { const [a, b] = [points[i - 1], points[i]], [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])], [z0, z1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])], along = x1 > x0, open = p => p === points[0] || p === points.at(-1);
    const grow = (d, e) => { const at = (p, side) => open(p) ? 0 : side; const lo = along ? a[0] < b[0] ? a : b : a[1] < b[1] ? a : b, hi = lo === a ? b : a; return along ? [x0 - at(lo, d + e), x1 + at(hi, d + e), z0 - d - e, z1 + d + e] : [x0 - d - e, x1 + d + e, z0 - at(lo, d + e), z1 + at(hi, d + e)]; };
    inner.push(grow(half, 0)); outer.push(grow(half, thick)); }
  const has = (list, x, z) => list.some(r => x > r[0] && x < r[1] && z > r[2] && z < r[3]), cuts = k => [...new Set([...inner, ...outer].flatMap(r => [r[k], r[k + 1]]).map(v => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b), X = cuts(0), Z = cuts(2);
  // Клетки между линиями склеиваем в длинные плиты
  const plates = (want, y0, y1) => { const rows = []; for (let j = 1; j < Z.length; j++) for (let i = 1, from = null; i <= X.length; i++) { const on = i < X.length && want((X[i - 1] + X[i]) / 2, (Z[j - 1] + Z[j]) / 2); if (on && from === null) from = X[i - 1]; if (!on && from !== null) { rows.push([from, X[i - 1], Z[j - 1], Z[j]]); from = null; } }
    const done = []; for (const r of rows) { const old = done.find(q => q[0] === r[0] && q[1] === r[1] && q[3] === r[2]); if (old) old[3] = r[3]; else done.push(r); } for (const [x0, x1, z0, z1] of done) solids.push({ x0, x1, z0, z1, y0, y1, look }); };
  plates((x, z) => has(outer, x, z) && !has(inner, x, z), 0, top); plates((x, z) => has(inner, x, z), high, top);
  return { solids, rail: rail ? makeRail(points, { half, high }) : null };
}

function makeYard() {
  const solids = [], signs = [], rails = [], lamps = [], box = (x, z, w, d, y1, look = 'step', y0 = 0) => { solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1, look }); }, sign = (text, x, y, z) => signs.push({ text, x, y, z }), dig = (points, more) => { const t = tube(points, more), way = t.rail ?? makeRail(points, { half: more.wide / 2, high: more.high }); solids.push(...t.solids); if (t.rail) rails.push(t.rail); for (let s = 2; s < way.len - 1; s += more.lamp ?? 4) { const p = way.at(s); lamps.push({ x: p.x, y: more.high - .03, z: p.z, power: more.high < 1 ? 3 : 9, size: more.high < 1 ? [.3, .05, .3] : [1.4, .1, .35] }); } };
  const room = { x0: -91, x1: 45, z0: -90, z1: 60 }, mid = (room.x0 + room.x1) / 2, long = room.x1 - room.x0; box(mid, -15, long, 150, 0, 'floor', -1);
  for (const [x, z, w, d] of [[room.x0 - .5, -15, 1, 152], [room.x1 + .5, -15, 1, 152], [mid, -90.5, long, 1], [mid, 60.5, long, 1]]) box(x, z, w, d, 1.2, 'edge');

  // Двор: лаз, по которому ползут, и большой туннель, через который толкают предметы
  sign('Лаз', -22, 3, -82); { const path = [[-22, -80], [-22, -72], [-31, -72], [-31, -62], [-23, -62], [-23, -54]]; dig(path, { wide: 1.7, high: CRAWL, top: 1.6, look: 'tube' }); }
  sign('Туннель', 37, 5.5, -76); dig([[37, -76], [37, -54]], { wide: 5.4, high: 3.4, top: 3.9, look: 'tunnel', thick: .6, rail: false });

  // Опасный пол справа от старта: ступил и рассыпался (fate.js). Перепрыгнуть можно с разбега, ящик из двора служит мостом
  const deadly = [{ x0: 3.4, x1: 8, z0: -86.4, z1: -82.4 }]; sign('Зона смерти', 5.7, 2.2, -84.4);

  // Запад двора: стены, на которые не запрыгнуть (прыжком с подтягиванием берётся 6). Бородатый взлетает на них на своём чихе: сначала на 7, оттуда на 14
  sign('Чих', -39.5, 8.4, -76); box(-39.5, -73, 9, 6, 7, 'chih'); box(-39.5, -67.5, 9, 5, 14, 'chih');

  // Середина: вещи, чтобы обегать и запрыгивать
  box(-6, 4, 2, 2, 1); box(5, 5, 2.5, 2.5, 1.6); box(0, 10, 4, 3, 2.4); box(-8, -7, 1.6, 1.6, 1); box(8, -6, 3, 1.2, 1); box(9, 11, 2, 2, 3);

  // Запад: лестница на крыши и круг по крышам
  sign('Крыши', -20, 4, 0); for (let i = 0; i < 10; i++) box(-16.45 - i * .9, 0, .9, 5, (i + 1) * .3, 'roofs'); box(-28, 0, 6, 8, 3, 'roofs'); for (let i = 0; i < 9; i++) box(-28, -4.45 - i * .9, 4, .9, 2.7 - i * .3, 'roofs');
  box(-28, 8.5, 6, 5, 3, 'roofs'); box(-28, 16, 6, 4, 4.2, 'roofs'); box(-36, 16, 5, 5, 5, 'roofs'); box(-37, 8, 4, 4, 6, 'roofs'); box(-37, 0, 5, 5, 4.5, 'roofs'); box(-37, -8, 4, 4, 3, 'roofs');

  // Восток: низкие проходы и комната посередине
  sign('Проходы', 16, 3, 0); const H = 1.9, low = { wide: 3, high: CRAWL, top: H, thick: .6, look: 'walls' }; for (const path of [[[17, 0], [24, 0]], [[32, 0], [40, 0]], [[28, 4], [28, 11]], [[28, -11], [28, -4]]]) dig(path, low);
  for (const s of [-1, 1]) { for (const x of [23.7, 32.3]) box(x, s * 3.2, .6, 2.2, H, 'walls'); for (const x of [24.95, 31.05]) box(x, s * 4.3, 1.9, .6, H, 'walls'); }

  // Север: башня. Площадки по кругу до самого верха
  const climb = [[-4, 23, 0]]; sign('Башня', 0, 15.5, 32); box(0, 34, 6, 6, 14, 'tower'); { const ring = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]]; for (let i = 0; i < 10; i++) { const [x, z] = ring[i % 8], y = 1.4 * (i + 1); box(x * 5.2, 34 + z * 5.2, 3.2, 3.2, y, 'tower', i < 2 ? 0 : y - .6); climb.push([x * 5.2, 34 + z * 5.2, y]); } climb.push([1.5, 32.5, 14]); climb.round = true; } // climb: дорога для камеры (operator.js), она обходит башню вместе с дедом

  // Юг: промежутки всё шире. До 5 хватает одного прыжка, 6 и 7 только со вторым
  sign('Прыжки вдаль', -14, 4, -24); { let x = -42; for (const gap of [2, 3, 4, 5, 6, 7, 0]) { box(x + 1.5, -24, 3, 4, 1.2, 'gaps'); if (gap) sign(`${gap}`, x + 3 + gap / 2, 1.4, -24); x += 3 + gap; } }

  // Юго-восток: столбы, между ними крутиться
  sign('Столбы', 28, 4, -16); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) box(17 + i * 4.4 + (j % 2) * 2, -26 + j * 4.4, 1.2, 1.2, 3, 'poles');

  // Северо-восток: высота ступеней и узкие балки
  sign('Ступени', 29, 8, 24); for (const [i, y] of [1, 2, 3, 4, 5].entries()) { box(20 + i * 4.6, 24, 3.6, 3.6, y, 'gaps'); sign(`${y}`, 20 + i * 4.6, y + .6, 24); }
  sign('Балки', 29, 4, 38); for (const [x, z] of [[20, 36], [30, 36], [40, 36], [40, 48], [30, 48], [20, 48]]) box(x, z, 3, 3, 2, 'beams');
  for (const [x, z, w, d] of [[25, 36, 7, 1.1], [35, 36, 7, .9], [40, 42, .9, 9], [35, 48, 7, .7], [25, 48, 7, .7], [20, 42, 1.1, 9]]) box(x, z, w, d, 2, 'beams', 1.6); box(20, 33.7, 2, 1.6, 1, 'beams');

  // Северо-запад: горка со всех сторон и поле, чтобы разбежаться
  sign('Горка', -29, 5, 42); for (let i = 0; i < 12; i++) { const w = 22 - i * 1.6; box(-29, 42, w, w, (i + 1) * .3, 'hill'); }
  const stuff = makeStuff(); solids.push(...stuff.solids); signs.push(...stuff.signs);
  // Дальний запад: озеро лавы, над ним крюк для золотого зуба
  const zub = makeToothPlace(-62, -72, room); solids.push(...zub.solids); signs.push(...zub.signs); deadly.push(...zub.deadly); stuff.list.push(...zub.list); stuff.plates.push(...zub.plates);
  // Вышка с люлькой и дрезина: к ним подходишь, тапаешь, и пальцы делают другое (tochki.js)
  const toys = makeToys(); solids.push(...toys.solids); signs.push(...toys.signs); deadly.push(...toys.deadly); stuff.list.push(...toys.list); stuff.plates.push(...toys.plates);
  // Стекло бьётся от удара вниз (steklo-vid.js рисует и осколки). Двор: ткань, верёвки, вода и прочее живое (zhivoe.js)
  if (REAL) { const show = makeVitrina(); solids.push(...show.solids); signs.push(...show.signs); } // из чего бывает сделано
  const glass = makeStekla(), dvor = makeDvor(), plyonka = makePlyonkaMesto(); for (const p of [glass, dvor, plyonka]) { solids.push(...p.solids); signs.push(...p.signs); stuff.list.push(...p.list); stuff.plates.push(...p.plates); }
  return { room, solids, signs, rails, roads: [climb], lamps, deadly, devices: toys.devices, list: stuff.list, plates: stuff.plates, keep: stuff.keep, hooks: [...zub.hooks, ...dvor.hooks], moving: [...zub.moving, ...dvor.moving], soft: dvor.soft, decor: plyonka.decor, start: [[-1.2, 0, -84], [1.2, 0, -84]] };
}

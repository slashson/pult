import { T } from './sim.js';

// Карта собирается из прямоугольников: так видно размеры. Стена до 3 клеток берётся прыжком, 4 с головы напарника, выше только прищепки и нитка (5 клеток).
function map(cols, rows, base) {
  const g = Array.from({ length: rows }, () => Array(cols).fill(' ')), L = { ...base, cols, rows, hooks: [], movers: [], robots: [], tags: [], toasters: [], saws: [], crates: [], cookies: [] };
  const fill = (ch, c, r, w = 1, h = 1) => { for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (g[y]?.[x] !== undefined) g[y][x] = ch; return api; };
  // Куда бросают вертушка, тостер и канатка: [клетка, ряд земли] или { hook: [клетка, ряд] }, тогда прямо к прищепке
  const aim = to => to && (to.hook ? [(to.hook[0] + .5) * T, (to.hook[1] + .5) * T + 62, 1] : [(to[0] + .5) * T, to[1] * T]);
  const api = {
    spin: (c, r, to) => { L.hooks.push({ x: (c + .5) * T, y: (r + .5) * T, spin: true, aim: aim(to) }); return api; },
    ride: (c, r, c2, r2, speed, to) => { L.hooks.push({ x: (c + .5) * T, y: (r + .5) * T, dx: (c2 - c) * T, dy: (r2 - r) * T, ride: speed, aim: aim(to) }); return api; },
    toaster: (c, r, to) => { L.toasters.push({ x: c * T, y: r * T, aim: aim(to) }); return api; }, // c середина, r ряд верха
    saw: (c, r) => { L.saws.push({ x: c * T, y: r * T }); return api; }, crate: (c, r) => { L.crates.push({ x: c * T, y: r * T }); return api; }, // r ряд земли под кубиком
    cookie: (c, r, w = 2.5) => { L.cookies.push({ x: c * T, y: r * T, w: w * T }); return api; },
    fill, ground: (c, c2, r) => fill('#', c, r, c2 - c + 1, rows - r), pit: (c, c2, r, ch = '~') => fill('#', c, r + 1, c2 - c + 1, rows - r).fill(ch, c, r, c2 - c + 1),
    hook: (c, r, more) => { L.hooks.push({ x: (c + .5) * T, y: (r + .5) * T, ...scaled(more) }); return api; },
    mover: (c, r, w, more) => { L.movers.push({ x: c * T, y: r * T, w: w * T, ...scaled(more) }); return api; },
    robot: (c, c2, r, speed, phase = 0) => { L.robots.push({ x1: c * T, x2: (c2 + 1) * T - 150, y: r * T - 48, speed, phase }); return api; },
    tag: (c, r, text, icon) => { L.tags.push({ x: c * T, y: r * T, text, icon }); return api; },
    done() {
      const find = ch => g.flatMap((row, r) => row.flatMap((v, c) => v === ch ? [{ x: (c + .5) * T, y: (r + 1) * T, c, r }] : []));
      const boxes = names => [...names].flatMap((ch, id) => { // связные куски одной буквы
        const list = [], seen = new Set();
        for (const p of find(ch)) { if (seen.has(`${p.c},${p.r}`)) continue; let w = 1, h = 1; while (g[p.r][p.c + w] === ch) w++; while (g[p.r + h]?.[p.c] === ch) h++; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) seen.add(`${p.c + x},${p.r + y}`); list.push({ id, x: p.c * T, y: p.r * T, w: w * T, h: h * T }); }
        return list;
      });
      const runs = find('^').filter(p => g[p.r][p.c - 1] !== '^').map(p => { let w = 1; while (g[p.r][p.c + w] === '^') w++; return { x: p.c * T, y: p.y, w: w * T }; });
      Object.assign(L, { start: find('S')[0], exit: find('E')[0], spools: find('!').sort((a, b) => base.up ? b.y - a.y : a.x - b.x), buttons: find('*').map(p => ({ x: p.x, y: p.y - T / 2 })), plates: [...'123'].flatMap((ch, id) => find(ch).map(p => ({ id, x: p.x, y: p.y }))), doors: boxes('abc'), bridges: boxes('ABC'), pins: runs });
      L.winds = [...'><u'].flatMap(ch => { const seen = new Set(); return find(ch).flatMap(p => { if (seen.has(`${p.c},${p.r}`)) return []; let w = 1, h = 1; while (g[p.r][p.c + w] === ch) w++; while (g[p.r + h]?.[p.c] === ch) h++; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) seen.add(`${p.c + x},${p.r + y}`); return [{ dir: { '>': 'right', '<': 'left', u: 'up' }[ch], x: p.c * T, y: p.r * T, w: w * T, h: h * T }]; }); });
      L.at = (c, r) => r < 0 ? c < 0 || c >= cols ? '#' : ' ' : r >= rows ? L.abyss ? ' ' : '#' : c < 0 || c >= cols ? '#' : g[r][c];
      L.text = g.map(r => r.join('')).join('\n');
      return L;
    },
  };
  return api;
}
const scaled = (m = {}) => ({ ...m, ...(m.dx && { dx: m.dx * T }), ...(m.dy && { dy: m.dy * T }) });

const wash = () => map(92, 18, { id: 'wash', theme: 'bath', title: 'Большая стирка' })
  .ground(0, 15, 14).fill('S', 3, 13).tag(6, 7.2, 'Бегите вправо.\nНитка у вас одна на двоих').fill('#', 10, 13, 2).fill('#', 12, 12, 4, 2).tag(13.6, 9.2, 'Смахни вверх\nправым пальцем: прыжок')
  .pit(16, 18, 15).ground(19, 28, 14).fill('*', 17, 10).fill('!', 21, 13)
  .tag(23.5, 6, 'Высоко? Прыгни\nс головы напарника').ground(29, 38, 10).tag(33, 4.4, 'Залез? Держи палец справа.\nНапарник смахнёт вверх и взлетит')
  .fill('!', 36, 9).pit(39, 46, 15).hook(42, 6).tag(45.5, 2.6, 'Прижми палец в воздухе:\nсхватишь прищепку')
  .ground(47, 59, 12).fill('!', 49, 11).hook(56, 5).fill('*', 52, 6).ground(60, 67, 6).tag(60.5, 2.2, 'Один висит,\nвторой прыгает по нитке')
  .ground(68, 91, 14).fill('w', 74, 13, 2).fill('=', 77, 7, 4).fill('*', 79, 6).fill('!', 71, 13).fill('E', 87, 13).done();

const rinse = () => map(98, 18, { id: 'rinse', theme: 'bath', title: 'Полоскание' })
  .ground(0, 18, 14).fill('S', 3, 13).fill('#', 12, 0, 1, 11).fill('a', 12, 11, 1, 3).fill('1', 10, 13).fill('1', 14, 13).tag(6.4, 8.2, 'Кто-то стоит на пуговице,\nкто-то проходит')
  .pit(19, 31, 15).fill('2', 18, 13).fill('B', 19, 14, 4).fill('#', 23, 14, 2, 2).fill('2', 23, 13).mover(25.3, 14, 2.4, { dx: 4, period: 6 }).fill('*', 21, 10)
  .ground(32, 42, 14).fill('!', 33, 13).fill('3', 36, 13).fill('C', 39, 12, 2).fill('C', 37, 10, 2).fill('*', 34, 7).ground(43, 52, 8).tag(37, 5, 'Подержи полки,\nпока напарник лезет')
  .fill('!', 45, 7).pit(53, 65, 15).hook(56, 4).hook(61, 4).fill('*', 58, 1).tag(49, 3, 'Качайся на нитке:\nвлево, вправо, влево')
  .ground(66, 97, 10).fill('!', 68, 9).fill('#', 76, 0, 1, 7).fill('a', 76, 7, 1, 3).fill('#', 82, 0, 1, 7).fill('b', 82, 7, 1, 3)
  .fill('1', 73, 9).fill('1', 78, 9).fill('=', 78, 7, 2).fill('2', 80, 9).fill('2', 84, 9).fill('E', 92, 9).done();

const ropes = () => map(92, 28, { id: 'ropes', theme: 'balcony', title: 'Бельевые верёвки', abyss: true, gust: [2.2, 2.4] })
  .ground(0, 13, 24).fill('S', 3, 23).fill('=', 7, 20, 6).fill('=', 2, 16, 7).fill('!', 4, 15).fill('=', 9, 12, 7)
  .hook(6, 9).fill('=', 2, 7, 4).fill('*', 3, 6)
  .fill('u', 18, 6, 3, 19).tag(12, 8, 'Прыгайте в поток:\nон поднимет').fill('^', 17, 27, 6)
  .fill('#', 22, 9, 8, 3).fill('!', 24, 8).fill('>', 30, 3, 8, 7).fill('*', 34, 4).tag(26, 4.5, 'Дождитесь ветра\nи летите вместе')
  .fill('#', 38, 11, 9, 3).fill('!', 40, 10).tag(43, 5.2, 'Дует? Вцепись\nи держи напарника')
  .fill('=', 47, 11, 6).fill('=', 55, 11, 6).fill('=', 63, 11, 4).fill('<', 47, 6, 20, 5).fill('*', 57, 8)
  .fill('#', 67, 11, 7, 3).fill('!', 69, 10).fill('=', 76, 14, 3).fill('=', 80, 17, 3).fill('#', 84, 20, 8, 8).fill('E', 88, 19).done();

const lights = () => map(104, 20, { id: 'lights', theme: 'balcony', title: 'Над двором', abyss: true })
  .fill('#', 0, 13, 10, 7).fill('S', 3, 12).hook(12, 9, { dx: 9, period: 8 }).tag(6, 7.4, 'Один цепляется,\nвторой едет на нитке').fill('*', 17, 14)
  .fill('#', 25, 13, 6, 3).fill('!', 27, 12).mover(31.6, 13, 3.4, { dx: 5, period: 7 }).mover(41.4, 13, 3.4, { dy: -7, period: 8 }).fill('*', 37, 9)
  .fill('#', 46, 6, 6, 3).fill('!', 48, 5).hook(55, 3).hook(60, 2).hook(65, 3).fill('*', 60, 7)
  .fill('#', 69, 7, 9, 3).fill('!', 71, 6).fill('#', 83, 11, 1, 9).fill('^', 83, 10).hook(80, 4, { dx: 8, period: 9 }).tag(74, 2.2, 'Впереди булавки.\nНижний, прыгай!')
  .fill('#', 92, 9, 12, 11).fill('E', 99, 8).done();

const robots = () => map(106, 18, { id: 'robots', theme: 'room', title: 'Под кроватью' })
  .ground(0, 24, 14).fill('S', 3, 13).robot(8, 20, 14, 190).fill('=', 10, 11, 3).fill('=', 15, 11, 3).fill('*', 16, 7).tag(6, 7.6, 'Робот глотает носки.\nА на крышке можно ехать')
  .ground(25, 33, 10).fill('!', 27, 9).ground(34, 46, 14).fill('^', 34, 13, 13).robot(34, 46, 14, 170, .1).fill('*', 40, 8)
  .ground(47, 72, 11).fill('!', 49, 10).fill('1', 51, 10).fill('A', 54, 9, 2).fill('#', 56, 7, 9, 1).fill('2', 58, 6).fill('b', 56, 8, 1, 3).fill('#', 64, 0, 1, 4).fill('c', 64, 4, 1, 3).fill('3', 61, 10).tag(53, 4.2, 'Открывайте двери\nдруг другу')
  .fill('!', 69, 10).ground(73, 90, 14).robot(73, 81, 14, 230).robot(82, 90, 14, 230, .5).fill('=', 76, 11, 2).hook(82, 8).fill('=', 86, 11, 2).fill('*', 82, 5)
  .ground(91, 105, 11).fill('E', 100, 10).done();

const chase = () => map(150, 18, { id: 'chase', theme: 'room', title: 'Большой пылесос', chase: { from: 7 * T, speed: 200 } })
  .ground(0, 21, 14).fill('S', 5, 13).tag(9, 8, 'Бегите!').fill('#', 13, 13, 2).fill('#', 17, 12, 5, 2).fill('*', 19, 8)
  .pit(22, 24, 15).ground(25, 38, 13).fill('#', 30, 11, 3, 2).fill('!', 36, 12).pit(39, 41, 15).ground(42, 56, 13).fill('w', 47, 12, 2).fill('#', 50, 8, 7, 5).fill('*', 48, 5)
  .fill('=', 59, 9, 3).fill('=', 64, 10, 3).pit(57, 69, 15).ground(70, 84, 12).fill('!', 72, 11).robot(75, 84, 12, 150).fill('=', 76, 9, 3).fill('*', 81, 7)
  .pit(85, 87, 15).ground(88, 102, 12).fill('#', 92, 10, 3, 2).fill('#', 95, 8, 4, 4).fill('!', 101, 11).pit(103, 112, 15).mover(104, 12, 3, { dx: 2, period: 4 }).fill('=', 109, 11, 3)
  .ground(113, 149, 13).fill('w', 119, 12, 2).fill('#', 122, 8, 5, 5).fill('w', 131, 12, 2).fill('#', 134, 8, 16, 5).fill('E', 143, 7).done();

// Кухня: физика начинается. Вертушку ставим на 5,2 ряда выше края: круг проходит над самой землёй
const kitchen = () => map(108, 20, { id: 'kitchen', theme: 'kitchen', title: 'Ночная кухня' })
  .ground(0, 13, 15).fill('S', 3, 14).tag(9, 9, 'Печенье крошится.\nНе стойте, бегите!').pit(14, 25, 17).cookie(14.6, 14).cookie(18.2, 13).cookie(21.8, 12).fill('*', 19, 8)
  .ground(26, 37, 13).fill('!', 28, 12).tag(31.5, 6.2, 'Один схватит вертушку.\nДругой прыгнет следом\nи ведёт вбок: раскрутка!').spin(38.6, 7.8, [58, 11]).pit(38, 54, 17).tag(47, 12.4, 'Дуга загорелась?\nОтпускай, полетите оба!').fill('*', 47, 6)
  .ground(55, 66, 11).fill('!', 57, 10).spin(67.6, 5.8, { hook: [79, 5.8] }).pit(67, 90, 17).spin(79, 5.8, [94, 12]).tag(73.4, 12.2, 'В полёте прижми палец:\nсхватишь следующую').fill('*', 86, 3)
  .ground(91, 107, 12).fill('E', 102, 11).done();

const breakfast = () => map(104, 19, { id: 'breakfast', theme: 'kitchen', title: 'Завтрак' })
  .ground(0, 13, 15).fill('S', 2, 14).crate(7, 15).tag(6, 9, 'Толкайте сахар к стене.\nВдвоём быстрее').ground(14, 23, 10).fill('!', 16, 9).crate(20.5, 10).fill('*', 21, 5).pit(24, 31, 12).tag(27.5, 6.4, 'Сахар не тонет:\nстолкните и плывите')
  .ground(32, 53, 10).fill('!', 33, 9).crate(37, 10).fill('1', 41, 9).fill('#', 45, 0, 1, 7).fill('a', 45, 7, 1, 3).tag(40, 4, 'Пусть дверь\nподержит сахар')
  .toaster(51, 8, [69, 9]).tag(51.4, 3, 'Встаньте на тостер вдвоём').pit(54, 65, 14).fill('*', 60, 3)
  .ground(66, 81, 9).fill('!', 67, 8).saw(79.2, 8).tag(74, 2.6, 'Один на дальний край ложки,\nдругой прыгает на ближний').ground(82, 103, 4).fill('*', 72, 5).fill('E', 96, 3).done();

const milk = () => map(34, 70, { id: 'milk', theme: 'kitchen', title: 'Молоко убежало', up: true, flood: { from: 61 * T, speed: 40 } })
  .fill('#', 0, 0, 2, 70).fill('#', 32, 0, 2, 70).ground(2, 31, 66).fill('S', 6, 65).tag(9, 60.4, 'Молоко убегает!\nНаверх, скорее!').fill('=', 13, 64, 7).fill('=', 18, 61, 9).cookie(16, 58.5, 4).cookie(10.6, 55.9, 4)
  .fill('=', 2, 53, 8).fill('!', 4, 52).hook(12.6, 47.4).fill('*', 24, 54).fill('=', 16, 48, 16).fill('!', 29, 47)
  .spin(16, 42.8, [6, 35]).fill('=', 2, 35, 10).fill('!', 4, 34).fill('*', 10, 39)
  .cookie(13, 32.6, 4).cookie(18.5, 30.2, 4).cookie(23.5, 27.8, 4).fill('=', 20, 25, 12).fill('!', 29, 24)
  .spin(18, 19.8, { hook: [9, 13] }).spin(9, 13, [24, 7]).fill('*', 14, 7).fill('=', 18, 7, 14).fill('E', 28, 6).done();

// Ночник: тяготение слабее, прыжок выше пяти клеток
const lamp = () => map(122, 20, { id: 'lamp', theme: 'dream', title: 'Ночник', abyss: true, g: .6 })
  .fill('#', 0, 14, 11, 6).fill('S', 3, 13).tag(7, 7.4, 'Здесь все лёгкие.\nПрыгайте выше!').fill('#', 17, 11, 6, 3).fill('*', 20, 5).cookie(27, 10).cookie(32, 8).cookie(37, 9.5)
  .fill('#', 42, 11, 10, 4).fill('!', 44, 10).spin(53, 5.8, { hook: [66, 6.4] }).spin(66, 6.4, { hook: [79, 5] }).spin(79, 5, [94, 12]).tag(59.8, 11.6, 'От планеты к планете').fill('*', 73, 2)
  .fill('#', 90, 12, 11, 4).fill('!', 92, 11).fill('u', 103, 2, 3, 18).fill('*', 104, 3).fill('#', 109, 5, 13, 4).fill('E', 117, 4).done();

const cable = () => map(140, 24, { id: 'cable', theme: 'dream', title: 'Канатная дорога', abyss: true, g: .7 })
  .fill('#', 0, 9, 10, 15).fill('S', 3, 8).tag(5.6, 3, 'Хватайся за ручку,\nпоехали вдвоём!').ride(10.4, 4.6, 36, 9, 560).fill('#', 22, 17, 2, 7).fill('^', 22, 16, 2).fill('*', 24, 9)
  .fill('#', 38, 13, 10, 11).fill('!', 40, 12).ride(48.4, 8.4, 74, 11, 640).fill('#', 58, 17, 2, 7).fill('^', 58, 16, 2).fill('#', 66, 18, 2, 6).fill('^', 66, 17, 2).tag(56, 7.2, 'Булавки!\nНижний, смахни вверх').fill('*', 63, 13)
  .fill('#', 76, 15, 10, 9).fill('!', 78, 14).ride(86.4, 10.4, 106, 13, 820, { hook: [117, 9] }).tag(92, 6.6, 'Держитесь крепче:\nв конце трамплин').spin(117, 9, [131, 12]).fill('*', 112, 5)
  .fill('#', 127, 12, 13, 12).fill('E', 135, 11).done();

const stars = () => map(168, 24, { id: 'stars', theme: 'dream', title: 'Звездопад', abyss: true, g: .7 })
  .fill('#', 0, 16, 13, 8).fill('S', 3, 15).toaster(10, 14, { hook: [24, 7] }).tag(6, 9, 'Последний рывок!\nНе останавливайтесь').spin(24, 7, { hook: [38, 9] }).spin(38, 9, [52, 14]).fill('*', 31, 4)
  .fill('#', 49, 14, 8, 10).fill('!', 51, 13).cookie(58.5, 13, 2).cookie(62.5, 11.5, 2).cookie(66.5, 13, 2).cookie(70.5, 11.5, 2).cookie(74.5, 10, 2).fill('*', 68.0, 7)
  .fill('#', 79, 10, 9, 14).fill('!', 81, 9).ride(88.4, 5.4, 108, 9, 860, { hook: [119, 6] }).spin(119, 6, { hook: [132, 7] }).spin(132, 7, [147, 13]).fill('*', 126, 2)
  .fill('#', 143, 13, 25, 11).fill('!', 145, 12).toaster(151, 11, [162, 13]).fill('E', 162, 12).done();

export const LEVELS = [wash, rinse, ropes, lights, robots, chase, kitchen, breakfast, milk, lamp, cable, stars];

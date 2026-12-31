// «Погреб»: полка с закрутками у зимнего окна. Низкое солнце светит сквозь банки, и всё вокруг в цветном свете.
// Одно описание на всех: по нему стоят ящики для игры, рисуется картинка (pogreb-vid.js) и заранее посчитан свет (tools/pogreb-svet.mjs).
// Переставил что-то, что даёт тень или цвет: заново посчитай свет, иначе пятна на полке останутся на старых местах.
// Координаты в клетках игры, z вперёд. Клетка 2 см: трёхлитровая банка 12 высотой, вишня ростом с деда.
import { makeBanka } from './banka.js'; // что делают с мутной банкой у окна: удары по крышке, струя, итог
const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
export const title = 'Погреб', tilt = .17;
export const SUN = unit([.655, .50, .567]); // откуда светит солнце: справа спереди, низко
export const POLE = { x0: -16, x1: 14, z0: -44, z1: 44 }; // полка
export const OKNO = { x: 16, z: 46, sill: 1, top: 34, wall: -17, back: -46 }; // справа и впереди окна, слева и сзади стены
export const ROOF = { x0: -17, x1: 11.5, y0: 16.2, y1: 17.2, z0: -46, z1: 30 }; // верхняя полка: свет входит только между ними
// Щели между досками верхней полки: x середина, w ширина, open: где сверху ничего не стоит
export const CRACKS = [{ x: 3.4, w: .62, open: [[-36, -34.4], [-28.5, -24], [-17.6, -16.2], [-10, -5.2], [1.4, 2.8], [6.6, 12.4], [16.4, 17.6], [21, 26.4]] }, { x: -5.9, w: .5, open: [[-31, -29.4], [-21, -17.5], [-3, 1.6], [13.2, 18.4]] }];
export const crack = (x, z) => CRACKS.some(c => Math.abs(x - c.x) < c.w / 2 && c.open.some(o => z > o[0] && z < o[1]));
// Боковина ящика в тёмном углу. holes: выпавшие сучки [y, z, радиус], в них тонкие лучи
export const SCREEN = { x0: 6.9, x1: 7.4, y0: 0, y1: 16.2, z0: -46, z1: -30.4, holes: [[9.4, -31.7, .44], [11.9, -33.2, .32], [3.9, -31.4, .30], [12.9, -31.2, .42], [4.6, -36.9, .26], [5.05, -33, .75]] }; // последний бьёт точно в стопку
// Кружево по краю верхней полки. Где нитка, а где дырка, решает одна функция: и для картинки, и для света
export const LACE = { x: 11.6, y0: 13.0, y1: 16.2, z0: -30, z1: 30 };
export function lace(z, y) { // 1 нитка, 0 дырка. Нарисовано оно в tools/pogreb-risunki.js по тем же размерам
  const u = ((z / 3.1) % 1 + 1) % 1 - .5, v = LACE.y1 - y, edge = 2.35 + .62 * Math.cos(u * 6.2832), r = Math.hypot(u * 3.1, v - 1.45), a = Math.atan2(v - 1.45, u * 3.1); if (v > edge) return 0; if (v > edge - .24 || v < .42) return 1;
  if (r < 1.02) { if (r > .82 || r < .2) return 1; const b = ((a / 6.2832 * 8) % 1 + 1) % 1 - .5, e = Math.hypot((r - .51) / .27, r * b * .7854 / .15); return Math.abs(e - 1) < .28 ? 1 : 0; } // цветок: ободок и восемь лепестков
  const g = Math.abs((((z + y) / .62) % 1 + 1) % 1 - .5), h = Math.abs((((z - y) / .62) % 1 + 1) % 1 - .5); return g > .42 || h > .42 ? 1 : 0; // сетка
}
// Шум: одна и та же картинка 128×128 и в шейдерах, и в расчёте света
export const GRAIN = (() => { let seed = 77; const d = new Uint8Array(128 * 128); for (let i = 0; i < d.length; i++) d[i] = (seed = seed * 16807 % 2147483647) / 2147483647 * 255; return d; })();
export function noise(u, v) { u = u * 128 - .5; v = v * 128 - .5; const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, at = (x, y) => GRAIN[(y & 127) * 128 + (x & 127)] / 255; return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; }
// Изморозь на стекле: a вдоль окна, y вверх. 0 чисто, 1 бело. То же самое написано на GLSL в pogreb-svet.js
export function frost(a, y) { const u = ((a - 1.1) % 17 + 17) % 17, low = 1 - Math.min(1, Math.max(0, (y - 1) / 13)), e = Math.min(u, 15.9 - u, y - OKNO.sill), n = noise(a * .021, y * .021) * .6 + noise((a + y) * .083, (y - a) * .083) * .4, k = Math.min(1, Math.max(0, (e - 9 * (n - .30) * (.55 + low) - 1.2) / -1.6)); return k * k * (3 - 2 * k); }
export const GEM = { x: 4.6, y: 9.0, z: 14.8, r: .95 }; // хрустальная подвеска на нитке
// Гранёная стопка с наливкой в тёмном углу: деды меньше неё. Внутрь можно запрыгнуть, floor: на чём там стоят. wet: радиус наливки, base: толстое дно
export const SHOT = { x: 2.3, z: -37.2, r: 1.12, h: 3, level: 2.55, floor: 2.3, wet: .9, base: .45, facets: 12, turn: .2 };

// Чем залито. sig: сколько света съедает клетка сиропа по красному, зелёному и синему. mist: мутность. fruit: что плавает (pogreb-yagody.js)
export const JUICE = {
  cherry: { sig: [.022, .40, .44], mist: .035, fruit: 'cherry', flesh: [.50, .02, .03] },
  honey: { sig: [.008, .125, .62], mist: .05, fruit: null, flesh: [.8, .5, .1] },
  apricot: { sig: [.008, .150, .56], mist: .035, fruit: 'apricot', flesh: [.95, .42, .06], skin: 5 },
  cucumber: { sig: [.105, .030, .30], mist: .025, fruit: 'cucumber', flesh: [.18, .30, .045], skin: 2 },
  berry: { sig: [.36, .034, .125], mist: .03, fruit: 'plum', flesh: [.22, .42, .12], skin: 3 },
  plum: { sig: [.085, .46, .115], mist: .035, fruit: 'plum', flesh: [.20, .04, .20], skin: 5 },
  raspberry: { sig: [.018, .42, .33], mist: .06, fruit: 'cherry', flesh: [.7, .05, .10], skin: 4 },
  nalivka: { sig: [.03, 1.15, .72], mist: .24, fruit: null, flesh: [1, .1, .2] },
  rassol: { sig: [.062, .032, .200], mist: .072, fruit: 'cucumber', flesh: [.24, .30, .06], skin: 6 }, // забытые огурцы: рассол помутнел, в нём пузырьки (pogreb-rassol.js)
  empty: { sig: [0, 0, 0], mist: 0, fruit: null, flesh: [1, 1, 1] }
};
// Банки: радиус, высота с крышкой, докуда налито, радиус крышки, где начинаются плечи
export const SIZE = { 3: { r: 3.85, h: 12, level: 9.4, lid: 2.25, neck: 11.1, arm: 9 }, 1: { r: 2.5, h: 8.3, level: 6.5, lid: 2.2, neck: 7.4, arm: 6.2 }, .5: { r: 2.2, h: 6, level: 4.6, lid: 2.1, neck: 5.2, arm: 4.5 }, .2: { r: 1.65, h: 3.9, level: 2.9, lid: 1.5, neck: 3.2, arm: 2.8 } };

// Забытая банка у окна, конец дороги: крышку вздуло. Над ней форточка, правая верхняя створка. Всё, что с ними происходит, решает banka.js, а рисует pogreb-rassol.js; договариваются через brew (его отдаёт make)
export const BREW = { x: 7.6, z: 34.8 }, VENT = { x0: 1.1, x1: 15.15, y0: 21.55, y1: 33.6, z: OKNO.z };
// Насколько крышка выше своего края на расстоянии d от середины. press: 0 вздута, 1 продавлена, до -0.4 выгнута сильнее обычного
export const bulge = (d, press = 0) => (.46 - .6 * press) * Math.max(0, 1 - (d / 1.98) ** 2) ** 1.25;

// Как стекло сужается от боков к горлу: [радиус, высота]. По этой линии и стекло (pogreb-banki.js), и твёрдые ступени: дед стоит на плече банки, а не внутри неё
export function shoulders({ r, lid, arm, neck }) { const n = lid * .93; return [[r, arm - .3], [r * .985, arm + .1], [r * .9, arm + (neck - arm) * .38], [n + (r * .9 - n) * .38, arm + (neck - arm) * .72], [n, neck]]; }
const width = (line, y) => { const i = Math.max(1, line.findIndex(p => p[1] >= y)), a = line[i - 1], b = line[i]; return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); };

export function make(X, Z) {
  const solids = [], models = [], room = { x0: X + POLE.x0 + .3, x1: X + POLE.x1 - .2, z0: Z + POLE.z0 + .5, z1: Z + POLE.z1 - .5 };
  const box = (x, z, w, d, y, h, color, a = 0, more = {}) => { const s = { x0: X + x - w / 2, x1: X + x + w / 2, z0: Z + z - d / 2, z1: Z + z + d / 2, y0: y, y1: y + h, hidden: true, color, ...more }; if (a) s.turn = { a: -a }; solids.push(s); };
  const round = (x, z, r, h, color, y = 0, n = r > 2.4 ? 5 : 3) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI / 2; box(x, z, r * 2.04 * Math.cos(a), r * 2.04 * Math.sin(a), y, h, color); } }; // круглое: ящики крест-накрест, углы лежат на окружности
  const jar = (juice, litres, x, z, y = 0, more = {}) => { const s = SIZE[litres], q = JUICE[juice]; models.push({ type: 'jar', juice, litres, x, z, y, wave: ((x * 7 + z) % 5 + 5) % 5, ...s, top: q.fruit ? s.level * (litres === 3 ? .2 : .36) : 0, ...more }); round(x, z, s.r, s.arm, '#c33', y); const line = shoulders(s), n = Math.max(2, Math.round((s.neck - s.arm) / .5)), up = (s.neck - s.arm) / n; for (let i = 0; i < n; i++) round(x, z, width(line, s.arm + up * (i + .5)), up, '#ddd', y + s.arm + up * i); if (!more.brew) round(x, z, s.lid, s.h - s.neck, '#ddd', y + s.neck); }; // у вздутой крышки твёрдое кладёт banka.js: она ходит вверх и вниз
  // Круглое и матовое: чеснок, лук, картошка, клубок. Стоять можно, пока верх не покатый: низ шире, верх уже
  const TIERS = { sack: [[0, .56, 1.05], [.56, .72, .8], [.72, 1.06, .55]], garlic: [[0, .5, 1.02], [.5, .66, .78], [.66, 1.06, .36]], onion: [[0, .52, 1], [.52, .72, .72], [.72, 1.16, .26]], potato: [[0, .76, 1.06], [.76, .9, .86], [.9, 1, .58]], twine: [[0, .74, 1.03], [.74, .9, .84], [.9, 1, .6]], toy: [[0, .72, 1], [.72, .9, .86], [.9, 1, .58]] }; // ступени по нарисованному (доля высоты от и до, радиус): меньше, и вещь закроет деда, а камера об этом не узнает
  const ball = (type, x, z, r, h, color, a = 0, more = {}) => { models.push({ type, x, z, y: 0, r, h, color, a, ...more }); for (const [y0, y1, k] of TIERS[type]) round(x, z, r * k, h * (y1 - y0), color, h * y0, r > 2.4 ? 5 : 4); };
  const brick = (type, x, z, w, d, h, color, a = 0, y = 0, more = {}) => { models.push({ type, x, z, y, w, d, h, color, a, ...more }); box(x, z, w, d, y, h, color, a); };
  box((POLE.x0 + POLE.x1) / 2, 0, POLE.x1 - POLE.x0 + 4, POLE.z1 - POLE.z0 + 6, -1, 1, '#d9cdb8');
  for (const [x, z, w, d] of [[OKNO.x + .2, 0, 2, 100], [OKNO.wall - .6, 0, 2, 100], [0, OKNO.z + .6, 40, 2], [0, OKNO.back - .6, 40, 2]]) box(x, z, w, d, -4, 44, '#c9bfae'); // стены комнаты для камеры
  box((ROOF.x0 + ROOF.x1) / 2, (ROOF.z0 + ROOF.z1) / 2, ROOF.x1 - ROOF.x0, ROOF.z1 - ROOF.z0, ROOF.y0, ROOF.y1 - ROOF.y0, '#8a6a48');
  box(LACE.x, (LACE.z0 + LACE.z1) / 2, .1, LACE.z1 - LACE.z0, 13.4, LACE.y1 - 13.4, '#efe6d4'); // кружево: камера не прячется за него
  box((SCREEN.x0 + SCREEN.x1) / 2, (SCREEN.z0 + SCREEN.z1) / 2, SCREEN.x1 - SCREEN.x0, SCREEN.z1 - SCREEN.z0, 0, SCREEN.y1, '#8a6a48'); box(SCREEN.x0 - .4, SCREEN.z1 - .55, 1, 1, 0, SCREEN.y1, '#8a6a48');
  box(0, OKNO.z - 1.3, 36, 2.8, 0, 1.25, '#f2f4fa'); // сугроб и подоконник

  // Правый ряд: через него светит солнце. От янтаря к вишне, к зелени и к сливе
  jar('honey', 3, 9.4, -25.6); jar('cherry', 3, 9.9, -15.2); jar('apricot', 3, 9.2, -5); jar('cucumber', 3, 9.5, 5.3); jar('berry', 3, 9.8, 15.6); jar('plum', 3, 9.3, 26);
  jar('raspberry', .5, 5.2, -20.6);
  // Лесенка наверх, на крышки: коробок, маленькая, половинка, литровая, на ней ещё коробок. Банки пустые: сквозь них проходит зелёный свет огурцов
  brick('matchbox', .2, -8.2, 2.7, 1.9, .78, '#c9a24a', .35); jar('empty', .2, 2.9, -6.7); jar('empty', .5, 2.8, -2.5); jar('empty', 1, 3.7, 2.3); brick('matchbox', 4.1, 2.8, 2.7, 1.9, .78, '#b8463a', -.5, SIZE[1].h);
  // Мостики между крышками: школьная линейка и дощечка от ящика. Дощечка торчит навстречу: до неё хватает одного прыжка, для двойного над крышками низко
  brick('ruler', 9.35, .15, 11.4, 1.7, .16, '#d9bd86', Math.PI / 2 - .03, SIZE[3].h); brick('slat', 9.46, 20.8, 17.4, 1.9, .24, '#a98558', Math.PI / 2 + .05, SIZE[3].h + .05); // дальний конец висит за сливой: с него один прыжок до банки у окна
  jar('rassol', 3, BREW.x, BREW.z, 0, { brew: true, top: 5.4 });
  { const { x, z, r, h, floor } = SHOT; models.push({ type: 'jar', shot: true, juice: 'nalivka', litres: 0, y: 0, wave: 0, lid: 0, neck: h, arm: h - .6, top: 0, ...SHOT }); round(x, z, r * .86, floor, '#c33'); for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; box(x + Math.cos(a) * (r - .08), z + Math.sin(a) * (r - .08), .16, .93, 0, h, '#ddd', a, { rim: true }); } }
  // Левый: матовые вещи, на которых видно цвет, и банки в тени
  ball('sack', -11, -36.4, 4.3, 7, '#b59a74'); ball('potato', -5.8, -33.1, 1.6, 2.3, '#b08a5a', .4); ball('potato', -8.4, -30.4, 1.8, 2.5, '#a57f52', 1.9);
  ball('garlic', -7.4, -23.6, 1.75, 2.7, '#efe4d2'); ball('garlic', -10.3, -21.7, 1.6, 2.5, '#eadfce', 1); ball('garlic', -8.2, -19.6, 1.35, 2.1, '#f1e7d6', 2);
  jar('cucumber', 1, -12, -14.6); jar('raspberry', .5, -8.3, -11.4); ball('twine', -9.6, -6.6, 2.5, 4.6, '#c8a36a'); ball('onion', -10, 5.6, 1.9, 3, '#c98436', .5); ball('onion', -7.4, 8.1, 1.6, 2.6, '#b9722e', 1.4); ball('onion', -11.7, 8.9, 1.8, 2.9, '#c27a34', 2.2);
  models.push({ type: 'lids', x: -8.6, z: -.2, y: 0, r: 2.15, h: 2.1, n: 4, color: '#d8b45a' }); round(-8.6, -.2, 2.2, 2.2, '#d8b45a');
  jar('cherry', 1, -11.6, 15); jar('apricot', .5, -8.0, 18.2); models.push({ type: 'candle', x: -7.3, z: 23.4, y: 0, r: 1.05, h: 3.6, color: '#efe2c4' }); round(-7.3, 23.4, 1, 3.4, '#efe2c4'); ball('garlic', -10.4, 24.6, 1.7, 2.6, '#efe4d2', 1.5); ball('potato', -12, 29.6, 2, 2.7, '#a57f52', .8);
  // У окна забытые ёлочные шары: видно издалека, к ним и ведёт свет
  ball('toy', -8.6, 38.2, 2.7, 5.4, '#c4161c', .5); ball('toy', 11.5, 41.2, 1.9, 3.8, '#d99a1e', 2.2); /* в самом углу: за ним не встать, и камера деда не теряет */
  // На дороге: ложка, перчик, лаврушка
  brick('spoon', -1.2, -28.6, 10.4, .62, .35, '#b98a56', .13); brick('chilli', -6.4, 12.3, 4.4, .8, .74, '#b3201c', -.42); brick('chilli', -5, -8.9, 3.8, .7, .66, '#a81c1a', 1.1);
  for (const [x, z, a, l] of [[-1.2, -17.5, .5, 3], [-4.2, 3.4, 2.1, 2.7], [.4, 18.2, 1.2, 3.1], [-3.2, 27.5, .2, 2.8], [-3.6, -31, 1.7, 2.6]]) models.push({ type: 'leaf', x, z, y: 0, a, l, color: '#8d9862' });
  // Дорога для камеры: x, z, высота
  const road = [[-2.4, -40, 0], [-2.2, -30, 0], [-1.6, -21, 0], [-2, -12, 0], [-3.4, -3, 0], [-3.4, 4, 0], [-1.8, 12, 0], [-1.6, 21, 0], [-1, 30, 0], [0, 41, 0]].map(([x, z, y]) => [X + x, Z + z, y]);
  // brew: что сейчас с банкой у окна. Поля пишет banka.js, pogreb-rassol.js читает каждый кадр. at: крышка, vent: форточка, high(d): на какой высоте крышка в d от середины
  const s3 = SIZE[3], brew = { at: { x: X + BREW.x, z: Z + BREW.z, y: s3.h, r: s3.lid }, neck: s3.neck, vent: { ...VENT, x0: X + VENT.x0, x1: X + VENT.x1, z: Z + VENT.z }, high: d => s3.h + bulge(d, brew.press), press: 0, boil: 0, hit: null, lid: null, jet: 0, top: 0, open: 0, white: 0 };
  const banka = makeBanka({ X, Z, solids, room, brew });
  return { X, Z, room, solids, signs: [], models, brew, mechs: [banka], lessons: banka.lessons, roads: [road], start: [[X - 2.3, 0, Z - 39.7], [X - .4, 0, Z - 39.2]] };
}
// Из чего вещь состоит для света: шары, цилиндры, бруски. Банки считаются отдельно, они прозрачные
export function lumps(m) {
  const { type, x, z, y, r, h, a = 0 } = m, o = { x, z, color: m.color };
  if (type === 'garlic' || type === 'onion') return [{ ...o, s: 'ball', r, y: y + h * .38, ry: h * .38 }, { ...o, s: 'ball', r: r * .4, y: y + h * .78, ry: h * .24 }];
  if (type === 'potato' || type === 'twine') return [{ ...o, s: 'ball', r, y: y + h / 2, ry: h / 2 }]; if (type === 'sack') return [{ ...o, s: 'ball', r, y: y + h * .42, ry: h * .46 }, { ...o, s: 'ball', r: r * .45, y: y + h * .88, ry: h * .2 }];
  if (type === 'toy') return [{ ...o, s: 'ball', r, y: y + r, ry: r, mirror: true }];
  if (type === 'lids' || type === 'candle') return [{ ...o, s: 'cyl', r, y0: y, y1: y + h }];
  if (type === 'matchbox' || type === 'chilli' || type === 'ruler' || type === 'slat') return [{ ...o, s: 'box', w: m.w, d: m.d, y0: y, y1: y + h, a }]; if (type === 'spoon') return [{ ...o, s: 'box', w: m.w, d: m.d, y0: y, y1: y + h, a }, { ...o, s: 'ball', x: x + Math.cos(a) * m.w * .5, z: z + Math.sin(a) * m.w * .5, r: 1.5, y: .45, ry: .45 }];
  return [];
}

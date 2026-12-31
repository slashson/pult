// Уголок «Двор» на тестовой площадке: всё, что само отзывается на бег, удар вниз, чих и зуб. Здесь только где что стоит, живёт оно в zhivoe.js, рисует его zhivoe-vid.js.
// Одна вещь это одна запись в soft: { kind: 'laundry' | 'beads' | 'garland' | 'litter', … }, её можно поставить и в зал. Верёвки ничего не держат, поэтому столбы и балки идут обычными solids.
import { makeLamp } from './zhivoe.js';

export function makeDvor() {
  const zone = 'dvor', solids = [], signs = [], list = [], plates = [], hooks = [], moving = [], soft = [];
  const box = (x, z, w, d, y1, y0 = 0, more = {}) => solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1, color: '#8a6a48', grid: true, bed: true, ...more }); // bed: столбики и балки тонкие, камера смотрит мимо них
  signs.push({ text: '● Двор', hot: true, x: -12.9, y: 6.9, z: -36 });

  // Бельё в два ряда. Верёвка натянута между столбами с перекладиной
  const LINE = 3.35, post = (x, z) => { box(x, z, .2, .2, LINE + .22); box(x, z, .2, 1.1, LINE + .12, LINE - .06); };
  for (const x of [-19.2, -12.9, -6.6]) post(x, -43.6); for (const x of [-17.6, -11.2]) post(x, -39.4);
  soft.push({ kind: 'laundry', from: [-19.2, -43.6], to: [-12.9, -43.6], y: LINE, items: [{ look: 'polosa', s: .4, w: 3.2, h: 2.85 }, { look: 'telnyashka', s: 4, w: 1.86, h: 1.72, cut: 'tshirt', pins: [.14, .5, .86] }] });
  soft.push({ kind: 'laundry', from: [-12.9, -43.6], to: [-6.6, -43.6], y: LINE, items: [{ look: 'polotence', s: .35, w: 1.06, h: 1.86, pins: [0, .5, 1] }, { look: 'romb', s: 1.8, w: 3.2, h: 2.85, hole: [6, 9, 7] }] });
  soft.push({ kind: 'laundry', from: [-17.6, -39.4], to: [-11.2, -39.4], y: LINE, items: [{ look: 'cvety', s: .5, w: 3.2, h: 2.85 }, { look: 'trusy', s: 4.3, w: 1.6, h: 1.34, cut: 'trousers', pins: [.06, .5, .94] }] });

  // Лужа перед пододеяльником: с него и накапало. Прямо из неё прыгают в вырез
  soft.push({ kind: 'puddle', at: [-9.5, -45.5], blobs: [[0, 0, 1.35], [.95, .65, .95], [-.95, -.5, .95], [.15, 1.45, .8], [-.6, .8, .8]], drip: [[-9.35, .5, -43.62], [-11.95, 1.5, -43.6]] });

  // Рядом то же бельё под размер дедов: они ростом с рюмку, поэтому полотенце толстое, как матрас, а прищепка ростом с деда. Считается редкими точками (zhivoe-tolsto.js)
  const HIGH = 7.2, [L, R, G] = [-5.2, 4.3, -46.2]; signs.push({ text: '● Большая стирка', hot: true, x: -.4, y: 9.6, z: G }); for (const x of [L, R]) { box(x, G, .5, .5, HIGH + .5); box(x, G, .5, 1.7, HIGH + .2, HIGH - .2); }
  soft.push({ kind: 'giant', from: [L, G], to: [R, G], y: HIGH, sag: .3, items: [{ look: 'vafli', s: .5, w: 5.2, h: 6.2, nx: 10, ny: 12, thick: .11, pins: [0, .3, .7, 1], slack: .84, waves: 1.5, stiff: .02, give: .03 }, { look: 'nosok', shape: 'nosok', s: 5.5, w: 1.65, h: 5.6, nx: 4, ny: 14, thick: .3, pins: [0, 1], stiff: .35, wales: 10, rows: 48 }] });
  // С мокрого носка капает: капли для дедов тугие шары по колено
  soft.push({ kind: 'drops', at: [2.9, -46.2], pool: .9, from: 'nosok' });
  // Перо вдвое длиннее деда лежит перед стиркой. Подошли впервые: оно как раз опускается сверху
  soft.push({ kind: 'quill', at: [-3.2, -51.2], long: 2.9, wide: .84, field: [-9.5, 5.2, -56.5, -43.6] });
  soft.push({ kind: 'paper', at: [0, -34], turn: .4, w: 7.4, h: 5.1, open: 1.2, field: [-6, 14, -39, -26.8] });

  // Мыльный угол: лужица с пеной, в ней кольцо для пузырей, рядом скользкий кусок мыла (zhivoe-mylo.js)
  const [SX, SZ] = [11, -48.4]; signs.push({ text: '● Мыльные пузыри', hot: true, x: SX, y: 3.6, z: SZ });
  soft.push({ kind: 'soap', at: [SX, SZ], blobs: [[0, 0, 1.5], [1.2, .5, 1.1], [-1.25, -.35, 1.1], [.3, -1.1, .9], [-.4, 1.05, .85]], heaps: [[-.9, .1, 1, .5], [.9, -.8, .5, .26], [1.5, .9, .45, .22], [-.3, 1.2, .5, .24]], ring: { at: [-.9, .1], y: .86, r: .7, turn: .25 } });
  list.push({ zone: 'mylo', look: 'mylo', own: true, shape: 'box', size: [2.4, .86, 1.5], at: [SX + 2.4, .43, SZ - .5], turn: -.35, mass: 30, rub: .07, bounce: .05, grab: true, air: .1, spin: .5 });

  // Беседка: четыре столба, балки сверху, посередине на двух балках лампа. На её кольце можно повиснуть зубом
  const [X, Z] = [-12.9, -33], TOP = 5.5, W = 3.2, D = 2.4; for (const x of [X - W, X + W]) for (const z of [Z - D, Z + D]) box(x, z, .26, .26, TOP);
  for (const z of [Z - D, Z + D]) box(X, z, W * 2 + 1.2, .2, TOP + .22, TOP); for (const x of [X - W, X - .42, X + .42, X + W]) box(x, Z, .2, D * 2 + 1, TOP + .42, TOP + .22);
  const lamp = makeLamp({ x: X, y: TOP + .3, z: Z, long: 1.75 }); moving.push(lamp); hooks.push(lamp.hook);
  // Вход со стороны белья: занавеска из бусин
  for (const x of [X - 1.55, X + 1.55]) box(x, Z - D, .16, .16, 3.1); box(X, Z - D, 3.5, .2, 3.28, 3.1); soft.push({ kind: 'beads', from: [X - 1.42, Z - D], to: [X + 1.42, Z - D], y: 3.08, bottom: .24, gap: .158 });
  // Гирлянда: от бельевых столбов к беседке и вдоль неё
  soft.push({ kind: 'garland', at: [[-17.6, LINE + .25, -39.4], [X - W, TOP - .1, Z - D - .16], [X, TOP + .05, Z - D - .16], [X + W, TOP - .1, Z - D - .16], [-11.2, LINE + .25, -39.4]] });
  // Газеты, бумажки и конфетти после праздника
  soft.push({ kind: 'litter', x0: -17.2, x1: -8.8, z0: -38.4, z1: -31.2, news: 9, papers: 16, confetti: 90 });
  // Подушки: мягкие, на них подпрыгиваешь, а от удара вниз летит пух
  const pillow = (x, z, turn, y = 0, more = {}) => list.push({ zone, look: 'pillow', own: true, shape: 'box', size: [1.5, .5, 1.1], at: [x, y + .25, z], turn, mass: 4, rub: .9, bounce: 0, grab: true, spring: 9.5, air: .6, spin: 1.2, ...more });
  pillow(-7.2, -35.4, .3); pillow(-7.1, -35.3, -.35, .51); pillow(-18.6, -35.2, -.5);
  // Ящик вместо стола, на нём стаканы: компот, чай, сок и банка рассола. Толкни, чихни, ударь рядом
  box(-18, -32, 1.2, 2.1, .75, 0, { mat: 'wood', color: '#a8763e', bed: false }); const glass = (x, z, r, h, color, level, more) => list.push({ zone, look: 'glass', shape: 'can', glass: true, open: true, at: [x, .75 + h / 2, z], turn: 0, r, h, mass: 3, rub: .5, bounce: .1, stand: false, grab: true, liquid: { color, level }, ...more });
  glass(-18.2, -32.62, .2, .44, '#a3142a', .8); glass(-17.72, -32.12, .2, .44, '#c4701c', .78); glass(-18.22, -31.72, .21, .5, '#ff9d1e', .76); glass(-17.85, -31.3, .29, .6, '#b3bf4e', .8, { mass: 5 });
  plates.push({ zone, x: -5.6, z: -32, r: 1.1 }); signs.push({ text: 'Двор заново', x: -5.6, y: .5, z: -32, near: 9 });
  return { solids, signs, list, plates, hooks, moving, soft };
}

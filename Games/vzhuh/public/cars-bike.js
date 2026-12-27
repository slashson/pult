// Почтовый электровелосипед BW Post: единственная двухколёсная машина. Формат модели описан в cars.js.
// Ящики, рама и вилка настоящие, а вот два аккумулятора с соплами под багажником уже наши: оттуда бьёт огонь.
import { PI, WHEEL_AT, PEDAL, ball, tube, box, donut, hose, hull, put, join, mix } from './drivers.js';
import { group, box as crate, flat as sticker, bake, words } from './heroes-kit.js';

const BLUE = '#1c49e6', DEEP = '#1434b4', BLACK = '#1b1a24', DARK = '#2c2b38', STEEL = '#aeb7cc', CHROME = '#d5dcea', PIPE = [.33, .5, 1.16];
const p = (g, o) => put(g, { look: 0, ...o }), both = make => [-1, 1].map(make), coat = (k = 1) => ({ coat: k });
const AXLES = [[0, -.74, .33], [0, .75, .36]];                      // вправо, назад, радиус
const TILT = 1.1, FORK = .62;                                       // наклон рулевой оси; вилка и передний ящик поворачивают слабее рук, ровно как колесо в kart.js

words({ bwBold: [818, 184, 130, 100], bwPost: [818, 288, 204, 100] }, {
  bwBold(c, w, h) { c.fillStyle = '#fff'; c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.font = 'italic 1000 80px Arial'; c.fillText('BW', w - 3, h * .8, w - 8); },
  bwPost(c, w, h) { c.fillStyle = c.strokeStyle = '#fff'; c.textBaseline = 'alphabetic'; c.font = 'italic 500 78px Arial'; c.fillText('POST', 2, h * .8, 160); c.lineWidth = 5; c.beginPath(); c.arc(181, 26, 16, 0, PI * 2); c.moveTo(172, 26); c.lineTo(190, 26); c.moveTo(181, 17); c.lineTo(181, 35); c.stroke(); },
});
// Логотип из двух клеток листа. turn: поворот вокруг вертикали, 0 смотрит назад
function logo(root, x, y, z, w, turn) {
  const g = group(root, x, y, z), h = w * 100 / 334; g.rotation.y = turn;
  sticker(g, 'bwBold', w * (65 / 334 - .5), 0, 0, w * 130 / 334, h); sticker(g, 'bwPost', w * (232 / 334 - .5), 0, 0, w * 204 / 334, h);
}
// Ящик: лоток на чёрной раме, сверху тент со швом цвета игрока
function trunk(root, z, w, d, low, high) {
  const mid = mix(low, high, .38);
  crate(root, DEEP, 0, (low + mid) / 2, z, w - .08, mid - low + .04, d - .06, .03); crate(root, BLUE, 0, (mid + high) / 2, z, w, high - mid, d, .045); crate(root, coat(), 0, mid + .012, z, w + .022, .034, d + .022, .016);
  crate(root, '#3a66ff', 0, high - .004, z, w - .14, .02, d - .14, .01);
}
const rail = (z, w, d, y) => { const a = w / 2, b = d / 2; return p(hose([[0, y, z + b], [a * .8, y, z + b], [a, y, z + b * .8], [a, y, z - b * .8], [a * .8, y, z - b], [-a * .8, y, z - b], [-a, y, z - b * .8], [-a, y, z + b * .8], [-a * .8, y, z + b], [0, y, z + b]], .02, 48, 6), { paint: BLACK }); };
const rod = (a, b, r, paint, o) => p(hose([a, a.map((v, i) => mix(v, b[i], .5)), b], r, 2, 7), { paint, ...o });
const fender = ([, z, r], from, arc, o) => p(donut(r + .035, .03, 22, 6, arc).rotateY(PI / 2).rotateX(from), { at: [0, r, z], size: [2.1, 1, 1], ...o, paint: coat(.95) }); // дуга начинается спереди и идёт через верх назад
const steered = list => { for (const g of list) { const { rig } = g.attributes; for (let i = 0; i < rig.count; i++) rig.setZ(i, FORK); } return list; };

// Колесо: ось x, радиус 1. Тонкое, со спицами насквозь и тормозным диском
function wheel() {
  const spokes = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * PI * 2; return p(box(.03, .74, .035), { at: [(i % 2 - .5) * .08, Math.cos(a) * .4, Math.sin(a) * .4], turn: [a, 0, 0], paint: CHROME }); });
  return join([p(donut(.86, .14, 30, 8), { turn: [0, PI / 2, 0], paint: '#25232f' }), Array.from({ length: 16 }, (_, i) => { const a = i / 16 * PI * 2; return p(box(.17, .05, .1), { at: [0, Math.cos(a) * .985, Math.sin(a) * .985], turn: [a, 0, 0], paint: '#3b394a' }); }),
    p(donut(.72, .05, 28, 6), { turn: [0, PI / 2, 0], paint: '#e9edf6' }), spokes, p(tube(.13, .34, 12), { turn: [0, 0, PI / 2], paint: DARK }), p(tube(.3, .02, 18), { at: [-.13, 0, 0], turn: [0, 0, PI / 2], paint: STEEL })]);
}

/* ---------- ноги гонщика ---------- */
// В кузове ног не видно, а на раме без них никак. Штанина и ботинок по гонщику
const LEGS = { pasha: ['#2b2a3c', '#f2f2f6'], yulia: ['#7a1d3c', '#ffc93c'], voviko: ['#3d5f96', '#23222e'], dimos: ['#f1f1f8', '#ff87ac'], yanchik: ['#fbf8f2', '#e3d3b6'], nastya: ['#33252b', '#17151c'], albina: ['#e6ebf2', '#3fb4ef'], ira: ['#2a2934', '#15141a'], pelmen: ['#f6dfb8', '#ffedcf'], cactus: ['#3fae55', '#d9683c'], toaster: ['#7f8cab', '#ff5a4a'], frog: ['#7ccb35', '#a6e35a'], samovar: ['#c17d18', '#ffd66b'], penguin: ['#2f3f6b', '#ff9d2e'], melon: ['#2f8f4a', '#a9dd6b'], sock: ['#ef5b50', '#2fa7a0'] };
// Стопа нарисована на оси педалей, а на круг её сдвигает шейдер: полностью в ступне и всё слабее к бедру. Код в rig.x: −1−вес для левой ноги, −3−вес для правой
function legs(id) {
  const [cloth, shoe] = LEGS[id] ?? LEGS.voviko, { y, z } = PEDAL;
  return both(s => {
    const code = s < 0 ? -1 : -3, x = s * .19, mark = (g, weight) => { const { rig } = g.attributes; for (let i = 0; i < rig.count; i++) rig.setX(i, code - weight(i)); return g; }, one = () => 1;
    const shin = hose([[s * .13, .54, .14], [s * .25, .6, -.1], [s * .28, .58, -.27], [s * .24, .47, -.25], [x, y + .08, z + .03]], .085, 16, 9), uv = shin.attributes.uv;
    return [mark(p(shin, { paint: cloth }), i => Math.min(1, uv.getX(i) * 1.12) ** 1.4),
      mark(p(hull([[x, y + .055, z + .07], [x, y + .045, z - .1]], .062, { mirror: false, detail: 2 }), { paint: shoe }), one), mark(p(box(.11, .03, .2), { at: [x, y - .015, z - .01], paint: BLACK }), one)];
  });
}

/* ---------- велосипед ---------- */
function bwpost() {
  const [[, fz, fr], [, bz, br]] = AXLES, { y: py, z: pz, r: pr } = PEDAL, axis = t => [0, WHEEL_AT[1] - Math.sin(TILT) * t, WHEEL_AT[2] - Math.cos(TILT) * t], head = axis(.06);
  const back = group(null), front = group(null);
  trunk(back, .79, .94, .62, .77, 1.08); for (const s of [-1, 1]) logo(back, s * .474, .975, .79, .5, s * PI / 2); logo(back, 0, .976, 1.105, .68, 0);
  trunk(front, -.94, .8, .5, .72, .97); for (const s of [-1, 1]) logo(front, s * .404, .885, -.94, .4, s * PI / 2); logo(front, 0, .885, -1.194, .46, PI);
  const rear = bake(back, { look: 0 }), nose = bake(front, { look: 0 }), swing = { steer: FORK }; steered(nose.parts); steered(nose.decals);
  // Шатуны с передней звездой: поворачиваются целиком, код −5
  const crank = [p(tube(.1, .03, 18), { at: [.1, py, pz], turn: [0, 0, PI / 2], paint: STEEL }), both(s => [rod([s * .12, py, pz], [s * .13, py - s * pr, pz], .02, CHROME), rod([s * .11, py - s * pr, pz], [s * .22, py - s * pr, pz], .016, STEEL)])].flat(3);
  for (const g of crank) { const { rig } = g.attributes; for (let i = 0; i < rig.count; i++) rig.setX(i, -5); }
  return { axles: AXLES, legs, decals: [...rear.decals, ...nose.decals], wheel: wheel(), plate: { back: { at: [0, .6, 1.15], tilt: 0, size: [.4, .3] }, nose: null },
    // Велосипедный руль вместо автомобильного, крутится вокруг рулевой колонки
    helm: { tilt: TILT, parts: [p(hose([[-.4, .765, -.32], [-.3, .775, -.38], [-.16, .77, -.44], [0, .775, -.47], [.16, .77, -.44], [.3, .775, -.38], [.4, .765, -.32]], .024, 24, 7), { steer: 1, paint: BLACK }), both(s => p(hose([[s * .4, .764, -.32], [s * .35, .772, -.35], [s * .3, .775, -.38]], .036, 5, 8), { steer: 1, paint: coat() })),
      rod(axis(.08), [0, .78, -.47], .032, BLACK, { steer: 1 }), p(ball(12, 8), { at: [.13, .82, -.45], size: [.035, .03, .035], steer: 1, paint: CHROME }), p(box(.1, .05, .07), { at: [0, .81, -.45], turn: [.5, 0, 0], steer: 1, paint: DARK })] },
    parts: [rear.parts, nose.parts, crank,
      // Рама с низким проходом: две дуги от колонки к мотору, подседельная труба, перья
      rod(axis(0), axis(.13), .058, BLUE), p(hose([head, [0, .52, -.4], [0, .37, -.28], [0, py, pz]], .055, 14, 9), { paint: BLUE }), p(hose([axis(.02), [0, .57, -.33], [0, .43, -.16], [0, .37, .06], [0, .38, .14]], .036, 14, 8), { paint: BLUE }),
      p(hose([[0, py, pz], [0, .3, 0], [0, .33, .12], [0, .46, .2]], .046, 12, 8), { paint: BLUE }), rod([0, .4, .17], [0, .5, .22], .03, CHROME), p(hull([[.09, .47, .3], [.02, .47, .06]], .045, { detail: 2 }), { paint: BLACK }),
      p(tube(.11, .17, 18), { at: [0, py, pz], turn: [0, 0, PI / 2], paint: BLACK }), p(tube(.07, .18, 14), { at: [0, py, pz], turn: [0, 0, PI / 2], paint: '#35c9a5' }),
      both(s => [p(hose([[s * .03, .31, .02], [s * .1, .32, .3], [s * .1, br, bz]], .026, 10, 7), { paint: BLUE }), rod([s * .03, .44, .19], [s * .1, br, bz], .022, BLUE), p(tube(.05, .03, 12), { at: [s * .11, br, bz], turn: [0, 0, PI / 2], paint: CHROME }),
        // Задний багажник держится на стойках
        rod([s * .11, br, bz], [s * .34, .75, bz + .2], .02, BLACK), rod([s * .11, br, bz], [s * .34, .75, bz - .16], .02, BLACK), rod([s * .03, .46, .2], [s * .3, .74, .52], .02, BLACK),
        // Аккумуляторы с соплами
        p(tube(.085, .42, 16), { at: [s * PIPE[0], PIPE[1], .9], turn: [PI / 2, 0, 0], paint: DARK }), p(ball(14, 8), { at: [s * PIPE[0], PIPE[1], .69], size: [.085, .085, .06], paint: coat() }), [.78, .87, .96].map(z => p(box(.02, .03, .05), { at: [s * (PIPE[0] + .08), PIPE[1], z], paint: '#6dff8a' })), [.74, 1.02].map(z => [p(donut(.088, .014, 16, 5), { at: [s * PIPE[0], PIPE[1], z], paint: STEEL }), rod([s * PIPE[0], .58, z], [s * PIPE[0], .75, z], .016, BLACK)]),
        p(donut(.082, .024, 16, 6), { at: [s * PIPE[0], PIPE[1], PIPE[2] - .02], paint: CHROME }), p(tube(.075, .02, 14), { at: [s * PIPE[0], PIPE[1], PIPE[2] - .03], turn: [PI / 2, 0, 0], paint: '#17141f' })]),
      rail(.79, .9, .58, .755), fender(AXLES[1], .5, PI * .72), p(box(.44, .34, .02), { at: [0, .6, 1.135], paint: BLACK }), rod([0, .74, 1.09], [0, .6, 1.125], .02, BLACK), both(s => p(hull([[s * .1, .425, 1.13], [s * .02, .425, 1.13]], .024, { mirror: false, detail: 2 }), { paint: '#ff2f3c' })),
      // Вилка, передний багажник со стойками до оси, фара
      both(s => [p(hose([axis(.1), [s * .1, .69, -.53], [s * .105, .5, -.66], [s * .105, fr, fz]], .03, 12, 7), { ...swing, paint: BLUE }), p(tube(.045, .03, 12), { at: [s * .115, fr, fz], turn: [0, 0, PI / 2], ...swing, paint: CHROME }), rod([s * .125, fr, fz], [s * .3, .71, -.78], .018, BLACK, swing), rod([s * .125, fr, fz], [s * .3, .71, -1.08], .018, BLACK, swing), rod(axis(.07), [s * .24, .71, -.7], .02, BLACK, swing)]),
      steered([rail(-.94, .76, .46, .705)]), fender(AXLES[0], .4, PI * .72, swing), p(tube(.055, .07, 14), { at: [0, .655, -1.16], turn: [PI / 2, 0, 0], ...swing, paint: BLACK }), p(ball(12, 7), { at: [0, .655, -1.195], size: [.048, .048, .025], ...swing, paint: '#fff6c8' })] };
}

export const BIKE = { bwpost };

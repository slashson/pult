// Комнаты вокруг «Золотого часа». В каждой свой час и свой свет: «Полночь», «Зелёный час», «Час свечи», «Неоновый час».
// Здесь только расстановка и опоры, без картинки: её читают столкновения, рисование (komnaty-vid.js) и расчёт света (tools/komnaty-svet.mjs).
// Кольцо: стол → Полночь → Зелёный час → Час свечи → Неоновый час → стол. Со стола в «Час свечи» есть и прямой ход, в щель между книгами.
// Ходы с изгибом: из одной комнаты другую не видно, поэтому свет меняется незаметно, а рисуется всегда одна.
import { makeRail } from './eye.js';
import { keyOf } from './komnaty-chasy.js';

export const HIGH = 15; // высота стен
// x, z: середина комнаты от середины стола, r: половина ширины. doors: где в какой стене ход, от середины комнаты
export const ROOMS = {
  luna: { x: -56, z: 6, r: 17, hour: 'Полночь' },
  aqua: { x: -56, z: -40, r: 17, hour: 'Зелёный час' },
  svecha: { x: 2, z: -52, r: 17, hour: 'Час свечи' },
  neon: { x: 52, z: -20, r: 17, hour: 'Неоновый час' },
};
// Ломаные из прямых углов. from, to: какие комнаты соединяет. mid: после какого колена это уже вторая комната
export const WAYS = [
  { from: 'chas', to: 'luna', w: 4.6, h: 2.75, points: [[-24.4, 4.82], [-31, 4.82], [-31, 10], [-39, 10]] },
  { from: 'luna', to: 'aqua', w: 4, h: 3, points: [[-60, -11], [-60, -17], [-52, -17], [-52, -23]] },
  { from: 'aqua', to: 'svecha', w: 4, h: 3, points: [[-39, -46], [-27, -46], [-27, -54], [-15, -54]] },
  { from: 'chas', to: 'svecha', w: 2.2, h: 3.4, points: [[-3.48, -24.4], [-3.48, -29], [2, -29], [2, -35]] },
  { from: 'svecha', to: 'neon', w: 4, h: 3, points: [[19, -52], [40, -52], [40, -37]] },
  { from: 'chas', to: 'neon', w: 4.6, h: 2.75, points: [[24.4, 4.82], [30, 4.82], [30, -8], [35, -8]] },
];
// Батарейка на столе «Неонового часа»: от середины комнаты, плюс в сторону cos a, sin a. По ней правила ставят дедов (tok.js)
export const BATTERY = { x: -1.5, z: 12.3, a: .2, len: 6.2, r: .95 };
const { min, max, abs, PI, sin, cos, hypot } = Math, THICK = .5;

// Ход: стены по бокам и крыша, пол отдельно
function dig({ points, w, h }) {
  const legs = [], out = [];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]], along = a[0] !== b[0], lo = min(a[along ? 0 : 1], b[along ? 0 : 1]), hi = max(a[along ? 0 : 1], b[along ? 0 : 1]);
    const grow = d => { const end = p => p === points[0] || p === points.at(-1) ? 0 : w / 2 + d, first = (a[along ? 0 : 1] === lo) ? a : b, last = first === a ? b : a, l0 = lo - end(first), l1 = hi + end(last), c = a[along ? 1 : 0]; return along ? [l0, l1, c - w / 2 - d, c + w / 2 + d] : [c - w / 2 - d, c + w / 2 + d, l0, l1]; };
    legs.push(grow(0)); out.push(grow(THICK));
  }
  const cut = k => [...new Set([...legs, ...out].flatMap(r => [r[k], r[k + 1]]).map(v => +v.toFixed(4)))].sort((a, b) => a - b), xs = cut(0), zs = cut(2), has = (list, x, z) => list.some(r => x > r[0] && x < r[1] && z > r[2] && z < r[3]);
  const plates = want => { const done = []; for (let j = 1; j < zs.length; j++) for (let i = 1, from = null; i <= xs.length; i++) { const on = i < xs.length && want((xs[i - 1] + xs[i]) / 2, (zs[j - 1] + zs[j]) / 2); if (on && from === null) from = xs[i - 1]; if (!on && from !== null) { const old = done.find(q => q[0] === from && q[1] === xs[i - 1] && q[3] === zs[j - 1]); if (old) old[3] = zs[j]; else done.push([from, xs[i - 1], zs[j - 1], zs[j]]); from = null; } } return done; };
  return { legs, sides: plates((x, z) => has(out, x, z) && !has(legs, x, z)), roof: plates((x, z) => has(legs, x, z)), length: points.slice(1).reduce((s, p, i) => s + abs(p[0] - points[i][0]) + abs(p[1] - points[i][1]), 0) };
}

export function makeKomnaty(X, Z) {
  const solids = [], models = [], walls = [], lights = [], rails = [];
  let here = null; // комната, которую сейчас расставляем: координаты от её середины
  const hue = { color: '#888' };
  function solid(x0, x1, z0, z1, y0, y1, color, more = {}) { const s = { x0: X + x0, x1: X + x1, z0: Z + z0, z1: Z + z1, y0, y1, color, hidden: true, komnata: here?.name ?? more.way ?? '', ...more }; solids.push(s); return s; }
  function box(x, z, w, d, y, h, color, a = 0) { const s = solid(here.x + x - w / 2, here.x + x + w / 2, here.z + z - d / 2, here.z + z + d / 2, y, y + h, color); if (a) s.turn = { a: -a }; return s; } // в картинке плюс это против часовой, в povorot.js по часовой
  // Круглая вещь: три полосы вместо квадрата, как на столе
  const rounds = []; function round(x, z, r, h, color, y = 0) { rounds.push([here.x + x, here.z + z, r, y, y + h]); for (const i of [-1, 0, 1]) box(x, z + i * r * .64, r * (i ? 1.46 : 1.98), r * .64, y, h, color); }
  const put = (type, x, z, more = {}) => { const m = { type, room: here.name, x: here.x + x, z: here.z + z, ...more }; models.push(m); return m; };
  const lamp = (x, y, z, color, power, more = {}) => lights.push({ room: here.name, x: here.x + x, y, z: here.z + z, color, power, ...more }); // светит в расчёте света
  const wall = (x0, x1, z0, z1, y0, y1, room, more = {}) => { if (x1 - x0 < .01 || z1 - z0 < .01 || y1 - y0 < .01) return; walls.push({ x0, x1, z0, z1, y0, y1, room, ...more }); return solid(x0, x1, z0, z1, y0, y1, more.color ?? hue.color, { way: room }); };

  // Край стола. Дед останавливается там же, где раньше (22), а камера у самой мебели: сквозь ящички, книги и окно она не проходит. В стенах три прохода
  const [L, H] = [WAYS[0], WAYS[3]], edge = (f, more) => { const o = f + 2, a = L.points[0][1] - L.w / 2, b = a + L.w, c = H.points[0][0] - H.w / 2, d = c + H.w; for (const s of [-1, 1]) for (const [p, q] of [[-26, a], [b, 26]]) solid(min(s * f, s * o), max(s * f, s * o), p, q, 0, 22, '#2c4050', more); solid(-f, f, more.bed ? f : 23, 26, 0, 22, '#2c4050', more); solid(-f, c, -o, -f, 0, 22, '#2c4050', more); solid(d, f, -o, -f, 0, 22, '#2c4050', more); if (!more.bed) { for (const s of [-1, 1]) solid(min(s * f, s * o), max(s * f, s * o), a, b, L.h, 22, '#2c4050', more); solid(c, d, -o, -f, H.h, 22, '#2c4050', more); } };
  edge(22, { bed: true }); edge(24.3, {});

  for (const [name, r] of Object.entries(ROOMS)) {
    here = { name, ...r }; const tone = { luna: '#4a5f86', aqua: '#4f8a80', svecha: '#8a5a3c', neon: '#51466e' }[name];
    solid(r.x - r.r - 1, r.x + r.r + 1, r.z - r.r - 1, r.z + r.r + 1, -1, 0, { luna: '#6b5a4c', aqua: '#7d9a86', svecha: '#a07a52', neon: '#2e5a55' }[name], { floor: true });
    for (const [axis, side] of [['x', -1], ['x', 1], ['z', -1], ['z', 1]]) {
      const face = r[axis] + side * r.r, other = axis === 'x' ? 'z' : 'x', lo = min(face, face + side * 1.2), hi = max(face, face + side * 1.2);
      const holes = WAYS.flatMap(w => [w.points[0], w.points.at(-1)].filter(p => abs(p[axis === 'x' ? 0 : 1] - face) < .01 && abs(p[axis === 'x' ? 1 : 0] - r[other]) < r.r).map(p => ({ c: p[axis === 'x' ? 1 : 0], w: w.w / 2, h: w.h }))).sort((a, b) => a.c - b.c);
      const piece = (a, b, y0, y1, more) => axis === 'x' ? wall(lo, hi, a, b, y0, y1, name, { color: tone, ...more }) : wall(a, b, lo, hi, y0, y1, name, { color: tone, ...more });
      let at = r[other] - r.r - (axis === 'z' ? 1.2 : 0); const end = r[other] + r.r + (axis === 'z' ? 1.2 : 0);
      if (name === 'luna' && axis === 'x' && side < 0) { // окно, в него светит луна
        piece(at, r.z - 9, 0, HIGH); piece(r.z + 9, end, 0, HIGH); piece(r.z - 9, r.z + 9, 0, 3.2); piece(r.z - 9, r.z + 9, 13.2, HIGH); continue;
      }
      // cut: с какого края проём. Рисуется он чуть шире хода (komnaty-vid.js), иначе стена комнаты вылезает клиньями внутрь
      let was = 0; for (const q of holes) { piece(at, q.c - q.w, 0, HIGH, { cut: [was, 1, 0, other] }); piece(q.c - q.w, q.c + q.w, q.h, HIGH, { cut: [-1, -1, 1, other] }); at = q.c + q.w; was = 1; } piece(at, end, 0, HIGH, { cut: [was, 0, 0, other] });
    }
  }
  here = null;
  WAYS.forEach((w, i) => {
    // Из-за поворота хода пробивается свет комнаты: по нему и видно, куда можно пойти
    const [p, q] = [w.points[1], w.points.at(-2)], glow = { luna: '#7fa6ff', aqua: '#4fe8c4', svecha: '#ff9a45', neon: '#ff4a9c', chas: '#ffb25c' }; lights.push({ room: `hod${i}`, x: p[0], y: 1.7, z: p[1], color: glow[w.to], power: 5 }, { room: `hod${i}`, x: q[0], y: 1.7, z: q[1], color: glow[w.from], power: 3.4 });
    const t = dig(w), name = `hod${i}`, color = '#6a5240';
    for (const q of t.sides) wall(...q, 0, w.h + THICK, name, { color }); for (const q of t.roof) { wall(...q, w.h, w.h + THICK, name, { color, roof: true }); solid(...q, -1, 0, color, { floor: true, way: name }); }
    if (w.from === 'chas') { const [x, z] = w.points[0], half = w.w / 2; if (abs(x) > 20) solid(min(x, Math.sign(x) * 23.9), max(x, Math.sign(x) * 23.9), z - half, z + half, -1, 0, color, { floor: true, way: name }); else solid(x - half, x + half, z, -23.9, -1, 0, color, { floor: true, way: name }); }
    rails.push(makeRail(w.points.map(([x, z]) => [X + x, Z + z]), { half: w.w / 2, high: w.h })); w.length = t.length;
  });

  /* ---------- Полночь: подоконник спальни, в окно светит луна ---------- */
  here = { name: 'luna', ...ROOMS.luna };
  for (const z of [-9, -3.1, 3.1, 9]) box(-17.5, z, .9, z % 9 ? .5 : .8, 3.2, 10, '#51607c').shade = true; box(-17.5, 0, .9, 18, 8, .5, '#51607c'); // переплёт
  put('watch', 2.5, -2, { r: 4.6, a: .5 }); round(2.5, -2, 4.7, .34, '#b8a06a'); round(2.5, -2, 4.05, .68, '#cfd6e0');
  put('chain', 0, 0, { points: [[7.6, -4.6], [10.5, -7.5], [9.5, -11.5], [4.5, -12.8], [-1, -11], [-5.5, -12.6]].map(([x, z]) => [ROOMS.luna.x + x, ROOMS.luna.z + z]) });
  put('musicbox', -7, 8, { w: 8.4, d: 5.4, h: 3, a: -.12 }); box(-7, 8, 8.4, 5.4, 0, 3, '#5a3040', -.12); box(-7.35, 10.85, 8.4, .5, 3, 4.4, '#5a3040', -.12);
  put('book', .8, 10.2, { y: 0, w: 5.6, d: 4, h: 1.35, a: .3, color: '#2f4a78' }); box(.8, 10.2, 5.6, 4, 0, 1.35, '#2f4a78', .3);
  put('shelf', 5.5, 15.3, { w: 14, d: 3.4, y: 5.1, h: .5 }); box(5.5, 15.3, 14, 3.4, 5.1, .5, '#6d5038');
  put('thimble', 5.4, 9.4, { r: 1.15, h: 3.1 }); round(5.4, 9.4, 1.15, 3.1, '#a9b2c4');
  put('globe', -9.5, -5.5, { r: 2.9 }); round(-9.5, -5.5, 2.7, 1.3, '#5b3a2c'); round(-9.5, -5.5, 2.5, 5.2, '#9fb8d8', 1.3);
  put('bottle', 9.5, 15.2, { y: 5.6, r: .9, h: 3 }); round(9.5, 15.2, .8, 2.4, '#6a87b8', 5.6);
  put('specs', 10.5, -1, { a: 1.1 }); put('spool', 12.6, 13, { r: 1.7, h: 4.1, color: '#38538c' }); round(12.6, 13, 1.55, 4.1, '#38538c');
  put('bed', 9, -14, {}); for (const z of [-6, 0, 6]) lamp(-15, 8.5, z, '#7ea2ea', 13, { sky: true }); lamp(-9.6, 3.6, -4.3, '#ffa13c', 1.6);

  /* ---------- Зелёный час: полка у аквариума ---------- */
  here = { name: 'aqua', ...ROOMS.aqua };
  put('tank', -14.6, 0, { w: 34, h: 12.6 }); box(-15.8, 0, 2.6, 34, 0, HIGH, '#1d6a62');
  const pebble = (x, z, r, h, a = 0, y = 0) => { put('pebble', x, z, { r, h, a, y }); round(x, z, r * .86, h, '#7f9a90', y); };
  pebble(2, 9.5, 2.6, 1.1); pebble(-1.5, 5.6, 2.3, 2.1, .7); pebble(-3.4, 1, 2.5, 3.3, 1.9); pebble(4.8, 6.6, 1.1, .7, 2); pebble(-9.4, 11, 2.1, 1.3, .4); pebble(-8.6, -12.5, 2.8, 1.7, 2.4);
  put('drift', 1.8, -3, { y: 3.1, length: 8.6, a: .54 }); box(1.8, -3, 8.6, 1.7, 3.05, .5, '#7a6a52', .54);
  put('tin', 8.2, -6.4, { r: 2.5, h: 3.6, color: '#d9793f' }); round(8.2, -6.4, 2.4, 3.6, '#d9793f'); put('tin', 12.6, 8.6, { r: 2.1, h: 5, color: '#2f7f8a' }); round(12.6, 8.6, 2, 5, '#2f7f8a');
  put('jar', 7.4, 12.2, { r: 1.7, h: 4 }); round(7.4, 12.2, 1.6, 4, '#a7d8c8');
  put('shell', -7.6, -5.4, { r: 2.3, a: .8 }); round(-7.6, -5.4, 1.9, 1.5, '#d9c0a0');
  put('star', 10.6, 1.4, { r: 1.9, a: .3 }); put('puddle', -5.2, -8.8, { rx: 6, rz: 3.6 }); put('puddle', 6, 1.6, { rx: 3.2, rz: 2.2 });
  put('hose', 0, 0, { points: [[-13, .5, 13.4], [-6, .45, 14.6], [1, .45, 14.4], [9, .45, 15.2], [15, .5, 13]].map(([x, y, z]) => [ROOMS.aqua.x + x, y, ROOMS.aqua.z + z]) });
  put('pump', 11.8, -13.4, { w: 5.6, d: 4, h: 2.6 }); box(11.8, -13.4, 5.6, 4, 0, 2.6, '#3c4f58');
  for (const y of [3, 6.5, 10]) for (const z of [-13.5, -8, -2.7, 2.7, 8, 13.5]) lamp(-14.2, y, z, y > 8 ? '#9dffe0' : y > 5 ? '#4fe0c0' : '#1f9f96', y > 8 ? 13 : 9, { out: true });

  /* ---------- Час свечи: шахматная доска, ночью, одна свеча ---------- */
  here = { name: 'svecha', ...ROOMS.svecha };
  put('candle', 0, 0, { r: 1.05, h: 4.6, plate: 2.7 }); round(0, 0, 2.6, .34, '#a9793a'); round(0, 0, 1.05, 4.6, '#e8d3a4');
  const man = (kind, x, z, white, r, h, a = 0) => { put('chess', x, z, { kind, white, r, h, a }); round(x, z, r, h * .16, white ? '#d8b98a' : '#3a2620'); round(x, z, r * .72, h, white ? '#d8b98a' : '#3a2620'); };
  man('pawn', 6, 6, 0, 1.35, 3.1); man('pawn', 10, 6, 0, 1.35, 3.1); man('king', 10, 14, 0, 1.75, 7.6); man('queen', 6, 14, 0, 1.7, 6.8); man('rook', 14, 14, 0, 1.65, 4.5); man('knight', 14, 6, 0, 1.6, 5.2, 2.4); man('bishop', 14, -6, 0, 1.55, 5.8);
  man('pawn', -6, -6, 1, 1.35, 3.1); man('pawn', -10, -10, 1, 1.35, 3.1); man('king', -6, -14, 1, 1.75, 7.6); man('bishop', -2, -14, 1, 1.55, 5.8); man('rook', -14, -14, 1, 1.65, 4.5); man('knight', 6, -10, 1, 1.6, 5.2, -.7); man('pawn', 2, -10, 1, 1.35, 3.1);
  put('fallen', 6.4, -2.6, { r: 1.35, h: 3.1, a: .5, white: 1 }); box(6.4, -2.6, 3.4, 1.9, 0, 1.35, '#d8b98a', .5);
  put('matchbox', -11, 9.6, { y: 0, w: 6.4, d: 4, h: 1.5, a: .2 }); box(-11, 9.6, 6.4, 4, 0, 1.5, '#a5452c', .2); put('matchbox', -11.8, 11, { y: 1.5, w: 6.4, d: 4, h: 1.5, a: -.16 }); box(-11.8, 11, 6.4, 4, 1.5, 1.5, '#2f5f58', -.16);
  put('match', -5.6, 9.2, { a: -.5, length: 5 }); put('match', -3.8, 6.6, { a: .9, length: 5, burnt: 1 }); man('rook', -14, 5, 1, 1.65, 4.5);

  /* ---------- Неоновый час: стол радиолюбителя под вывеской ---------- */
  here = { name: 'neon', ...ROOMS.neon };
  put('sign', 4, 16.6, {}); put('ring', 16.6, -4, {});
  put('nixie', 6.4, -9.4, { w: 11.4, d: 3.8, h: 1.5, a: .22 + PI }); box(6.4, -9.4, 11.4, 3.8, 0, 1.5, '#54331f', .22); for (const i of [-1.5, -.5, .5, 1.5]) { const u = i * 2.6; round(6.4 + u * cos(.22), -9.4 + u * sin(.22), 1, 4.1, '#c98a52', 1.5); }
  const resistor = (x, z, a, color) => { put('resistor', x, z, { a, r: .72, length: 4.4, color }); box(x, z, 4.4, 1.5, 0, 1.45, '#c9b28a', a); };
  resistor(-7.5, 7, .35, 0); resistor(-3.6, 1.2, -.5, 1); resistor(-10.6, -9.2, 1.2, 2);
  put('chip', 2.8, 5.8, { w: 8.6, d: 3.4, h: 1.5, a: .18 }); box(2.8, 5.8, 8.6, 3.4, 0, 1.5, '#23262c', .18);
  const cap = (x, z, r, h, color) => { put('cap', x, z, { r, h, color }); round(x, z, r, h, color); };
  cap(9.2, 9.4, 1.8, 3.4, '#2b4f9c'); cap(13.2, 6, 1.6, 5.1, '#27303c'); cap(12.8, 1.4, 1.5, 2.6, '#3a7a5c'); cap(-13.4, -2.4, 1.7, 4, '#2b4f9c');
  const valve = (x, z, r, h) => { put('valve', x, z, { r, h }); round(x, z, r, h, '#caa070'); lamp(x, h * .55, z, '#ff7a2a', 3.4); }; valve(-4.6, -7.4, 1.5, 4.8); valve(-13, 14, 1.6, 5.2);
  put('trafo', 12.4, 14, { w: 6.4, d: 4.4, h: 4.6 }); box(12.4, 14, 6.4, 4.4, 0, 4.6, '#5b6068');
  { const { x, z, a, len, r } = BATTERY; put('battery', x, z, { a, len, r }); box(x, z, len, r * 1.84, 0, r * 1.95, '#c9b083', a); }
  put('solder', -8.6, 1.2, { r: 1.7, h: 1.7 }); round(-8.6, 1.2, 1.6, 1.7, '#8d939c'); put('puddle', 1.2, -2.2, { rx: 5.4, rz: 3.2 });
  put('wire', 0, 0, { points: [[-15, .12, -12], [-8, .12, -13.6], [-2, .12, -12.4], [.6, .5, -11]].map(([x, y, z]) => [ROOMS.neon.x + x, y, ROOMS.neon.z + z]), color: '#c23b4e' });
  for (const x of [-7, -3.5, 0, 3.5, 7]) lamp(4 + x, 9, 16, '#ff3f8f', 15, { out: true }); lamp(4, 5.4, 16, '#ff8a3a', 9); for (let i = 0; i < 6; i++) lamp(15.8, 8 + 3 * sin(i * PI / 3), -4 + 3 * cos(i * PI / 3), '#25d0ff', 12, { out: true }); for (const i of [-1.5, -.5, .5, 1.5]) lamp(6.4 + i * 2.5, 3.6, -9.4 + i * .56, '#ff6a1c', 4);

  /* ---------- где сейчас дед ---------- */
  // Отдаёт { zone, way, k }: чей свет, какой ход, и сколько по нему пройдено
  const spots = WAYS.map((w, i) => ({ w, i, rail: rails[i], legs: dig(w).legs }));
  function zoneAt(x, z) {
    x -= X; z -= Z; if (abs(x) < 24.4 && abs(z) < 24.4) return { zone: 'chas', way: null };
    for (const [name, r] of Object.entries(ROOMS)) if (abs(x - r.x) <= r.r && abs(z - r.z) <= r.r) return { zone: name, way: null };
    let best = null; for (const s of spots) { const off = min(...s.legs.map(q => hypot(max(q[0] - x, 0, x - q[1]), max(q[2] - z, 0, z - q[3])))); if (!best || off < best.off) best = { off, s }; }
    const { s } = best, k = s.rail.find(x + X, z + Z).s / s.rail.len; return { zone: k < .5 ? s.w.from : s.w.to, way: s.i, k };
  }
  const key = keyOf({ solids, lights, X, Z });
  // Невидимое, чтобы дед не выпал наружу: стекло в окне «Полночи» и стены выше нарисованных. После ключа и мимо расчёта света (guard): на свет не влияет
  const guard = (x0, x1, z0, z1, y0, y1) => solids.push({ x0: X + x0, x1: X + x1, z0: Z + z0, z1: Z + z1, y0, y1, color: '#888', hidden: true, guard: true });
  { const q = ROOMS.luna; guard(q.x - q.r - 1.2, q.x - q.r, q.z - 9, q.z + 9, 3.2, 13.2); }
  { const q = ROOMS.luna, x = q.x - q.r; guard(x, x + 2, q.z - 10, q.z + 10, 2.9, 3.4); for (const s of [-1, 1]) guard(x, x + 1.45, q.z + s * 9.3 - 2.7, q.z + s * 9.3 + 2.7, 0, 14.3); } // подоконник и шторы: нарисованы, а камера их не знала и прятала за ними деда
  for (const { x, z, r } of Object.values(ROOMS)) for (const s of [-1, 1]) { const a = r + 1.2, lo = min(s * r, s * a), hi = max(s * r, s * a); guard(x + lo, x + hi, z - a, z + a, HIGH, 40); guard(x - a, x + a, z + lo, z + hi, HIGH, 40); }
  // Книги и ящички по бокам стола нарисованы до 23,3: камера останавливается перед ними, проходы открыты
  { const w = WAYS[0], c = w.points[0][1], h = w.w / 2; for (const s of [-1, 1]) { const lo = min(s * 23.3, s * 24.3), hi = max(s * 23.3, s * 24.3); guard(lo, hi, -26, c - h, 0, 22); guard(lo, hi, c + h, 26, 0, 22); guard(lo, hi, c - h, c + h, w.h, 22); } }
  // Задний ряд книг нарисован до -23,4: то же самое, проход к «Часу свечи» открыт
  { const w = WAYS[3], c = w.points[0][0], h = w.w / 2; guard(-26, c - h, -24.3, -23.3, 0, 22); guard(c + h, 26, -24.3, -23.3, 0, 22); guard(c - h, c + h, -24.3, -23.3, w.h, 22); }
  // Круглое из трёх полос: круг выступал между углами полос и по бокам на три-четыре десятых, и за краем банки деда не было видно. Ещё три полосы крест-накрест ложатся по нарисованному
  for (const [x, z, r, y0, y1] of rounds) if (y1 - y0 > .9) for (const [w, d] of [[.9, .52], [.42, 1.06], [1.06, .42]]) guard(x - r * w, x + r * w, z - r * d, z + r * d, y0, y1 + .1);
  // Нарисовано выше или шире твёрдого: дед прятался за этим целиком. Лежачая пешка, верхний коробок, ракушка
  const cover = (room, x, z, w, d, y0, y1, a = 0) => { const q = ROOMS[room]; guard(q.x + x - w / 2, q.x + x + w / 2, q.z + z - d / 2, q.z + z + d / 2, y0, y1); if (a) solids.at(-1).turn = { a: -a }; };
  { const c = 1.35 * cos(.5), s = 1.35 * sin(.5); cover('svecha', 6.4 - c, -2.6 - s, .9, 2.7, 0, 2.6, .5); cover('svecha', 6.4, -2.6, 2.2, 1.3, 1.2, 2.1, .5); cover('svecha', 6.4 + c * .9, -2.6 + s * .9, 1.5, 1.5, 0, 2.3, .5); }
  cover('svecha', -11.52, 10.96, 6.9, 3.9, 1.5, 2.95, -.16); cover('svecha', -10.73, 9.66, 6.9, 3.9, 0, 1.45, .2);
  cover('aqua', 4.68, -1.7, .84, .8, 0, 3.05); // ножка коряги: сквозь неё пробегали
  cover('luna', -4.4, 8.1, .9, .9, 3, 5.4); // танцовщица на шкатулке: в ней стояли, и она закрывала деда
  cover('aqua', -7.2, -5.3, 4, 2.6, .4, 2.4); cover('aqua', -7.3, -5.2, 2.2, 3.6, .4, 2.4); cover('aqua', -7.4, -5.4, 2, 2, 2.4, 3.3);
  return { key, solids, models, walls, lights, rails, zoneAt, X, Z, box: { x0: -76, x1: 72, z0: -72, z1: 26, y0: 0, y1: HIGH } };
}

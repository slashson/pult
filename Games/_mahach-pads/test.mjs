// node Games/_mahach-pads/test.mjs: распознавание на искусственных пальцах, с дрожью, перекосом и разной скоростью.
import assert from 'node:assert/strict';
import { FIGURES, Slider, Strokes, TUNE, shape } from './public/gestures.js';

let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, spread = v => (rnd() * 2 - 1) * v;
let failed = 0; const test = (name, fn) => { try { fn(); console.log(`  ✓ ${name}`); } catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.message}`); } };
// Палец идёт по ломаной: points в px, speed px/мс, hz частота датчика, shake дрожь, stop остановка в углах
function draw(points, { speed = 1, hz = 60, shake = 1, stop = 0, lift = 0, tune = TUNE, tickEnd = 0 } = {}) {
  const said = [], s = new Strokes(tune, m => said.push(m)); let t = 1000, [x, y] = points[0]; const dt = 1000 / hz;
  s.down(x, y, t);
  for (const [px, py] of points.slice(1)) {
    const d = Math.hypot(px - x, py - y), n = Math.max(1, Math.round(d / speed / dt)), [ox, oy] = [x, y];
    for (let i = 1; i <= n; i++) { t += dt; s.tick(t); x = ox + (px - ox) * i / n; y = oy + (py - oy) * i / n; s.move(x + spread(shake), y + spread(shake), t); }
    for (let w = 0; w < stop; w += 16) { t += 16; s.tick(t); }
  }
  for (let w = 0; w < tickEnd; w += 16) { t += 16; s.tick(t); }
  s.up(x, y, t + lift); return said;
}
const names = list => list.map(m => m.t === 'swipe' ? m.dir + (m.back ? '~' : '') : m.t === 'hold' ? `hold${m.on ? '+' : '-'}` : m.t).join(' ');
const V = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }, rot = ([x, y], deg) => { const a = deg * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };

test('свайп узнаём в любую сторону, при любой скорости и частоте', () => {
  for (const [dir, v] of Object.entries(V)) for (const speed of [.3, .6, 1, 2, 3.5]) for (const hz of [60, 120]) for (const len of [45, 66, 90, 160]) for (const tilt of v[0] ? [-42, -28, 0, 28, 42] : [-28, 0, 28]) {
    const [dx, dy] = rot(v, tilt), got = names(draw([[200, 200], [200 + dx * len, 200 + dy * len]], { speed, hz }));
    assert.equal(got, dir, `${dir} скорость ${speed}, ${hz} Гц, ${len} px, перекос ${tilt}: вышло «${got}»`);
  }
});
test('засчитываем раньше, чем палец поднимут', () => {
  const [m] = draw([[0, 0], [150, 0]], { speed: 1, shake: 0 }); assert.ok(m.ms <= 60, `узнали за ${m.ms} мс`);
});
test('короткий смах тоже удар', () => { assert.equal(names(draw([[0, 0], [26, 3]], { speed: .8, shake: 0 })), 'right'); });
// Большой палец ходит вбок по дуге вокруг своего основания, а не по линейке
test('свайп по дуге вокруг основания пальца', () => {
  for (const [px, py] of [[90, 260], [150, 220], [40, 300]]) for (const way of [1, -1]) for (const len of [50, 70, 110]) for (const speed of [.4, .8, 1.6]) {
    const r = Math.hypot(px, py), from = Math.atan2(-py, -px), path = Array.from({ length: 12 }, (_, i) => { const a = from + way * len / r * i / 11; return [500 + r * Math.cos(a), 400 + r * Math.sin(a)]; });
    const got = names(draw(path, { speed })); assert.equal(got, way > 0 ? 'right' : 'left', `основание ${px},${py}, путь ${len}, скорость ${speed}: вышло «${got}»`);
  }
});
test('касание это касание, даже с дрожью', () => { for (let i = 0; i < 40; i++) assert.equal(names(draw([[0, 0], [spread(6), spread(6)]], { speed: .08, shake: 1.5 })), 'tap'); });
test('неторопливое касание тоже касание', () => { assert.ok(names(draw([[0, 0], [2, 1]], { speed: .1, tickEnd: 170 })).includes('tap')); assert.ok(!names(draw([[0, 0], [2, 1]], { speed: .1, tickEnd: 400 })).includes('tap')); });
test('палец лежит: удержание, поднял: конец', () => { assert.equal(names(draw([[0, 0], [3, 2]], { speed: .1, tickEnd: 400 })), 'hold+ hold-'); });
test('из удержания можно ударить', () => { assert.equal(names(draw([[0, 0], [1, 0], [120, 0]], { speed: 1, stop: 300, shake: .5 })).startsWith('hold+ hold- right'), true); });
test('палец ползёт: это не удар', () => { const got = names(draw([[0, 0], [90, 0]], { speed: .06, shake: .4 })); assert.ok(!got.includes('right'), got); });
test('в ту же сторону после остановки: второй удар', () => { assert.equal(names(draw([[0, 0], [80, 0], [160, 0]], { speed: 1, stop: 110, shake: .3 })).replace(/hold[+-] ?/g, '').trim(), 'right right'); });
test('вернул палец на место: это не удар в обратную сторону', () => {
  assert.equal(names(draw([[0, 0], [100, 0], [0, 0]], { speed: 1.2 })), 'right left~'); assert.equal(names(draw([[0, 0], [0, 100], [0, 0], [0, 100]], { speed: 1.2 })), 'down up~ down');
  for (const h of [12, 20, 28]) for (const speed of [.7, 1.2, 2]) { const got = names(draw([[0, 0], [90, 0], [94, h / 2], [88, h], [0, h - 4]], { speed })); assert.equal(got, 'right left~', `возврат по дуге ${h}, скорость ${speed}: «${got}»`); }
});
test('крючок в конце свайпа вторым ударом не становится', () => { for (const h of [10, 18, 24]) assert.equal(names(draw([[0, 0], [110, 0], [108, h]], { speed: 1.4 })), 'right'); });
test('квадрат с любого угла и в любую сторону', () => {
  const c = [[0, 0], [90, 0], [90, 90], [0, 90]]; let bad = [];
  for (const back of [false, true]) for (let k = 0; k < 4; k++) for (const speed of [.5, 1, 2]) for (const size of [.75, 1, 1.6]) for (const stop of [0, 60, 150]) for (const tilt of [-15, 0, 15]) {
    const list = back ? [...c].reverse() : c, path = [0, 1, 2, 3, 4].map(i => list[(i + k) % 4]).map(p => rot(p, tilt).map(v => v * size + 200));
    if (!names(draw(path, { speed, stop, shake: 2 })).includes('box')) bad.push({ back, k, speed, size, stop, tilt });
  }
  assert.equal(bad.length, 0, `не узнали ${bad.length} из 1296, например ${JSON.stringify(bad[0])}`);
});
test('круг годится вместо квадрата', () => {
  for (const r of [38, 50, 80]) for (const way of [1, -1]) for (let from = 0; from < 6.28; from += .5) {
    const path = Array.from({ length: 40 }, (_, i) => { const a = from + way * i / 39 * 6.6; return [200 + r * Math.cos(a), 200 + r * Math.sin(a)]; });
    assert.ok(names(draw(path, { speed: .9, shake: .6 })).includes('box'), `радиус ${r}, начало ${from.toFixed(1)}, ${way}`);
  }
});
test('серия из трёх ударов и зигзаг квадратом не считаются', () => {
  assert.ok(!names(draw([[0, 0], [90, 0], [90, 90], [0, 90]])).includes('box')); assert.ok(!names(draw([[0, 0], [90, 0], [90, 90], [180, 90], [180, 0]])).includes('box')); assert.ok(!names(draw([[0, 0], [90, 0], [0, 0], [90, 0], [0, 0]])).includes('box'));
});
test('ползунок: середина под пальцем, край, разворот, рывок', () => {
  const s = new Slider(TUNE), R = TUNE.travel; s.down(300, 100, 0); assert.equal(s.v, 0); s.move(300 + R * .1, 100, 20); assert.equal(s.v, 0); s.move(300 + R * .2, 100, 40); assert.ok(s.v >= .3, `первый шаг виден: ${s.v}`); s.move(300 + R / 2, 100, 60); assert.ok(s.v > .5 && s.v < .65, `половина хода: ${s.v}`);
  s.move(300 + R, 100, 80); assert.equal(s.v, 1); s.move(300 + R * 3, 100, 100); assert.equal(s.v, 1); s.move(300 + R * 3 - R * 1.3, 100, 120); assert.ok(s.v < 0, 'после дальнего ухода разворот сразу'); assert.equal(s.up(300, 100, 2000), 0); assert.equal(s.v, 0);
  const lift = (...list) => { s.down(100, 100, 0); for (const [x, y, t] of list.slice(0, -1)) s.move(x, y, t); return s.up(...list.at(-1)); };
  assert.equal(lift([125, 102, 30], [150, 104, 60], [160, 104, 80]), 1); assert.equal(lift([70, 100, 60], [40, 100, 130], [36, 100, 140]), -1); assert.equal(lift([130, 100, 90], [170, 100, 180], [178, 100, 200]), 1);
  assert.equal(lift([103, 100, 90]), 0, 'просто коснулись'); assert.equal(lift([150, 100, 80], [152, 100, 160], [152, 100, 250]), 0, 'шагнули и остановились'); assert.equal(lift([180, 100, 100], [180, 100, 600]), 0, 'шли'); assert.equal(lift([110, 60, 60], [130, 20, 120], [132, 10, 130]), 0, 'смахнули вверх');
});
// Неровная рука: углы съезжают, стороны гнутся, фигура повёрнута, растянута и не замкнута
function sketch(id, wild) {
  const f = FIGURES[id]; const closed = id === 'square'; let v = f.points.slice(0, closed ? -1 : undefined).map(([x, y]) => [x + spread(wild * 12), y + spread(wild * 12)]);
  if (closed) { const k = Math.floor(rnd() * v.length); v = [...v.slice(k), ...v.slice(0, k)]; v.push([v[0][0] + spread(wild * 26), v[0][1] + spread(wild * 26)]); }
  if (rnd() < .5) v.reverse();
  const turn = spread(wild * 18), sx = 1 + spread(wild * .35), out = [];
  for (let i = 1; i < v.length; i++) { const [a, b] = [v[i - 1], v[i]], bow = spread(wild * 9), nx = -(b[1] - a[1]), ny = b[0] - a[0], n = Math.hypot(nx, ny); for (let j = 0; j < 14; j++) { const k = j / 14, s = Math.sin(k * Math.PI) * bow; out.push([a[0] + (b[0] - a[0]) * k + nx / n * s + spread(1.2), a[1] + (b[1] - a[1]) * k + ny / n * s + spread(1.2)]); } }
  return [...out, v.at(-1)].map(p => { const [x, y] = rot([p[0] * sx, p[1]], turn); return [x * 2.3 + 90, y * 2.3 - 40]; });
}
test('фигуру узнаём, даже когда рисуют не глядя', () => {
  for (const [wild, least] of [[.5, .98], [1, .95], [1.5, .75]]) for (const id of Object.keys(FIGURES)) {
    const got = {}; for (let i = 0; i < 400; i++) { const r = shape(sketch(id, wild)) || 'никакая'; got[r] = (got[r] ?? 0) + 1; }
    const ok = (got[id] ?? 0) / 400; delete got[id]; console.log(`      ${FIGURES[id].name}, небрежность ${wild}: ${(ok * 100).toFixed(1)}%${Object.keys(got).length ? `, вместо неё ${JSON.stringify(got)}` : ''}`); assert.ok(ok >= least, `${id}: ${ok * 100}%`);
  }
});
test('круг и треугольник сходят за квадрат: замкнутые вслепую не различить', () => {
  for (const r of [34, 60]) for (const way of [1, -1]) assert.equal(shape(Array.from({ length: 40 }, (_, i) => { const a = way * i / 39 * 6; return [r * Math.cos(a), r * Math.sin(a)]; })), 'square');
  assert.equal(shape([[50, 0], [100, 90], [0, 90], [46, 6]].flatMap((p, i, l) => i ? Array.from({ length: 10 }, (_, k) => [l[i - 1][0] + (p[0] - l[i - 1][0]) * (k + 1) / 10, l[i - 1][1] + (p[1] - l[i - 1][1]) * (k + 1) / 10]) : [p])), 'square');
});
test('просто линия фигурой не становится, задетый экран не в счёт', () => {
  for (let i = 0; i < 3000; i++) { const x = 80 + spread(40), y = spread(100), bow = spread(.12) * Math.hypot(x, y); assert.ok(!shape(Array.from({ length: 14 }, (_, k) => [x * k / 13 + spread(1), y * k / 13 + Math.sin(k / 13 * Math.PI) * bow + spread(1)])), `${x},${y},${bow}`); }
  assert.equal(shape([[0, 0], [5, 3], [9, 4], [12, 8]]), null);
});
console.log(failed ? `\n  Не прошло: ${failed}` : '\n  Всё прошло'); process.exit(failed ? 1 : 0);

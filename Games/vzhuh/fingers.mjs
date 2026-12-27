// node Games/vzhuh/fingers.mjs: понимает ли телефон пальцы. Искусственный палец водит с дрожью, перекосом и разной скоростью.
import assert from 'node:assert/strict';
import { Slider, Strokes, TUNE } from './public/gestures.js';

let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, spread = v => (rnd() * 2 - 1) * v, test = (name, run) => { run(); console.log('OK: ' + name); };
// Палец идёт по ломаной: points в px, speed px/мс, hz частота датчика, shake дрожь, stop остановка в углах, hold сколько лежит в конце
function draw(points, { speed = 1, hz = 60, shake = 1, stop = 0, hold = 0 } = {}) {
  const said = [], s = new Strokes(TUNE, m => said.push({ ...m, at: t })), dt = 1000 / hz; let t = 1000, [x, y] = points[0]; const wait = ms => { for (let w = 0; w < ms; w += 16) { t += 16; s.tick(t); } };
  s.down(x, y, t);
  for (const [px, py] of points.slice(1)) {
    const n = Math.max(1, Math.round(Math.hypot(px - x, py - y) / speed / dt)), [ox, oy] = [x, y];
    for (let i = 1; i <= n; i++) { t += dt; s.tick(t); x = ox + (px - ox) * i / n; y = oy + (py - oy) * i / n; s.move(x + spread(shake), y + spread(shake), t); } wait(stop);
  }
  wait(hold); s.up(x, y, t); return said;
}
const names = list => list.map(m => m.t === 'swipe' ? m.dir + (m.back ? '~' : '') : m.t === 'hold' ? 'hold' + (m.on ? '+' : '-') : m.t).join(' ');
const V = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }, rot = ([x, y], deg) => { const a = deg * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };

test('свайп в любую сторону, при любой скорости и частоте датчика', () => {
  for (const [dir, v] of Object.entries(V)) for (const speed of [.4, .6, 1, 2, 3.5]) for (const hz of [60, 120]) for (const len of [45, 66, 90, 160]) for (const tilt of v[0] ? [-42, -28, 0, 28, 42] : [-28, 0, 28]) {
    const [dx, dy] = rot(v, tilt), got = names(draw([[200, 200], [200 + dx * len, 200 + dy * len]], { speed, hz })); assert.equal(got.replace(/ ?hold[+-] ?/g, ''), dir, `${dir}, скорость ${speed}, ${hz} Гц, ${len} px, перекос ${tilt}: вышло «${got}»`);
  }
});
test('лежащий палец это нажатие, но не раньше, чем кончился бы свайп', () => { const [m] = draw([[0, 0], [2, 1]], { speed: .1, hold: 400 }); assert(m.t === 'hold' && m.on && m.at - 1000 >= 200 && m.at - 1000 <= 290, `через ${m.at - 1000} мс`); });
test('свайп после нажатия понятен', () => { for (const len of [40, 120]) for (const [dir, [dx, dy]] of Object.entries(V)) assert.equal(names(draw([[0, 0], [1, 0], [1 + dx * len, dy * len]], { stop: 300, shake: .5 })), `hold+ ${dir} hold-`); });
test('палец ползёт: это не свайп', () => { const got = names(draw([[0, 0], [90, 0]], { speed: .06, shake: .4 })); assert(!got.includes('right'), got); });
test('три стрелки подряд, не отрывая палец', () => {
  for (const [a, b, c] of [['left', 'up', 'right'], ['down', 'right', 'up'], ['up', 'left', 'down']]) { let p = [0, 0]; const path = [p, ...[a, b, c].map(d => p = [p[0] + V[d][0] * 90, p[1] + V[d][1] * 90])];
    for (const speed of [.8, 1.5]) assert.equal(names(draw(path, { speed })).replace(/ ?hold[+-] ?/g, ' ').replace(/~/g, '').trim(), [a, b, c].join(' ')); }
});
test('варенье трут, не отрывая палец: каждый взмах засчитан', () => { for (const len of [60, 110, 170]) for (const speed of [.8, 1.6]) for (const hz of [60, 120]) { const got = names(draw([[0, 0], [len, 6], [0, -4], [len, 5], [0, 0]], { speed, hz })).replace(/ ?hold[+-] ?/g, ' ').replace(/~/g, '').trim(); assert.equal(got, 'right left right left', `${len} px, ${speed}, ${hz} Гц`); } });
test('палец вернулся: помечено как возврат', () => assert.equal(names(draw([[0, 0], [100, 0], [0, 0]], { speed: 1.2 })), 'right left~'));
test('руль: середина там, куда лёг палец, край тянется за ним, разворот сразу', () => {
  const s = new Slider(TUNE); s.down(300, 200, 0); assert.equal(s.v, 0); s.move(304, 200, 16); assert.equal(s.v, 0, 'дрожь не рулит'); s.move(314, 200, 32); assert(s.v > .04 && s.v < .2, `чуть-чуть: ${s.v}`);
  s.move(500, 200, 60); assert.equal(s.v, 1); s.move(500 - TUNE.travel - 8, 200, 80); assert(s.v < 0, 'разворот рядом'); s.up(440, 200, 90); assert.equal(s.v, 0);
});
test('короткое касание это предмет, и свайпом оно не притворяется', () => { for (const hold of [16, 64, 128, 200]) assert.equal(names(draw([[0, 0], [3, 2]], { speed: .2, hold })), 'tap', `${hold} мс`); });
test('полёт: палец вверх поднимает, вбок высоту почти не трогает', () => {
  const s = new Slider(TUNE); s.down(300, 200, 0); s.move(300, 200 - TUNE.lift, 40); assert.equal(s.w, 1); s.level(); assert.equal(s.w, 0); s.move(360, 200 - TUNE.lift + 6, 80); assert.equal(s.w, 0, 'дрожь'); s.move(360, 260, 120); assert.equal(s.w, -1);
});
test('взлёт: палец потянули вверх заранее, по подсказке, и он уже поднимает. У края экрана тоже', () => {
  for (const y of [200, 30, 310]) for (const way of [1, -1]) { const s = new Slider(TUNE); s.down(300, y, 0); s.move(330, y, 20); const { v } = s; s.level(330); assert.equal(s.w, 0, 'сам не тянет'); assert.equal(s.v, v, 'руль не сбился');
    const to = Math.max(2, Math.min(328, y - way * TUNE.lift)); s.move(330, to, 60); if (Math.abs(to - y) >= 20) assert.equal(s.w, way, `с ${y} в сторону ${way}: ${s.w}`); }
});

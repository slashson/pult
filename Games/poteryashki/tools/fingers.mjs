// Понимает ли телефон пальцы. Искусственный палец водит с дрожью, перекосом и разной скоростью.
import assert from 'node:assert/strict';
import { HOLD, Slider, Strokes, TUNE, leaps } from '../public/gestures.js';

let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, spread = v => (rnd() * 2 - 1) * v;
const test = (name, run) => { run(); console.log('Верно:', name); };
// Палец идёт по ломаной: speed px/мс, hz частота датчика, shake дрожь, stop остановка в углах, rest сколько лежал до, hold сколько лежит в конце
function draw(points, { speed = 1, hz = 60, shake = 1, stop = 0, rest = 0, hold = 0 } = {}) {
  let t = 1000, [x, y] = points[0]; const said = [], s = new Strokes(TUNE, m => { const what = m.t === 'swipe' ? leaps(m) ? 'прыжок' : null : m.t === 'hold' ? m.on ? 'держит' : 'отпустил' : null; if (what) said.push({ what, at: t - 1000 }); }), dt = 1000 / hz;
  const wait = ms => { for (let w = 0; w < ms; w += 16) { t += 16; s.tick(t); } };
  s.down(x, y, t); wait(rest);
  for (const [px, py] of points.slice(1)) {
    const n = Math.max(1, Math.round(Math.hypot(px - x, py - y) / speed / dt)), [ox, oy] = [x, y];
    for (let i = 1; i <= n; i++) { t += dt; s.tick(t); x = ox + (px - ox) * i / n; y = oy + (py - oy) * i / n; s.move(x + spread(shake), y + spread(shake), t); }
    wait(stop);
  }
  wait(hold); s.up(x, y, t); return said;
}
const names = list => list.map(m => m.what).join(' '), ray = (deg, len) => [Math.cos(deg * Math.PI / 180) * len, -Math.sin(deg * Math.PI / 180) * len];

test('свайп вверх под любым наклоном, скоростью и длиной: ровно один прыжок', () => {
  for (let deg = 20; deg <= 160; deg += 10) for (const speed of [.3, .6, 1, 2, 3.5]) for (const hz of [60, 120]) for (const len of [45, 66, 90, 160]) { const got = names(draw([[0, 0], ray(deg, len)], { speed, hz })); assert.equal(got, 'прыжок', `${deg}°, ${speed}, ${hz} Гц, ${len} px: «${got}»`); }
});
test('держит, съехал вбок и потом смахнул вверх: прыжок', () => { for (const x of [-60, 60]) assert.equal(names(draw([[0, 0], [x, 0], [x, -80]], { rest: 300, stop: 120, shake: .4 })), 'держит прыжок держит отпустил'); });
test('палец только лёг и смахнул вбок: тоже прыжок, вниз: нет', () => {
  for (const deg of [0, 5, 175, 180]) assert.equal(names(draw([[0, 0], ray(deg, 80)], { shake: .4 })), 'прыжок', `${deg}°`);
  for (const deg of [-50, -70, -90, -110, -130]) assert.equal(names(draw([[0, 0], ray(deg, 80)], { shake: .4 })), '', `${deg}°`);
});
test('прыжок засчитан раньше, чем палец подняли', () => { const [m] = draw([[0, 0], [0, -150]], { shake: 0 }); assert(m.at <= 45, `узнали за ${m.at} мс`); });
test('большой палец идёт по дуге: прыжок один', () => {
  for (const [px, py] of [[90, 260], [150, 220], [260, 90], [220, 150]]) for (const len of [50, 90, 150]) for (const speed of [.5, 1, 1.8]) {
    const r = Math.hypot(px, py), from = Math.atan2(-py, -px), path = Array.from({ length: 12 }, (_, i) => { const a = from + len / r * i / 11; return [r * Math.cos(a), r * Math.sin(a)]; });
    const got = names(draw(path, { speed })); assert.equal(got, 'прыжок', `основание ${px},${py}, путь ${len}, скорость ${speed}: «${got}»`);
  }
});
test('лежит: держит, поднял: отпустил', () => { const list = draw([[0, 0], [2, 1]], { speed: .1, hold: 500 }); assert.equal(names(list), 'держит отпустил'); assert(list[0].at <= HOLD + 60, `через ${list[0].at} мс`); });
test('держал и смахнул вверх, не поднимая палец: прыжок', () => { for (const len of [30, 60, 120]) for (const deg of [40, 70, 90, 120, 140]) assert.equal(names(draw([[0, 0], ray(deg, len)], { rest: 400, shake: .5 })), 'держит прыжок', `${deg}°, ${len}`); });
test('держит, а палец съехал: медленно не отпускает, вбок не прыгает', () => {
  for (const deg of [0, 90, 180, 270]) assert.equal(names(draw([[0, 0], ray(deg, 90)], { rest: 300, speed: .06, shake: .4 })), 'держит отпустил', `ползёт на ${deg}°`);
  for (const deg of [0, 180, 250, 270]) for (const len of [30, 60, 140]) assert.equal(names(draw([[0, 0], ray(deg, len)], { rest: 300, shake: .4, hold: 200 })), 'держит отпустил', `смахнул на ${deg}°, ${len}`);
});
test('смахнул и оставил палец: прыжок, а потом держит', () => { const list = draw([[0, 0], [0, -70]], { hold: 500 }); assert.equal(names(list), 'прыжок держит отпустил'); assert(list[1].at < 330, `схватит через ${list[1].at} мс, а прыжок длится 800`); });
test('вверх, назад и снова вверх, не поднимая палец: два прыжка', () => { for (const speed of [.7, 1.2, 2]) assert.equal(names(draw([[0, 0], [0, -90], [0, 0], [0, -90]], { speed })), 'прыжок прыжок', `скорость ${speed}`); });
test('телефон подвис посреди свайпа: прыжок всё равно один', () => {
  for (const len of [60, 90, 160]) for (const freeze of [60, 110, 200, 450]) for (let at = 1; at <= 6; at++) {
    let n = 0, t = 1000; const s = new Strokes(TUNE, m => { if (m.t === 'swipe' && leaps(m)) n++; }); s.down(0, 0, t);
    for (let i = 1; i <= 7; i++) { t += i === at ? freeze : 14; s.move(0, -len * i / 7, t); s.tick(t); } t += 14; s.up(0, -len, t); assert.equal(n, 1, `${len} px, замер ${freeze} мс в точке ${at}: ${n}`);
  }
});
test('ползунок: середина стоит, край, разворот сразу', () => {
  const s = new Slider(TUNE), R = TUNE.travel; s.down(300, 100); s.move(300 + TUNE.dead - 1, 100); assert.equal(s.v, 0); s.move(300 + TUNE.dead + 1, 100); assert(s.v >= .3);
  s.move(300 + R, 100); assert.equal(s.v, 1); s.move(300 + R * 3, 100); assert.equal(s.v, 1); s.move(300 + R * 1.6, 100); assert(s.v < 0); s.up(); assert.equal(s.v, 0);
});

// Проверка пульта без телефона: ходьба слева, действия и камера справа. Сами свайпы общие со «Вжухом».
// node Games/vdvoem/tools/fingers.mjs
import { Hand, Walk } from '../public/gestures.js';
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'Верно' : 'НЕ ТАК'}: ${name}${more === '' ? '' : ` (${more})`}`); };
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, bell = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.7;
const times = (name, need, f) => { let ok = 0; for (let i = 0; i < 2000; i++) if (f()) ok++; check(name, ok / 20 >= need, `${ok / 20}%`); };
// Смах: угол в градусах от «вправо» против часовой, длина, время, дуга. Возвращает, что услышал пульт и на какой миллисекунде
function swipe(angle, length, ms, bend = 0) {
  const said = [], s = new Hand(m => said.push({ ...m, at: t })); let t = 0; s.down(600, 200, 0);
  let X = 600, Y = 200; for (t = 8; t <= ms; t += 8) { const k = t / ms, q = k * k * (3 - 2 * k) * length, a = (angle + bend * (k - .5)) * Math.PI / 180; X = 600 + Math.cos(a) * q + bell() * .6; Y = 200 - Math.sin(a) * q + bell() * .6; s.move(X, Y, t); s.tick(t); }
  s.up(X, Y, t); return said;
}
let sum = 0, n = 0;
for (const [name, angle, dirs] of [['вверх: прыжок', 90, ['up']], ['вниз: присед', -90, ['down']]])
  times(`${name}, вслепую и криво`, 96, () => { const said = swipe(angle + bell() * 14, 45 + rnd() * 110, 70 + rnd() * 130, bell() * 25); if (said[0]?.e === 'up') { sum += said[0].at; n++; } return said.length === 1 && dirs.includes(said[0].e + (said[0].x ?? '')); });
check('прыжок слышен, не дожидаясь, пока палец поднимут', sum / n < 75, `в среднем через ${Math.round(sum / n)} мс`);
times('просто коснулся: одно касание', 99, () => { const s = [], q = new Hand(m => s.push(m.t + m.e)); q.down(600, 200, 0); q.move(600 + bell() * 4, 200 + bell() * 4, 40); q.up(600 + bell() * 4, 200 + bell() * 4, 60 + rnd() * 120); return s.filter(m => m.startsWith('act')).join() === 'actup'; });
// Камера: ведёт вбок от трети секунды до полутора, быстро или медленно, иногда туда и обратно
const drag = (side, length, ms, lean, wave) => { const said = [], s = new Hand(m => said.push(m)); s.down(600, 200, 0); let X, Y, t; for (t = 8; t <= ms; t += 8) { const k = t / ms, q = wave ? Math.sin(k * 4.6) * length : k * k * (3 - 2 * k) * length; X = 600 + side * q + bell() * .6; Y = 200 + Math.abs(q) * lean + bell() * .6; s.move(X, Y, t); s.tick(t); } s.up(X, Y, t); return { said, X }; };
const clean = ({ said, X }) => !said.some(m => m.t === 'act') && Math.abs(said.reduce((a, m) => a + (m.dx ?? 0), 0) - (X - 600)) < 1;
times('повёл вбок, коротко или долго: только камера, и ни пикселя не потеряно', 99, () => clean(drag(rnd() < .5 ? 1 : -1, 20 + rnd() * 280, 80 + rnd() * 1300, bell() * .22, false)));
times('камера туда и обратно: ни прыжка, ни приседа', 99, () => clean(drag(rnd() < .5 ? 1 : -1, 70 + rnd() * 120, 300 + rnd() * 1100, bell() * .2, true)));
{ let far = 0, late = 0; for (let i = 0; i < 300; i++) { const s = new Hand(m => { if (m.t === 'turn' && !late) late = X; }); let X = 0; late = 0; const v = .1 + rnd() * .5; s.down(0, 0, 0); for (let t = 8; t < 400 && !late; t += 8) { X = t * v; s.move(X, bell(), t); } far = Math.max(far, late); } check('камера берётся сразу', far < 16, `не дальше ${far.toFixed(0)} px`); }
times('прыжок камеру не дёргает', 99, () => !swipe(90 + bell() * 14, 45 + rnd() * 110, 70 + rnd() * 130, bell() * 25).some(m => m.t === 'look'));
times('присел, держит и ведёт вбок: камера, и дед всё ещё сидит', 97, () => { const said = [], s = new Hand(m => said.push(m)); let t = 0; s.down(600, 150, 0); for (; t < 100; t += 8) { s.move(600 + bell(), 150 + t * .7, t); s.tick(t); } for (; t < 400; t += 8) s.tick(t); const a = s.low; for (let i = 0; i < 60; i++, t += 8) { s.move(600 + i * 2.2, 218 + bell(), t); s.tick(t); } return a && s.low && s.turning && said.filter(m => m.t === 'act').length === 1; });
const near = (a, b, d = .03) => Math.abs(a - b) < d;
{ const w = new Walk(200, 200); w.move(203, 204); check('палец лёг и дрожит: стоит', w.run.join() === '0,0'); w.move(200, 186); const a = -w.run[1]; check('чуть повёл: идёт тихо', a > .35 && a < .8, a.toFixed(2)); }
times('повёл в любую сторону: идёт туда же', 100, () => { const w = new Walk(200, 200), a = rnd() * 6.283, r = 34 + rnd() * 90; w.move(200 + Math.sin(a) * r, 200 - Math.cos(a) * r); return near(w.run[0], Math.sin(a)) && near(w.run[1], -Math.cos(a)); });
{ const w = new Walk(200, 200); w.move(340, 200); w.move(160, 200); check('середина стоит на месте, пока палец не подняли', w.x === 200 && w.y === 200 && near(w.run[0], -1)); }
console.log(bad ? `Не так: ${bad}` : 'Всё верно'); process.exitCode = bad ? 1 : 0;

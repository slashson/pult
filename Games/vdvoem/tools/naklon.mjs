// Проверка наклона телефона: node Games/vdvoem/tools/naklon.mjs
import { FULL, makeNaklon, roll } from '../public/naklon.js';
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'Верно' : 'НЕ ТАК'}: ${name}${more === '' ? '' : ` (${more})`}`); }, RAD = Math.PI / 180;
// Держим телефон: lean 0 лежит экраном вверх, 90 стоит. tilt: правый край ниже на столько градусов. side: где у телефона право пульта. Отдаёт углы, как их отдал бы браузер
function hold(lean, tilt, side) {
  const l = lean * RAD, t = tilt * RAD, spin = ([x, y, z]) => [x * Math.cos(t) + z * Math.sin(t), y, -x * Math.sin(t) + z * Math.cos(t)], right = spin([1, 0, 0]), up = spin([0, Math.cos(l), Math.sin(l)]), face = spin([0, -Math.sin(l), Math.cos(l)]), flip = v => v.map(q => -q);
  const [X, Y] = { '-y': [up, flip(right)], '+y': [flip(up), right], '+x': [right, up] }[side], [a, b, c] = [X[2], Y[2], face[2]]; let beta = Math.asin(Math.max(-1, Math.min(1, b))); const k = Math.sqrt(1 - b * b) || 1e-9; let gamma = Math.atan2(-a / k, c / k);
  if (c < 0) { beta = Math.PI - beta; gamma = Math.atan2(a / k, -c / k); } return { beta: beta / RAD, gamma: gamma / RAD };
}
const ways = [['боком, верх телефона слева', '-y', 90, false], ['боком, верх телефона справа', '+y', 270, false], ['поворот экрана выключен', '-y', 0, true], ['стоймя', '+x', 0, false]];
for (const [name, side, angle, turned] of ways) { const miss = []; for (const lean of [0, 15, 30, 45, 60, 75, 89, 100]) for (const tilt of [-40, -17, -5, 0, 5, 17, 40]) { const got = roll(hold(lean, tilt, side), angle, turned); if (Math.abs(got - tilt) > .6) miss.push(`${lean}/${tilt}: ${got.toFixed(1)}`); } check(`${name}: вправо это плюс, как ни держи`, !miss.length, miss.slice(0, 4).join(', ')); }
{ let tell, clock = 0; const from = { addEventListener: (_, f) => { tell = f; } }, tilt = makeNaklon({ turned: () => true, from, now: () => clock }), send = (lean, deg) => tell(hold(lean, deg, '-y')), wait = (ms, step = 16) => { let v = 0; for (let t = 0; t < ms; t += step) { clock += step; v = tilt.read(); } return v; };
  check('датчика ещё не было: наклон выключен', !tilt.on && tilt.read() === 0); tell({ beta: null, gamma: null }); check('пустой ответ датчика не считается', !tilt.on);
  send(50, 12); check('датчик заговорил, за ноль взял то, как держат', tilt.on && Math.abs(wait(200)) < .02); send(50, 12 + FULL); const v = wait(200); check('одно событие, и дальше тишина: полный ход', v > .98, v); check('держит ровно две секунды: ход не пропал', wait(2000) > .98 && tilt.on); tilt.center(); check('палец лёг: снова ноль', tilt.read() === 0 && Math.abs(wait(300)) < .02);
  wait(2500); send(50, 12); const w = wait(200); check('долго молчал и повернул обратно: полный ход влево', w < -.98, w); send(50, 12 + FULL * 1.5); const h = wait(200); check('половина хода', Math.abs(h - .5) < .02, h);
  tilt.center(); send(50, 12 + FULL * 1.5 + 8.5); const a = wait(48), slow = makeNaklon({ turned: () => true, from: { addEventListener: (_, f) => { tell = f; } }, now: () => clock }); send(50, 0); slow.center(); send(50, 8.5); clock += 48; const b = slow.read(); check('при любой частоте кадров одинаково', Math.abs(a - b) < .02, `${a} и ${b}`); }
console.log(bad ? `Не так: ${bad}` : 'Всё верно'); process.exitCode = bad ? 1 : 0;

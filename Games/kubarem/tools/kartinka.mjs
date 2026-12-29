// Картинка без экрана: поза героя, цвета, раздвигание надписей. node Games/kubarem/tools/kartinka.mjs
import { LOOK, makePose, mul, around, place, pose, react, rest } from '../public/pose.js';
import { box, disc, makeHero, makeWorld, press, step } from '../public/sim.js';
import { spread } from '../public/hud.js';
import { makeCourse } from '../public/course.js';
import { groundGeometry, inside } from '../public/floor.js';

let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'Верно' : 'НЕ ТАК'}: ${name}${more === '' ? '' : ` (${more})`}`); }, { abs, max, min, PI } = Math;
// Настоящая физика: ровный пол, герой делает, что велит script. Каждый кадр: герой, поза, числа для рисования
function run(seconds, script, { dt = 1 / 60, bodies = [box(0, 0, 0, 200, 200)] } = {}) {
  const said = [], p = makePose(1), w = makeWorld({ bodies, marks: [{ z: 0, y: 0, x0: -5, x1: 5, place: 0 }] }, (what, o, v) => { said.push([what, w.t]); react(p, what, v); }), o = makeHero(0, 0, 0, { seat: 0, man: true, done: null }), log = [];
  for (let t = 0; t < seconds; t += dt) { script(t, o); step(w, [o], dt); const steps = pose(p, o, dt); log.push({ t, o: { ...o }, p: { ...p }, k: place(p, o), steps }); } return Object.assign(log, { said });
}
const low = k => k.h - rest(k.q) * k.sy, go = z => (t, o) => { o.iz = z; };
{
  const log = run(2, go(1)).slice(30);
  check('на бегу тело ровно над физикой', log.every(l => l.k.x === l.o.x && l.k.z === -l.o.z));
  check('ступни не ниже пола', log.every(l => l.k.feet.every(f => f.y >= 0)));
  check('низ тела выше пола', min(...log.map(l => low(l.k))) > .12, `${min(...log.map(l => low(l.k))).toFixed(2)} м`);
  const n = log.reduce((n, l) => n + l.steps.length, 0) / (log.length / 60); check('шагов в секунду на полном ходу', n > 9 && n < 12, n.toFixed(1));
  check('наклон вперёд на бегу', abs(log.at(-1).p.lean - LOOK.lean) < .01, `${(log.at(-1).p.lean * 57.3).toFixed(1)}°`);
}
{
  let done = false; const log = run(1.9, (t, o) => { o.iz = 1; if (t > .5 && !done) { done = true; press(o); } }), air = log.filter(l => !l.o.on), after = log.slice(log.findIndex(l => l === air.at(-1)));
  check('вытянулся в прыжке', max(...air.map(l => l.k.sy)) > 1.1 && max(...air.map(l => l.k.sy)) < 1.24, max(...air.map(l => l.k.sy)).toFixed(2));
  const squat = min(...after.map(l => l.k.sy)), calm = after.findLastIndex(l => abs(l.k.sy - 1) > .03) / 60; check('сжался при посадке и быстро успокоился', squat > .64 && squat < .8 && calm < .3, `до ${squat.toFixed(2)}, спокоен через ${calm.toFixed(2)} с`);
  const wide = max(...log.map(l => l.k.sx)) * LOOK.size / 2; check('видимое тело не шире физики', wide < .5, `${wide.toFixed(2)} м при радиусе 0,45`);
}
{
  const log = run(1.5, (t, o) => { o.iz = t < .7 ? 1 : -1; }), from = log.findIndex(l => l.t >= .7), k = log.slice(from).findIndex(l => abs(abs(l.p.yaw) - PI) < .31) / 60; check('развернулся лицом назад', k > 0 && k < .3, `90% за ${k.toFixed(2)} с после пальца`);
}
{ // стрелка сбивает: катится костью, вскакивает прямо
  const bar = box(0, .65, 4, 11.8, .5, { h: .5, hit: true, move: (t, p) => { p.z = 4 - t * 6; } }), log = run(2.4, () => {}, { bodies: [box(0, 0, 0, 200, 200), bar] }), down = log.filter(l => l.o.roll > 0);
  check('стрелка сбила', down.length > 20, `катится ${(down.length / 60).toFixed(2)} с`); if (down.length) {
    check('кость не проваливается в пол', down.every(l => l.k.h - rest(l.k.q) > -1e-6)); let turn = 0; for (let i = 1; i < down.length; i++) turn += 2 * Math.acos(min(1, abs(down[i - 1].k.q.reduce((s, v, j) => s + v * down[i].k.q[j], 0)))); check('кувыркается, а не едет', turn / 6.283 > .8, `${(turn / 6.283).toFixed(1)} оборота`);
    check('встал прямо', abs(rest(log.at(-1).k.q) - .4) < .02); const jump = max(...log.slice(1).map((l, i) => abs(l.k.h - log[i].k.h))); check('середина тела не скачет', jump < .16, `за кадр не больше ${jump.toFixed(2)} м`);
  }
}
{ const at = dt => { let d = false; return run(1.45, (t, o) => { o.iz = 1; if (t > .5 && !d) { d = true; press(o); } }, { dt }).at(-1).k.sy; }, a = at(1 / 120), b = at(1 / 30); check('30 и 120 кадров в секунду похожи', abs(a - b) < .08, `${a.toFixed(2)} и ${b.toFixed(2)}`); }
{ const p = makePose(2), o = makeHero(0, 0, 0, { seat: 0, done: null }), a = JSON.stringify(place(p, o)); pose(p, o, 0); check('на паузе поза стоит', JSON.stringify(place(p, o)) === a); react(p, 'back'); check('вернулся: появляется сверху', place(p, o).up > 2.5 && place(p, o).grow < .2); for (let i = 0; i < 30; i++) pose(p, o, 1 / 60); check('и встаёт на место в полный рост', place(p, o).grow === 1 && place(p, o).up === 0); }
check('на углу кость выше, чем на грани', rest([0, 0, 0, 1]) === .4 && rest(mul(around(1, 0, 0, .6155), around(0, 0, 1, PI / 4))) > .55);
{ // надписи: четверо в куче, у края, друг под другом
  const r = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(7), over = (a, b) => abs(a.x - b.x) < (a.w + b.w) / 2 && a.y < b.y + b.h && b.y < a.y + a.h; let hit = 0, out = 0; const N = 4000;
  for (let i = 0; i < N; i++) { const list = Array.from({ length: 4 }, () => ({ x: 800 + r() * 260, y: 300 + r() * 760, w: 90 + r() * 200, h: 40 })); spread(list, 1070); if (list.some((a, k) => list.some((b, j) => j > k && over(a, b)))) hit++; if (list.some(a => a.y < 0 || a.y + a.h > 1071)) out++; }
  check('имена не налезают друг на друга', hit / N < .005, `${hit} куч из ${N}`); check('имена не уходят с экрана', !out, `${out} из ${N}`);
}
{ // белая кромка есть там, где можно упасть, и её нет на стыке двух плит
  const course = makeCourse(), FLOOR = new Set(['floor', 'ditch', 'bridge', 'disc', 'step', 'still', 'finish']), list = course.bodies.filter(b => FLOOR.has(b.role) && !b.move), at = performance.now(), g = groundGeometry(list.map(b => ({ b, tone: '#336699', flank: '#6633ff' }))), ms = performance.now() - at;
  const P = g.attributes.position, C = g.attributes.tone, F = g.attributes.face, white = []; for (let i = 0; i < P.count; i += 6) if (F.getX(i) === 3 && C.getX(i) > .99 && C.getY(i) > .9) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = i; k < i + 6; k++) { x0 = min(x0, P.getX(k)); x1 = max(x1, P.getX(k)); z0 = min(z0, -P.getZ(k)); z1 = max(z1, -P.getZ(k)); } white.push([x0, x1, z0, z1, P.getY(i)]); }
  const rim = (x, y, z, thin = 99) => white.some(([a, b, c, d, h]) => min(b - a, d - c) < thin && x >= a - .03 && x <= b + .03 && z >= c - .03 && z <= d + .03 && abs(h - y) < .12), top = (x, z) => max(-99, ...list.filter(b => inside(b, x, z)).map(b => b.y)); let miss = 0, extra = 0, edges = 0, flat = 0;
  for (const b of list) if (!b.r && !b.a) for (const [side, x, z, nx, nz] of [0, 1, 2, 3].flatMap(s => Array.from({ length: 9 }, (_, i) => { const k = (i + .5) / 9 * 2 - 1; return s === 0 ? [s, b.x + b.hx * k, b.z + b.hz, 0, 1] : s === 1 ? [s, b.x + b.hx * k, b.z - b.hz, 0, -1] : s === 2 ? [s, b.x + b.hx, b.z + b.hz * k, 1, 0] : [s, b.x - b.hx, b.z + b.hz * k, -1, 0]; }))) {
    if (top(x - nx * .1, z - nz * .1) > b.y + .05) continue; const out = top(x + nx * .1, z + nz * .1), here = rim(x - nx * .1, b.y, z - nz * .1); if (out < b.y - .3) { edges++; if (!here) miss++; } else if (abs(out - b.y) < .1) { flat++; if (rim(x - nx * .1, b.y, z - nz * .1, .5) && [-.35, .35].every(q => top(x + nx * .1 + nz * q, z + nz * .1 + nx * q) > b.y - .3)) extra++; }
  }
  check('кромка есть у каждого края, с которого можно упасть', edges > 100 && !miss, `без кромки ${miss} из ${edges}`); check('на стыках плит кромки нет', flat > 20 && !extra, `лишних ${extra} из ${flat}`); check('пол собирается быстро', ms < 400, `${ms.toFixed(0)} мс, ${(P.count / 3 / 1000).toFixed(0)} тыс. треугольников`);
}
console.log(bad ? `Не так: ${bad}` : 'Всё верно'); process.exitCode = bad ? 1 : 0;

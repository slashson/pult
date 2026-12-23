// Понимает ли телефон пальцы: node Games/tararam/tools/fingers.mjs [сколько жестов на строку]
// Искусственный палец похож на живой: ложится с перекатом, медлит, ведёт косо и по дуге, дрожит, датчик опрашивает его 60–120 раз в секунду,
// а браузер отдаёт точки пачками раз в кадр. Время считаем от начала движения до того мига, когда сообщение ушло.
import assert from 'node:assert/strict';
import { AFTER, HOLD, Hands, Slider, TUNE } from '../public/gestures.js';

const N = +(process.argv[2] ?? 4000), W = 844, FRAME = 1000 / 60;
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, spread = v => (rnd() * 2 - 1) * v, among = (a, b) => a + rnd() * (b - a);
const bell = (mid, sd, lim = 2.6) => { for (;;) { const v = Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()); if (Math.abs(v) <= lim) return mid + v * sd; } };
const ANGLE = { up: 90, right: 0, left: 180, down: -90 };

/* ---------- искусственный палец ---------- */
// Дорожка: точки { x, y, t }, конец пути stay мс лежит. steps: { deg, len, speed, bow } или { wait }
// flick: палец отрывают на ходу, поэтому он только разгоняется. Иначе разгон и торможение
function track({ x = 640, y = 220, dwell = among(10, 70), roll = 5, steps, shake = .5, stay = 0, flick = !stay }) {
  const path = [{ x, y, t: 0 }]; let t = 0;
  const put = (nx, ny, nt) => path.push({ x: x = nx, y: y = ny, t: t = nt });
  const a = rnd() * 7, r = rnd() * roll; put(x + Math.cos(a) * r, y + Math.sin(a) * r, Math.min(dwell, 30)); if (dwell > 30) put(x, y, dwell);
  const from = t;
  steps.forEach((s, i) => {
    if (s.wait) { put(x + spread(1.5), y + spread(1.5), t + s.wait); return; }
    const last = i === steps.length - 1 && flick, ms = s.len / s.speed, n = 24, ox = x, oy = y, ot = t, bow = s.bow ?? 0, q = s.deg * Math.PI / 180, [ux, uy] = [Math.cos(q), -Math.sin(q)];
    for (let k = 1; k <= n; k++) { const u = k / n, way = (last ? u ** 1.5 : u * u * (3 - 2 * u)) * s.len, off = 4 * bow * (way / s.len) * (1 - way / s.len); put(ox + ux * way - uy * off, oy + uy * way + ux * off, ot + ms * u); }
  });
  if (stay) put(x + spread(2), y + spread(2), t + stay);
  return { path, shake, from };
}
const where = (path, t) => { let i = 1; while (i < path.length - 1 && path[i].t < t) i++; const a = path[i - 1], b = path[i], k = Math.max(0, Math.min(1, (t - a.t) / Math.max(1e-6, b.t - a.t))); return [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k]; };
// Водит сразу несколько пальцев: list из { path, shake, start, lift }. Возвращает всё, что ушло бы на телевизор
function play(list, { hz = among(60, 121), fps = FRAME } = {}) {
  const said = []; let now = 0, r = 0; const hands = new Hands(m => { if (m.t === 'swipe' || m.t === 'tap') said.push({ e: m.dir ?? 'tap', at: now }); if (m.t === 'hold') said.push({ e: 'лежит', at: now }); }); hands.w = W;
  const step = 1000 / hz, phase = rnd() * step, fingers = list.map((f, id) => ({ ...f, id, start: f.start ?? 0, end: (f.start ?? 0) + f.path.at(-1).t, next: (f.start ?? 0) + phase, state: 0, was: [] }));
  const mark = () => { if (hands.r !== r) { r = hands.r; said.push({ r, at: now }); } }, last = Math.max(...fingers.map(f => f.end)) + 60;
  for (let frame = rnd() * fps; frame < last; frame += fps) { // нажал и отпустил: сразу. Движения: пачкой в начале кадра
    for (const f of fingers) {
      const o = f.start;
      if (f.state === 0 && o <= frame) { now = o; const p = f.path[0]; hands.down(f.id, p.x, p.y, now); f.state = 1; mark(); }
      if (f.state !== 1) continue;
      const lift = f.end <= frame, until = lift ? f.end : frame; now = until;
      for (; f.next < until; f.next += step) { const [x, y] = where(f.path, f.next - o), at = [Math.round((x + bell(0, f.shake)) * 2) / 2, Math.round((y + bell(0, f.shake)) * 2) / 2]; if (String(at) !== String(f.was)) hands.move(f.id, ...(f.was = at), now); }
      mark();
      if (lift) { hands.up(f.id, ...where(f.path, f.end - o), now); f.state = 2; mark(); }
    }
    now = frame; hands.tick(now); mark();
  }
  return { said, hands, acts: said.filter(m => m.e && m.e !== 'лежит') };
}

/* ---------- таблица ---------- */
const rows = [], pct = (list, k) => list.length ? Math.round([...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * k))]) : null;
// make: жест и что должно выйти. need: доля верных, ниже которой проверка падает. quick: медиана времени, выше которой падает
function row(name, need, make, { quick, n = N } = {}) {
  let ok = 0; const ms = [], bad = {};
  for (let i = 0; i < n; i++) {
    const g = make(i), { said, acts } = play(g.list, g.how), got = acts.map(m => m.e).join(' '), right = g.want.includes(got) && (!g.also || g.also(said, acts));
    if (right) { ok++; const m = g.time ? g.time(said, acts) : acts[0]?.at - g.from; if (Number.isFinite(m)) ms.push(m); } else bad[got || 'ничего'] = (bad[got || 'ничего'] ?? 0) + 1;
  }
  const worst = Object.entries(bad).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k} ${(v / n * 100).toFixed(1)}`).join(', ');
  rows.push({ name, ok: ok / n, need, mid: pct(ms, .5), late: pct(ms, .95), quick, worst });
}
const len = () => Math.max(28, Math.min(170, Math.exp(bell(Math.log(64), .38)))), pace = () => Math.max(.35, Math.min(3, Math.exp(bell(Math.log(.95), .42)))); // вслепую ведут коротко, в среднем 66 px, и по-разному быстро
// Большой палец ходит по дуге: «вверх» чаще уходит от основания, вбок провисает
const swipe = (dir, tilt, more = {}) => { const l = more.len ?? len(); return { deg: ANGLE[dir] + tilt, len: l, speed: more.speed ?? pace(), bow: spread(l * .11) }; };
const one = (dir, tilt, more = {}) => { const g = track({ steps: [swipe(dir, tilt, more)], ...more }); return { list: [g], from: g.from, want: [dir], how: more.how }; };
const lean = { up: () => -bell(7, 15), left: () => bell(4, 14), right: () => bell(6, 13), down: () => bell(0, 12) };

for (const [dir, word] of [['up', 'вверх, прыжок'], ['left', 'влево, бац'], ['right', 'вправо, бац'], ['down', 'вниз, плюх']]) row(word, .97, () => one(dir, lean[dir]()), { quick: 60 });
row('вверх с обычной скоростью 0,8–1,2', .97, () => one('up', lean.up(), { speed: among(.8, 1.2) }), { quick: 50 });
row('вверх косо, 30–45° от вертикали', .95, () => one('up', (rnd() < .7 ? -1 : 1) * among(30, 45)));
row('вбок косо вверх, до 32°', .95, () => rnd() < .5 ? one('right', among(20, 32)) : one('left', -among(20, 32)));
row('вбок косо вниз, до 42°', .95, () => rnd() < .5 ? one('right', -among(20, 42)) : one('left', among(20, 42)));
row('короткие, 18–30 px', .97, () => { const dir = Object.keys(ANGLE)[Math.floor(rnd() * 4)]; return one(dir, lean[dir]() * .8, { len: among(18, 30) }); });
row('медленные, 0,2–0,35 px/мс', .97, () => { const dir = Object.keys(ANGLE)[Math.floor(rnd() * 4)]; return one(dir, lean[dir](), { speed: among(.2, .35), len: among(45, 90) }); });
row('сильная дрожь', .97, () => { const dir = Object.keys(ANGLE)[Math.floor(rnd() * 4)]; return one(dir, lean[dir]() * .8, { shake: 1.6 }); });
row('старый телефон: 30 кадров, датчик 60 Гц', .97, () => { const dir = Object.keys(ANGLE)[Math.floor(rnd() * 4)]; return one(dir, lean[dir]() * .8, { how: { hz: 60, fps: 1000 / 30 } }); });
const lone = (ms, roll) => track({ dwell: 0, roll, steps: [{ wait: ms }] });
row('касание 40–170 мс, перекат до 9 px', .98, () => { const g = lone(among(40, 170), 9); return { list: [g], from: g.path.at(-1).t, want: ['tap'] }; });
row('лёг и лежит: 2 без лишнего', .99, () => { const g = lone(among(300, 1500), 8); return { list: [g], want: [''], also: said => said.filter(m => m.r).map(m => m.r).join() === '1,2', time: said => said.find(m => m.r === 2).at }; });
row('лежит и медленно сползает', .99, () => { const g = track({ dwell: 200, steps: [{ deg: rnd() * 360, len: among(20, 70), speed: among(.02, .08) }], stay: 200 }); return { list: [g], want: [''], also: said => said.filter(m => m.r !== undefined).map(m => m.r).join() === '1,2,0', time: () => NaN }; });
row('лежал и смахнул вверх', .97, () => { const g = track({ dwell: among(180, 900), steps: [swipe('up', lean.up())] }); return { list: [g], from: g.from, want: ['up'] }; });
row('лежал и смахнул вбок', .97, () => { const dir = rnd() < .5 ? 'left' : 'right', g = track({ dwell: among(180, 900), steps: [swipe(dir, lean[dir]())] }); return { list: [g], from: g.from, want: [dir] }; });
// Палец доехал и остался: r должно быстро стать 2. Время от остановки
row('вверх и палец остался: парит', .97, () => { const g = track({ steps: [swipe('up', lean.up())], stay: among(250, 900) }), stop = g.path.at(-2).t; return { list: [g], want: ['up'], also: said => said.at(-2)?.r === 2, time: said => said.filter(m => m.r === 2).at(-1).at - stop }; });
const chain = (dirs, wait, more = {}) => { const g = track({ steps: dirs.flatMap((d, i) => [...i && wait ? [{ wait: typeof wait === 'function' ? wait() : wait }] : [], swipe(d, lean[d]() * .7, { len: among(50, 95), speed: among(.6, 1.6), ...more })]) }); return { list: [g], from: g.from }; };
row('вверх и сразу вбок, не отрывая', .97, () => { const d = rnd() < .5 ? 'left' : 'right'; return { ...chain(['up', d]), want: [`up ${d}`] }; });
row('вбок и сразу вверх, не отрывая', .97, () => { const d = rnd() < .5 ? 'left' : 'right'; return { ...chain([d, 'up']), want: [`${d} up`] }; });
row('вверх, полежал, вбок', .97, () => { const d = rnd() < .5 ? 'left' : 'right'; return { ...chain(['up', d], () => among(100, 500)), want: [`up ${d}`] }; });
row('вверх, полежал, вниз: плюх', .97, () => ({ ...chain(['up', 'down'], () => among(400, 900)), want: ['up down'] }));
row('вверх и сразу далеко вниз: плюх', .95, () => { const l = among(40, 60), v = among(.8, 1.6), g = track({ steps: [swipe('up', lean.up() * .6, { len: l, speed: v }), swipe('down', spread(8), { len: l + among(50, 80), speed: v })] }); return { list: [g], from: g.from, want: ['up down'] }; });
const home = (dir, wait) => { const s = swipe(dir, lean[dir]() * .8), back = { deg: s.deg + 180 + spread(14), len: s.len * among(.7, 1.1), speed: among(.35, 1.4) }; return [s, ...wait ? [{ wait }] : [], back]; };
row('смахнул и вернулся: одно действие', .97, () => { const dir = Object.keys(ANGLE)[Math.floor(rnd() * 4)], g = track({ steps: home(dir, rnd() < .5 ? 0 : among(10, 120)) }); return { list: [g], from: g.from, want: [dir] }; });
row('вверх, назад, вверх: два прыжка', .97, () => { const g = track({ steps: [...home('up', 0), swipe('up', lean.up())] }); return { list: [g], from: g.from, want: ['up up'] }; });
row('вверх, полежал, тихо вернулся', .97, () => { const s = swipe('up', lean.up() * .8), g = track({ steps: [s, { wait: among(400, 900) }, { deg: s.deg + 180, len: s.len, speed: among(.08, .2) }], stay: 100 }); return { list: [g], from: g.from, want: ['up'] }; });
// Частые действия: каждый раз палец поднимают
row('шесть действий подряд за 1,5 с', .9, () => {
  const names = Array.from({ length: 6 }, () => ['up', 'left', 'right', 'down', 'tap'][Math.floor(rnd() * 5)]); let start = 0;
  const list = names.map(name => { const g = name === 'tap' ? lone(among(40, 110), 6) : track({ dwell: among(5, 40), steps: [swipe(name, lean[name]() * .7, { len: among(40, 90), speed: among(.8, 1.8) })] }); g.start = start; start += g.path.at(-1).t + among(60, 130); return g; });
  return { list, want: [names.join(' ')], time: () => NaN };
});
// Левый палец бежит и дрожит, правый работает. Ладонь лежит у правого края раньше пальца, позже или одна
const run = ms => ({ ...track({ x: 160, y: 230, dwell: 20, steps: [{ deg: 0, len: 60, speed: .8 }, { wait: ms }] }), start: 0 });
row('на бегу: левый ведёт, правый смахивает', .97, () => { const dir = Object.keys(ANGLE)[Math.floor(rnd() * 4)], g = track({ steps: [swipe(dir, lean[dir]())] }); g.start = 150; return { list: [run(600), g], from: g.from + 150, want: [dir] }; });
const palm = (ms, start = 0) => ({ ...track({ x: W - among(2, 20), y: among(120, 340), dwell: 0, roll: 4, steps: [{ wait: ms }], shake: 1 }), start });
row('ладонь у края, а палец смахивает', .97, () => { const dir = Object.keys(ANGLE)[Math.floor(rnd() * 4)], g = track({ x: 700, steps: [swipe(dir, lean[dir]())] }); g.start = among(0, 300); return { list: [palm(900, rnd() < .5 ? 0 : g.start * .5), g], from: g.from + g.start, want: [dir], also: said => !said.some(m => m.r === 2) || said.find(m => m.r === 2).at > g.start }; });
row('одна ладонь у края: молчим', .99, () => ({ list: [palm(among(100, 1200))], want: [''], also: said => !said.length, time: () => NaN }));

const cell = (s, n) => String(s).padEnd(n), num = (s, n) => String(s ?? '').padStart(n);
console.log(`Жестов на строку: ${N}. Время от начала движения (у касания от подъёма, у «лежит» от касания, у «остался» от остановки).\n`);
console.log(`${cell('Жест', 42)}${num('верно', 7)}${num('мс, обычно', 12)}${num('95 % до', 9)}   чем ошибся, %`);
for (const r of rows) console.log(`${cell(r.name, 42)}${num((r.ok * 100).toFixed(1), 7)}${num(r.mid, 12)}${num(r.late, 9)}   ${r.worst}`);

/* ---------- то, что обязано быть верно всегда ---------- */
const test = (name, fn) => { fn(); console.log('Верно:', name); };
console.log('');
test('ползунок: середина стоит, край, разворот сразу', () => {
  const s = new Slider(), R = TUNE.travel; s.down(300, 100); s.move(300 + TUNE.dead - 1, 100); assert.equal(s.v, 0); s.move(300 + TUNE.dead + 1, 100); assert(s.v >= .3);
  s.move(300 + R, 100); assert.equal(s.v, 1); s.move(300 + R * 3, 100); assert.equal(s.v, 1); s.move(300 + R * 1.6, 100); assert(s.v < 0); s.up(); assert.equal(s.v, 0);
});
test('ладонь слева лежит, ведёт палец', () => {
  const h = new Hands(() => {}); h.w = W; h.down(1, 12, 300, 0); h.move(1, 20, 300, 20); assert.equal(h.v, 0, 'ладонь перекатилась');
  h.down(2, 150, 220, 40); h.move(2, 200, 220, 80); assert.equal(h.v, 1); h.up(2, 200, 220, 90); assert.equal(h.v, 0);
});
test('палец слева не мешает правому, правый левому', () => {
  const said = [], h = new Hands(m => said.push(m)); h.w = W; h.down(1, 380, 200, 0); h.move(1, 420, 200, 30); assert.equal(h.v, 1); h.down(2, 470, 200, 40); assert.equal(h.fingers.get(2).side, 'right');
  h.move(1, 500, 200, 60); assert.equal(h.v, 1, 'левый заехал направо и всё ещё ведёт'); assert.equal(h.r, 1);
});
test('телефон подвис посреди свайпа: действие всё равно одно', () => {
  for (const len of [60, 90, 160]) for (const freeze of [60, 110, 200, 450]) for (let at = 1; at <= 6; at++) {
    let n = 0, t = 1000; const h = new Hands(m => { if (m.t === 'swipe') n++; }); h.w = W; h.down(1, 600, 300, t);
    for (let i = 1; i <= 7; i++) { t += i === at ? freeze : 14; h.move(1, 600, 300 - len * i / 7, t); h.tick(t); } t += 14; h.up(1, 600, 300 - len, t); assert.equal(n, 1, `${len} px, замер ${freeze} мс в точке ${at}: ${n}`);
  }
});
test('звонок посреди свайпа и касания: ничего не нажалось', () => { const said = [], h = new Hands(m => said.push(m)); h.w = W; h.down(1, 600, 200, 0); h.move(1, 604, 196, 20); h.cancel(1); assert.equal(said.length, 0); assert.equal(h.r, 0); });
test('пороги', () => { assert(HOLD + FRAME <= 122); assert(AFTER + FRAME <= 80); });
const fail = rows.filter(r => r.ok < r.need || r.quick && r.mid > r.quick);
for (const r of fail) console.log(`НЕ ДОТЯНУЛИ: ${r.name}: ${(r.ok * 100).toFixed(1)} %, ${r.mid} мс, а нужно ${r.need * 100} %${r.quick ? `, ${r.quick} мс` : ''}`);
process.exit(fail.length ? 1 : 0);

// Макушка ёлки гнётся. Бородатый чихнул в неё изо всех сил, и она валится в угол к окну вместе с тем, кто на ней сидит. Там с карниза свисает петля от верёвки, которой ёлку когда-то привязывали.
// Седой цепляет петлю зубом, и ёлка остаётся согнутой, как рогатка: ветки теперь ступеньки, по ним к нему забирается бородатый. Седой отпускает нитку, и всех, кто на макушке, бросает через весь зал на дверную ручку.
// Чихнули слабо или в другую сторону: качнулась и встала. Чихнул сам, сидя на макушке: она гнётся в другую сторону от чиха, как и пылесос под ним.
// Как устроено. b: наклон макушки вектором (радианы, куда по x и по z). Почти прямая (mode 'rest'): ящики в level.solids стоят как всегда, а качание только на картинке, и стоящий дед качается с ней.
// Согнулась: ящики убраны, кто был на ней, того она держит (o.held, free: чих, зуб и прыжок работают) и везёт. Держит петля: ветки, макушка и звезда это площадки (plates), по ним ходят как по обычным.
// Здесь только правила. Рисует elka-vid.js, звучит elka-zvuk.js, проверяет tools/elka.mjs
import { FEEL, HALF, TALL } from './sim.js';
import { over } from './povorot.js';
import { makeZvuk } from './elka-zvuk.js';

const { min, max, abs, hypot, sin, cos, atan2, sqrt, exp, round, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (dt, k) => 1 - exp(-dt * k), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); }, RAD = PI / 180;
export const ELKA = { // клетки комнаты, секунды, градусы
  root: 41, long: 26.2,     // отсюда гнётся и столько до верха звезды
  way: [-.58, .815],        // в угол к окну
  bend: 92, hold: 99,       // докуда валит полный чих и докуда дотягивает нитка
  full: .72,                // с какой силы чих считается полным. Слабее: качнётся на свою долю
  aside: 34,                // в другие стороны гнётся не дальше этого
  corner: .55,              // косинус: чих примерно в угол валит точно в угол
  push: 5.5, kick: 6,       // как быстро ложится и с какого рывка начинает
  stay: 1.75, wait: 4.5,    // сколько лежит в углу, пока её не держат. Седой достал зуб: лежит до wait
  swing: 3.6, calm: .2, tame: .32, air: 1.1, // как быстро качается, как скоро стихает сама и с дедами на ней, и сопротивление воздуха на большой скорости
  small: 5,                 // качается меньше: стоит, по ней ходят как обычно
  leaf: .3, tip: .17,       // насколько ветки наклоняются вместе со стволом: нижняя и верхняя
  whip: .34, off: 40,       // отпустили: за столько секунд выпрямляется, и на таком наклоне деды отрываются
  fly: 2.25, g: 42.5,       // сколько летят до ручки и как быстро падают
  rope: { x: -14, z: 26.2, top: 86, y: 55, r: 1.3 }, // верёвка у окна: где висит относительно ствола, откуда и докуда, r: петля
  sway: .9,                 // дальше петлю почти не уносит: иначе седому до неё не достать
  hop: 14,                  // кого не добросило: подкинуло
  side: .85, eye: .17,      // камера: насколько сбоку стоит, пока гнёт (радианы), и на сколько секунд отстаёт в полёте
};

// Ствол от корня до звезды: угол копится к середине, а верх почти прямой. at(s): где точка ствола на s клеток выше корня: d вбок, y вверх, a наклон там
const N = 33;
export function makeCurve() {
  const D = new Float64Array(N), H = new Float64Array(N), L = ELKA.long, step = L / (N - 1); let A = 0; const turn = s => { const u = clamp(s / L); return A * (2 * u - u * u); };
  return { set(a) { A = a; for (let i = 1; i < N; i++) { const q = turn((i - .5) * step); D[i] = D[i - 1] + sin(q) * step; H[i] = H[i - 1] + cos(q) * step; } }, turn, at(s, out = {}) { const v = clamp(s / step, 0, N - 1), i = min(N - 2, floor(v)), k = v - i; out.d = D[i] + (D[i + 1] - D[i]) * k; out.y = H[i] + (H[i + 1] - H[i]) * k; out.a = turn(s); return out; } };
}
const floor = Math.floor;

// tree: где ствол в мире, parts: ящики макушки [{ s: ящик, n: к чему относится }], hooks: крюки на её ветках [{ h, n, at: конец ветки }], list: сюда кладём площадки и петлю, ski: где стоять бородатому, door: куда лететь { x, y, z: [двое] }
export function makeElka({ tree, parts, hooks = [], list, zone, ski, door, near }) {
  const E = ELKA, cx = tree.x, cz = tree.z, [wx, wz] = E.way, curve = makeCurve(), FACE = atan2(wx, wz);
  // Узлы: s на какой высоте ствола сидит, f насколько наклоняется вместе с ним, twist: поворачивается ли вокруг ствола, чтобы лечь гранью вверх
  const NODE = { p5: { s: 7.95, f: E.leaf }, b5: { s: 11.95, f: E.leaf }, p6: { s: 17.95, f: E.tip }, crown: { s: 20.8, f: 1, twist: true }, star: { s: 24.7, f: 1, twist: true } };
  const me = { name: 'макушка ёлки', x: cx, z: cz, r: 2, spots: [[cx, cz, E.root + 26.2]], mode: 'rest', bx: 0, bz: 0, vx: 0, vz: 0, A: 0, ux: wx, uz: wz, twist: 0, time: 0, by: null, hum: 0, tight: 0, jolt: 0, news: [], E, tree, NODE, parts, near };
  const boxes = parts.map(({ s, n }) => ({ s, n, y0: s.y0, y1: s.y1 })), said = [], tell = (e, more) => { said.push({ e, ...more }); if (said.length > 30) said.shift(); me.news.push({ e, ...more }); if (me.news.length > 30) me.news.shift(); };
  const T = { d: 0, y: 0, a: 0 };

  /* ---------- где что, когда согнуто ---------- */
  function pose() { const A = me.A = hypot(me.bx, me.bz); if (A > 1e-5) { me.ux = me.bx / A; me.uz = me.bz / A; } curve.set(A); }
  // Точка узла: x, y, z от оси ствола и от его высоты. out получает место в мире. Без наклона это то же место, что и всегда
  function put(n, x, y, z, out) {
    const q = NODE[n], c = curve.at(q.s, T), a = c.a * q.f; if (q.twist && me.twist) { const k = cos(me.twist), i = sin(me.twist); [x, z] = [x * k + z * i, z * k - x * i]; }
    const e = x * me.ux + z * me.uz, along = e * cos(a) + y * sin(a) - e; out.x = cx + x + me.ux * (c.d + along); out.y = E.root + c.y + y * cos(a) - e * sin(a); out.z = cz + z + me.uz * (c.d + along); return out;
  }
  // Точка самого ствола на высоте s, x и z от его оси
  function trunk(s, x, z, out) { const c = curve.at(s, T), e = x * me.ux + z * me.uz, along = e * cos(c.a) - e; out.x = cx + x + me.ux * (c.d + along); out.y = E.root + c.y - e * sin(c.a); out.z = cz + z + me.uz * (c.d + along); return out; }
  const HALVES = { star: [1.5, 1.2], crown: [2.4, 2.6] };
  // Куда переехал дед: seat это узел, место от ствола и высота ступней, какими они были у прямой ёлки. На звезде и на макушке он переступает на ту грань, которая теперь сверху
  function sits(t, out) {
    const h = HALVES[t.n]; if (!h) return put(t.n, t.x, t.y - NODE[t.n].s, t.z, out);
    const turn = curve.turn(NODE[t.n].s), m = soft(turn / 1.1), e = t.x * me.ux + t.z * me.uz, side = clamp(t.x * me.uz - t.z * me.ux, -.75, .75) * m + (t.x * me.uz - t.z * me.ux) * (1 - m), c = curve.at(NODE[t.n].s + (e * .9 + (t.k ?? 0)) * m, T), up = min(h[0] / max(1e-6, cos(turn)), h[1] / max(1e-6, sin(turn))); if (cos(turn) < 0) { out.y = h[1] / sin(turn); } else out.y = up;
    out.x = cx + me.ux * (c.d + e * (1 - m)) + me.uz * side; out.z = cz + me.uz * (c.d + e * (1 - m)) - me.ux * side; out.y += E.root + c.y; return out;
  }
  // На чём из макушки он стоит, пока она прямая
  function spot(o) { let best = null; for (const { s, n, y1 } of boxes) if (n !== 'trunk' && abs(o.y - y1) < .06 && over(s, o.x, o.z, HALF) && (!best || y1 > best.y1)) best = { n, y1 }; return best && { n: best.n, x: o.x - cx, y: best.y1 - E.root, z: o.z - cz }; }

  /* ---------- площадки и петля ---------- */
  const kin = (look, more) => { const t = { zone, look, kin: true, thin: true, ride: true, at: [cx, -60, cz], turn: 0, mass: 900, rub: 1, bounce: 0, grab: false, ...more }; t.goal = { p: { x: cx, y: -60, z: cz }, q: { x: 0, y: 0, z: 0, w: 1 } }; list.push(t); return t; };
  const plates = { p5: kin('elka', { shape: 'can', r: 6.1, h: .9 }), p6: kin('elka', { shape: 'can', r: 4, h: .9 }), crown: kin('elka', { shape: 'box', size: [3.6, .8, 5.2] }), star: kin('elka', { shape: 'box', size: [2.4, .8, 3] }) }, isPlate = t => t && (t === plates.p5 || t === plates.p6 || t === plates.crown || t === plates.star), nameOf = t => Object.keys(plates).find(k => plates[k] === t);
  const R = E.rope, long = R.top - R.y - R.r, rope = me.rope = { x: cx + R.x, z: cz + R.z, top: R.top, long, r: R.r, ex: cx + R.x, ey: R.y + R.r, ez: cz + R.z, vx: 0, vz: 0, vy: 0, lag: { x: 0, z: 0 }, taut: 0 }; // e: где сейчас верх петли
  const loop = kin('petlya', { shape: 'ball', r: 2, ride: false, stand: false }); loop.at = [rope.x, R.y - R.r, rope.z]; loop.ring = [0, 0, 0]; loop.goal.p = { x: rope.x, y: R.y - R.r, z: rope.z }; me.loop = loop;
  let open = false, ready = false; const P = { x: 0, y: 0, z: 0 }, quat = (a, yaw = 0) => { const s = sin(a / 2), c = cos(a / 2), i = sin(yaw / 2), k = cos(yaw / 2), x = me.uz * s, z = -me.ux * s; return { x: x * k - z * i, y: c * i, z: z * k + x * i, w: c * k }; }; // наклон в сторону сгиба после поворота вокруг ствола
  function lay() {
    for (const n of ['p5', 'p6']) { const g = plates[n].goal; if (!open) { g.p.y = -60; continue; } put(n, 0, 0, 0, g.p); g.q = quat(curve.turn(NODE[n].s) * NODE[n].f); }
    for (const n of ['crown', 'star']) { const g = plates[n].goal; if (!open) { g.p.y = -60; continue; } const a = curve.turn(NODE[n].s), c = curve.at(NODE[n].s, T), up = HALVES[n][1] - .4; g.p.x = cx + me.ux * (c.d - cos(a) * up); g.p.z = cz + me.uz * (c.d - cos(a) * up); g.p.y = E.root + c.y + sin(a) * up; g.q = quat(a - PI / 2, atan2(me.ux, me.uz)); }
    for (const { h, n, at } of hooks) { put(n, at[0], at[1] - E.root - NODE[n].s, at[2], P); h.x = P.x; h.y = P.y - 1.8; h.z = P.z; }
  }
  const solid = on => boxes.forEach(({ s, y0, y1 }) => { s.y0 = on ? y0 : -1e4 - 1; s.y1 = on ? y1 : -1e4; });

  /* ---------- кто на ней ---------- */
  let level = null, n = 0, men = []; const last = new WeakMap(), blown = new WeakSet(); // last: где он последний раз стоял на прямой макушке и когда
  const rides = o => o.held?.by === me && !!o.held.seat, flies = o => o.held?.by === me && !!o.held.fly;
  const drop = o => { if (o.held?.by === me) o.held = null; };
  function take(o, seat) { if (o.held || o.dead || o.seat || o.hang) return; o.held = { by: me, free: true, seat }; Object.assign(o, { vx: 0, vy: 0, vz: 0, ground: true, on: null, grip: null, low: false, slam: false, air: false, coyote: 0, jumpT: 0, dx: null, dz: null, loose: 0, push: 0, load: 0 }); apart(); }
  // Двое на звезде: чтобы согнутыми не встали друг в друга
  function apart() { const on = men.filter(o => rides(o) && HALVES[o.held.seat.n]); for (const o of on) o.held.seat.k ??= 0; if (on.length < 2) return; const [a, b] = on.map(o => o.held.seat), sa = NODE[a.n].s + a.k, sb = NODE[b.n].s + b.k; if (abs(sa + (a.x * wx + a.z * wz) * .9 - sb - (b.x * wx + b.z * wz) * .9) > .95 || abs(a.x * wz - a.z * wx - b.x * wz + b.z * wx) > .95) return; const [lo, hi] = sa + a.x * wx + a.z * wz < sb + b.x * wx + b.z * wz ? [a, b] : [b, a]; lo.k -= .55; hi.k += .55; }
  // Сорвался с места сам: прыгнул. Скорость ветки остаётся с ним
  function hop(o, h) { const t = o.held; o.held = null; const k = 1 / h, vx = (o.x - (t.px ?? o.x)) * k, vz = (o.z - (t.pz ?? o.z)) * k, vy = (o.y - (t.py ?? o.y)) * k, v = hypot(vx, vz), m = min(1, 14 / (v || 1)); Object.assign(o, { vx: vx * m, vz: vz * m, vy: FEEL.jump + clamp(vy * .3, -4, 6), ground: false, on: null, air: false, loose: .25 }); o.news.push('jump'); }

  /* ---------- что с ней ---------- */
  function start() { if (me.mode !== 'rest') return; me.mode = 'free'; solid(false); for (const o of men) { const was = last.get(o); if (was && n - was.n <= 3) take(o, was.seat); } }
  function lean(power) { start(); me.mode = 'lean'; me.time = 0; me.goal = E.bend * RAD; me.vx = max(abs(me.vx), me.goal * E.kick) * wx; me.vz = max(abs(me.vz), me.goal * E.kick) * wz; me.jolt = 1; tell('gnetsya', { power }); }
  // Толкнули: x, z куда и насколько, в градусах
  function nudge(x, z, power) {
    const d = hypot(x, z); if (d < .2) return; const w = E.swing * 1.25 * RAD; if (me.mode === 'hold' || me.mode === 'whip') { me.jolt = max(me.jolt, .4); return; }
    if (d > E.small * .9) { start(); if (me.mode === 'lean') me.mode = 'free'; tell('kachnulas', { power: d / E.bend }); } me.vx += x * w; me.vz += z * w; me.jolt = max(me.jolt, min(1, d / 30));
  }
  // Чих. at: сколько от него досталось звезде, макушке и тому, кто на них. Ящик заслоняет сам себя, поэтому спрашиваем точку чуть перед ним
  function puffed(g) {
    if (blown.has(g)) return; blown.add(g); const o = g.by, on = rides(o) || last.get(o)?.n >= n - 3 || isPlate(o.on?.thing); let k = 0, dx = g.dx, dz = g.dz; const l = hypot(dx, dz);
    if (on) { if (g.down) { nudge(o.fx * 3, o.fz * 3, .2); return; } if (l < .25) return; k = 1; dx = -dx / l; dz = -dz / l; } else {
      if (g.down || l < .2) return; dx /= l; dz /= l; for (const [name, y] of [['star', 0], ['crown', 0], ['crown', 1.6], ['crown', -1.6], ['p6', .2]]) { put(name, 0, y, 0, P); const x = P.x - g.x, h = P.y - g.y, z = P.z - g.z, d = hypot(x, h, z), r = name === 'p6' ? 4.2 : name === 'star' ? 1.7 : 2.8, q = max(0, d - r) / (d || 1); if (d > g.range + r) continue; k = max(k, g.at(g.x + x * q, g.y + h * q, g.z + z * q).k); }
      for (const m of men) if (m !== o && (rides(m) || last.get(m)?.n >= n - 3)) k = max(k, g.at(m.x, m.y + .6, m.z).k); if (k < .06) return; }
    const power = g.power, hit = clamp(k / .22), to = dx * wx + dz * wz; if (to > E.corner && power >= E.full && hit > .6) { if (me.mode === 'hold') { me.jolt = 1; return; } if (me.mode !== 'whip') lean(power); return; }
    const deg = E.bend * (.12 + .7 * power) * hit * (on ? .9 : 1); if (to > E.corner) nudge(wx * deg, wz * deg, power); else { const m = min(deg, E.aside); nudge(dx * m, dz * m, power); }
  }
  const biting = o => o.tooth?.target?.t === loop && o.tooth.state === 'pull';
  // Седой вцепился в петлю
  function caught(o) { me.mode = 'hold'; me.by = o; me.time = 0; open = true; me.jolt = .8; tell('derzhit'); o.news.push('buzz:70'); }
  function whip() { board(); me.mode = 'whip'; me.time = 0; open = false; me.from = { x: me.bx, z: me.bz }; me.by = null; me.jolt = 1; tell('strelyaet'); for (const o of men) if (rides(o)) o.news.push('buzz:90'); }
  // Кто сейчас на площадках, тех держит. На согнутой: место считаем обратно, в прямую ёлку
  function board() {
    for (const o of men) { const t = o.on?.thing; if (!isPlate(t) || !o.ground || o.held) continue; const name = nameOf(t), c = curve.at(NODE[name].s, T), dx = o.x - cx - me.ux * c.d, dz = o.z - cz - me.uz * c.d, e = dx * me.ux + dz * me.uz, side = dx * me.uz - dz * me.ux;
      if (HALVES[name]) { const k = e * sin(c.a) + (o.y - E.root - c.y) * cos(c.a); take(o, { n: name, x: me.uz * side, y: NODE[name].s + HALVES[name][0], z: -me.ux * side, k }); } else { const a = c.a * NODE[name].f, y = o.y - E.root - c.y, e1 = e * cos(a) - y * sin(a), y1 = e * sin(a) + y * cos(a); take(o, { n: name, x: me.ux * e1 + me.uz * side, y: NODE[name].s + y1, z: me.uz * e1 - me.ux * side }); } }
  }

  /* ---------- полёт ---------- */
  function launch() {
    let i = 0; const busy = z => men.some(o => !flies(o) && abs(o.y - door.y) < 2 && hypot(o.x - door.x, o.z - z) < 1); const seats = [...door.z].sort((a, b) => busy(a) - busy(b));
    for (const o of men) if (rides(o)) {
      if (o.held.seat.n === 'p5' || o.held.seat.n === 'b5') { const d = hypot(door.x - cx, door.z[0] - cz); o.held = null; Object.assign(o, { vx: (door.x - cx) / d * 6, vz: (door.z[0] - cz) / d * 6, vy: E.hop, ground: false, air: false }); continue; }
      const to = { x: door.x, y: door.y, z: seats[i++ % seats.length] }, t = E.fly + i * .05; level.chih?.drop(o); o.held = { by: me, fly: { t: 0, all: t, from: { x: o.x, y: o.y, z: o.z }, to, vy: (to.y - o.y + E.g * t * t / 2) / t } }; Object.assign(o, { ground: false, on: null, grip: null, low: false, slam: false, air: true, jumpT: 0, coyote: 0 }); o.asked.length = 0; o.news.push('buzz:120'); }
    if (i) tell('poleteli', { n: i });
  }
  function fly(o, h) {
    const f = o.held.fly; f.t = min(f.all, f.t + h); const u = f.t / f.all; o.x = f.from.x + (f.to.x - f.from.x) * u; o.z = f.from.z + (f.to.z - f.from.z) * u; o.y = f.from.y + f.vy * f.t - E.g * f.t * f.t / 2; o.vx = (f.to.x - f.from.x) / f.all; o.vz = (f.to.z - f.from.z) / f.all; o.vy = f.vy - E.g * f.t; o.loose = .3; const v = hypot(o.vx, o.vz); o.fx = o.vx / v; o.fz = o.vz / v;
    if (u >= 1) { o.held = null; Object.assign(o, { y: f.to.y + .02, vx: 6, vz: -2, vy: -30, loose: 0, safe: [{ x: f.to.x, y: f.to.y, z: f.to.z }, ...o.safe ?? []].slice(0, 8) }); o.news.push('buzz:110'); tell('doletel', { x: o.x, y: o.y, z: o.z }); }
  }
  // Короткая дуга для бота: to() отдаёт место, оно может ехать
  function toss(o, to) { level.chih?.drop(o); level.tooth?.drop(o); const p = to(), far = hypot(p.x - o.x, p.y - o.y, p.z - o.z); o.held = { by: me, arc: { t: 0, all: clamp(.35 + far * .022, .4, 1), from: { x: o.x, y: o.y, z: o.z }, to, high: 1.4 + far * .12 } }; Object.assign(o, { ground: false, on: null, grip: null, low: false, slam: false, air: true, jumpT: 0, coyote: 0, carry: null }); o.asked.length = 0; o.news.push('jump'); }
  function arc(o, h) {
    const q = o.held.arc, p = q.to(); q.t = min(q.all, q.t + h); const u = q.t / q.all, was = [o.x, o.y, o.z]; o.x = q.from.x + (p.x - q.from.x) * u; o.z = q.from.z + (p.z - q.from.z) * u; o.y = q.from.y + (p.y - q.from.y) * u + q.high * 4 * u * (1 - u) + .01; o.vx = (o.x - was[0]) / h; o.vy = (o.y - was[1]) / h; o.vz = (o.z - was[2]) / h; const v = hypot(o.vx, o.vz); if (v > 2 && u < .6) { o.fx = o.vx / v; o.fz = o.vz / v; }
    if (u >= 1) { o.held = null; Object.assign(o, { vx: 0, vy: -1, vz: 0, safe: [{ x: p.x, y: p.y, z: p.z }, ...o.safe ?? []].slice(0, 8) }); }
  }

  /* ---------- верёвка у окна ---------- */
  function hang(h) {
    const o = me.by, H = o && me.mode === 'hold' ? { x: o.x, y: o.y + .85, z: o.z } : null; rope.taut += ((H ? 1 : 0) - rope.taut) * ease(h, H ? 9 : 14);
    if (H) { const x = H.x - rope.x, y = H.y - rope.top, z = H.z - rope.z, d = hypot(x, y, z), k = min(1, rope.long / d), q = ease(h, 11); rope.vx = rope.vy = rope.vz = 0; rope.ex += (rope.x + x * k - rope.ex) * q; rope.ey += (rope.top + y * k - rope.ey) * q; rope.ez += (rope.z + z * k - rope.ez) * q; } // натянута: карниз, петля и зуб на одной прямой
    else { // висит и качается: маятник, а от ёлки, которая валится рядом, её отдувает
      const w = 32 / rope.long, wind = me.mode === 'lean' ? min(1, me.A) * 4 : 0; const ox = rope.ex - rope.x, oz = rope.ez - rope.z, l = hypot(ox, oz), far = max(0, l - E.sway) / (l || 1), back = w + 22 * far, slow = 1.2 + 6 * far + .9 * hypot(rope.vx, rope.vz); /* отпустили натянутую: возвращается быстро и далеко к стене не залетает */ rope.vx += (-ox * back - rope.vx * slow + me.ux * wind * .12 + sin(n * .011) * .55) * h; rope.vz += (-oz * back - rope.vz * slow + me.uz * wind * .12 + cos(n * .007) * .2) * h; rope.ex += rope.vx * h; rope.ez += rope.vz * h; const x = rope.ex - rope.x, z = rope.ez - rope.z, y = rope.top - sqrt(max(1, rope.long ** 2 - x * x - z * z)); rope.ey += (y - rope.ey) * ease(h, 18); }
    const q = ease(h, 5); rope.lag.x += (rope.vx - rope.lag.x) * q; rope.lag.z += (rope.vz - rope.lag.z) * q; const dx = rope.ex - rope.x, dy = rope.ey - rope.top, dz = rope.ez - rope.z, d = hypot(dx, dy, dz) || 1; Object.assign(loop.goal.p, { x: rope.ex + dx / d * R.r * 2, y: rope.ey + dy / d * R.r * 2, z: rope.ez + dz / d * R.r * 2 }); // цепляет за самый низ петли
  }

  /* ---------- для камеры ---------- */
  // Пока макушка не стоит прямо, её ящиков в комнате нет, и камера не знает, что дед за стволом. Здесь те же ящики, но наклонённые: ствол кусками по изгибу, ветки, макушка и звезда. Берёт level.veils
  let veil = [], veiled = -1; const slant = (c, q, e) => { const { x, y, z, w } = q, m = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]].map(r => abs(r[0]) * e[0] + abs(r[1]) * e[1] + abs(r[2]) * e[2]); veil.push({ x0: c.x - m[0], x1: c.x + m[0], y0: c.y - m[1], y1: c.y + m[1], z0: c.z - m[2], z1: c.z + m[2], p: { ...c }, q, e }); };
  function veils() {
    if (me.mode === 'rest') return []; if (veiled === n) return veil; veiled = n; veil = [];
    for (const { s, n: name, y0, y1 } of boxes) { const hx = (s.x1 - s.x0) / 2, hz = (s.z1 - s.z0) / 2, x = s.x0 + hx - cx, z = s.z0 + hz - cz; if (name !== 'trunk') { const g = NODE[name]; put(name, x, (y0 + y1) / 2 - E.root - g.s, z, P); slant(P, quat(curve.turn(g.s) * g.f, g.twist ? me.twist : 0), [hx, (y1 - y0) / 2, hz]); continue; }
      const parts = Math.ceil((y1 - y0) / 2.5), step = (y1 - y0) / parts; for (let i = 0; i < parts; i++) { const at = y0 - E.root + (i + .5) * step; trunk(at, x, z, P); slant(P, quat(curve.turn(at)), [hx, step / 2 + .15, hz]); } } return veil;
  }

  /* ---------- шаг ---------- */
  function step(L, heroes, h, inputs) {
    if (level !== L) (L.veils ??= []).push(veils); level = L; men = heroes; n++; if (!ready && loop.body) { ready = true; const w = level.things.world; for (const t of Object.values(plates)) w.getCollider(t.id).setCollisionGroups(256 << 16 | 0x8000); w.getCollider(loop.id).setCollisionGroups(0); } // площадки держат только ступни, петлю не видит никто, кроме зуба
    me.jolt *= exp(-h * 3); me.time += h; for (const g of level.chih?.gusts ?? []) puffed(g);
    if (me.mode === 'rest') for (const o of heroes) { if (!o.ground || o.on || o.held || o.dead || o.y < E.root + 7) continue; const seat = spot(o); if (!seat) continue; const was = last.get(o); if (!was || n - was.n > 3) { const hit = min(3.2, .35 + (o.hit ?? 0) * (o.news.includes('thud') ? .1 : .045)); nudge(seat.x * .3 * hit + o.fx * hit * .5, seat.z * .3 * hit + o.fz * hit * .5, 0); } last.set(o, { seat, n }); } // встал на неё: чуть просела
    const grey = heroes.find(o => biting(o) && !o.dead); if (grey && me.mode !== 'hold' && me.mode !== 'whip' && me.mode !== 'rest' && rides(grey) && me.A > .9) caught(grey);

    if (me.mode === 'lean') {
      const goal = me.goal, k = E.push, held = heroes.some(o => rides(o) && o.kind === 0 && ['out', 'aim', 'fly'].includes(o.tooth?.state)), slip = max(0, me.time - 1) * 5 * RAD, to = goal - (held ? min(slip, 3 * RAD) : slip); for (const [b, v, w] of [['bx', 'vx', wx], ['bz', 'vz', wz]]) { me[v] += (-(me[b] - to * w) * k * k - 2 * k * me[v]) * h; me[b] += me[v] * h; }
      open = me.A > 1.3 && hypot(me.vx, me.vz) < .5; if (me.time > (held ? E.wait : E.stay)) { board(); open = false; me.mode = 'free'; tell('nazad'); }
    } else if (me.mode === 'hold') {
      const o = me.by, pull = o.tooth?.go > 0 || o.tooth?.use ? 5 : 0, sag = heroes.reduce((s, m) => s + (m !== o && isPlate(m.on?.thing) ? 1.4 : 0), 0), to = (E.hold + pull + sag) * RAD, k = 3.2; for (const [b, v, w] of [['bx', 'vx', wx], ['bz', 'vz', wz]]) { me[v] += (-(me[b] - to * w) * k * k - 1.7 * k * me[v]) * h; me[b] += me[v] * h; }
      if (!rides(o) || o.dead || !biting(o) || o.asked.includes('up')) { if (rides(o) || heroes.some(m => isPlate(m.on?.thing))) whip(); else { board(); me.mode = 'free'; me.by = null; open = false; } }
    } else if (me.mode === 'whip') {
      const u = min(1, me.time / E.whip), k = cos(u * PI / 2), was = [me.bx, me.bz]; me.bx = me.from.x * k; me.bz = me.from.z * k; me.vx = (me.bx - was[0]) / h; me.vz = (me.bz - was[1]) / h; if (hypot(me.bx, me.bz) < E.off * RAD) { me.mode = 'free'; launchAfter = true; }
    } else {
      const v = hypot(me.vx, me.vz), rest = me.mode === 'rest', damp = 2 * E.swing * (rest || !heroes.some(rides) ? E.calm : E.tame), w2 = E.swing ** 2; for (const [b, q] of [['bx', 'vx'], ['bz', 'vz']]) { me[q] += (-me[b] * w2 - me[q] * (damp + E.air * v)) * h; me[b] += me[q] * h; }
      if (rest) { const t = n * h; me.vx += sin(t * .9) * .035 * h; me.vz += sin(t * .67 + 2) * .035 * h; } // дышит
      else if (me.A < E.small * RAD && v < .3) settle();
    }
    pose(); { const q = me.A > .05 ? atan2(me.ux, me.uz) : 0, a = q - round(q / (PI / 2)) * PI / 2; me.twist += (a * soft(me.A / .9) - me.twist) * ease(h, 12); } me.hum += ((me.mode === 'hold' ? 1 : 0) - me.hum) * ease(h, 6);
    if (me.mode !== 'rest' || n % 4 === 0) lay(); hang(h);
    // Кого везёт
    for (const o of heroes) {
      const t = o.held; if (t?.by !== me) continue; if (o.dead) { o.held = null; continue; } if (t.gone) continue; if (t.fly) { fly(o, h); continue; } if (t.arc) { arc(o, h); continue; } if (!t.seat) { o.held = null; continue; }
      if (o.asked.includes('up') && me.mode !== 'whip' && !(me.mode === 'hold' && o === me.by) && !o.chih) { hop(o, h); continue; }
      t.px = o.x; t.py = o.y; t.pz = o.z; sits(t.seat, P); o.x = P.x; o.y = P.y; o.z = P.z; Object.assign(o, { vx: 0, vy: 0, vz: 0, ground: true, on: null, low: false }); o.ix = o.iz = 0; if (me.mode === 'lean' && o.kind === 0) { face(o, loop.goal.p, h); if (o.tooth) { o.tooth.led = false; o.tooth.yaw = null; } continue; } const q = inputs?.[heroes.indexOf(o)]; if (q && !o.tooth && !o.chih) { const l = hypot(q.x ?? 0, q.z ?? 0); if (l > .3) { o.fx = q.x / l; o.fz = q.z / l; } }
      if (open && me.mode === 'lean' && o.kind !== 0) o.held = null; // лежит спокойно: ходи по веткам
    }
    if (launchAfter) { launchAfter = false; launch(); me.vx = me.vz = 0; const d = hypot(door.x - cx, door.z[0] - cz), v = E.swing * 1.9; me.vx = (door.x - cx) / d * v; me.vz = (door.z[0] - cz) / d * v; }
  }
  let launchAfter = false;
  // Встала: снова обычные ящики. Кто на ней, стоит на своём месте, а кто оказался внутри, того выталкивает наружу
  function settle() {
    me.mode = 'rest'; open = false; solid(true); lay(); tell('vstala');
    for (const o of men) if (rides(o)) { const { seat } = o.held; o.held = null; Object.assign(o, { x: cx + seat.x, y: E.root + seat.y, z: cz + seat.z, vx: 0, vy: 0, vz: 0, ground: true, on: null }); last.set(o, { seat, n }); }
    for (const o of men) { if (o.safe) o.safe = o.safe.filter(p => !boxes.some(b => inside(b, p))); if (o.dead) { outside(o.dead.to); Object.assign(o, { x: o.dead.to.x, y: o.dead.to.y, z: o.dead.to.z }); } else if (!o.held) outside(o); } // погиб, пока она лежала: встанет не внутри ствола. И возвращать туда больше некуда
  }
  const inside = ({ s, y0, y1 }, p) => p.y < y1 - .05 && p.y + TALL > y0 && over(s, p.x, p.z, HALF);
  function outside(p) { // куда ближе: наверх, если над этим ящиком не лежит другой, или вбок
    const found = q => boxes.find(b => inside(b, q)), roof = () => { const q = { ...p }; for (let i = 0, b; i < 9 && (b = found(q)); i++) q.y = b.y1; return q.y; };
    for (let i = 0, b; i < 9 && (b = found(p)); i++) { const { s } = b, y = roof(), out = [[s.x0 - HALF - .02 - p.x, 0], [s.x1 + HALF + .02 - p.x, 0], [0, s.z0 - HALF - .02 - p.z], [0, s.z1 + HALF + .02 - p.z]].reduce((a, b) => abs(b[0]) + abs(b[1]) < abs(a[0]) + abs(a[1]) ? b : a); if (y - p.y < max(1.2, abs(out[0]) + abs(out[1]))) p.y = y; else { p.x += out[0]; p.z += out[1]; } }
  }
  // Насколько сейчас сдвинута картинка под тем, кто стоит на почти прямой макушке
  const S = { x: 0, y: 0, z: 0 }; function sway(o) { if (me.mode !== 'rest' || me.A < 1e-3 || o.held || o.dead) return null; const was = last.get(o); if (!was || n - was.n > 2) return null; sits({ ...was.seat, x: o.x - cx, z: o.z - cz }, S); S.x -= o.x; S.y -= o.y; S.z -= o.z; return S; }

  /* ---------- напарник-бот ---------- */
  let wait = 0, late = 0, tries = 0; const still = { x: 0, z: 0, low: false, anew: true }, onTop = o => rides(o) || isPlate(o.on?.thing) || last.get(o)?.n >= n - 3 && !!o.ground, high = o => { const s = o.held?.seat ?? last.get(o)?.seat; return rides(o) || last.get(o)?.n >= n - 3 ? s.n === 'star' || s.n === 'crown' : o.on?.thing === plates.crown || o.on?.thing === plates.star; };
  const face = (o, p, dt) => { const a = atan2(o.fx, o.fz), d = atan2(p.x - o.x, p.z - o.z) - a, b = a + (d - round(d / (2 * PI)) * 2 * PI) * ease(dt, 9); o.fx = sin(b); o.fz = cos(b); }, onSki = o => o.ground && abs(o.y - ski.y) < .6 && o.x < cx + 24 && o.x > cx && abs(o.z - ski.z) < 5;
  const top = () => { const s = { n: 'star', x: 0, y: NODE.star.s + 1.5, z: 0 }; return sits(s, { x: 0, y: 0, z: 0 }); }, seatOn = (name, k = 0) => () => { const g = plates[name].goal.p, y = name === 'star' ? 1.2 : 2.6, c = curve.at(NODE[name].s + k, {}); return { x: cx + me.ux * c.d, y: E.root + c.y + y, z: cz + me.uz * c.d, g }; };
  const close = (o, p) => hypot(o.x - p.x, o.z - p.z) < 36 && o.y > 20; // издалека не прыгает: сначала догонит тебя как обычно
  // Бородатый: седой сел на звезду, значит, пора в него чихнуть. Прыгает на конец лыжи, копит чих и ждёт. Ёлку держат: перелетает на макушку
  function beard(o, friend, dt) {
    if (me.mode === 'hold') { if (isPlate(o.on?.thing)) { face(o, friend, dt); return still; } if ((late += dt) < .7 || !o.ground) return still; late = 0; toss(o, seatOn(friend.held?.seat?.n === 'crown' ? 'star' : 'crown', .4)); return still; } late = 0;
    if (me.mode !== 'rest') return rides(o) || onSki(o) ? still : null; if (!high(friend) || friend.dead) { wait = 0; tries = 0; if (o.chih?.phase === 'tickle' && onSki(o)) return { ...still, use: true, tilt: true, aim: 0 }; return null; }
    if ((wait += dt) < (tries > 3 ? 6 : 1.1)) return onSki(o) || onTop(o) ? still : null; const far = hypot(o.x - ski.x, o.z - ski.z) > .7 || abs(o.y - ski.y) > .5; if (far) { if (!close(o, ski)) return null; if (o.ground) toss(o, () => ski); return still; }
    const c = o.chih, chest = { x: friend.x - o.x, y: friend.y - .8 - o.y - .95, z: friend.z - o.z }; face(o, friend, dt); if (c && c.phase !== 'tickle') { if (c.phase === 'sneeze') { wait = -1.6; tries++; } return still; } const done = c?.itch && c.ready > .97; return { ...still, use: !done, tilt: true, down: false, aim: c ? clamp(-c.mark * 2.6 - c.speed * .25, -1, 1) : 0, look: chest };
  }
  // Седой: бородатый пришёл на лыжи или сам залез на макушку. Садится на звезду, а как согнуло, бросает зуб в петлю. Оба наверху: отпускает
  function grey(o, friend, dt) {
    const z = o.tooth, L = loop.goal.p, yaw = atan2(L.x - o.x, L.z - o.z); if (me.mode === 'hold') { if (me.by !== o) return still; wait = high(friend) || friend.on?.thing === plates.p6 ? wait + dt : 0; if (wait > .75) { wait = 0; o.asked.push('drop'); } return still; } wait = 0;
    if (me.mode === 'lean' && rides(o)) { face(o, L, dt); if (z?.state === 'aim' && z.aim?.t === loop) return { ...still, yaw }; return { ...still, use: true, yaw }; } // yaw: целится от себя, а не туда, куда смотрит камера человека
    if (me.mode !== 'rest') return rides(o) ? { ...still, use: false } : null; const comes = onSki(friend) && friend.x < cx + 14 || high(friend); if (!comes || friend.dead) return z && (z.state === 'aim' || z.state === 'out') && high(o) ? { ...still, use: true, down: true } : null;
    if (!high(o)) { if ((late += dt) < .5 || !o.ground || !close(o, tree)) return null; late = 0; toss(o, top); return still; } late = 0; const c = friend.chih, tickles = c && (c.phase === 'tickle' ? c.ready > .35 : c.phase !== 'flop'); if (tickles) { face(o, L, dt); return { ...still, use: true, yaw }; } if (z && (z.state === 'aim' || z.state === 'out')) return { ...still, use: true, down: true }; face(o, friend, dt); return still;
  }
  const bot = (o, friend, dt) => { if (!level || o.dead || o.seat) return null; if (flies(o) || o.held?.arc) return still; if (flies(friend)) return still; return o.kind === 1 ? beard(o, friend, dt) : grey(o, friend, dt); };

  // Камера. Гнёт: встаёт сбоку, видно и деда, и петлю, а макушка его не закрывает
  function look(o) {
    if (flies(o) || rides(o) && me.mode === 'whip') return { yaw: atan2(door.x - o.x, door.z[0] - o.z), pitch: .5, more: 3, speed: 4 };
    return rides(o) && (me.mode === 'lean' && me.A > .3 || me.mode === 'hold' && me.time < 1.1) ? { yaw: FACE + E.side, pitch: .34, more: 2.5, speed: 5 } : null;
  }
  // Полёт: камера летит следом по той же дуге, отстав на eye секунд. Сел: возвращается к обычной
  const eyes = new WeakMap(); function peek(o, dt) {
    let q = eyes.get(o); const f = o.held?.by === me ? o.held.fly : null, whips = rides(o) && me.mode === 'whip'; if (!q) { if (!f && !whips) return null; eyes.set(o, q = { k: 0, cam: null, look: null, far: 0 }); }
    if (whips || f) { q.k = min(1, q.k + dt / .3); q.far = 0; const from = f?.from ?? ahead(o.held.seat), to = f?.to ?? { x: door.x, y: door.y, z: door.z[0] }, all = f?.all ?? E.fly, vy = f?.vy ?? (to.y - from.y + E.g * all * all / 2) / all, t = (f?.t ?? 0) - E.eye, u = t / all, l = hypot(to.x - from.x, to.z - from.z); q.cam = [from.x + (to.x - from.x) * (u - 1.5 / l), max(3, from.y + vy * t - E.g * t * t / 2) + 2.6, from.z + (to.z - from.z) * (u - 1.5 / l)]; q.look = [o.x, o.y + .9, o.z]; }
    else { if ((q.k -= dt / .8) <= 0 || o.dead || (q.far = hypot(q.look[0] - o.x, q.look[1] - o.y, q.look[2] - o.z)) > 6) { eyes.delete(o); return null; } q.look = [o.x, o.y + .9, o.z]; } return { k: soft(q.k), cam: q.cam, look: q.look };
  }
  // Где он будет, когда его оторвёт
  const ahead = seat => { const a = me.A, x = me.bx, z = me.bz; me.bx = me.ux * E.off * RAD; me.bz = me.uz * E.off * RAD; const { ux, uz } = me; pose(); const p = sits(seat, {}); me.bx = x; me.bz = z; pose(); me.A = a; me.ux = ux; me.uz = uz; return p; };
  const { hear, quiet, load, bake } = makeZvuk(me, said);
  // С макушки зуб до петли не достаёт, только со звезды: молча возвращался бы
  const phone = o => me.mode === 'lean' && o.kind === 0 && rides(o) && o.held.seat.n === 'crown' && ['aim', 'out', 'fly', 'back'].includes(o.tooth?.state) ? { right: 'Далеко. Со звезды достанешь' } : null;
  // Пока она везёт, безопасные места, куда возвращают погибшего (fate.js), не меняются: в воздухе у окна их нет
  const after = (L, heroes) => { for (const o of heroes) { const t = o.held; if (t?.by !== me || t.gone) continue; if (t.safe) o.safe = t.safe.slice(); else t.safe = (o.safe ?? []).slice(); } };
  Object.assign(me, { step, after, bot, look, peek, phone, hear, quiet, load, sway, put, trunk, curve, plates, rides, flies, forget: o => { last.delete(o); if (o.held?.by === me) o.held = null; if (me.by === o) { board(); me.by = null; me.mode = 'free'; open = false; } }, vid: () => { bake(); return import('./elka-vid.js'); } });
  pose(); return me;
}

// «Час свечи»: одна спичка на двоих. Сквозняк задул свечу (или бородатый чихнул на неё), и в комнате темно. У коробка лежит спичка длиной в пять клеток. Её берут вдвоём, разбегаются, чиркают головкой по боку коробка
// и бегом несут огонь между фигурами к свече, пока он не добрался до рук. У свечи упираются, спичка встаёт, как флаг, ложится на край, и фитиль загорается. По стенам в это время бегут тени шахматных фигур.
// Один её поднимет, но волочит головкой по полу: разогнаться не может, и сера не вспыхнет.
// Как устроено. Спичка это палка с хвостом x, y, z, поворотом a и подъёмом f, головка впереди. Она поворачивает туда, куда оба тянут пальцем, и упирается в фигуры боком и концом (press, bump). Деды идут рядом с ней, каждый у своего места (hold), ведёт их палка, а не они её.
// fire: договор с картинкой, рисует её spichka-ogon.js, поля в makeFire. Числа в SPICHKA. Тела дедов и слова рисует spichka-vid.js, звучит spichka-zvuk.js, проверяет tools/spichka.mjs
import { free as room } from './eye.js';
import { placeOf } from './places.js';
import { makeZvuk } from './spichka-zvuk.js';

const { min, max, abs, hypot, sin, cos, tan, atan2, exp, sign, sqrt, PI } = Math, TAU = 2 * PI, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); }, mix = (a, b, k) => a + (b - a) * k, ease = (dt, k) => 1 - exp(-dt * k), wrap = a => a - Math.round(a / TAU) * TAU;
export const SPICHKA = { // клетки, секунды, радианы
  len: 5, home: [-7.79, 10.4, 2.07], // длина, и где лежит: хвост от середины комнаты, поворот. Так она и нарисована
  grips: [.45, 2.05], aside: .4,     // за что держат, от хвоста, и насколько сбоку от неё стоят: задний слева, передний справа
  body: .32, slip: .5,               // на столько клеток дед с ней толще, и на столько он сдвинется вокруг фигуры, прежде чем спичка встанет
  reach: 1.3, high: .4, step: 6,     // с какого расстояния от палки можно взяться, на какой высоте несут, как быстро он встаёт на своё место
  run: 4.9, alone: 1.7, quick: 26, rear: .7, // вдвоём бегом, один еле волочит, разгон, пятятся во столько раз медленнее
  turn: 2.7, spin: 1.1, inertia: 2.6, // как быстро разворачивается вдвоём и у одного. inertia: больше, и от удара о фигуру она скорее отскакивает, чем поворачивает
  head: .24, near: .46, rub: 2.2, way: .8, cool: .5, // головка: толще палки, в щель между ладьёй и коробком не лезет. Тёрка: ближе этого чиркает, с этой скорости сера греется, столько клеток до вспышки, остывает за секунду
  burn: .21, hot: 2,                 // сколько клеток сгорает за секунду, и сколько можно, пока не дошло до рук: девять с половиной секунд
  lift: 1.5, sink: .9, tilt: 1.12, hoist: 1, // у свечи: как быстро встаёт и опускается, докуда, и на сколько поднимают хвост над головой
  wick: 1.45, light: .3,             // так близко огонь достаёт до фитиля, и столько секунд нужно
  draught: [9.5, .5],                // первый раз свечу задувает сквозняк: подошёл ближе, прошло столько секунд
  fresh: 1.3,                        // через столько из коробка выезжает новая
  wait: 1.1,                         // напарник-бот ждёт у своего конца не дольше, потом берётся первым
};
const E = SPICHKA, HIGH = 4.6, SIDE = 1.05, PLATE = [2.6, .34], ROOM = 16.55, BOX = { x: -11, z: 9.6, a: .2, w: 3.2, d: 2, h: 1.5 }; // свеча: высота и радиус воска, блюдце. BOX: нижний коробок, как в komnaty.js, у него тёрка с двух сторон

export function makeFire(X, Z) {
  const x = X + 2, z = Z - 52; // середина комнаты, там же свеча
  // candle 0..1 свеча горит, ember уголёк на фитиле, puff дунуло { x, z, t, k }, wave 0..1 волна света, когда загорелась, box насколько выдвинут коробок, old догоревшие на полу
  // rod: хвост x, y, z, поворот a, подъём f, len, burn сколько сгорело от головки, lit горит, flare вспышка, hot нагрев, rub { x, y, z, v, nx, nz } чиркает, vx, vz как несут, held сколько рук, on есть ли она сейчас
  return { at: { x, z }, wick: { x, y: HIGH + .34, z }, candle: 1, ember: 0, puff: null, wave: 1, box: .33, old: [], rod: { x: x + E.home[0], y: .1, z: z + E.home[1], a: E.home[2], f: 0, len: E.len, burn: 0, lit: 0, flare: 0, hot: 0, rub: null, vx: 0, vz: 0, held: 0, on: true } };
}

export function makeSpichka({ fire, solids = [] }) {
  const F = fire, R = F.rod, { x: CX, z: CZ } = F.at, L = E.len, news = [], said = [], me = { name: 'спичка', E, fire, news: said, crew: [null, null], mode: 'lie', time: 0, done: 0, near: null };
  const tell = (e, more) => { const n = { e, ...more }; for (const list of [news, said]) { list.push(n); if (list.length > 40) list.shift(); } };
  const own = o => o.held?.by === me && !o.held.gone, crew = me.crew, inside = (o, r = 17.6) => abs(o.x - CX) < r && abs(o.z - CZ) < r;

  /* ---------- во что она упирается ---------- */
  // Ящики комнаты в своих осях: середина, поворот, половины сторон. Пол и блюдце не мешают
  const shapes = solids.filter(s => !s.floor && s.y1 > .5 && s.y0 < 6 && s.x1 > CX - 18 && s.x0 < CX + 18 && s.z1 > CZ - 18 && s.z0 < CZ + 18).map(s => { const b = s.flat ?? s, t = s.turn?.a ?? 0; return { x: s.p?.x ?? (b.x0 + b.x1) / 2, z: s.p?.z ?? (b.z0 + b.z1) / 2, w: (b.x1 - b.x0) / 2, d: (b.z1 - b.z0) / 2, c: cos(t), n: sin(t), y0: s.y0, y1: s.y1, far: hypot(b.x1 - b.x0, b.z1 - b.z0) / 2 }; });
  shapes.push({ x: CX - 13.45, z: CZ + 6.8, w: .45, d: .3, c: 1, n: 0, y0: 0, y1: 1.4, far: .55 }); // щель между ладьёй и углом коробка: головка туда пролезала и назад не выходила, дед и так не проходит
  // Круг r вокруг точки задел ящик: на сколько и куда его вытолкнуть, или null
  function press(s, x, z, r) {
    const dx = x - s.x, dz = z - s.z; if (abs(dx) > s.far + r || abs(dz) > s.far + r) return null; const u = dx * s.c - dz * s.n, v = dx * s.n + dz * s.c; let p = u - clamp(u, -s.w, s.w), q = v - clamp(v, -s.d, s.d); const l = hypot(p, q); if (l >= r) return null;
    if (l > 1e-6) { const k = (r - l) / l; p *= k; q *= k; } else { const a = s.w - abs(u), b = s.d - abs(v); if (a < b) { p = (u < 0 ? -1 : 1) * (a + r); q = 0; } else { p = 0; q = (v < 0 ? -1 : 1) * (b + r); } }
    return [p * s.c + q * s.n, -p * s.n + q * s.c];
  }
  // Свободно ли деду в точке: для бота и чтобы не отпустить его внутри фигуры
  const clear = (x, z, r = .46) => abs(x - CX) < 17 - r && abs(z - CZ) < 17 - r && !shapes.some(s => s.y0 < .9 && press(s, x, z, r));

  /* ---------- палка ---------- */
  let level = null, men = [], vx = 0, vz = 0, om = 0, vy = 0, drop = 0, wait = 0, blown = false, idle = 0, touch = 0, last = 0, back = 0, other = 0, slow = 0, stall = 0, rise = 0, balk = 0, keep = 0, swing = 0, wedge = 0; const grip = [{ o: null, s: 0, off: false }, { o: null, s: 0, off: false }], sticks = [{ x: 0, z: 0 }, { x: 0, z: 0 }], hold = [{ s: E.grips[0], side: -E.aside }, { s: E.grips[1], side: E.aside }];
  const dir = () => [sin(R.a), cos(R.a)], point = (s, side = 0) => { const [x, z] = dir(), c = cos(R.f) * s; return { x: R.x + x * c + z * side, y: R.y + sin(R.f) * s, z: R.z + z * c - x * side }; }; // точка палки в s клетках от хвоста, side вправо от неё
  const ground = (x, z) => PLATE[1] * soft((PLATE[0] + .3 - hypot(x - CX, z - CZ)) / .6); // на блюдце всходят плавно
  // Упёрлась: точку палки (s вдоль, side вбок) надо сдвинуть на push. Часть уходит в сдвиг, часть в поворот вокруг pivot
  function bump(pivot, s, side, push) {
    const depth = hypot(...push); if (depth < 1e-6) return; const nx = push[0] / depth, nz = push[1] / depth, [x, z] = dir(), l = (s - pivot) * cos(R.f), J = l * (z * nx - x * nz) - side * (x * nx + z * nz), w = 1 + J * J / E.inertia, p = point(pivot), a = R.a + J * depth / w / E.inertia; turnTo(pivot, p.x + nx * depth / w, p.z + nz * depth / w, a);
  }
  // Поставить палку: её точка pivot в x, z, поворот a
  function turnTo(pivot, x, z, a) { R.a = a; const c = cos(R.f) * pivot; R.x = x - sin(a) * c; R.z = z - cos(a) * c; }
  // Дед не прибит к спичке: фигура рядом с ней отжимает его в сторону. Отдаёт, на сколько
  function aside(i) { const p = spot(i), x = p.x, z = p.z; for (let n = 0; n < 2; n++) for (const q of shapes) { if (q.y0 > .9 || q.y1 < .45) continue; const w = press(q, p.x, p.z, E.body); if (w) { p.x += w[0]; p.z += w[1]; } } const e = ROOM + .1 - E.body; return { x: clamp(p.x, CX - e, CX + e) - x, z: clamp(p.z, CZ - e, CZ + e) - z }; }
  const TIPS = [5, 4.4, 3.7, 2.9, 1.3, 0];
  function collide(pivot) {
    let hit = 0; const x0 = R.x, z0 = R.z, a0 = R.a; for (let turn = 0; turn < 3; turn++) {
      let most = 0; const probe = (s, side, r, y0, y1) => { const p = point(s, side), e = ROOM + .3 - r; let push = [clamp(p.x, CX - e, CX + e) - p.x, clamp(p.z, CZ - e, CZ + e) - p.z], deep = hypot(...push); for (const q of shapes) { if (q.y0 > y1 || q.y1 < y0) continue; const w = press(q, p.x, p.z, r); if (w && hypot(...w) > deep) { push = w; deep = hypot(...w); } } if (deep > 0) { most = max(most, deep); const k = min(1, .03 / deep); bump(pivot, s, side, [push[0] * k, push[1] * k]); } };
      for (const s of TIPS) { const y = R.y + sin(R.f) * s; probe(s, 0, s === L && slow < .5 ? E.head : .14, y - .1, y + .1); } hold.forEach((q, i) => { if (!crew[i]) return; const w = aside(i), l = hypot(w.x, w.z); if (l > E.slip) { const k = min(.03, l - E.slip) / l; most = max(most, l - E.slip); bump(pivot, q.s, q.side, [w.x * k, w.z * k]); } }); hit = max(hit, most); if (most < 1e-4 || abs(R.a - a0) > .05 || hypot(R.x - x0, R.z - z0) > .05) break; // глубоко вошла: выталкивает за несколько кадров, а не рывком
    }
    return hit;
  }

  // Поместится ли передняя половина здесь с поворотом a и подъёмом f, если сдвинуться на u, w: насколько глубоко войдёт в фигуру или стену
  function tight(a, f, u = 0, w = 0) {
    const p = point(1.25), c = cos(f), n = sin(f), x = sin(a) * c, z = cos(a) * c; let deep = 0; for (const s of TIPS) { if (s < 2) break; const r = s === L ? E.head : .14, px = p.x + u + x * (s - 1.25), pz = p.z + w + z * (s - 1.25), y = E.high + n * s, e = ROOM + .3 - r; deep = max(deep, abs(px - CX) - e, abs(pz - CZ) - e); for (const q of shapes) { if (q.y0 > y + .1 || q.y1 < y - .1) continue; const v = press(q, px, pz, r); if (v) deep = max(deep, hypot(...v)); } } return deep;
  }
  // В тесноте головку поднимают, как лестницу в подъезде, и проносят поверх фигур. Отдаёт наименьший подъём, с которым она проходит: turn куда крутят, u, w куда не пускает
  // Куда проворачивается хвост: он низко, у ног, и над фигурой не пройдёт. k сторона
  function roomy(k) { const p = point(1.25); for (const t of [.35, .8]) { const a = R.a + t * k, x = p.x - sin(a) * 1.25, z = p.z - cos(a) * 1.25; if (abs(x - CX) > ROOM + .1 || abs(z - CZ) > ROOM + .1) return false; for (const q of shapes) { if (q.y0 > .5 || q.y1 < .3) continue; const v = press(q, x, z, .14); if (v && hypot(...v) > .12) return false; } } return true; }
  const TILTS = [.03, .3, .55, .8, 1, 1.15];
  function tilt(turn, u, w) { for (const f of TILTS) if (tight(R.a, f) < .12 && (!turn || tight(R.a + .2 * turn, f) < .12 && tight(R.a + .42 * turn, f) < .12) && (!u && !w || tight(R.a, f, u, w) < .12)) return f; return TILTS.at(-1); }

  /* ---------- руки ---------- */
  const spot = i => point(hold[i].s, hold[i].side), wants = o => !o.dead && !o.seat && !o.held && !o.hang && !o.slam && !o.falls && (o.ground || o.coyote > 0) && !o.towed && !['fly', 'zip', 'back', 'in', 'hang', 'pull'].includes(o.tooth?.state) && !['inhale', 'sneeze'].includes(o.chih?.phase) && !o.chih?.fly;
  // Стоит у палки, где угодно вдоль неё: ближнее свободное место, или -1
  function free(o) { if (!R.on || me.mode === 'slide' || drop || !inside(o) || R.lit && !me.held || !wants(o)) return -1; const [x, z] = dir(), dx = o.x - R.x, dz = o.z - R.z, s = clamp(dx * x + dz * z, 0, L); if (hypot(dx - x * s, dz - z * s) > E.reach || abs(o.y - R.y) > 1.2) return -1; let best = -1, least = 99; for (const i of [0, 1]) if (!crew[i]) { const d = abs(s - hold[i].s); if (d < least) { least = d; best = i; } } return best; }
  function take(o) {
    const i = free(o); if (i < 0) return false; level.chih?.drop(o); level.tooth?.drop(o); crew[i] = o; const p = spot(i); o.held = { by: me, walk: true, i, t: 0, long: clamp(hypot(p.x - o.x, p.z - o.z) / E.step, .14, .5), from: { x: o.x, y: o.y, z: o.z }, shove: (turn) => palms(o, i, turn) }; Object.assign(o, { on: null, grip: null, low: false, slam: false, air: false, coyote: 0, jumpT: 0, dx: null, dz: null, loose: 0, carry: null, push: 0, load: 0 }); o.asked.length = 0; o.news.push('take');
    me.mode = 'carry'; me.held = crew.filter(Boolean).length; sticks[i].x = sticks[i].z = 0; tell('vzyal', { n: me.held }); return true;
  }
  function let_(o, up = false) {
    const i = crew.indexOf(o); if (i < 0) return; crew[i] = null; me.held = crew.filter(Boolean).length; const was = own(o); if (was) o.held = null; if (was && !o.dead) { Object.assign(o, { vx: vx * .6, vz: vz * .6, vy: up ? 13 : 0, ground: !up, air: false, coyote: 0, jumpT: 0, on: null, loose: up ? .2 : 0, push: 0 }); free_(o); if (up) o.news.push('jump'); } o.news.push('leave'); tell('otpustil', { n: me.held }); if (!me.held) fall();
  }
  // Не оставить его внутри фигуры: место рядом с палкой могло оказаться у самой пешки
  function free_(o) { for (let i = 0; i < 4; i++) for (const s of shapes) if (s.y0 < .9 && s.y1 > .45) { const p = press(s, o.x, o.z, .44); if (p) { o.x += p[0]; o.z += p[1]; } } o.x = clamp(o.x, CX - ROOM, CX + ROOM); o.z = clamp(o.z, CZ - ROOM, CZ + ROOM); }
  function fall() { swing = back = other = slow = stall = rise = balk = keep = wedge = 0; drop = .001; vy = 0; me.mode = 'fall'; vx = vz = om = 0; R.rub = null; }
  function all(up) { for (const o of [...crew]) if (o) let_(o, up); }

  /* ---------- несут ---------- */
  function lead(h) {
    const both = me.held > 1, i = crew[0] ? 0 : 1, a = sticks[0], b = sticks[1]; let x = 0, z = 0; for (const k of [0, 1]) if (crew[k]) { x += sticks[k].x; z += sticks[k].z; } if (both) { x /= 2; z /= 2; } const push = min(1, hypot(x, z)); me.push = push;
    if (me.mode === 'raise' || both && R.lit > .5 && ready(x, z)) { raise(h, x, z); return; }
    const pulls = push > .12; let way = atan2(x, z), off = pulls ? wrap(way - R.a) : 0; const rail = both && !R.lit && abs(off) > 2.2 && along(x, z); if (rail) { x = rail[0] * push; z = rail[1] * push; way = atan2(x, z); off = wrap(way - R.a); back = .2; } back = pulls ? max(0, back - h) : 0; const rear = back > 0, k_ = rear ? -1 : 1; // rear: головка у тёрки, а тянут назад. Пятятся и чиркают на себя
    const pivot = both ? 1.25 : hold[i].s, l = hypot(x, z) || 1; const box = pulls && both && !rear && !R.lit ? guide(x, z) : null; let aim = !pulls ? 0 : rail ? wrap(rail[2] - R.a) : wrap(way + (rear ? PI : 0) + (box?.turn ?? 0) - R.a); if (box) { x = mix(x / l, box.x, box.k) * l; z = mix(z / l, box.z, box.k) * l; }
    // Разворачиваются туда, где хвосту есть место, и начатое докручивают (other, keep). Не крутится (balk): пробуют в другую сторону
    // ready_: сперва поднимают, потом крутят, а не давят боком в коробок. Подъём: вдвоём почти ровно, а в тесноте выше. Один тянет, и тяжёлая головка скребёт пол
    const drag = (E.high - .1) / (L - hold[i].s), y = both ? E.high : E.high + drag * hold[i].s; let f = -Math.asin(drag), ready_ = 1; keep = max(0, keep - h); if (rear || abs(off) < 2.2 && !keep) other = 0; else if (!other) other = roomy(sign(off)) || !roomy(-sign(off)) ? sign(off) : -sign(off); if (both && !rear && !box && abs(off) > 1.2 && balk > .12) { const k = -(other || sign(aim)); balk = 0; if (roomy(k)) { other = k; keep = .7; } } if (both && (rear || box || !R.lit && rubs())) f = TILTS[0]; else if (both) { const spin = abs(aim) > .3 ? other || sign(aim) : 0, stuck = stall > .12; f = tilt(spin, stuck ? x / l * .7 : 0, stuck ? z / l * .7 : 0); if (spin && f > R.f + .05 && tight(R.a + .12 * spin, R.f) > max(.12, tight(R.a, R.f))) ready_ = 0; if (!spin && R.f > .12) for (const k of [0, .2, -.2, .4, -.4]) if (tight(R.a + k, TILTS[0]) < .12) { aim += k; break; } } // подняли над фигурой, а дальше прямо: чуть отводят, чтобы опустить рядом с ней
    const go = (both ? E.run : E.alone) * (rear ? E.rear : 1), straight = max(0, cos(aim)), v = pulls ? go * push * (both ? .5 + .5 * straight * straight : .22 + .78 * straight * straight) : 0, ax = x / l * v - vx, az = z / l * v - vz, far = hypot(ax, az), k = far > E.quick * h ? E.quick * h / far : 1; vx += ax * k; vz += az * k;
    const w = pulls ? (other || clamp(aim * 7, -1, 1)) * (both ? E.turn * (1 + .6 * soft(R.f)) : E.spin) * min(1, push * 1.4) * ready_ : 0; om += clamp(w - om, -22 * h, 22 * h); const p = point(pivot), a0 = R.a;
    R.y += (y - R.y) * ease(h, 14); if (both) { rise += clamp(clamp((f - R.f) * 14, -2.8, 5) - rise, -60 * h, 60 * h); R.f += rise * h; } else { rise = 0; R.f += (f - R.f) * ease(h, 14); } turnTo(pivot, p.x + vx * h, p.z + vz * h, R.a + om * h);
    const hit = collide(pivot), da = wrap(R.a - a0); if (both && abs(da) > 5 * h) { const m = point(pivot); turnTo(pivot, m.x, m.z, a0 + clamp(da, -5 * h, 5 * h)); } const q = point(pivot), ux = (q.x - p.x) / h, uz = (q.z - p.z) / h; if (hit > .02 && hypot(vx, vz) > 2.5 && me.time - last > .35) { last = me.time; tell('stuk', { v: hypot(vx, vz) }); } if (hit > 1e-4) { const k = min(1, hypot(vx, vz) / (hypot(ux, uz) || 1)); vx = ux * k; vz = uz * k; om = clamp(wrap(R.a - a0) / h, -abs(om) - .5, abs(om) + .5); } R.vx = vx; R.vz = vz; // упёрлась: скорость гаснет, но от выталкивания не растёт
    slow = push > .4 && hypot(vx, vz) < .5 && abs(om) < .4 ? slow + h : max(0, slow - 2 * h); // тянут, а она ни с места: головка застряла между фигурами, тогда она тоньше и выскальзывает
    const turned = wrap(R.a - a0) / h * sign(w); balk = both && push > .4 && abs(other ? 3 : aim) > .7 && turned < .25 * abs(w) ? balk + h : max(0, balk - 2 * h); stall = both && push > .4 && hypot(vx, vz) < 1 && abs(om) < .8 ? min(.5, stall + h) : max(0, stall - h);
    wedge = both && !R.lit && push > .4 && hypot(vx, vz) < 1 ? wedge + h : max(0, wedge - 4 * h);
  }
  // Можно ли поднимать: огонь горит, и толкают к свече. Либо головка у самого воска, либо сами уже подошли близко, как бы спичка ни лежала
  function ready(x, z) { const p = point(L), q = point(1.25), l = hypot(x, z), to = (u, w) => (x * (CX - u) + z * (CZ - w)) / (l * hypot(CX - u, CZ - w) || 1); if (l < .25) return false; return hypot(p.x - CX, p.z - CZ) < SIDE + .75 && to(R.x, R.z) > .6 || hypot(R.x - CX, R.z - CZ) < SIDE + L - .6 && hypot(q.x - CX, q.z - CZ) < 4.4 && to(q.x, q.z) > .7; }
  // У свечи. Конец упёрся в воск и ползёт по нему вверх, выше края палка ложится на край. Толкают вперёд, она встаёт, отпустили, опускается. Вбок обходят свечу кругом. Подошли слишком близко: сперва задирают её над краем
  function raise(h, x, z) {
    if (me.mode !== 'raise') { me.mode = 'raise'; tell('upersya'); } let dx = CX - R.x, dz = CZ - R.z, D = max(1.7, hypot(dx, dz)), a = atan2(dx, dz); const on = x * sin(a) + z * cos(a), side = x * cos(a) - z * sin(a), was = point(1.2), low = Math.acos(clamp((D - SIDE - .16) / L)), short = R.f < low - .06;
    R.f = clamp(R.f + (on > .15 ? (short ? 2.6 : E.lift) * on : on < -.15 ? -E.sink * 1.8 : -E.sink * .5) * h, .03, max(E.tilt, low)); const up = soft((R.f - .1) / .6), tall = clamp(HIGH - .45 - (PLATE[1] + (L - R.burn) * sin(R.f)), 0, E.hoist) * soft((R.f - .55) / .4); R.y += (mix(E.high, PLATE[1] + tall, up) - R.y) * ease(h, 12);
    const tip = R.y + L * sin(R.f), want = short ? D : tip < HIGH ? SIDE + .16 + L * cos(R.f) : min(D + .2, SIDE + .1 + (HIGH - R.y) / tan(R.f)); a -= side * 2.2 * h / max(1.6, D); const turn = wrap(a - R.a); R.a += short ? clamp(turn, -7 * h, 7 * h) * soft(R.f / max(.3, low * .8)) : turn * ease(h, 16); D += clamp((want - D) * ease(h, 16), -7 * h, 5 * h); R.x = CX - sin(a) * D; R.z = CZ - cos(a) * D; const p = point(1.2); vx = R.vx = (p.x - was.x) / h; vz = R.vz = (p.z - was.z) / h; om = 0;
    if (R.f <= .04 && on < .1) me.mode = 'carry';
  }
  // Деды идут рядом с палкой. Пока она стоит у свечи, руки сползают к хвосту, а сами они расходятся по бокам, чтобы она прошла мимо голов
  function walk(h) {
    const up = soft((R.f - .2) / .7); const to = (v, w, k) => v + clamp(w - v, -k * h, k * h); hold.forEach((q, i) => { q.s = to(q.s, mix(E.grips[i], i ? 1 : .3, up), 3.5); q.side = to(q.side, (i ? 1 : -1) * mix(E.aside, .68, up), 2); }); // перехватывают руками, а не прыгают вдоль неё
    crew.forEach((o, i) => {
      if (!o) return; const s = o.held, p = spot(i), w = aside(i), m = min(1, (E.slip + .1) / (hypot(w.x, w.z) || 1)), b_ = s.slip ??= { x: 0, z: 0 }; b_.x += (w.x * m - b_.x) * ease(h, 18); b_.z += (w.z * m - b_.z) * ease(h, 18); p.x += b_.x; p.z += b_.z; const k = soft((s.t += h) / s.long), y = ground(p.x, p.z); if (up) { const dx = p.x - CX, dz = p.z - CZ, d = hypot(dx, dz) || 1, r = max(d, SIDE + .45); p.x = CX + dx / d * r; p.z = CZ + dz / d * r; } const nx = mix(s.from.x, p.x, k), nz = mix(s.from.z, p.z, k), ny = mix(s.from.y, y, k); if (k < 1) { s.from.x += vx * h; s.from.z += vz * h; }
      const ux = (nx - o.x) / h, uz = (nz - o.z) / h, in_ = R.a + (i ? -1 : 1) * mix(.62, .75, up), b = atan2(o.fx, o.fz), c = b + wrap(in_ - b) * ease(h, 14); Object.assign(o, { x: nx, y: ny, z: nz, vx: mix(o.vx, ux, .3), vz: mix(o.vz, uz, .3), vy: 0, fx: sin(c), fz: cos(c), ground: true, air: false, low: false, slam: false, on: null, dx: null, dz: null, coyote: 0, jumpT: 0, push: me.push }); // смотрит чуть внутрь, на палку: тогда обе руки до неё достают
    });
  }
  // Ладони лежат на палке сверху, пальцы через неё: их просит body.js вместо предмета в руках, в осях тела, десятая доля клетки. Ближняя у бока, дальняя чуть впереди. Бегут согнувшись, поэтому на бегу руки дальше вперёд. Палка встаёт, и ладони упираются в неё со своей стороны
  const load = [0, 1].map(() => ({ time: 0, mass: 20, shape: 'box', top: 6, effort: .1, speed: 0, stuck: 0, both: true, roll: 0, gap: 6, face: null })), palm = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0 };
  function palms(o, i, turn) {
    const q = load[i], c = cos(turn), n = sin(turn), run = min(1, hypot(R.vx, R.vz) / E.run), here = hold[i].s + .22 * run, to = s => { const p = point(s), dx = p.x - o.x, dz = o.z - p.z; return [(dx * c - dz * n) * 10, (p.y - o.y) * 10, (dx * n + dz * c) * 10]; }, A = to(here), B = to(here + 1), dir = B.map((v, k) => (v - A[k]) / 10);
    q.time = o.held?.t ?? 1; q.effort = me.mode === 'raise' ? .35 : .12 + .1 * me.push; q.speed = hypot(R.vx, R.vz) * 10;
    q.face = x => {
      const near = i ? x > 0 : x < 0, s = near ? 0 : 3, w = sign(A[0]) || 1, N = [-w * .4 - dir[0] * dir[1], 1 - dir[1] * dir[1], -dir[2] * dir[1]], l = hypot(...N) || 1; for (let k = 0; k < 3; k++) N[k] /= l;
      palm.x = A[0] + dir[0] * s + N[0] * 1.3; palm.y = A[1] + dir[1] * s + N[1] * 1.3; palm.z = A[2] + dir[2] * s + N[2] * 1.3; palm.nx = N[0]; palm.ny = N[1]; palm.nz = N[2]; return palm;
    }; return q;
  }

  /* ---------- огонь ---------- */
  // Где головка у коробка: u вдоль тёрки, gap до неё, side с какой она стороны, c и n поворот коробка
  function striker() { const p = point(L), c = cos(BOX.a), n = sin(BOX.a), dx = p.x - CX - BOX.x, dz = p.z - CZ - BOX.z, u = dx * c + dz * n, v = -dx * n + dz * c, side = sign(v) || 1; return { p, c, n, u, side, gap: abs(v) - BOX.d, low: p.y < BOX.h + .1 }; }
  // Бегут вдоль коробка со спичкой, значит, чиркать: головку притягивает к тёрке, как зуб к крюку, и ведёт вдоль неё. Отдаёт { x, z куда идти, turn на сколько довернуть, k как сильно } или null
  function guide(x, z) {
    const q = striker(), l = hypot(x, z) || 1, t = (x * q.c + z * q.n) / l, s = sign(t); if (!q.low || abs(t) < .72 || q.gap > 3 || q.gap < -.4 || q.u * s > BOX.w + .1 || q.u * s < -BOX.w - 2) return null; const k = soft((3 - q.gap) / 1.1), to = clamp((q.gap - .28) * .8, -.2, .55), u = q.c * s + q.n * q.side * to, w = q.n * s - q.c * q.side * to, m = hypot(u, w);
    return { x: u / m, z: w / m, turn: wrap(atan2(q.c * s, q.n * s) - atan2(x, z)) * k + clamp((q.gap - E.head) * .5, -.12, .4) * s * q.side * k, k };
  }
  const rubs = () => { const q = striker(); return q.low && q.gap < 1 && abs(q.u) < BOX.w + .3; }; // у самой тёрки головку не поднимают
  // Головка у тёрки, а тянут назад: пятятся вдоль неё и чиркают на себя. Отдаёт [x, z куда, поворот спички]
  function along(x, z) { const q = striker(), t = (x * q.c + z * q.n) / (hypot(x, z) || 1), s = sign(t); if (!q.low || abs(q.u) > BOX.w + .15 || q.gap > 1.3 || q.gap < -.4 || abs(t) < .6) return null; const to = clamp((q.gap - .28) * 1.1, -.2, .55), k = clamp((q.gap - E.head) * .6, -.12, .4), u = q.c * s + q.n * q.side * to, w = q.n * s - q.c * q.side * to, l = hypot(u, w); return [u / l, w / l, atan2(-q.c * s + q.n * q.side * k, -q.n * s - q.c * q.side * k)]; }
  // Чиркает: насколько близко и как быстро едет вдоль
  function strike(h) {
    const { p, c, n, u, side: s, gap, low } = striker(); let fast = 0;
    if (gap < E.near && gap > -.4 && abs(u) < BOX.w + .15 && low) { fast = abs(((p.x - (me.px ?? p.x)) * c + (p.z - (me.pz ?? p.z)) * n) / h); } if (wedge > .3 && gap < E.near + .15 && gap > -.4 && abs(u) < BOX.w + .15 && low) fast = max(fast, E.rub + .6); /* развернулись, и головка попала сразу за конец тёрки, в угол у ладьи: дальше ехать некуда. Оба жмут, она скребёт на месте и вспыхивает */ me.px = p.x; me.pz = p.z; fast = min(fast, 9); me.rubV = mix(me.rubV ?? 0, fast, ease(h, 30));
    if (me.rubV > .5 && !R.lit) { R.rub = { x: p.x, y: p.y, z: p.z, v: me.rubV, nx: -n * s, nz: c * s }; R.hot = min(1, R.hot + (me.rubV > E.rub ? me.rubV / E.way : me.rubV * .08) * h); } else { R.rub = null; if (!R.lit) R.hot = max(0, R.hot - E.cool * h); }
    if (R.hot >= 1 && !R.lit) { R.lit = .01; R.flare = 1; R.rub = null; R.burn = 0; me.since = 0; swing = 2.5; grip[0].o = grip[1].o = null; tell('vspyh'); for (const o of crew) o?.news.push('buzz:90'); }
  }
  const flame = () => point(L - R.burn);
  function burn(h) {
    R.flare = max(0, R.flare - 2 * h); if (!R.lit) return; me.since += h; if (drop) { R.lit = max(0, R.lit - h / .3); return; } R.lit = min(1, R.lit + h / .15); R.burn += E.burn * h; const p = flame(); R.lean = null;
    for (const g of level.chih?.gusts ?? []) { const c = g.at(p.x, p.y + .4, p.z); if (c && c.k > .12) { tell('zadulo', { x: p.x, z: p.z }); snuff(); return; } } // чихнули на огонь
    if (R.burn >= E.hot) { tell('oy'); for (const o of [...crew]) if (o) { let_(o, true); const [x, z] = dir(); Object.assign(o, { vx: -x * 5, vz: -z * 5, vy: 11, loose: .4 }); o.news.push('buzz:120', 'bump'); } snuff(); return; }
    if (F.candle < .5 && !me.catching && me.mode === 'raise') { const dx = CX - p.x, dz = CZ - p.z, far = hypot(dx, dz), top = p.y + 1.05; if (far < E.wick && top > F.wick.y - .05 && p.y < F.wick.y + 1.3) { R.vx = -dx / (far || 1) * 5; R.vz = -dz / (far || 1) * 5; touch += h; if (touch > E.light) kindle(); } else touch = max(0, touch - h * 2); } // огонь тянется к фитилю
  }
  function snuff() { all(false); if (!drop) fall(); }
  function kindle() { touch = 0; blown = true; me.done++; me.lit = me.since; F.wave = 0; me.catching = true; F.ember = 0; F.puff = null; tell('svecha', { time: me.since }); for (const o of men) if (inside(o)) o.news.push('buzz:150', 'beat'); me.joy = 1.1; }
  function blow(x, z, k, e) { if (F.candle < .5 || me.catching) return; const l = hypot(x, z) || 1; F.puff = { x: x / l, z: z / l, t: 0, k }; tell(e, { k }); me.out = true; }
  function candle(h) {
    if (F.puff) { F.puff.t += h; if (F.puff.t > 6) F.puff = null; } F.wave = min(1, F.wave + h / 1.2);
    if (me.catching) { F.candle = min(1, F.candle + h); if (F.candle >= 1) me.catching = false; } else if (me.out) { if ((F.puff?.t ?? 1) > .12) F.candle = max(0, F.candle - 4 * h); if (F.candle === 0) { me.out = false; F.ember = 1; } } else if (F.candle === 0) F.ember = max(.25, F.ember - h * .0375);
    if (F.candle > .9 && !me.out && !me.catching) for (const g of level.chih?.gusts ?? []) { const x = F.wick.x - g.x, y = F.wick.y + .5 - g.y, z = F.wick.z - g.z, d = hypot(x, y, z); if (d < g.range + .5 && (x * g.dx + y * g.dy + z * g.dz) / (d || 1) > .84) { blow(x, z, 1 - .5 * d / (g.range + .5), 'zadul'); break; } } // чихнул вверх на огонь. Сам воск не мешает: снизу фитиль за краем не виден
    if (!blown && F.candle === 1) { const o = men.find(o => !o.dead && !o.held && inside(o, 17) && hypot(o.x - CX, o.z - CZ) < E.draught[0]); idle = o ? idle + h : 0; if (idle > E.draught[1]) { blown = true; blow(.25, -.97, 1, 'skvoznyak'); } }
  }
  // Упала: лежит, где бросили. Горела или обгорела: больше не нужна, из коробка выезжает новая
  function lie(h) {
    for (const o of F.old) o.t += h; if (F.old[0]?.t > 25) F.old.shift();
    if (drop) { drop += h; vy += 40 * h; R.y = max(.1, R.y - vy * h); R.f = R.f > 0 ? max(0, R.f - (1.5 + 7 * drop) * h) : min(0, R.f + 2 * h); R.vx = R.vz = 0; if (R.y <= .1 && R.f === 0 && !R.lit) { drop = 0; me.mode = 'lie'; tell('upala'); if (R.burn > 0) { F.old.push({ x: R.x, y: .1, z: R.z, a: R.a, len: L, burn: R.burn, t: 0 }); R.on = false; wait = E.fresh; } R.hot = 0; } }
    if (!R.on && (wait -= h) <= 0) { R.on = true; me.mode = 'slide'; me.go = 0; Object.assign(R, { burn: 0, lit: 0, flare: 0, hot: 0, rub: null, held: 0, f: 0 }); tell('novaya'); }
    if (me.mode === 'slide') { me.go += h; const k = soft(me.go / .9), from = [-11.8, 11]; R.a = E.home[2]; R.x = CX + mix(from[0], E.home[0], k); R.z = CZ + mix(from[1], E.home[1], k); R.y = .1 + 2.2 * (1 - k) + 1.2 * sin(k * PI) * (1 - k); F.box = .33 + .3 * sin(clamp(me.go / 1.2) * PI); if (k >= 1 && me.go > 1.2) { me.mode = 'lie'; F.box = .33; R.y = .1; tell('upala'); } }
  }

  // Куда нести огонь: прямо к свече, а из-за коробка сперва вокруг его правого края
  function course(p) { const c = cos(BOX.a), n = sin(BOX.a), dx = p.x - CX - BOX.x, dz = p.z - CZ - BOX.z, u = dx * c + dz * n, v = -dx * n + dz * c; return v > 1.2 && u < 4.1 ? atan2(CX + BOX.x + 5 * c - 2.5 * n - p.x, CZ + BOX.z + 5 * n + 2.5 * c - p.z) : atan2(CX - p.x, CZ - p.z); }
  // Вспыхнула, и камера разворачивается к свече. Пока она едет, «вперёд» на экране ничего не значит: кто палец не сдвинул или держит вверх, того ведёт уже к свече. Повёл пальцем сам: дальше слушаются его
  function ahead(o, i, q) {
    const to = course(point(1.25)), yaw = yaws.get(o) ?? 0, s = wrap(atan2(q.x, q.z) - yaw), g = grip[i]; if (g.o !== o) { g.o = o; g.s = s; g.off = false; } if (g.off) return; const d = wrap(s - g.s); if (abs(wrap(to - yaw)) < .4 || abs(d) > .5 && abs(s) > .35) { g.off = true; return; }
    const a = to + (abs(d) > .5 ? s : d), l = hypot(sticks[i].x, sticks[i].z); sticks[i].x = sin(a) * l; sticks[i].z = cos(a) * l;
  }
  function step(L_, heroes, h, inputs) {
    level = L_; men = heroes; heroes.forEach((o, i) => { if (Number.isFinite(inputs?.[i]?.yaw)) yaws.set(o, inputs[i].yaw); }); if (left) { left = false; if (!heroes.some(o => inside(o, 30))) reset(); } if (!heroes.some(o => inside(o, 24)) && me.mode === 'lie' && !F.old.length && !me.out && !me.catching) { news.length = 0; return; } me.time += h; swing = max(0, swing - h); news.length = 0; me.lonely = me.held === 1 ? (me.lonely ?? 0) + h : 0; me.pair = me.held === 2 ? (me.pair ?? 0) + h : 0;
    for (const o of [...crew]) if (o) { const i = crew.indexOf(o); if (!own(o) || o.dead) { let_(o); continue; } const q = inputs?.[heroes.indexOf(o)] ?? {}, l = hypot(q.x ?? 0, q.z ?? 0), k = l > 1 ? 1 / l : 1; sticks[i].x = (q.x ?? 0) * k; sticks[i].z = (q.z ?? 0) * k; if (swing > 0 && !o.bot && l > .25) ahead(o, i, q); if (o.asked.includes('up') && o.held.t > .25) let_(o, true); o.asked.length = 0; }
    if (me.held && !drop) { lead(h); if (me.held) { strike(h); walk(h); } } else { me.rubV = 0; me.px = me.pz = null; } R.held = me.held ?? 0; burn(h); candle(h); lie(h);
    if (me.joy) { me.joy -= h; if (me.joy <= 0) { me.joy = 0; const list = crew.filter(Boolean); all(true); for (const o of list) Object.assign(o, { vy: 14 }); } }
  }
  function after(L_, heroes) { for (const o of heroes) { const s = o.held; if (own(o)) { if (s.safe) o.safe = s.safe.slice(); else s.safe = (o.safe ?? []).slice(); } } }
  function reset() { all(false); Object.assign(F, { candle: 1, ember: 0, puff: null, wave: 1, box: .33 }); F.old.length = 0; Object.assign(R, { x: CX + E.home[0], y: .1, z: CZ + E.home[1], a: E.home[2], f: 0, burn: 0, lit: 0, flare: 0, hot: 0, rub: null, vx: 0, vz: 0, held: 0, on: true }); me.mode = 'lie'; blown = me.out = me.catching = false; idle = touch = drop = wait = swing = 0; me.joy = 0; heading = flank = -1; again = false; }
  // Обмен дедами и гибель свечу не зажигают. А вернулись на карту стрелкой: стоят в начале, далеко отсюда, и всё с начала
  let left = false; const forget = o => { if (crew.includes(o)) let_(o); left = true; };

  /* ---------- телефон, камера, напарник ---------- */
  function tap(o) { if (own(o)) { if (o.held.t > .25) let_(o); return true; } return take(o); }
  const TAKE = 'Взяться', LEAVE = 'Бросить';
  function phone(o) { if (own(o)) return { tap: LEAVE, left: 'Вести', right: me.mode === 'raise' ? ['Жми вперёд'] : R.lit ? ['К свече!'] : me.held > 1 ? ['Чиркни о коробок'] : ['Нужен второй'] }; return free(o) >= 0 ? { tap: TAKE, right: ['Спичка на двоих'] } : null; }
  // Камера смотрит туда, куда им сейчас бежать: к началу тёрки, вдоль неё, к свече. Поэтому «вперёд» на экране это всегда к делу, и цель видно. Пальцем её по-прежнему можно повернуть
  let heading = -1, flank = -1, again = false, walls = null; const views = new WeakMap(), yaws = new WeakMap(), byHand = new WeakMap(), RAYS = 36, RAY = TAU / RAYS;
  // Камера идёт к повороту want, но только через те, где между ней и дедом ничего не стоит: у коробка за спиной коробок. Не пройти, встаёт у края, как можно ближе к want, и ждёт, пока они отойдут. Считается десять раз в секунду
  function open(o, want, pitch) {
    const v = views.get(o) ?? { t: -1, far: new Float32Array(RAYS), to: want }; views.set(o, v); if (v.t >= 0 && me.time - v.t < .1) return v.to; v.t = me.time; walls ??= level.solids.filter(s => s.x1 > CX - 18 && s.x0 < CX + 18 && s.z1 > CZ - 18 && s.z0 < CZ + 18);
    for (let i = 0; i < RAYS; i++) v.far[i] = room(walls, o.x, o.y + .9, o.z, -sin(i * RAY) * cos(pitch), sin(pitch), -cos(i * RAY) * cos(pitch), 6.5, .3); const sees = a => v.far[(Math.round(a / RAY) % RAYS + RAYS) % RAYS] > 3.5, now = yaws.get(o) ?? want, d = wrap(want - now);
    if (!sees(now)) return v.to = want; let best = 0, least = 99; for (const way of d < 0 ? [-1, 1] : [1, -1]) { const all = way * d >= 0 ? abs(d) : TAU - abs(d); let k = 0; while ((k + 1) * RAY <= all && sees(now + way * (k + 1) * RAY)) k++; const go = (k + 1) * RAY > all ? all : k * RAY, cost = abs(wrap(want - now - way * go)) + .3 * go; if (cost < least) { least = cost; best = way * go; } } // кругом, лишь бы дойти, не бежит
    return v.to = now + clamp(best, -1.2, 1.2);
  }
  function look(o, hand) {
    if (hand) byHand.set(o, me.time + 1.5); if (me.time < (byHand.get(o) ?? 0)) return null; // повёл камеру пальцем: полторы секунды не спорят
    if (!own(o) || me.held < 2 && me.mode !== 'raise') return null; const p = point(1.25), up = me.mode === 'raise' ? soft(R.f) : 0, c = cos(BOX.a), n = sin(BOX.a), dx = p.x - CX - BOX.x, dz = p.z - CZ - BOX.z, u = dx * c + dz * n, v = -dx * n + dz * c;
    if (me.mode === 'raise' || R.lit && me.since > .45) { const high = 1 - soft((max(abs(u) - 4.2, abs(v) - 3) - 1) / 1.6), pitch = mix(mix(.4, .2, up), .88, high * (1 - up)); return { yaw: open(o, (up ? atan2(CX - p.x, CZ - p.z) : course(p)) + mix(.3, .42, up), pitch), pitch, more: mix(2.6, 3.4, max(up, high)), speed: 2.8 }; } // вспыхнула: миг любуются, потом камера взлетает над коробком и поворачивает к свече
    const s = flank = abs(v) > 1.2 ? sign(v) : flank; const was = heading; if (s < 0) heading = -1; else if (abs(u) > 1.6) heading = -sign(u); if (heading !== was || u * heading < -4.4) again = false; else if (u * heading > .6 || wedge > 1.2) again = true; /* упёрлись и стоят: разворачиваемся, иначе «вперёд» держало бы их там навсегда */ // бегут туда, где тёрка длиннее, а сверху слева стоит ладья. Проскочили и не чиркнули: ещё раз с начала
    const to = (a, b) => { const x = BOX.x + a * c - b * n + CX - p.x, z = BOX.z + a * n + b * c + CZ - p.z; return [x, z]; }, cu = -heading * 5.2, cv = s * 2.8, k = max(0, 3.6 - hypot(u - cu, v - cv)), run = !again && abs(v) > 2.3 && abs(v) < 5.5 && u * heading > -5.4 ? to(u + heading * (abs(v) > 3.3 ? 2.6 : 4.2), s * 2.15) : to(cu + heading * k, cv), yaw = atan2(run[0], run[1]); // угол коробка срезают заранее, иначе их проносит мимо
    return { yaw: open(o, yaw + .3 * sign(cos(yaw) * (BOX.x + CX - p.x) - sin(yaw) * (BOX.z + CZ - p.z)), .42), pitch: .42, more: 2.2, speed: 2.2 }; // чуть со стороны, чтобы был виден бок коробка
  }

  // Бот: идёт к спичке, ждёт у дальнего конца, а взялся человек, берётся и он. Ведёт туда же, куда и человек
  const paths = new WeakMap(), toward = (o, x, z) => { const dx = x - o.x, dz = z - o.z, far = hypot(dx, dz), a = atan2(dx, dz), m = paths.get(o) ?? { side: 1 }; paths.set(o, m); if (far < .12) return { x: 0, z: 0, far }; for (const turn of [0, .5, -.5, 1, -1, 1.5, -1.5]) { const b = a + turn * m.side; if (far < 1 || clear(o.x + sin(b) * .8, o.z + cos(b) * .8)) { if (turn) m.side = sign(turn * m.side) || 1; const k = min(1, max(.35, far * 1.2)); return { x: sin(b) * k, z: cos(b) * k, far }; } } return { x: sin(a), z: cos(a), far }; };
  function bot(b, o, dt) {
    const m = paths.get(b) ?? { side: 1 }; paths.set(b, m); if (own(b)) { const i = crew.indexOf(b), other = crew[1 - i]; if (!other) { m.alone = (m.alone ?? 0) + dt; if (m.alone > .7) let_(b); return { x: 0, z: 0 }; } m.alone = 0; const s = sticks[1 - i]; return { x: s.x, z: s.z }; }
    if (!inside(o, 17) || !inside(b, 17) || o.dead || F.candle > .5 || me.catching || !R.on || drop || me.mode === 'slide') return null; const mate = crew.includes(o); if (!mate && hypot(o.x - CX, o.z - CZ) > 16) return null;
    const i = mate ? 1 - crew.indexOf(o) : 0, p = spot(i), go = toward(b, p.x, p.z); if (go.far < .9 && mate) { take(b); return { x: 0, z: 0 }; } if (go.far < .5) return { x: 0, z: 0, face: R.a }; return go;
  }
  me.stick = o => sticks[crew.indexOf(o)] ?? null;
  const { hear, quiet } = makeZvuk(me, said, F.at);
  return Object.assign(me, { step, after, reaches: o => free(o) >= 0, tap, phone, look, bot, forget, hear, quiet, reset, take, clear, point, own: o => own(o), vid: () => import('./spichka-vid.js') });
}

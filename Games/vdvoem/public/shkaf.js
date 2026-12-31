// Шкаф «Зала». Шесть ящиков, сначала все задвинуты. Седой бросает зуб в ручку, смахивает вниз, и ящик выезжает. Бородатый взлетает на него чихом, а седой уже тянет следующий. Так до самого верха, а там лыжи к макушке ёлки.
// По очереди, снизу вверх: зуб видит только ту ручку, чья очередь, и этот ящик чуть приоткрыт, а кольцо на нём блестит. Нитка до ящика достаёт дальше обычного (long, его читает zub.js): седой работает снизу, с коробки или прямо со стола.
// Выехал, так и остаётся. Задвигаются все сразу: плитка «Всё на место», или оба снова у начала комнаты (другой уровень, конец комнаты). На ящике кто-то есть: этот ждёт, пока сойдёт.
// Как устроено. У ящика есть s, обычный ящик в level.solids: по нему ходят, и его видит камера. Пока задвинут, s спрятан внутрь шкафа: торчит на волос, но встать на этот волос нельзя. И t, тело для зуба и для вещей (kin), оно едет вместе с картинкой.
// Здесь только правила. Рисует shkaf-vid.js, звучит shkaf-zvuk.js, проверяет tools/shkaf.mjs
import { free } from './eye.js';
import { FEEL, HALF, TALL } from './sim.js';
import { over } from './povorot.js';
import { makeZvuk } from './shkaf-zvuk.js';

const { min, max, abs, hypot, sin, cos, atan2, exp, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (dt, k) => 1 - exp(-dt * k);
export const SHKAF = { // клетки, секунды
  proud: .3, ajar: .4,  // задвинутый торчит на волос, а чья очередь, тот ещё и приоткрыт
  give: .35,            // зуб вцепился: настолько поддался
  slide: .42, back: .6, // за сколько выезжает и задвигается
  firm: 2,              // выехал на столько: уже держит
  long: 54,             // докуда до ручки достаёт зуб: и с края стола. Обычную вещь он достаёт с 11
  room: 48,             // напарник-бот занят шкафом, пока ты не дальше этого от него
  hop: 24,              // бот прыгает к шкафу с вещи на вещь, не дальше этого за раз
  charge: .92,          // бот чихает, когда набрал столько силы
  arrive: .35,          // ты встал на ящик: через столько бот берётся за следующий
  climb: { pitch: .2, more: 7, speed: 2.2, own: .2 },     // камера бородатого на ящиках: напротив шкафа, чуть дальше обычного. own: повёл её пальцем на столько, значит, ему удобнее так
  jump: { back: 18, up: 5.2, over: 3.4, in: .5, out: .8, fly: 1.1, wait: 1.5, aside: .3 }, // и пока он набирает воздух под ногами и летит: не подъезжает к нему вплотную, иначе не видно, куда лететь. wait: столько ждёт, пока палец опустит прицел под ноги, aside: повёл вбок на столько, значит, целится не туда
  wide: { back: 37, most: 60, lift: .4, turn: .5, up: 7, over: 9, in: .8, out: .75, walk: .15, high: .78, low: .86, top: 1.8, speed: 4, thumb: .8 }, // камера седого, пока он открывает. back: сколько до шкафа, most, lift: ящик высоко, и сам седой в кадр не влезает: отходит дальше, но не больше чем на столько, и поднимается, turn: насколько сбоку, up: насколько выше ящика, over: и выше самого седого, in, out: за сколько отъезжает и возвращается, walk: столько идёт, и она уже возвращается, high, low: не выше чего на экране ящик и не ниже чего сам седой, в долях половины экрана, top: сколько смотрит на того, кто долез, speed: как быстро дед и обычная камера поворачиваются к следующему кольцу, thumb: палец был на камере, столько не мешаем
};

// boxes: ящики снизу вверх, какими они стоят открытые (из solids комнаты). face: передняя стенка шкафа, top: где на нём стоят { x, y, z }, way: по каким вещам к нему подходят, от дальней к ближней [x, y, z], post: откуда седому видно все ручки, start: откуда начинают комнату, tree: где ёлка
export function makeShkaf({ boxes, face, top, way, post, start, tree, list, zone }) {
  const S = SHKAF, all = boxes.map((s, i) => {
    const size = [s.x1 - s.x0, s.y1 - s.y0, s.z1 - s.z0], x = (s.x0 + s.x1) / 2, y = (s.y0 + s.y1) / 2, deep = size[2], shut = face - S.proud, at = [x, y, shut + deep / 2];
    const t = { zone, look: 'yashchik', kin: true, thin: true, stand: false, shape: 'box', size, at, turn: 0, mass: 40, rub: .6, bounce: 0, grab: false, long: { far: S.long, at: [0, -.5, -deep / 2 - .55], via } }; t.goal = { p: { x: at[0], y: at[1], z: at[2] }, q: { x: 0, y: 0, z: 0, w: 1 } }; list.push(t);
    return { i, s, t, x, y, top: s.y1, deep, shut, open: { ...s }, far: shut - s.z0, out: 0, v: 0, mode: 'shut', time: 0, give: 0, jolt: 0 }; // out: на сколько выехал, far: на сколько может
  });
  const said = [], me = { name: 'шкаф', x: top.x, z: face, r: 2, spots: way.map(([x, y, z]) => [x, z, y]), S, all, news: [], face }, tell = (e, more) => { for (const q of [said, me.news]) { q.push({ e, ...more }); if (q.length > 30) q.shift(); } };
  let level = null, men = [], ready = false, plates = [];
  // Внутри шкафа ящик никому не мешает: там и так стена
  const solid = d => { const on = d.out >= S.firm; d.s.z0 = on ? d.shut - d.out : face + .2; d.s.z1 = on ? d.open.z1 : face + .2 + d.deep; };
  const isOpen = d => d.mode === 'open' || d.mode === 'slide', next = () => { const d = all.find(d => !isOpen(d)); return d?.mode === 'shut' ? d : null; }, mine = t => all.find(d => d.t === t) ?? null, bites = (o, d) => o.tooth?.state === 'pull' && o.tooth.target?.t === d.t;
  const on = (d, p, up = .1) => p.y > d.top - .1 && p.y < d.top + up && over(d.open, p.x, p.z, HALF), home = o => { const [x, y, z] = start[o.kind]; return hypot(o.x - x, o.y - y, o.z - z) < .4; };

  /* ---------- выехал, задвинулся ---------- */
  function go(d, mode) { d.mode = mode; d.time = 0; d.v = 0; d.from = d.out; }
  function pull(d, o) { go(d, 'slide'); d.give = 0; tell('edet', { i: d.i, x: d.x, y: d.y }); o.news.push('buzz:35'); }
  // Едет вперёд. Стоял на дороге: его сдвигает вместе с ящиком. Чуть не допрыгнул: поднимает на него, задел краем или головой: отодвигает вбок или вниз
  function push(d) {
    const front = d.shut - d.out, { x0, x1, y0 } = d.open; for (const o of men) { if (o.dead || o.held || o.seat || o.y >= d.top - .001 || o.y + TALL <= y0 + .001 || o.x < x0 - HALF || o.x > x1 + HALF || o.z < front - HALF || o.z > face) continue;
      if (o.y > d.top - FEEL.climb) { Object.assign(o, { y: d.top, vy: max(0, o.vy) }); continue; } if (o.y + TALL < y0 + .4) { Object.assign(o, { y: y0 - TALL - .002, vy: min(0, o.vy) }); continue; }
      const left = o.x - x0 + HALF, right = x1 + HALF - o.x; if (min(left, right) < .3) { o.x += left < right ? -left - 1e-3 : right + 1e-3; continue; } o.z = front - HALF - 1e-4; o.vz = min(o.vz, -6); if (!o.ground) o.loose = max(o.loose, .1); }
  }
  // Кто на нём стоит, над ним в воздухе, или погиб и сейчас встанет на него: такой не задвигается
  const busy = d => men.some(o => on(d, o, 5) || o.dead && on(d, o.dead.to, 1));
  function shut(d) { go(d, 'back'); tell('nazad', { i: d.i, x: d.x, y: d.y }); for (const o of men) if (o.safe) o.safe = o.safe.filter(p => !on(d, p)); }
  // Сразу и молча: деды уже далеко, и никто этого не видит
  function reset() { for (const d of all) { go(d, 'shut'); d.out = d.give = d.jolt = 0; solid(d); } for (const o of men) if (o.safe) o.safe = o.safe.filter(p => !all.some(d => on(d, p))); }
  function prepare(w) { ready = true; for (const { t } of all) { t.reach = .5; w.getCollider(t.id).setCollisionGroups(1 << 16 | 526); } } // для вещей это стена, как и весь шкаф. Деды и камера знают только s. reach: иначе fate.js решит, что место на ящике занято самим ящиком

  // Ручку загородил другой ящик, коробка или край табуретки: нитка ложится на их ребро и дальше идёт к ручке. H: откуда нитка, p: ручка. Отдаёт самое короткое место перегиба или null
  const sees = (walls, a, b) => { const v = [b.x - a.x, b.y - a.y, b.z - a.z], l = hypot(...v) || 1; return free(walls, a.x, a.y, a.z, v[0] / l, v[1] / l, v[2] / l, l, 0) >= l - .3; }, been = { key: '', E: null };
  function via(H, p) {
    const key = [H.x, H.y, H.z, p.x, p.y, p.z].map(v => v.toFixed(1)).join() + all.map(d => d.s.z0.toFixed(1)).join(); if (key === been.key) return been.E; been.key = key; been.E = null; if (!level) return null; const spots = [];
    for (const s of level.solids) if (!s.turn && !sees([s], H, p)) for (const q of ribs(s)) spots.push([hypot(q.x - H.x, q.y - H.y, q.z - H.z) + hypot(p.x - q.x, p.y - q.y, p.z - q.z), q]);
    return been.E = spots.sort((a, b) => a[0] - b[0]).find(([, q]) => sees(level.solids, H, q) && sees(level.solids, q, p))?.[1] ?? null;
  }
  // По пять точек на каждом ребре ящика, на волос снаружи
  function ribs(s) { const lo = [s.x0 - .08, s.y0 - .08, s.z0 - .08], hi = [s.x1 + .08, s.y1 + .08, s.z1 + .08], out = []; for (const along of [0, 1, 2]) { const [i, j] = [0, 1, 2].filter(k => k !== along); for (const a of [lo, hi]) for (const b of [lo, hi]) for (let k = 0; k <= 4; k++) { const q = []; q[along] = lo[along] + (hi[along] - lo[along]) * k / 4; q[i] = a[i]; q[j] = b[j]; if (q[1] > .2) out.push({ x: q[0], y: q[1], z: q[2] }); } } return out; }

  function step(L, heroes, h, inputs) {
    level = L; men = heroes; heroes.forEach((o, k) => { const q = inputs?.[k]; if (q) hands.set(o, { yaw: q.yaw ?? 0, stick: hypot(q.x ?? 0, q.z ?? 0) }); }); if (!ready && all.every(d => d.t.body)) prepare(L.things.world); if (!L.things && !all.some(isOpen)) open(); // без движка зубу не за что тянуть: пусть будут открыты
    plates = L.stuff?.plates ?? []; const plate = plates.some(p => p.zone === zone && p.on), call = plate && !me.plate; me.plate = plate; if (L.things && all.some(isOpen) && men.every(home)) reset();
    const now = next(); for (const d of all) {
      d.time += h; d.jolt *= exp(-h * 7); d.t.fallen = d !== now; const o = d === now ? men.find(o => bites(o, d) && !o.dead) : null; // fallen: зуб его не замечает
      if (o && (o.tooth.go > 0 || o.tooth.use)) pull(d, o); else if (o && !d.held) { d.v += 5; tell('klyunul', { i: d.i, x: d.x, y: d.y }); } d.held = !!o;
      if (d.mode === 'slide') { const u = min(1, d.time / S.slide); d.out = d.from + (d.far - d.from) * (u < .7 ? u / .7 * .82 : .82 + .18 * (1 - (1 - (u - .7) / .3) ** 2)); push(d); if (u >= 1) { go(d, 'open'); d.out = d.far; d.jolt = 1; tell('stuk', { i: d.i, x: d.x, y: d.y }); for (const m of men) if (bites(m, d) || on(d, m)) m.news.push('buzz:45'); const n = next(); if (n) n.pop = .16; } }
      else if (d.mode === 'open') { if (call && !busy(d)) shut(d); }
      else if (d.mode === 'back') { const u = min(1, d.time / S.back); d.out = d.from * (1 - u * u * (3 - 2 * u)); if (u >= 1) { go(d, 'shut'); d.out = 0; d.jolt = .6; tell('hlop', { i: d.i, x: d.x, y: d.y }); } }
      else { if (d.pop > 0) { if ((d.pop -= h) <= 0) tell('shchelk', { i: d.i, x: d.x, y: d.y }); } const to = d === now && !(d.pop > 0) ? S.ajar + (o ? S.give : 0) : 0; d.v += ((to - d.out) * 520 - d.v * 26) * h; d.out = max(0, d.out + d.v * h); if (d.out === 0) d.v = 0; } // задвинут: на пружине, приоткрылся, когда пришла его очередь, и поддаётся зубу
      solid(d); d.t.goal.p.z = d.shut - d.out + d.deep / 2;
    }
    for (const o of heroes) { const q = wides.get(o); if (q?.leads > 0 && (q.leads -= h, now) && o.ground && !o.dead && !o.held && !o.tooth && !(hands.get(o)?.stick > .1)) { const R = handle(now); turn(o, R.x - o.x, R.z - o.z, h); } }
    for (const o of heroes) if (o.held?.by === me && !o.held.gone) { if (o.dead || !o.held.arc) o.held = null; else arc(o, h); }
  }
  // Ящик выехал до упора, а зуб ещё в ручке: отпускает сам, и седой готов к следующему
  const after = (L, heroes) => { for (const o of heroes) { const q = o.held; if (q?.by === me) { if (q.safe) o.safe = q.safe.slice(); else q.safe = (o.safe ?? []).slice(); continue; } const d = o.tooth?.state === 'pull' ? mine(o.tooth.target?.t) : null; if (d && d !== next() && d.mode !== 'slide') o.asked.push('drop'); } };

  /* ---------- напарник-бот ---------- */
  // Где он сейчас: номер ящика, -1 у подножия, 6 наверху, null: не здесь. В воздухе и на зубе помним, откуда прыгнул
  const were = new WeakMap(), foot = o => hypot(o.x - all[0].x, o.z - face) < 24 && o.z > face - 24 && o.z < face && o.y < all[0].top + 3; function floor(o) {
    if (o.ground && !o.dead) { const d = all.find(d => isOpen(d) && on(d, o)); were.set(o, d ? d.i : abs(o.y - top.y) < 7 && hypot(o.x - top.x, o.z - top.z) < 16 ? all.length : foot(o) ? -1 : null); } return were.get(o) ?? null;
  }
  // Нужен ли сейчас седой: бородатый уже у шкафа или на ящике, а следующий закрыт. По этому зажигается крупная подсказка про зуб (skills в zal.js)
  const asks = () => { const m = men.find(o => o.kind === 1), at = m && !m.dead ? floor(m) : null, d = next(); return !!d && at !== null && d.i <= at + 1; };
  // Открыть сразу n нижних, без зуба: для проверок и роликов
  const open = (n = all.length) => { for (const d of all) if (d.i < n) { go(d, 'open'); d.out = d.far; solid(d); } };
  const still = { x: 0, z: 0, low: false, anew: true }, handle = d => ({ x: d.x + d.t.long.at[0], y: d.y + d.t.long.at[1], z: d.shut - d.out + d.deep / 2 + d.t.long.at[2] });
  const turn = (o, x, z, dt) => { const a = atan2(o.fx, o.fz), d = atan2(x, z) - a, b = a + (d - Math.round(d / (2 * PI)) * 2 * PI) * ease(dt, 9); o.fx = sin(b); o.fz = cos(b); };
  // Короткая дуга, чтобы бот не промахнулся мимо вещи
  function toss(o, [x, y, z]) { const m = men.find(q => q !== o); if (m && hypot(m.x - x, m.z - z) < 1.3 && abs(m.y - y) < 2) x += m.x > x ? -1.6 : 1.6; level.chih?.drop(o); level.tooth?.drop(o); const far = hypot(x - o.x, y - o.y, z - o.z); o.held = { by: me, arc: { t: 0, all: clamp(.34 + far * .02, .4, .8), from: { x: o.x, y: o.y, z: o.z }, to: { x, y, z }, high: 1.6 + far * .1 } }; Object.assign(o, { ground: false, on: null, grip: null, low: false, slam: false, air: true, jumpT: 0, coyote: 0, carry: null }); o.asked.length = 0; o.news.push('jump'); }
  function arc(o, h) {
    const q = o.held.arc, { from, to } = q; q.t = min(q.all, q.t + h); const u = q.t / q.all, x = o.x, y = o.y, z = o.z; o.x = from.x + (to.x - from.x) * u; o.z = from.z + (to.z - from.z) * u; o.y = from.y + (to.y - from.y) * u + q.high * 4 * u * (1 - u) + .01; o.vx = (o.x - x) / h; o.vy = (o.y - y) / h; o.vz = (o.z - z) / h; const v = hypot(o.vx, o.vz); if (v > 2 && u < .6) { o.fx = o.vx / v; o.fz = o.vz / v; }
    if (u >= 1) { o.held = null; Object.assign(o, { vx: 0, vy: -1, vz: 0 }); }
  }
  // Седой: ты у подножия или на ящике, а следующий закрыт. Целится в ручку, бросает, вцепился: тянет. Далеко или не видно: перескакивает на коробку, откуда видно все
  // Держит палец, а зуба или чиха всё нет: палец лежал тут ещё до обмена дедами, и игра такое нажатие не считает. Отпускает на миг и кладёт заново
  const holds = [0, 0], hold = (o, has, dt) => { if (has || (holds[o.kind] += dt) > .25) { holds[o.kind] = 0; return !!has; } return true; };
  let idle = 0, blind = 0, tug = 0, aimed = 0, miss = 0; function grey(o, friend, dt) {
    const at = friend.dead ? null : floor(friend), d = next(), z = o.tooth; if (at === null || at >= all.length) { idle = blind = miss = 0; return null; }
    if (!d || d.i > at + 1) { idle = blind = miss = 0; if (z) return z.state === 'aim' || z.state === 'out' ? { ...still, use: true, bot: true, down: true } : still; if (at < 0) return null; if (o.ground) turn(o, friend.x - o.x, friend.z - o.z, dt); return still; } // открывать пока нечего: стоит и смотрит, как ты взлетаешь
    const R = handle(d), yaw = atan2(R.x - o.x, R.z - o.z); if (z) { hold(o, z, dt);
      if (z.state === 'pull') { const t = z.target?.t; if (t !== d.t) { if (!mine(t)) o.asked.push('drop'); } else if ((tug += dt) > .22) { tug = 0; o.asked.push('haul'); } return still; } tug = 0;
      if (z.state === 'aim') { if (z.aim?.t === d.t) { if ((aimed += dt) > .12) return { ...still, yaw }; } else if (z.time > .7) { miss = 1; return { ...still, use: true, bot: true, down: true }; } return { ...still, use: true, yaw }; } aimed = 0; return z.state === 'out' ? { ...still, use: true, yaw } : still; }
    if (!o.ground) return still; if ((idle += dt) < S.arrive) return still; turn(o, R.x - o.x, R.z - o.z, dt); if (!miss && hypot(R.x - o.x, R.y - o.y - .85, R.z - o.z) < S.long - 1) { blind = 0; return { ...still, use: hold(o, false, dt), yaw }; }
    if ((blind += dt) < .3) return still; blind = 0; const there = hypot(o.x - post[0], o.y - post[1], o.z - post[2]); if (there < 3) { miss = 0; return still; } if (there > S.room) return null; miss = 0; toss(o, post); return still;
  }
  // Бородатый: ящик открыт, а он ещё ниже. Подбегает по вещам, взлетает чихом, ждёт следующий. Седой уже целится в него: набирает воздух заранее.
  // edge: откуда взлетать с ящика i, land: куда на него садиться. Выше последнего верх шкафа
  const mid = d => (d.open.z0 + d.open.z1) / 2, edge = i => { const d = all[i], n = all[i + 1]; return { x: n && n.x > d.x ? d.open.x1 - 1 : d.open.x0 + 1, z: mid(d) }; }, land = i => { const d = all[i], b = all[i - 1]; return d ? { x: !b || b.x < d.x ? d.open.x0 + 2.4 : d.open.x1 - 2.4, y: d.top, z: mid(d) } : { x: edge(i - 1).x, y: top.y, z: face + 1 }; };
  const reached = o => way.findLastIndex(p => hypot(p[0] - o.x, p[2] - o.z) < 3.4 && abs(p[1] - o.y) < .6), DOWN = { ...still, tilt: false, down: true, look: { x: 0, y: -1, z: 0 } }, steer = (x, z, k = 1) => { const l = hypot(x, z) || 1, m = min(1, l * k) / l; return { ...still, x: x * m, z: z * m }; };
  let from = null, tries = 0, second = false, own = false; function beard(o, friend, dt) { // own: этот чих начал здесь. На лыже щекочет себя уже бот ёлки, и мешать ему нельзя
    const c = o.chih, high = hypot(friend.x - tree.x, friend.z - tree.z) < 7 && friend.y > top.y - 1, here = !high && friend.y < top.y - 3 && hypot(friend.x - top.x, friend.z - face) < S.room; let open = -1; while (all[open + 1] && isOpen(all[open + 1])) open++;
    if (from !== null && (c?.fly || !o.ground)) { const p = land(from + 1); if (!second && o.vy < 1) { second = true; o.asked.push('up'); } return o.y > p.y - .7 ? steer(p.x - o.x, p.z - o.z) : still; } // летит: сначала вверх, потом вбок на ящик, вторым прыжком добирает
    const at = floor(o); if (from !== null && c?.phase !== 'inhale') { tries = at !== null && at > from ? 0 : tries + 1; from = null; } second = false; if (!c) own = false; const quit = () => { if (own && c?.phase === 'tickle') level.chih.drop(o); own = false; };
    if (!here || !o.ground) { quit(); return null; } if (at !== null && at >= all.length) { turn(o, friend.x - o.x, friend.z - o.z, dt); return still; } // наверху: ждёт, пока ты заберёшься на ёлку
    if (at === null || at < 0) { if (open < 0) return null; const k = reached(o), to = [...way.slice(k + 1), Object.values(land(0))].findLast(p => hypot(p[0] - o.x, p[1] - o.y, p[2] - o.z) < S.hop); if (!to) return null; if ((idle += dt) < .2) return still; idle = 0; toss(o, to); return still; }
    const up = all[at + 1], E = edge(at), x = E.x - o.x, z = E.z - o.z, far = hypot(x, z), ready = !up || up.mode === 'open' || up.mode === 'slide' && up.time > S.slide * .5, soon = ready || isOpen(up) || friend.tooth?.target?.t === up.t || friend.tooth?.aim?.t === up.t;
    if (c && c.phase !== 'tickle') return DOWN; if (!soon) { quit(); if (far > .4) return steer(x, z); turn(o, friend.x - o.x, friend.z - o.z, dt); return still; }
    if (ready && tries > 1) { quit(); tries = 0; const p = land(at + 1); toss(o, [p.x, p.y, p.z]); return still; } if (far > .5 && !c) return steer(x, z, 2); if (c?.held > 3.9 && !ready) { quit(); return still; } // дважды промахнулся: просто перепрыгивает
    if (c?.itch && c.ready > S.charge && ready) { from = at; return DOWN; } own = true; return { ...DOWN, use: hold(o, c, dt) };
  }
  const bot = (o, friend, dt) => { if (!level || o.dead || o.seat) return null; if (o.held) return o.held.by === me ? still : null; return o.kind === 0 ? grey(o, friend, dt) : beard(o, friend, dt); };

  /* ---------- камера ---------- */
  // Шкаф это стенка, по нему лезут прямо вверх, а камера вверх не смотрит. Поэтому бородатому на ящиках она сама встаёт напротив шкафа: следующий ящик видно, и за спиной ничего не мешает. Повёл пальцем в сторону: значит, ему удобнее так, до следующего ящика не трогаем
  const hands = new WeakMap(), sights = new WeakMap(), wrap = a => a - Math.round(a / (2 * PI)) * 2 * PI, soft = u => u * u * (3 - 2 * u); // hands: куда смотрит камера этого деда и куда ведёт палец
  function look(o, finger = false) {
    if (o.kind === 0) return ahead(o, finger); if (o.kind !== 1 || o.dead) return null; const aims = o.chih?.phase === 'tickle', at = floor(o), yaw = hands.get(o)?.yaw; if (at === null || at < 0 || at >= all.length || yaw === undefined || !isOpen(all[at])) { sights.delete(o); return null; }
    let q = sights.get(o); if (!q || q.at !== at) sights.set(o, q = { at, far: Infinity, own: false }); if (aims) { q.far = Infinity; return null; } const far = abs(wrap(yaw)); if (far > q.far + S.climb.own) q.own = true; q.far = min(q.far, far); return q.own ? null : { yaw: 0, ...S.climb }; // целится: палец ведёт прицел, а не камеру
  }
  // Седой открыл ящик, зуб уже дома: дед и обычная камера сами поворачиваются к следующему кольцу, и новый бросок идёт в него. С коробки оно на 40° в стороне, а зуб ловит до 34°. Поворота не видно: на экране в это время камера, которая отъехала. Палец на камере: ведёт он
  function ahead(o, finger) {
    const q = wides.get(o), n = next(), z = o.tooth; if (!q) return null; if (finger) q.thumb = S.wide.thumb; q.leads = q.on && q.u > .5 && n && q.e === n && !(q.thumb > 0) && !o.dead && (!z || z.state === 'back' || z.state === 'in') ? .1 : 0; if (!q.leads) return null; const R = handle(n); return { yaw: atan2(R.x - o.x, R.z - o.z), pitch: q.pitch, more: 0, speed: S.wide.speed };
  }
  // Место, откуда видно все эти точки: поднимается, пока им не перестанут мешать стол, табуретка или бутылка
  function clear(cam, points, most, step, walls = level.solids.concat(level.things?.bulky ?? [])) { let up = 0; for (; up < most; up += step) { const c = cam(up); if (points.every(p => { const v = [c.x - p.x, c.y - p.y, c.z - p.z], l = hypot(...v); return free(walls, p.x, p.y, p.z, v[0] / l, v[1] / l, v[2] / l, l, .4) >= l; })) break; } return up; }
  // Набирает воздух под ногами и взлетает: камера стоит напротив, в кадре и он, и следующий ящик. Увёл прицел от ног или повернул камеру сам: обычная
  const lifts = new WeakMap(); function lift(o, dt) {
    const c = o.chih, J = S.jump, at = floor(o), yaw = hands.get(o)?.yaw ?? 0, aims = c?.phase === 'tickle'; let q = lifts.get(o); const here = !o.dead && at !== null && at >= 0 && at < all.length && !sights.get(o)?.own, sets = here && (aims ? c.feet < .05 || c.held < J.wait && !(q?.on && abs(wrap(yaw - q.yaw)) > J.aside) : c?.phase === 'inhale' && c.under), n = all[at + 1] ?? top;
    if (!q) { if (!sets) return null; lifts.set(o, q = { k: 0, x: o.x + (n.x - o.x) * .35, y: o.y, z: o.z, air: 0, up: 0, rise: 0, nod: 0, key: '' }); }
    if (sets && !q.on) q.yaw = yaw; q.on = sets; const X = o.x + (sets ? (n.x - o.x) * .35 : 0), key = `${Math.round(X)} ${Math.round(o.y)} ${Math.round(o.z)}`;
    if (!sets) { q.rise = 0; q.key = ''; } else if (q.key !== key) { q.key = key; const walls = around([min(X, q.x), 0, o.z - J.back], [max(X, q.x), 0, o.z]); q.rise = max(...[X, q.x].map(x => clear(up => ({ x, y: o.y + J.up + up, z: o.z - J.back }), [{ x: o.x, y: o.y + 1.2, z: o.z - .5 }, { x, y: o.y + 6, z: o.z - .5 }], 9, 1.5, walls))); if (!q.k) q.up = q.rise; } // ходит по ящику: табуретка внизу не должна оказаться у самой камеры
    if (sets) q.air = 0; else if (here && c?.fly) q.air += dt; else q.air = J.fly; q.k = clamp(q.k + (sets || q.air < J.fly ? dt / J.in : -dt / J.out)); if (!q.k) { lifts.delete(o); return null; }
    q.x += (X - q.x) * ease(dt, 3); q.y += (o.y - q.y) * ease(dt, 7); q.z += (o.z - q.z) * ease(dt, 7); q.up += (q.rise - q.up) * ease(dt, sets ? 6 : 3); if (buried([q.x, q.y + J.up + q.up, q.z - J.back], .3)) q.up += dt * 25; q.nod += ((aims ? clamp(-c.pitch / 1.2) : 0) - q.nod) * ease(dt, 8); // nod: палец ведёт прицел вниз, и камера чуть кивает
    return { k: soft(q.k), cam: [q.x, q.y + J.up + q.up, q.z - J.back], look: [q.x, q.y + J.over - q.nod * .8, q.z] };
  }
  // Седой открывает: камера отъезжает ему за спину и поднимается к ящику. Видно и ящик, и бородатого под ним, и самого седого, если помещается. Остаётся так, пока он стоит и помогает. Пошёл, повернул камеру, достал зуб для другого: обычная
  const wides = new WeakMap(); function peek(o, dt, eye = null) {
    if (o.kind !== 0) return lift(o, dt); const W = S.wide, hand = hands.get(o), z = o.tooth && o.tooth.state !== 'back' && o.tooth.state !== 'in' ? o.tooth : null, T = z && (z.state === 'out' || z.state === 'aim' ? z.aim : z.target), d = T?.t ? mine(T.t) : null, goes = !hand || hand.stick > .25 || o.dead; let q = wides.get(o); if (!q) { if (!d || goes) return null; wides.set(o, q = { u: 0, y: d.y, goal: d.y, e: d, a: side(o), up: 0, late: 0, yaw: hand.yaw, spot: null, walk: 0, rest: 0, see: 0, thumb: 0, leads: 0, fell: false, pitch: eye?.pitch ?? .3, tilt: null, M: null, rise: 0, bias: 0, more: 0, blind: false, r: 0, far: 0, slow: 1, A: null, off: null, on: false }); } if (!q.u && (q.rest -= dt) > 0) { if (!d) wides.delete(o); return null; } // только что не вышло: снова пробует через треть секунды
    const mate = men.find(m => m !== o), at = mate && !mate.dead ? floor(mate) : null, n = next(); q.thumb = max(0, q.thumb - dt); if (d) { q.e = d; q.late = 0; q.yaw = hand?.yaw ?? 0; q.fell = false; } else { q.late += dt; if (q.leads > 0 && hand) q.yaw = hand.yaw; } if (at !== null && at < q.was) q.fell = true; if (at !== null && n && n.i <= at + 1) q.fell = false; if (!z && at !== null) q.e = n && !q.fell ? n : all[at + 1] ?? null; const { e } = q, last = all.at(-1); q.goal = e ? e.y : top.y - 3; // e: на какой ящик смотрит. Зуб уже дома: на следующее кольцо, его и открывать. Напарник сорвался: на тот, куда ему взлетать
    q.walk = goes ? min(W.walk * 2, q.walk + dt) : max(0, q.walk - dt); const quiet = !goes && abs(wrap(hand.yaw - q.yaw)) < .1 && o.ground && !o.low && !o.held && !o.seat; if (at !== null && at < all.length && q.was !== at) { q.was = at; q.late = 0; } if (at === all.length && q.was !== at) { q.was = at; q.late = 2; }
    const stays = q.walk < W.walk && !o.dead && !q.blind && (d || (z ? q.late < .4 : quiet && at !== null && (at < all.length ? q.late < 9 : q.late < W.top + 2))); q.y += (q.goal - q.y) * ease(dt, 4.5); q.a += (side(o) - q.a) * ease(dt, 3); const mid = ((e?.x ?? top.x) + (at === null || at >= all.length ? top.x : clamp(mate.x, top.x - 16, top.x + 16))) / 2; q.x = q.x === undefined ? mid : q.x + (mid - q.x) * ease(dt, 3); // смотрит посередине между ящиком и напарником
    const to = { x: top.x, y: q.y - 2.5, z: face - 3 }, cam = (up, more = q.more, y = q.y, r = q.r) => ({ x: top.x - sin(q.a + more) * r, y: height(o, y) + up, z: face - cos(q.a + more) * r }), key = `${e?.i} ${Math.round(o.x)} ${Math.round(o.y)} ${Math.round(o.z)}`;
    if (stays && q.spot !== key) { q.spot = key; const size = (eye?.view?.fov ?? 46) * PI / 360, R = q.far = span(o, e ?? last, size, side(o)), walls = around([top.x - R, 0, face - R], [top.x + R, 0, face]), head = { x: o.x, y: o.y + 1.1, z: o.z }, H = e && handle(e), ring = H ? { ...H, z: H.z - .5 } : to, pal = mate && at !== null ? { x: mate.x, y: mate.y + .8, z: mate.z - .5 } : null; const fits = q.u && !clear(u => cam(q.rise + u, q.bias, q.goal, R), [ring, head], 1, 1, walls); let best = fits ? { up: q.rise, by: q.bias } : null; if (!fits) for (const by of [0, -.2, .2, -.4, .4]) { const up = clear(u => cam(u, by, q.goal, R), [ring, head], 18, 3, walls), p = cam(up, by, q.goal, R), ahead = atan2(mid - p.x, to.z - p.z), aside = [pal, head].map(m => m ? max(0, abs(wrap(atan2(m.x - p.x, m.z - p.z) - ahead)) - .3) : 0), cost = up + abs(by) * 20 + (aside[0] + aside[1]) * 60 + (pal && clear(() => p, [pal], 1, 1, walls) ? 6 : 0); if (up < 18 && !(best?.cost <= cost)) best = { up, by, cost }; } q.blind = !best; if (!best && !q.u) { q.rest = .3; q.spot = null; q.blind = false; return null; } q.rise = best ? best.up : clear(u => cam(u, q.bias, q.goal, R), [ring], 18, 3, walls); q.bias = best?.by ?? q.bias; if (q.rise || q.bias) { const r = span(o, e ?? last, size, side(o) + q.bias, q.rise); if (!clear(u => cam(q.rise + u, q.bias, q.goal, r), [ring, head], 1, 1, walls)) q.far = r; } if (!q.u) { q.up = q.rise; q.more = q.bias; q.r = q.far; } } q.up += (q.rise - q.up) * ease(dt, 4); q.more += (q.bias - q.more) * ease(dt, 3); q.r += (q.far - q.r) * ease(dt, 3); // видно должно быть кольцо и самого седого, а лучше и напарника. Что-то заслонило: заходит чуть сбоку или выше. fits: и с прежнего места всё видно, тогда не ездит. Он в яме, и его никак не видно: остаётся обычная
    let c = cam(q.up); if (buried([c.x, c.y, c.z], .3)) c = cam(q.up += dt * 25); const C = [c.x, c.y, c.z], A = usual(o, eye, hand); if (q.u === 0 || q.u === 1 && !stays) { q.M = bow(A, C, o); if (!q.M) { if (stays) Object.assign(q, { rest: .3, spot: null }); else wides.delete(o); return null; } q.slow = max(1, hypot(...C.map((v, i) => v - A[i])) / 45); q.off = [0, 0, 0]; } // дороги для камеры нет: остаётся обычная, а вернуться может и сразу
    q.u = clamp(q.u + (stays ? dt / W.in : -dt / W.out) / q.slow); if (q.u < 1e-4) /* шаги складываются не ровно в ноль: от остатка k был бы 0, а ниже на него делят */ { wides.delete(o); return null; } const u = soft(q.u), k = 1 - (1 - u) ** 2; if (stays && !q.on) q.A = A.map((v, i) => v + q.off[i]); q.on = stays; q.off = stays ? q.A.map((v, i) => v - A[i]) : q.off.map(v => v * exp(-dt * 10)); const at3 = A => k === 1 ? C : arch(stays ? q.A : A.map((v, i) => v + q.off[i]), q.M, C, u).map((v, i) => A[i] + (v - A[i]) / k); q.see += ((stays ? 1 : 0) - q.see) * ease(dt, stays ? 5 : 9); // off: пока отъезжает, дорога начинается там же, где началась, хоть обычная камера уже и сдвинулась
    const half = (eye?.fov ?? 46) * PI / 360, far = hypot(q.x - C[0], to.z - C[2]), up = (y, x, z) => atan2(y - C[1], hypot(x - C[0], z - C[2])), ring = e ? e.y + 3 : at >= all.length - 1 ? top.y + 1 : last.y + 3, tilt = max(min(up(to.y, q.x, to.z), up(o.y, o.x, o.z) + half * W.low), up(ring, e?.x ?? top.x, face - 6) - half * W.high); q.tilt = q.tilt === null ? tilt : q.tilt + (tilt - q.tilt) * ease(dt, 5);
    const look = [q.x, C[1] + Math.tan(q.tilt) * far, to.z], me3 = [o.x, o.y + 1.4, o.z], cam3 = at3(A); if (!stays && q.u < 1 && buried(A.map((v, i) => v + (cam3[i] - v) * k))) { wides.delete(o); return null; } return { k, get cam() { return at3(usual(o, eye, hand)); }, look: look.map((v, i) => me3[i] + (v - me3[i]) * q.see) }; // cam считается, когда её спросят: обычная камера к этому времени уже сделала свой шаг. пока возвращалась, дед ушёл за коробку, и дорога упёрлась в неё: сразу на обычное место
  }
  // Насколько высоко ей быть у ящика на высоте y. И сколько отойти, чтобы в кадр влезли и ящик d, и сам седой
  function height(o, y) { const W = S.wide, h = min(y, all.at(-1).y); return max(h + W.up + max(0, h - o.y - 8) * W.lift, o.y + W.over); }
  function span(o, d, half, a, more = 0) { const W = S.wide, h = height(o, d.y) + more; let r = max(W.back, face - o.z + 10); for (; r < W.most; r++) { const x = top.x - sin(a) * r, z = face - cos(a) * r, up = (q, u, v) => atan2(q - h, hypot(u - x, v - z)); if (up(d.y + 3, d.x, face - 6) - up(o.y, o.x, o.z) <= half * (W.high + W.low)) break; } return r; }
  // Где сейчас обычная камера этого деда
  function usual(o, eye, hand) { if (!eye) return [o.x - sin(hand?.yaw ?? 0) * 5, o.y + 3.5, o.z - cos(hand?.yaw ?? 0) * 5]; const was = eye.peek; eye.peek = null; const p = eye.place; eye.peek = was; return p; }
  const arch = (A, M, C, u) => [0, 1, 2].map(i => (1 - u) ** 2 * A[i] + 2 * u * (1 - u) * M[i] + u * u * C[i]), around = (A, C) => level.solids.concat(level.things?.bulky ?? []).filter(s => !s.bed && s.x1 > min(A[0], C[0]) - 7 && s.x0 < max(A[0], C[0]) + 7 && s.z1 > min(A[2], C[2]) - 7 && s.z0 < max(A[2], C[2]) + 7), buried = (p, m = .05) => { const hit = s => p[0] > s.x0 - m && p[0] < s.x1 + m && p[2] > s.z0 - m && p[2] < s.z1 + m && p[1] > s.y0 - m && p[1] < s.y1 + m && !s.bed && !s.turn && !s.q; return level.solids.some(hit) || !!level.things?.bulky?.some(hit); };
  // Дорога камеры из A в C: дуга через M, на которой она нигде не проходит сквозь вещи. Сначала почти прямая, потом всё круче вверх. back: какую долю пути проехал угол дуги, high: насколько он выше. Из годных берёт ту, на которой деда меньше заслоняет. Нет такой: null
  function bow(A, C, o) {
    const walls = around(A, C), H = [o.x, o.y + 1.1, o.z]; let best = null, least = Infinity, turn = 0; for (const [back, high] of [[.5, 2], [.15, 3], [0, 6], [0, 14], [0, 24], [0, 38], [-.12, 14], [-.12, 28], [-.2, 44]]) {
      const M = [A[0] + (C[0] - A[0]) * back, max(A[1], C[1]) + high, A[2] + (C[2] - A[2]) * back]; let a = A, ok = true; for (let i = 1; i <= 14 && ok; i++) { const b = arch(A, M, C, i / 14), v = b.map((q, j) => q - a[j]), l = hypot(...v) || 1; ok = free(walls, ...a, v[0] / l, v[1] / l, v[2] / l, l, .3) > l - .01; a = b; }
      if (ok) { let hid = 0; for (let i = 2; i < 14; i += 2) { const v = arch(A, M, C, i / 14).map((q, j) => q - H[j]), l = hypot(...v); if (free(walls, ...H, v[0] / l, v[1] / l, v[2] / l, l, 0) < l - .2) hid++; } const cost = hid * 2 + turn; if (cost < least) { least = cost; best = M; } if (!hid) break; } turn++;
    } return best;
  }
  const side = o => clamp(atan2(top.x - o.x, max(6, face - o.z)), -S.wide.turn, S.wide.turn);

  const { hear, quiet, bake } = makeZvuk(me, said);
  for (const d of all) solid(d); return Object.assign(me, { step, after, bot, look, peek, hear, quiet, next, isOpen, handle, floor, asks, open, reset, forget: o => { for (const w of [were, hands, sights, lifts, wides]) w.delete(o); if (o.held?.by === me) o.held = null; }, vid: () => { bake(); return import('./shkaf-vid.js'); } });
}

// Золотой зуб седого деда: выдрал, крутит на нитке, бросил. Вгрызся в крюк: висит и качается. Вгрызся в предмет: тянет к себе.
// Пока зуб держит, телефон шлёт слова (o.asked): 'haul' смахнул вниз, рывок к себе, 'drop' тапнул, забрал зуб, 'up' отпустил и прыгнул. input.down: палец после смаха не поднял, тянет дальше. Просто лежащий палец ничего не делает.
// Клетки игры и секунды. Экрана и телефона здесь нет, поэтому всё проверяет tools/zub.mjs. Картинка в zub-vid.js, место для пробы в zub-mesto.js.
import { free } from './eye.js';
import { FEEL, HALF, TALL } from './sim.js';
import { makeToothBot } from './zub-bot.js';
import { along, into, over } from './povorot.js';

const { min, max, abs, hypot, sin, cos, acos, exp, sqrt, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), near = (h, k) => 1 - exp(-h * k), RAD = PI / 180;
export const ZUB = {
  out: .3, outAir: .2, in: .35, ouch: .9,      // сколько отдирает, вставляет, сидит после удара в лоб
  hook: 12, thing: 11, miss: 8,                // докуда достаёт: крюк, предмет, просто так
  cone: { hook: 65, thing: 34, mate: 24, deep: 45 }, // насколько в стороне от взгляда ещё видит цель, градусы
  fly: 36, back: 40, snap: 46, rush: 150,      // скорость зуба: туда, обратно, в лоб. rush: туда к далёкой вещи (long у неё самой, ящики шкафа), всё, что дальше far
  hold: .85,                                   // за какую точку держится нитка, от ступней
  press: .18,                                  // палец лежит дольше: это снова зуб, а не прыжок
  leap: .09,                                   // за сколько прицел допрыгивает до новой цели и щёлкает
  lift: { up: Math.atan(.14), calm: .25, most: 1.3, slack: { hook: [34, 18], thing: [26, 16], mate: [26, 16] }, keep: 6, low: .26, nose: [.95, 1.5, .85] }, // палец ведёт прицел вверх и вниз, радианы. up: куда смотрит, пока не вёл; до calm подхват ищет только вбок. Дальше: на сколько градусов надо увести прицел мимо цели, чтобы она отпала, сразу за calm и у самого края. Нынешняя держится на keep дольше. low: на столько ниже up лежит всё, что стоит на том же полу. Предмет ближе nose, у лица и у ног, не ловит вовсе: сначала ближе первого числа, а увёл дальше третьего, то ближе второго
  // крюк
  g: 38, pump: 10, alone: 35, most: 80, drag: .1, tame: 4, // тяжесть, сила раскачки пальцем, докуда раскачает сам и докуда вообще (градусы), как быстро гаснет лишнее без чиха
  zip: 15, clear: .55, climb: [5.4, 3.6], grab: .3, short: 1.35, long: 12, hop: 8, loose: 1.1, gust: .85, fling: [.5, .72], // climb: как быстро лезет вверх рывком и пока палец внизу, grab: сколько длится рывок. fling: какую долю нижней скорости отдаёт отпустившему наверху, без чиха и после него
  roll: .6, brake: [2.6, .55],                 // тележка на рельсе: сколько берёт от чиха, как тормозит
  // предмет
  force: 6500, jerk: 3.2, jerkTime: .22,       // тянет сильнее, чем толкает, а в первый миг рывком
  haul: { light: 60, heavy: 250, all: 1.8, bit: .34, mate: 2.2, rest: .75, snap: [.5, .4] }, // сколько тянет один смах, секунды: лёгкое и напарника до самого конца (all, mate), тяжёлое коротким рывком (bit). rest: насколько он бодр к следующему смаху. snap: рывок сначала быстрее на столько и сходит за столько секунд
  fast: 10.5, half: 90, close: .95, far: 17,   // лёгкое летит с такой скоростью, а при весе half вдвое медленнее. Ближе close уже в руках, дальше far нитка кончилась
  red: 1.25, calm: 1.7, tired: .74,            // через сколько секунд рвётся, если не идёт; как быстро отпускает; с какого усилия копится, если идёт
  mate: 8,
};
const HOLDS = new Set(['fly', 'zip', 'hang', 'pull']); // зуб в деле: слова телефона про него

const MAN = 80, ANY = 0xffff << 16 | 14; // 14: любые предметы, но не стены и не деды (группы в things.js)
const upTo = a => 1 - cos(a * RAD); // размах в градусах: какую долю нитки по высоте он даёт

const turned = (q, x, y, z) => { const a = 2 * (q.y * z - q.z * y), b = 2 * (q.z * x - q.x * z), c = 2 * (q.x * y - q.y * x); return { x: x + q.w * a + q.y * c - q.z * b, y: y + q.w * b + q.z * a - q.x * c, z: z + q.w * c + q.x * b - q.y * a }; }, back = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const from = (a, b) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, d = hypot(x, y, z), k = 1 / (d || 1); return { x: x * k, y: y * k, z: z * k, d }; };

export function makeTooth(level) {
  const hooks = level.hooks ??= [], men = new Set();
  for (const c of hooks) { c.v = 0; if (c.rail) { const [x0, z0, x1, z1] = c.rail, len = hypot(x1 - x0, z1 - z0); Object.assign(c, { ax: (x1 - x0) / len, az: (z1 - z0) / len, len, s: clamp((c.x - x0) * (x1 - x0) / len + (c.z - z0) * (z1 - z0) / len, 0, len) }); } }
  const wall = (x, y, z, h) => level.solids.find(s => y + h > s.y0 && y < s.y1 && over(s, x, z, HALF)) ?? null;
  const hand = o => ({ x: o.x, y: o.y + ZUB.hold, z: o.z }), sees = (a, u, d) => free(level.solids, a.x, a.y, a.z, u.x, u.y, u.z, d, 0) >= d - .3;

  /* ---------- цели ---------- */
  // Где сейчас то, во что вцепился
  function where(T) {
    if (T.kind === 'hook') return T.hook; if (T.kind === 'mate') return { x: T.o.x, y: T.o.y + (T.o.low ? .25 : .42), z: T.o.z };
    const b = T.t.body, p = b ? b.translation() : T.t.p, v = turned(b ? b.rotation() : T.t.q, ...T.at); return { x: p.x + v.x, y: p.y + v.y, z: p.z + v.z };
  }
  const most = T => T.t?.long ? T.t.long.far + 3 : ZUB.far, gone = T => T.kind === 'thing' ? !T.t.body || !!T.t.fly : T.kind === 'mate' && !!T.o.dead;
  // Первый предмет на пути. Отдаёт и точку, куда вцепиться. skip: сквозь эти пролетает
  function ray(a, u, len, skip) { const w = level.things?.world, hit = w?.castRayAndGetNormal({ origin: a, dir: { x: u.x, y: u.y, z: u.z } }, len, true, undefined, ANY, undefined, undefined, skip && (c => !skip.has(c.handle))); if (!hit) return null; const t = level.things.list.find(q => q.id === hit.collider.handle), d = hit.timeOfImpact; return t ? { t, d, x: a.x + u.x * d, y: a.y + u.y * d, z: a.z + u.z * d, n: hit.normal } : null; }
  const bitten = (t, p) => { const c = t.body.translation(), v = turned(back(t.body.rotation()), p.x - c.x, p.y - c.y, p.z - c.z); return { kind: 'thing', t, at: [v.x, v.y, v.z] }; };
  const same = (a, b) => !!a && !!b && a.kind === b.kind && (a.hook ?? a.t ?? a.o) === (b.hook ?? b.t ?? b.o);
  // Куда смотрит. Бежит: туда, куда бежит. Стоит: туда, куда повёрнут, если цель видно на экране, или туда, куда смотрит камера. Повернул камеру с зубом в руке: решает только камера
  function sight(o, input) {
    const l = hypot(input.x, input.z), cam = !input.bot && Number.isFinite(input.yaw) ? { x: sin(input.yaw), z: cos(input.yaw) } : null, off = (d, x, z) => acos(clamp((d.x * x + d.z * z) / (hypot(x, z) || 1), -1, 1)) / RAD; if (l > .15) { const run = { x: input.x / l, z: input.z / l }; return (x, z) => off(run, x, z); }
    const n = o.tooth?.nose ?? o, face = { x: n.fx, z: n.fz }, led = !!o.tooth?.led && cam; return (x, z) => min(led || cam && off(cam, x + cam.x * 11, z + cam.z * 11) > 40 ? 999 : off(face, x, z), cam ? off(cam, x, z) + (led ? 0 : 6) : 999);
  }

  // Палец увёл прицел вверх или вниз: насколько цель в точке p не по пути. Увёл далеко мимо неё: Infinity, отпала. Так с любой цели можно уйти в небо или себе под ноги, а случайно, пока палец едет вбок, цель не потеряешь
  function height(o, H, T, p, mine) {
    const { up, calm, most, slack, keep, low } = ZUB.lift, lift = o.tooth?.lift ?? 0, l = abs(lift); if (l <= calm) return 0; const flat = hypot(p.x - H.x, p.z - H.z), tall = Math.atan2(p.y - H.y, flat) - up, nose = min(1, hypot(flat, p.y - H.y) / 2), past = l - max(0, lift > 0 ? tall : -tall - low) * nose, [a, b] = slack[T.kind];
    return past / RAD > a + (b - a) * (l - calm) / (most - calm) + (mine ? keep : 0) ? Infinity : abs(lift - tall) / RAD / 60 * min(1, (l - calm) / calm);
  }

  function seek(o, input, heroes, old) {
    const H = hand(o), look = sight(o, input), list = [], add = (T, p, reach, range, cone, extra) => {
      const dx = p.x - H.x, dz = p.z - H.z, flat = hypot(dx, dz), d = hypot(flat, p.y - H.y) - reach; if (d > range || d < .4) return;
      const a = look(dx, dz) * min(1, flat / 2.5), h = height(o, H, T, p, same(T, old)); if (a > cone + (same(T, old) ? 8 : 0) || h === Infinity) return; // почти над головой: куда смотрит, неважно
      list.push([a / cone + d / range * .45 + extra + h - (same(T, old) ? .15 : 0), T, p, a]);
    };
    for (const hook of hooks) if (hook.y - o.y > (hook.low ?? 2)) add({ kind: 'hook', hook }, hook, 0, ZUB.hook, ZUB.cone.hook, 0);
    for (const t of level.things?.list ?? []) if (t.body && !t.fixed && !t.still && !t.fallen && !t.fly && t !== o.on?.thing) if (t.long) { const T = { kind: 'thing', t, at: t.long.at }; add(T, where(T), 0, t.long.far, ZUB.cone.thing, .35); } else add({ kind: 'thing', t }, t.p, t.reach * .7, ZUB.thing, ZUB.cone.thing, t.ring && !t.plug?.loose ? 0 : t.tip || t.plug || t.look === 'pin' || t.look === 'brick' ? .6 : .3); // выдернутый клин уже просто деревяшка. long { far, at, via }: цепляется только за ручку at и достаёт до неё с far клеток. Рядом что-то ещё, и смотрят на оба: берёт то, что рядом
    // Виден крюк: напарник рядом с ним не цель. И вплотную к себе не тянут
    const ring = list.find(q => q[1].t?.long && reachable(H, q[1], q[2])), aside = m => !ring || ring[3] > look(m.x - H.x, m.z - H.z) + 10; // далёкая ручка: напарника берёт, только если смотрят явно на него
    if (!list.some(q => q[1].kind === 'hook' && reachable(H, q[1], q[2]))) for (const m of heroes) if (m !== o && !m.dead && hypot(m.x - o.x, m.y - o.y, m.z - o.z) > 2 && aside(m)) { const deep = o.y - m.y > 2.5; add({ kind: 'mate', o: m }, { x: m.x, y: m.y + .42, z: m.z }, 0, ZUB.thing, ZUB.cone[deep ? 'deep' : 'mate'], deep ? -.2 : .35); } // напарник далеко внизу: его и поднимать
    for (const [, T, p] of list.sort((a, b) => a[0] - b[0]).slice(0, 8)) { const q = reachable(H, T, p); if (q && (same(q, T) || height(o, H, q, where(q), same(q, old)) < Infinity)) return q; }
    return null;
  }
  // Две коробки вплотную заслоняют друг друга: метит в одну, а на пути другая, и в следующем кадре наоборот, 60 раз в секунду. Новая цель тут же вернула бы старую: остаёмся на старой
  function steady(o, input, heroes) {
    const old = o.tooth.aim, first = seek(o, input, heroes, old); if (!old || !first || same(first, old)) return first;
    for (let q = first, i = 0; i < 6; i++) { const next = seek(o, input, heroes, q); if (same(next, old)) return next; if (!next || same(next, q)) break; q = next; }
    return first;
  }
  // Нитка ложится на край того, на чём стоит седой, и дальше идёт вниз. Отдаёт точку перегиба, null, если видно и так, false, если не достать
  function bend(H, p) {
    const u = from(H, p); if (sees(H, u, u.d)) return null; let E = null, foot = H.y - ZUB.hold;
    for (const s of level.solids) { if (s.y1 > foot + .4 || s.y1 < p.y || E && s.y1 < E.y - .1) continue; let a = 0, b = 1; const q = s.turn ? s.flat : s, [hx, hz] = s.turn ? into(s, H.x, H.z) : [H.x, H.z], [vx, vz] = s.turn ? along(s, p.x - H.x, p.z - H.z) : [p.x - H.x, p.z - H.z]; for (const [h, d, lo, hi] of [[hx, vx, q.x0 - .08, q.x1 + .08], [hz, vz, q.z0 - .08, q.z1 + .08]]) { if (abs(d) < 1e-6) { if (h < lo || h > hi) b = -1; continue; } const m = (lo - h) / d, n = (hi - h) / d; a = max(a, min(m, n)); b = min(b, max(m, n)); } if (a < b && b > 0 && b < 1) E = { x: H.x + (p.x - H.x) * b, y: s.y1 + .08, z: H.z + (p.z - H.z) * b }; }
    if (!E) return false; const a = from(H, E), b = from(E, p); return sees(H, a, a.d) && sees(E, b, b.d) ? E : false;
  }
  const kink = (H, T, p) => { const E = bend(H, p); return E === false && T.t?.long?.via ? T.t.long.via(H, p) ?? false : E; }; // у далёкой вещи свой перегиб: via(откуда, куда) отдаёт точку или null
  // Видно ли цель. Предмет заслонил другой предмет: вцепится в тот, что ближе
  function reachable(H, T, p) {
    if (T.kind === 'hook') { const u = from(H, p); return sees(H, u, u.d) ? T : null; }
    const look = A => { if (T.kind === 'mate') { const u = from(A, p); return sees(A, u, u.d) && !ray(A, u, u.d - .5) ? T : null; }
      if (T.t.long) { const r = { kind: 'thing', t: T.t, at: T.t.long.at }, u = from(A, where(r)); return sees(A, u, u.d) ? r : null; } // мелочь на пути не мешает: зуб летит дугой
      if (T.t.ring) { const r = { kind: 'thing', t: T.t, at: T.t.ring }, q = where(r), u = from(A, q), hit = ray(A, u, u.d - .15); if (sees(A, u, u.d) && (!hit || hit.t === T.t)) return r; }
      const u = from(A, p), hit = ray(A, u, u.d + .1); return hit && !hit.t.fixed && !hit.t.still && hit.t.body && !hit.t.fly && sees(A, u, hit.d) ? bitten(hit.t, hit) : null; };
    const near = look(H); if (near) return near; const E = kink(H, T, p); return E ? look(E) : null;
  }
  // Куда тянет нитка в точке p, с учётом перегиба, и сколько её всего
  function line(o, p) { const H = hand(o), E = o.tooth.bend; if (!E) return from(p, H); const a = from(p, E); return { x: a.x, y: a.y, z: a.z, d: a.d + from(E, H).d }; }

  /* ---------- состояния ---------- */
  function to(o, state, full = Infinity) { const z = o.tooth; z.state = state; z.time = 0; z.full = full; return z; }
  function start(o) { o.tooth = { state: 'out', time: 0, full: o.ground ? ZUB.out : ZUB.outAir, x: o.x, y: o.y + 1, z: o.z, aim: null, target: null, kind: null, len: 0, goal: 0, give: 0, taut: 0, effort: 0, stuck: 0, strain: 0, speed: 0, heavy: 0, climb: 0, go: 0, tugs: 0, soon: false, rest: 1, tug: 0, cut: 0, creak: 0, press: 0, fresh: false, led: false, lift: 0, yaw: null, nose: null, body: null, cross: null, bend: null, snap: false, gust: { x: 0, y: 0, z: 0, k: 0 }, way: null, spark: null, was: null }; o.news.push('rip'); }
  const again = z => { z.fresh = z.led = false; z.lift = 0; z.yaw = z.aim = z.nose = z.body = z.cross = null; };
  function release(z) { const m = z.target?.kind === 'mate' ? z.target.o : null; if (m?.towed) { m.towed = m.tow = null; m.news.push('freed'); } z.target = null; }
  // Зуб сразу во рту: деда переставили, пауза, пропал телефон, погиб
  function off(o) { if (o.tooth) release(o.tooth); if (o.tooth || o.hang) o.pace = 1; o.tooth = null; o.hang = false; o.sail = null; }
  function comeBack(o, news, snap = false) { const z = to(o, 'back'); if (news) o.news.push(news); release(z); Object.assign(z, { snap, effort: 0, stuck: 0, climb: 0, go: 0, soon: false, cut: 0, fresh: false, bend: null, home: { x: z.x, y: z.y, z: z.z } }); o.hang = false; }

  // Стоит и целится: q поворачивается к точке p. q это сам дед или его «нос»
  function face(q, o, p, input, dt) { if (!p || hypot(input.x, input.z) > .15) return; const dx = p.x - o.x, dz = p.z - o.z, l = hypot(dx, dz); if (l < .4) return; const a = Math.atan2(q.fx, q.fz); let d = Math.atan2(dx, dz) - a; d -= Math.round(d / (2 * PI)) * 2 * PI; const b = a + d * near(dt, 11); q.fx = sin(b); q.fz = cos(b); }
  // Цели нет: дед становится спиной к камере, лицом к прицелу. Подхват этого не замечает: он ищет от nose, куда дед смотрел сам
  function turns(o, input, dt) {
    const z = o.tooth, n = z.nose, there = Number.isFinite(input.yaw) && { x: o.x + sin(input.yaw), z: o.z + cos(input.yaw) }, p = z.aim ? where(z.aim) : z.led ? there : null; face(n, o, p, input, dt); face(o, o, p ?? (input.bot ? null : there || null), input, dt); z.body = hypot(input.x, input.z) > .15 ? null : { fx: o.fx, fz: o.fz };
  }
  // Куда полетит, если цели нет: человек бросает туда, куда смотрит камера, в середину экрана, бот перед собой. Палец увёл вверх: в небо, вниз: в пол, до самых ног. Попался предмет: вцепится, стена, пол или то, на чём стоит: отскочит
  // Предмет у самого лица или у ног увести прицел не мешает: стреляет сквозь него, в небо или в пол
  function ahead(o, input) {
    const z = o.tooth, e = ZUB.lift.up + z.lift, H = { x: o.x + o.fx * .35, y: o.y + 1.05, z: o.z + o.fz * .35 }, l0 = hypot(input.x, input.z), v = (z.led || !input.bot) && Number.isFinite(input.yaw) ? { x: sin(input.yaw), z: cos(input.yaw) } : l0 > .15 ? { x: input.x / l0, z: input.z / l0 } : { x: o.fx, z: o.fz }, u = { x: v.x * cos(e), y: sin(e), z: v.z * cos(e) }, d = free(level.solids, H.x, H.y, H.z, u.x, u.y, u.z, ZUB.miss, 0), skip = new Set(), [n0, n1, far] = ZUB.lift.nose, close = abs(z.lift) > far ? n1 : n0; let hit = ray(H, u, d);
    if (abs(z.lift) > ZUB.lift.calm) while (hit && hit.t.body && !hit.t.fixed && !hit.t.still && hit.t !== o.on?.thing && hit.d < 1.7 && hypot(hit.x - o.x, hit.z - o.z) < close) { skip.add(hit.t.id); hit = ray(H, u, d, skip); }
    if (hit && hit.t.body && !hit.t.fixed && !hit.t.still && hit.t !== o.on?.thing) return { target: bitten(hit.t, hit), end: null, d: hit.d }; const l = hit ? hit.d : d; return { target: null, end: { x: H.x + u.x * l, y: H.y + u.y * l, z: H.z + u.z * l, wall: l < ZUB.miss - .01, u }, d: l };
  }
  // Прицел: всегда стоит там, куда зуб полетит, если отпустить сейчас. time: сколько он на этой цели, held: сколько не отпускал совсем. Соседняя коробка в стенке не новая цель: едет по ним сомкнутым и молча
  function sighted(o, input, dt) {
    const z = o.tooth, was = z.cross, { target: T, end } = z.aim ? { target: z.aim, end: null } : ahead(o, input), p = T && where(T), q = was?.last, kept = !!was && (T ? same(T, was.target) : !was.target);
    const on = kept || !T || !!q && was.bare < .2 && T.kind === 'thing' && q.kind === 'thing' && hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 1.6, c = z.cross = { target: T, end, time: kept ? was.time + dt : 0, held: on ? (was?.held ?? 0) + dt : 0, rang: on && !!was?.rang, quiet: max(0, (was?.quiet ?? 0) - dt), last: T ? { kind: T.kind, ...p } : q ?? null, bare: T ? 0 : (was?.bare ?? 9) + dt };
    if (T && !c.rang && c.held >= ZUB.leap - 1e-6) { c.rang = true; if (!c.quiet && !input.bot) { c.quiet = .25; o.news.push('lock'); } }
  }
  // Бросает туда, где прицел стоял на экране: палец, отрываясь, дёргает камеру, и заново цель не ищем
  function cast(o, input, heroes) {
    const z = to(o, 'fly'), c = z.cross && !(z.cross.target && gone(z.cross.target)) ? z.cross : null, H = { x: o.x + o.fx * .35, y: o.y + 1.05, z: o.z + o.fz * .35 }, T = c ? c.target : seek(o, input, heroes, null); o.news.push('throw'); Object.assign(z, { x: H.x, y: H.y, z: H.z, kind: T?.kind ?? null, target: T, spark: null, go: 0, soon: false }); z.way = { ...H, end: null };
    if (T) { const p = where(T), l = hypot(p.x - o.x, p.z - o.z); z.bend = T.kind === 'hook' ? null : kink(hand(o), T, p) || null; const d = line(o, p).d; z.full = max(.07, min(d, ZUB.far) / ZUB.fly + max(0, d - ZUB.far) / ZUB.rush); if (l > .3) { o.fx = (p.x - o.x) / l; o.fz = (p.z - o.z) / l; } return; }
    const a = c ?? ahead(o, input); z.target = a.target; z.kind = a.target ? 'thing' : null; z.way.end = a.end; z.full = max(.07, from(H, a.end ?? where(a.target)).d / ZUB.fly);
  }
  function flying(o) {
    const z = o.tooth, a = z.way; if (z.target && gone(z.target)) { comeBack(o, 'miss'); return; }
    const p = a.end ?? where(z.target), k = min(1, z.time / z.full), up = a.end ? 0 : sin(PI * k) * min(.7, from(a, p).d * .05), E = z.bend, half = E ? from(a, E).d / (from(a, E).d + from(E, p).d) : 1, [f, g, q] = k < half ? [a, E ?? p, k / half] : E ? [E, p, (k - half) / (1 - half)] : [a, p, 1]; z.x = f.x + (g.x - f.x) * q; z.y = f.y + (g.y - f.y) * q + up; z.z = f.z + (g.z - f.z) * q; if (k < 1) return;
    if (a.end) { if (a.end.wall) z.spark = { x: p.x, y: p.y, z: p.z, u: a.end.u }; comeBack(o, 'miss'); return; }
    const T = z.target, d = from(z.bend ?? hand(o), p), full = line(o, p).d; if (full > most(T)) { comeBack(o, 'miss'); return; }
    o.news.push('bite'); z.spark = { x: p.x, y: p.y, z: p.z, u: { x: d.x, y: d.y, z: d.z } }; z.len = full; z.strain = z.effort = z.stuck = z.tug = z.cut = 0; z.rest = 1; z.use = false; const { soon } = z;
    if (T.kind === 'hook') { grabHook(o, p, d.d); if (soon) heave(o); return; } to(o, 'pull'); z.heavy = T.kind === 'thing' ? T.t.mass : MAN;
    if (T.kind === 'thing') { if (!held(T.t)) T.t.body.applyImpulseAtPoint({ x: d.x * min(60, T.t.mass), y: 0, z: d.z * min(60, T.t.mass) }, p, true); } else { z.mate = { x: T.o.x, y: T.o.y, z: T.o.z }; T.o.news.push('bitten'); T.o.towed = { by: o, time: 0 }; if (T.o.ground && !T.o.low) { T.o.vy = 6; T.o.hop = true; } }
    if (soon) heave(o);
  }

  // Смахнул вниз: рывок к себе, виден в том же кадре. Ещё летит: дёрнет, как только вцепится
  function heave(o) {
    const z = o.tooth, { light, heavy, all, bit, mate, rest } = ZUB.haul; if (z.state === 'fly') { z.soon = true; return; } z.soon = false; z.tugs++;
    if (z.state !== 'pull') { z.go = ZUB.grab; if (z.state === 'zip') z.goal = max(ZUB.short, z.goal - ZUB.climb[0] * ZUB.grab); else z.climb = max(z.climb, .7); o.news.push('tug'); return; } // ещё подлетает к крюку: подлетит ближе
    z.go = z.target.kind === 'mate' ? mate : all + (bit - all) * clamp((z.heavy - light) / (heavy - light)); z.rest = max(z.rest, rest); z.use = false; // use снова включится в holding: каждый смах это новый рывок
  }
  // Что сказал телефон. Свои слова из asked забираем, иначе sim.js присядет. 'up' остаётся: с ним он ещё и прыгнет
  function told(o) {
    const word = o.asked.findLast(e => e === 'haul' || e === 'drop'); if (!word) return; o.asked = o.asked.filter(e => e === 'up'); if (word === 'haul') heave(o); else if (o.hang) letGo(o); else comeBack(o, 'drop');
  }

  // Раз в кадр, до stepAll: кнопка, прицел, полёт. inputs: { x, z, use, down, yaw }, gusts: порывы чиха этого кадра
  const jumped = (a, b, dt) => hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 3 + dt * 40;
  function step(heroes, inputs, dt, gusts = []) {
    if (!dt) return; for (const c of hooks) if (c.rail) rolls(c, dt); for (const t of level.things?.list ?? []) if (t.plug) plugged(t, dt); for (const m of level.moving ?? []) m.step(dt, level, heroes);
    heroes.forEach((o, i) => {
      if (o.towed) o.towed.time += dt; if (o.kind !== 0) return; men.add(o); if (o.dead) { off(o); return; } if (o.ground) o.stood = o.y;
      const input = inputs[i] ?? {}; const use = !!input.use, down = !!input.down, edge = use && !o.useWas; o.useWas = use; let z = o.tooth;
      if (z?.was && jumped(o, z.was, dt)) { off(o); z = null; } if (!z && edge && !o.low && !o.slam) { start(o); z = o.tooth; }
      if (o.sail != null && (o.ground || o.hang || o.slam)) o.sail = null; const sail = o.sail == null ? 0 : hypot(o.vx, o.vz) / FEEL.run; if (!z) { if (sail > 1) o.pace = sail; return; } // летит с крюка: скорость воздух не отнимает
      z.time += dt; z.press = use ? z.press + dt : 0; if (edge && (z.state === 'back' || z.state === 'in')) z.fresh = true; if (!use) z.fresh = false; z.gust.k *= exp(-dt * 6); o.hands = false; if (HOLDS.has(z.state)) told(o); z.go = max(0, z.go - dt); const s = z.state; if (z.target && s !== 'fly' && gone(z.target)) { comeBack(o, 'drop'); }
      else if (s === 'out' || s === 'aim') {
        z.nose ??= { fx: o.fx, fz: o.fz }; if (z.body?.fx !== o.fx || z.body?.fz !== o.fz) Object.assign(z.nose, { fx: o.fx, fz: o.fz }); z.x = o.x + o.fx * .3; z.y = o.y + 1.1; z.z = o.z + o.fz * .3; if (down && use && input.bot) { to(o, 'in', ZUB.in); z.aim = z.cross = null; } else { const go = !use && z.cross && (s === 'aim' || z.time >= z.full); if (!go) z.lift = Number.isFinite(input.lift) ? clamp(input.lift, -ZUB.lift.most, ZUB.lift.most) : 0; if (Number.isFinite(input.yaw)) { z.yaw ??= input.yaw; if (abs(input.yaw - z.yaw) > .12) z.led = true; } if (!go) { z.aim = steady(o, input, heroes); turns(o, input, dt); sighted(o, input, dt); } if (s === 'out' && z.time >= z.full) { o.news.push('yank'); to(o, 'aim'); } if (z.state === 'aim' && !use) cast(o, input, heroes); }
      } else if (s === 'fly') flying(o);
      else if (s === 'pull') holding(o, down, dt);
      else if (s === 'zip' || s === 'hang') {
        for (const g of gusts) { const c = g.at(o.x, o.y + ZUB.hold, o.z); if (c && c.k > .02) blown(o, c); }
        z.climb += ((s === 'hang' && (down || z.go > 0) ? 1 : 0) - z.climb) * near(dt, 14); if (z.climb < .02) z.climb = 0;
        const H = hand(o), u = from(H, where(z.target)); z.cut = sees(H, u, u.d) ? 0 : z.cut + dt; if (z.cut > .6) letGo(o); // нитка легла на угол
      } else if (s === 'back') {
        const h = z.snap ? { x: o.x + o.fx * .3, y: o.y + 1, z: o.z + o.fz * .3 } : { x: o.x + o.fx * .3, y: o.y + 1.05, z: o.z + o.fz * .3 }, u = from(z, h), way = ((z.snap ? ZUB.snap : ZUB.back) * max(1, from(z.home, h).d / ZUB.far) * min(1, .35 + z.time * 8) + hypot(o.vx, o.vy, o.vz)) * dt;
        if (u.d > way) { z.x += u.x * way; z.y += u.y * way; z.z += u.z * way; } else { Object.assign(z, h); if (z.snap) { o.news.push('bonk'); to(o, 'ouch', ZUB.ouch); if (o.ground) { o.vx = -o.fx * 5; o.vz = -o.fz * 5; } } else { o.news.push('catch'); if (z.fresh && z.press > ZUB.press) { z.strain = 0; again(z); to(o, 'aim'); } else to(o, 'in', ZUB.in); } }
      } else if (s === 'ouch') { if (z.time >= z.full) to(o, 'in', ZUB.in); }
      else if (s === 'in') { if (z.fresh && z.press > ZUB.press && !down) { again(z); if (z.time < z.full * .6) to(o, 'aim'); else { to(o, 'out', ZUB.outAir); o.news.push('rip'); } } else if (z.time >= z.full) { o.news.push('home'); const { sail } = o; off(o); o.sail = sail; if (sail != null) o.pace = max(1, hypot(o.vx, o.vz) / FEEL.run); return; } }
      if (z.state !== 'pull') { const k = near(dt, 12); z.effort -= z.effort * k; z.stuck -= z.stuck * k; z.strain = max(0, z.strain - dt * ZUB.calm); }
      const line = z.state === 'zip' || z.state === 'hang' || z.state === 'fly' ? 1 : z.state === 'pull' ? z.pulled ?? 0 : z.state === 'back' && z.snap ? .5 : 0; z.taut += (line - z.taut) * near(dt, 22);
      o.pace = max(sail, z.state === 'ouch' ? 0 : z.state === 'in' || !o.ground ? 1 : z.state === 'pull' && z.effort > .15 ? .35 : .8); z.was = Object.assign(z.was ?? {}, { x: o.x, y: o.y, z: o.z });
    });
  }

  /* ---------- крюк ---------- */
  const under = (x, z, y) => level.solids.reduce((best, s) => s.y1 <= y && s.y1 > best && over(s, x, z) ? s.y1 : best, -Infinity);
  // Нитку подбирает так, чтобы ноги прошли и над полом, и над берегом, с которого прыгнул
  function grabHook(o, c, d) {
    const z = o.tooth, low = max(under(c.x, c.z, c.y), min(o.stood ?? -Infinity, c.y - 3)); z.len = d; z.goal = clamp(min(d, c.y - ZUB.hold - ZUB.clear - low), ZUB.short, ZUB.long); z.give = max(upTo(ZUB.alone), o.sail ?? 0); o.sail = null; to(o, d > z.goal + .05 ? 'zip' : 'hang');
    if (o.ground) o.vy = max(o.vy, 4); Object.assign(o, { hang: true, ground: false, on: null, slam: false, low: false, air: false, coyote: 0, jumpT: 0 });
  }
  // Отпустил вверх, с броском. На самом верху скорости почти нет, а отпускают чаще всего там: отдаём часть той, что была внизу
  function letGo(o) {
    const { give, len, target } = o.tooth, c = where(target), x = o.x - c.x, z = o.z - c.z, side = hypot(x, z); if (side > len * .35) { const ux = x / side, uz = z / side, v = o.vx * ux + o.vz * uz, low = sqrt(max(0, o.vx ** 2 + o.vy ** 2 + o.vz ** 2 + 2 * ZUB.g * (o.y + ZUB.hold - c.y + len))), [f0, f1] = ZUB.fling, own = upTo(ZUB.alone), more = low * (f0 + (f1 - f0) * clamp((give - own) / (upTo(60) - own))) - v; if (more > 0 && v > -low * .4 && (o.push < .2 || o.ix * ux + o.iz * uz > 0)) { o.vx += ux * more; o.vz += uz * more; } }
    comeBack(o, 'letgo'); Object.assign(o, { air: false, loose: ZUB.loose, sail: give, vy: max(o.vy + 3.5, min(ZUB.hop, o.vy + ZUB.hop)) }); }
  // Чих в повисшего. Вдоль нитки толкать без толку, поэтому весь толчок идёт вдоль качания. give: такой размах теперь разрешён
  function blown(o, c) {
    const z = o.tooth, l = hypot(c.x, c.y, c.z) || 1, C = where(z.target), H = hand(o), n = from(C, H), flat = hypot(c.x, c.z), side = flat > l * .5, d = side ? { x: c.x / flat, y: 0, z: c.z / flat } : { x: c.x / l, y: c.y / l, z: c.z / l }, r = d.x * n.x + d.y * n.y + d.z * n.z, t = { x: d.x - n.x * r, y: d.y - n.y * r, z: d.z - n.z * r }, v = l * ZUB.gust / (side ? hypot(t.x, t.y, t.z) || 1 : 1);
    o.vx += t.x * v; o.vy += t.y * v; o.vz += t.z * v; Object.assign(z.gust, { x: c.x / l, y: c.y / l, z: c.z / l, k: clamp(c.k) }); o.news.push('blown'); z.give = clamp((o.vx ** 2 + o.vy ** 2 + o.vz ** 2) / 2 / ZUB.g / z.len + (H.y - C.y) / z.len + 1, z.give, upTo(ZUB.most));
    const h = z.target?.hook; if (h?.rail) h.v += (c.x * h.ax + c.z * h.az) * ZUB.roll;
  }
  function rolls(c, h) { // тележка: катится от чиха, сама тормозит и упирается в концы рельсы
    if (!c.v) return; const [a, b] = ZUB.brake, v = max(0, abs(c.v) - (a + b * abs(c.v)) * h) * Math.sign(c.v); c.v = v; c.s += v * h; if (c.s < 0 || c.s > c.len) { c.s = clamp(c.s, 0, c.len); c.v = 0; c.clank = true; } c.x = c.rail[0] + c.ax * c.s; c.z = c.rail[1] + c.az * c.s;
  }

  // Маятник. Здесь только скорость: шаг делает swung после того, как движок посмотрел, что задели
  function swing(o, input, h) {
    const z = o.tooth; if (o.asked.includes('up') && (z.time > .08 || z.state === 'hang')) { o.asked.length = 0; letGo(o); return false; } o.asked.length = 0;
    const c = where(z.target), H = hand(o), n = from(c, H), push = hypot(input.x, input.z), k = push > 1 ? 1 / push : 1, w = { x: input.x * k, z: input.z * k }, g = ZUB.g; o.push = min(1, push); o.ix = w.x; o.iz = w.z; o.coyote = o.jumpT = 0; o.load = 0;
    if (push > .15) { o.fx = input.x / push; o.fz = input.z / push; } const cx = c.ax ? c.ax * c.v : 0, cz = c.az ? c.az * c.v : 0;
    const was = z.len; z.len = z.state === 'zip' ? max(z.goal, z.len - min(ZUB.zip, 3 + (z.len - z.goal) * 9) * h) : clamp(z.len - ZUB.climb[z.go > 0 ? 0 : 1] * z.climb * h, min(z.len, ZUB.short), ZUB.long); const rate = (z.len - was) / h; if (z.state === 'zip' && (z.len <= z.goal && n.d < z.goal + .3 || z.time > 1.2)) { z.len = max(z.len, min(n.d, ZUB.long)); to(o, 'hang'); }
    let vx = o.vx - cx, vy = o.vy - g * h, vz = o.vz - cz; const L = z.len, high = g * (H.y - (c.y - L)), energy = (vx * vx + vy * vy + vz * vz) / 2 + high, own = g * L * upTo(ZUB.alone);
    if (push > .1 && z.state === 'hang') { // раскачивает сам, пока качается не слишком сильно, а затормозить может всегда
      const along = vx * w.x + vz * w.z, can = along < 0 ? 1 : clamp((own - energy) / (own * .12)); vx += w.x * ZUB.pump * can * h; vz += w.z * ZUB.pump * can * h;
      const sx = w.z / o.push, sz = -w.x / o.push, side = (vx * sx + vz * sz) * near(h, 1.6); vx -= sx * side; vz -= sz * side; // вбок от пальца гаснет, чтобы не ходил кругами
    }
    const calm = exp(-h * (ZUB.drag + (push < .1 ? .55 * clamp(1 - energy / (g * L * .03)) : 0) + (z.state === 'zip' ? 1.2 : 0))); vx *= calm; vy *= calm; vz *= calm;
    if (n.d > L - .002) { const out = vx * n.x + vy * n.y + vz * n.z; if (out > rate) { const q = out - rate; vx -= n.x * q; vy -= n.y * q; vz -= n.z * q; } }
    // Разбег с берега сам по себе сильно не раскачает: лишнее быстро гаснет. Сколько прибавил чих, столько и остаётся, но не больше most
    const e = (vx * vx + vy * vy + vz * vz) / 2, sum = e + high, top = g * L * z.give, most = g * L * upTo(ZUB.most); let q = sum > top ? exp(-h * ZUB.tame * clamp((sum - top) / top * 2)) : 1; if (z.state === 'hang' && vy > 0 && sum > most && e > 1e-6) q = min(q, sqrt(max(0, most - high) / e)); vx *= q; vy *= q; vz *= q;
    o.vx = vx + cx; o.vy = vy; o.vz = vz + cz; return true;
  }
  function swung(o, h) {
    const z = o.tooth, c = where(z.target); o.dx = o.dz = null; o.ground = false; o.on = null; const p = { x: o.x + o.vx * h, y: o.y + o.vy * h + ZUB.hold, z: o.z + o.vz * h }, n = from(c, p); if (n.d > z.len) { p.x = c.x + n.x * z.len; p.y = c.y + n.y * z.len; p.z = c.z + n.z * z.len; } p.y -= ZUB.hold;
    for (const [k, v] of [['x', 'vx'], ['z', 'vz']]) { const at = { x: o.x, z: o.z, [k]: p[k] }; if (!wall(at.x, o.y, at.z, TALL)) o[k] = p[k]; else { if (abs(o[v]) > 4) o.news.push('bump'); o[v] *= -.35; } }
    const s = wall(o.x, p.y, o.z, TALL); if (!s) { // на пути вниз предмет: встал на него
      const t = p.y < o.y && z.state === 'hang' && z.time > .2 ? level.things?.support(o, o.y + .05, p.y) : null; if (!t) { o.y = p.y; return true; } land(o, t.y, t); return true;
    }
    if (p.y > o.y) { o.vy = min(o.vy, 0); return true; } if (z.state === 'hang' && z.time > .2) land(o, s.y1, null); else { o.y = max(o.y, s.y1); o.vy = max(0, o.vy); } return true;
  }
  function land(o, y, on) { o.hit = max(0, -o.vy); Object.assign(o, { y, vy: 0, ground: true, on }); comeBack(o, 'letgo'); o.news.push('land'); }

  /* ---------- тянет ---------- */
  // Застряло (t.plug: need рывков, way куда выходит, len на сколько): стоит намертво и с каждым рывком вылезает. Последний выдёргивает
  const held = t => !!t.plug && !t.plug.loose;
  function plugged(t, dt) {
    const p = t.plug, b = t.body; if (!b) { p.body = null; p.loose = false; p.out = p.go = 0; return; } if (p.body !== b) { Object.assign(p, { body: b, go: 0, out: 0, loose: false }); b.setBodyType(1, true); } if (p.loose || !p.go) return;
    p.out += (p.go - p.out) * near(dt, 24); const [x, y, z] = p.way, k = p.len * p.out, q = { x: t.home.x + x * k, y: t.home.y + y * k, z: t.home.z + z * k }; b.setTranslation(q, true); t.p = q; t.moved = true;
  }
  function jerk(o, t, u) {
    const p = t.plug; p.go = min(1, p.go + 1 / p.need); if (p.go < .999) { o.news.push('budge'); return; }
    p.loose = true; p.out = 1; t.body.setBodyType(0, true); t.body.setLinvel({ x: u.x * 7, y: 4.5, z: u.z * 7 }, true); t.body.setAngvel({ x: 3 * u.z, y: 2, z: -3 * u.x }, true); o.tooth.strain = 0; o.news.push('pop');
  }
  // held: палец после смаха не поднял. Один смах, а предмет не идёт: рывок кончился раньше времени, и нитку так не порвать, рвёт её только тот, кто держит
  function holding(o, held_, dt) {
    const z = o.tooth, T = z.target, use = held_ || z.go > 0; if (T.kind === 'mate') { if (jumped(T.o, z.mate, dt)) { comeBack(o, 'drop'); return; } Object.assign(z.mate, { x: T.o.x, y: T.o.y, z: T.o.z }); }
    const p = where(T), E = kink(hand(o), T, p); if (E !== false) z.bend = E; const u = line(o, p), stuck = T.kind === 'thing' && held(T.t); if (use && !z.use) { o.news.push('tug'); z.tug = 0; if (stuck && z.go > 0) jerk(o, T.t, u); } z.use = use; if (use) { z.tug += dt; z.rest = max(0, z.rest - dt / ZUB.jerkTime); } else z.rest = min(1, z.rest + dt * 3.5); // отдохнул: следующий рывок снова сильный
    Object.assign(z, { x: p.x, y: p.y, z: p.z }); z.speed += ((z.got ?? 0) - z.speed) * near(dt, 16);
    const hung = use && z.tug > .22 && z.speed < .35 && u.d > ZUB.close + .3; z.stuck += ((hung ? 1 : 0) - z.stuck) * near(dt, 10); z.effort += ((use ? max(.25, z.use1 ?? 0) : 0) - z.effort) * near(dt, 12); z.pulled = use ? 1 : clamp(1 - (z.len - u.d) * 1.2);
    if (hung && !held_ && z.tug > .3) z.go = 0; if (use && (held_ || z.strain < .5)) z.strain += dt * (hung ? 1 / ZUB.red : max(0, z.effort - ZUB.tired) * .9); else z.strain = max(0, z.strain - dt * ZUB.calm);
    if (z.strain > .6 && z.creak <= 0) { o.news.push('creak'); z.creak = .28; } z.creak -= dt;
    if (z.strain >= 1) { z.strain = 1; comeBack(o, 'snap', true); return; } if (use && u.d < ZUB.close + (T.kind === 'mate' ? .25 : 0)) { comeBack(o, 'drop'); return; }
    z.cut = E === false ? z.cut + dt : 0; if (z.cut > .5 || u.d > most(T)) comeBack(o, 'drop'); // нитка легла на угол
  }
  // Силы на предмет: каждый шаг движка
  function haul(o, h) {
    const z = o.tooth, T = z.target; if (gone(T)) return; if (o.asked.includes('up')) { comeBack(o, 'drop'); return; } const p = where(T), u = line(o, p), use = z.use; if (use) z.len = min(z.len, u.d);
    if (T.kind === 'mate') { T.o.tow = use ? { x: u.x, y: u.y, z: u.z, d: u.d } : null; const v = T.o, v1 = v.vx * u.x + v.vy * u.y + v.vz * u.z; z.got = max(0, v1); z.use1 = .5; return; }
    if (held(T.t)) { z.got = 0; z.use1 = use ? 1 : 0; return; } const b = T.t.body, m = b.mass(), v = b.velocityAtPoint(p), v1 = v.x * u.x + v.y * u.y + v.z * u.z, mine = o.vx * u.x + o.vz * u.z; z.got = v1; let j = 0;
    if (use) { const [more, fade] = ZUB.haul.snap, want = min(ZUB.fast / (1 + m / ZUB.half) * (1 + more * clamp(1 - z.tug / fade)), (u.d - ZUB.close * .6) * 7), most = ZUB.force * max(min(1, .4 + z.tug * 4), ZUB.jerk * z.rest) * h; j = clamp(m * (want - v1) * .7, 0, most); z.use1 = clamp(j / (ZUB.force * h)); }
    else if (u.d > z.len) { const want = max(0, -mine) + (u.d - z.len) * 9; j = clamp(m * (want - v1) * .6, 0, ZUB.force * .5 * h); z.use1 = 0; }
    if (j > 0) b.applyImpulseAtPoint({ x: u.x * j, y: u.y * j * (m > 40 ? .35 : 1), z: u.z * j }, p, true); // тяжёлое за нитку не поднять, только волочить
  }
  // Привязан к тяжёлому: дальше нитки не уйдёт
  function leash(o) { const z = o.tooth; if (z.use || gone(z.target)) return; const p = where(z.target), over = line(o, p).d - z.len, u = from(z.bend ?? p, hand(o)); if (over < .02) return; const f = hypot(u.x, u.z) || 1, x = u.x / f, z1 = u.z / f, out = o.vx * x + o.vz * z1, most = max(0, z.target.kind === 'mate' ? 0 : -(z.got ?? 0)) + max(0, .5 - over) * 8; if (out > most) { o.vx -= x * (out - most); o.vz -= z1 * (out - most); o.dx = o.dz = null; } }
  // Напарника тащат за штаны: едет к седому, а под стеной поднимается по ней
  function towed(o, h) {
    const t = o.tow; o.tow = null; if (!t) return; const v = min(ZUB.mate, (t.d - 1) * 6), k = 110 * h, step = (a, b) => a + clamp(b - a, -k, k); if (v <= 0) return; o.vx = step(o.vx, t.x * v); o.vz = step(o.vz, t.z * v); o.dx = o.dz = null; o.loose = max(o.loose ?? 0, .12);
    if (t.y > .35) { const up = hypot(t.x, t.z) < .75 ? 1 : t.y; o.vy = step(o.vy, max(2, up * v)); o.slam = false; } if (o.hop) { o.vy = 6; o.hop = false; }
  }

  /* ---------- вызывает sim.js ---------- */
  function want(o, input, h) {
    const z = o.tooth; if (!z) return false; if (o.hang) return swing(o, input, h); input.low = false;
    if (z.state === 'ouch') { input.x = input.z = 0; o.asked.length = 0; } else if (z.state === 'pull') haul(o, h); return false;
  }
  function move(o, h) { if (o.hop && !o.tow) { o.vy = max(o.vy, 6); o.hop = false; } if (o.tow) towed(o, h); if (!o.tooth) return false; if (o.hang) return swung(o, h); if (o.tooth.state === 'pull') leash(o); return false; }

  /* ---------- что видят остальные ---------- */
  // Для анимаций: оси тела и единицы модели. turn это поворот модели из view.js
  const seen = { gust: null };
  function sense(o, turn) {
    const z = o.tooth; if (!z) return null; const c = cos(turn), n = sin(turn), own = (x, y, q) => ({ x: x * c + q * n, y, z: x * n - q * c }), at = p => own((p.x - o.x) * 10, (p.y - o.y) * 10, (p.z - o.z) * 10), aim = z.state === 'out' || z.state === 'aim', p = aim ? z.aim ? where(z.aim) : z.lift ? z.cross?.end ?? null : null : z, H = hand(o), g = z.gust, w = own(g.x, g.y, g.z);
    return Object.assign(seen, { state: z.state, time: z.time, full: z.full, to: p ? at(p) : null, kind: (aim ? z.aim?.kind : z.kind) ?? null, taut: z.taut, effort: z.effort, stuck: z.stuck, strain: z.strain, speed: max(0, z.speed) * 10, heavy: z.heavy, rope: from(H, z).d * 10, climb: z.climb, wind: { x: w.x * g.k, y: w.y * g.k, z: w.z * g.k } });
  }
  // То же для того, кого тащат за штаны: где кулаки седого
  const drawn = {};
  function towedBy(o, turn) { const t = o.towed, z = t?.by.tooth; if (!z) return null; const c = cos(turn), n = sin(turn), H = hand(t.by), x = H.x - o.x, q = H.z - o.z; return Object.assign(drawn, { time: t.time, x: (x * c + q * n) * 10, y: (H.y - o.y) * 10, z: (x * n - q * c) * 10, taut: z.taut, effort: z.effort }); }
  // Как помочь повисшему: куда толкнуть и пора ли. Для бота
  function wish(o) { if (!o.hang || !o.tooth?.target) return null; const c = where(o.tooth.target), v = hypot(o.vx, o.vz), x = v > .6 ? o.vx / v : o.fx, z = v > .6 ? o.vz / v : o.fz, lean = ((o.x - c.x) * x + (o.z - c.z) * z) / o.tooth.len; return { x, z, now: v < 1.2 ? hypot(o.x - c.x, o.z - c.z) < 1 : lean > -.45 && lean < .1, swing: acos(clamp((c.y - o.y - ZUB.hold) / o.tooth.len, -1, 1)) / RAD }; }
  // Что ещё должно быть в кадре: крюк, на котором висит, в который целится или до которого может достать. Увёл прицел вверх: сам прицел, увёл вниз: ничего, крюк камеру вверх не тянет. Для камеры, yaw это куда она смотрит
  function watch(o, yaw = null) {
    const z = o.tooth; if (!z || o.dead || z.state === 'back' && o.sail == null || z.state === 'in' && o.sail == null || z.state === 'ouch') return null; const h = z.target?.hook ?? z.aim?.hook ?? null; if (h || z.state !== 'out' && z.state !== 'aim') return h && { x: h.x, y: h.y, z: h.z };
    if (abs(z.lift) > ZUB.lift.calm) { const c = z.cross, p = z.lift < 0 || !c ? null : c.end ?? (gone(c.target) ? null : where(c.target)); return p && { x: p.x, y: p.y, z: p.z }; }
    let best = null, least = 1; for (const c of hooks) { const x = c.x - o.x, q = c.z - o.z, flat = hypot(x, q), d = hypot(flat, c.y - o.y - ZUB.hold); if (c.y - o.y < (c.low ?? 2) || d > ZUB.hook + 1) continue; const a = yaw === null ? 1 : (x * sin(yaw) + q * cos(yaw)) / (flat || 1), k = d / 30 + (1 - a) * .6; if ((flat < 2.5 || a > .2) && k < least) { least = k; best = c; } } return best && { x: best.x, y: best.y, z: best.z };
  }
  // Зуб в крюке или в предмете едет вместе с ними. Зовёт картинка перед тем, как рисовать
  function frame() { for (const o of men) { const z = o.tooth; if (z?.target && !gone(z.target) && (z.state === 'zip' || z.state === 'hang' || z.state === 'pull')) { const p = where(z.target); z.x = p.x; z.y = p.y; z.z = p.z; } } }
  return { hooks, step, want, move, sense, towed: towedBy, wish, watch, where, frame, drop: off, reset: off, helper: () => makeToothBot(level) };
}

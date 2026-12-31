// Напарник, пока нет второго телефона: молча ходит следом и не мешает. Дорога прямая: идёт напрямик. Нет: идёт по твоим следам и там же прыгает, ползёт и бьёт вниз.
// Сильно отстал или не смог: появляется там, где ты только что прошёл.
import { FEEL, HALF, TALL, floorUnder, nearby, roofOver } from './sim.js';
import { FATE, taken } from './fate.js';
import { placeOf } from './places.js';
import { over } from './povorot.js';

// Опасный пол между ним и тобой: идёт вокруг, по короткой стороне. Отдаёт ближайший угол или null, если дорога свободна
function around(q, me, goal) {
  const box = m => [q.x0 - m, q.x1 + m, q.z0 - m, q.z1 + m], [x0, x1, z0, z1] = box(.5), at = [me.x, me.z], to = [goal.x, goal.z], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), in_ = p => p[0] > x0 && p[0] < x1 && p[1] > z0 && p[1] < z1;
  const cross = (a, b) => { let from = 0, till = 1; for (const [i, lo, hi] of [[0, x0, x1], [1, z0, z1]]) { const d = b[i] - a[i]; if (Math.abs(d) < 1e-6) { if (a[i] <= lo || a[i] >= hi) return false; continue; } const p = (lo - a[i]) / d, r = (hi - a[i]) / d; from = Math.max(from, Math.min(p, r)); till = Math.min(till, Math.max(p, r)); } return from < till; };
  if (in_(at) || in_(to) || !cross(at, to)) return null; const [X0, X1, Z0, Z1] = box(1.1), corner = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]]; let best = null, least = Infinity;
  for (let i = 0; i < 4; i++) if (!cross(at, corner[i])) for (const way of [1, 3]) { let k = i, sum = len(at, corner[i]); const next = corner[(i + way) % 4], near = sum < .3; for (let n = 0; n < 3 && cross(corner[k], to); n++) { sum += len(corner[k], corner[(k + way) % 4]); k = (k + way) % 4; } sum += len(corner[k], to); if (sum < least - .01) { least = sum; best = near && k !== i ? next : corner[i]; } }
  return best;
}

export function makeBot(level) {
  let stuck = 0, lost = 0, t = 0, hard = 0, late = 0, taps = 0; const trail = [], tricks = [level.chih?.helper?.(), level.tooth?.helper?.()].filter(Boolean); // способности: бот пользуется ими только для дела. Спрашиваем обоих помощников: бородатый по мосту тоже ходит с помощником зуба
  // Напарник целится чихом, и камера стоит у него за левым плечом: кто сзади, отходит вбок из кадра. Кто впереди, остаётся: в него и целятся
  function aside(me, friend) {
    const c = friend.chih; if (friend.dead || friend.hang || c?.phase !== 'tickle' && c?.phase !== 'inhale') return null; const dx = me.x - friend.x, dz = me.z - friend.z, along = dx * friend.fx + dz * friend.fz, across = dx * friend.fz - dz * friend.fx; if (along > .5 || along < -6) return null;
    const to = across > -1.1 ? 2.3 : -3.9, gone = across > -1.1 ? across > 2 : across < -3.6, x = to - across, z = Math.min(0, -.4 - along) * .5; if (gone) return { x: 0, z: 0, low: false }; const l = Math.hypot(x, z) || 1, k = Math.min(1, l * 2) / l, go = { x: (friend.fz * x + friend.fx * z) * k, z: (-friend.fx * x + friend.fz * z) * k, low: false }; return clearOf(me, go);
  }
  // К опасному полу не подходит ближе шага: обходит вдоль края или ждёт
  function clearOf(me, go) {
    for (const q of level.deadly ?? []) {
      const m = .9, x = me.x + go.x * .15, z = me.z + go.z * .15; if (x < q.x0 - m || x > q.x1 + m || z < q.z0 - m || z > q.z1 + m) continue;
      if (me.x <= q.x0) go.x = Math.min(go.x, 0); else if (me.x >= q.x1) go.x = Math.max(go.x, 0); if (me.z <= q.z0) go.z = Math.min(go.z, 0); else if (me.z >= q.z1) go.z = Math.max(go.z, 0); }
    // И за край стола не идёт
    const { table: b, top } = placeOf(level, me), m = .8; if (b && me.y > top - 1) { const x = me.x + go.x * .3, z = me.z + go.z * .3; if (x < b.x0 + m) go.x = Math.max(go.x, 0); if (x > b.x1 - m) go.x = Math.min(go.x, 0); if (z < b.z0 + m) go.z = Math.max(go.z, 0); if (z > b.z1 - m) go.z = Math.min(go.z, 0); }
    // Где по полу ездит пылесос, со своей вещи на пол не сходит
    const { robot } = placeOf(level, me), l = Math.hypot(go.x, go.z); if (robot?.on && l && me.ground && me.y > robot.floor && floorUnder(level, { ...me, x: me.x + go.x / l * .7, y: me.y + .3, z: me.z + go.z / l * .7 }) <= robot.floor) go.x = go.z = 0; return go;
  }
  // Тяжёлый ящик толкают вдвоём: подбегает и встаёт рядом плечом к плечу. Бросил ты, бросил и он. Вещь для двоих (pair) без него не сдвинуть: приходит сразу, хоть через неё, а не успел за три секунды, уже стоит рядом
  function help(me, friend, dt) {
    const g = friend.grip, pair = !!g?.t.pair && !friend.low && g.s > 0 && (g.t.fits?.(g.a) ?? true), heavy = pair || g && !friend.low && g.s && g.t.shape === 'box' && g.t.mass >= 140; hard = heavy ? hard + dt : 0; const along_ = me.grip && (g?.t.fits?.(me.grip.a) ?? true); late = heavy && !along_ ? late + dt : 0; me.hands = hard > (pair ? .25 : .7) && (pair || late < 5); if (!me.hands) return null;
    const hx = Math.sin(g.a), hz = Math.cos(g.a), go = { x: friend.ix, z: friend.iz, low: false }; if (along_) return go;
    if (pair) { // встаёт у твоего плеча, с той стороны, где стоит, и упирается туда же
      const ax = me.x - friend.x, az = me.z - friend.z, along = ax * hx + az * hz, across = ax * hz - az * hx, free = k => straight({ x: friend.x, y: friend.y, z: friend.z }, { x: friend.x + hz * k, y: friend.y, z: friend.z - hx * k }), mid = g.thin ? Math.sign((g.t.p.x - friend.x) * hz - (g.t.p.z - friend.z) * hx) * 1.2 : 0, side = mid || ([across < 0 ? -.9 : .9, across < 0 ? .9 : -.9].find(free) ?? (across < 0 ? -.9 : .9)), back = g.thin ? g.t.r - g.thin : 0, x = friend.x + hz * side - hx * back, z = friend.z - hx * side - hz * back, dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz);
      if (late > (g.t.drop ? 1.6 : 3) && friend.ground) { level.chih?.drop(me); level.tooth?.drop(me); Object.assign(me, { x, y: friend.y + .02, z, vx: 0, vy: 0, vz: 0, ground: true, on: null, loose: 0 }); late = 0; return go; }
      if (d < .3 || Math.abs((mid ? across - side + .9 : Math.abs(across)) - .9) < .3 && along < .3 - back && along > -1.2 - back) return go; if (me.ground && along > .4 && Math.hypot(me.vx, me.vz) < 2) me.asked.push('up'); const k = Math.min(1, d * 3) / (d || 1); return { x: dx * k, z: dz * k, low: false };
    }
    const { p } = g.t, wide = Math.max(...g.t.size) / 2, ax = me.x - p.x, az = me.z - p.z, along = ax * hx + az * hz, across = ax * hz - az * hx, side = across < 0 ? -1 : 1, front = along > -wide - .3, x = front ? wide + .75 : .5, z = front && Math.abs(across) < wide + .5 ? along : -wide - .75, close = !front && Math.abs(Math.abs(across) - .5) < .22;
    if (close) return go; const dx = p.x + hz * side * x + hx * z - me.x, dz = p.z - hx * side * x + hz * z - me.z, d = Math.hypot(dx, dz), k = Math.min(1, d * 3) / (d || 1); return { x: dx * k, z: dz * k, low: false };
  }
  // Ты взялся за ручку люльки или дрезины: он бежит к свободной и работает в паре с тобой. Перестал ты, перестал и он, отпустил ты, отпускает и он
  let late2 = 0, jam = 0, first = true, alone = 0, off = null;
  function ride(me, friend, dt) {
    const s = me.seat, f = friend.seat, rest = { x: 0, z: 0, low: false, spin: 0 };
    if (s) {
      const d = s.d; path.length = trail.length = 0; linked = true; open = false; mine = null; late2 = jam = 0; if (f?.d === d) { alone = 0;
        if (d.kind === 'vorot') { s.way ||= 1; const go = (f.rate ?? 0) * (f.way || 1) * .8 * dt; rest.spin = d.y <= d.y0 + .01 ? Math.max(0, go) : go; return rest; } // крутит туда же, куда едете вы
        if (s.up > .93 && s.top > .1 && s.t > .5 && (f.beat < 1.5 || first)) { first = false; me.asked.push('down'); } return rest; } // свой конец наверху: надавил. Первый раз сам, чтобы ручка поднялась у тебя
      if ((alone += dt) < .25 || d.over?.()) return rest; if (!d.walk) { me.asked.push('up'); return rest; } const roof = d.y > d.y1 - .4, l = Math.hypot(friend.x - me.x, friend.z - me.z) || 1; off = { t: .5, x: roof ? s.d.spots[s.i].fx : (friend.x - me.x) / l, z: roof ? s.d.spots[s.i].fz : (friend.z - me.z) / l }; return { ...rest, x: off.x, z: off.z };
    }
    if (off) { off.t -= dt; if (off.t > 0 && !f) return { x: off.x, z: off.z, low: false }; off = null; } if (!f || f.d.shut) { late2 = 0; first = true; return null; }
    const d = f.d, q = d.spots[1 - f.i], dx = q.x - me.x, dz = q.z - me.z, far = Math.hypot(dx, dz), high = q.y - me.y; late2 += dt; if (far < 1.5 && level.points.near(me)?.d === d) { level.points.take(me); return rest; }
    if ((late2 > 3 || late2 > 1 && high > 1.2 && far < 4) && !d.over?.()) { level.chih?.drop(me); level.tooth?.drop(me); Object.assign(me, { x: q.x, y: q.y + .02, z: q.z, vx: 0, vy: 0, vz: 0, ground: true, on: null, loose: 0, low: false, slam: false, grip: null }); level.points.take(me); return rest; } // не успел: уже стоит у ручки
    let gx = dx, gz = dz; for (const z of level.deadly ?? []) { const p = around(z, me, q); if (p) { gx = p[0] - me.x; gz = p[1] - me.z; } } const l = Math.hypot(gx, gz) || 1, k = Math.min(1, far * 2.5) / l; jam = me.ground && far > 1.2 && Math.hypot(me.vx, me.vz) < .6 ? jam + dt : 0; if (jam > .2) { jam = -.5; me.asked.push('up'); } return clearOf(me, { x: gx * k, z: gz * k, low: false });
  }
  /* ---------- следы ---------- */
  // Где ты шёл и что там делал. leap: up прыжок, second второй, down удар вниз. wild: летел на чихе, висел или погиб, туда за тобой не пройти
  const path = [], floor = o => o.ground ? o.y : base; let base = 0, was = null, idle = 0, look = 0, open = false, linked = false, mine = null; // linked: следы начинаются там, где он стоит. Перенесло тебя: следов нет, идёт как умеет
  function note(o) {
    const w = was, P = path.at(-1), far = P ? Math.hypot(o.x - P.x, o.y - P.y, o.z - P.z) : 9, wild = !!(o.hang || o.falls || o.dead || o.loose > 0 || o.chih?.fly), leap = !w || o.ground ? null : o.slam && !w.slam ? 'down' : w.ground && o.vy > 5 ? 'up' : !w.ground && o.vy > w.vy + 5 ? 'second' : null;
    was = { ground: o.ground, vy: o.vy, slam: o.slam }; if (o.ground) base = o.y; if (P && far > 2.5 && !wild && !P.wild) { path.length = trail.length = 0; linked = open = false; } if (leap || far > .5 || P.air && o.ground) path.push({ x: o.x, y: o.y, z: o.z, air: !o.ground, low: o.low, leap, wild }); if (path.length > 500) path.shift();
  }
  // Прямая дорога: по пути ни стены, ни обрыва, ни опасного пола, ни домино, а ступеньки только низкие
  function straight(me, to) {
    const dx = to.x - me.x, dz = to.z - me.z, d = Math.hypot(dx, dz), W = HALF + .02; if (d > 14 || Math.abs(to.y - me.y) > .5 || [...level.deadly ?? [], ...level.things?.keep ?? []].some(q => around(q, me, to))) return false; const x0 = Math.min(me.x, to.x) - 1, x1 = Math.max(me.x, to.x) + 1, z0 = Math.min(me.z, to.z) - 1, z1 = Math.max(me.z, to.z) + 1, near = level.solids.filter(s => s.x1 > x0 && s.x0 < x1 && s.z1 > z0 && s.z0 < z1 && s.y1 > me.y - 1.2 && s.y0 < me.y + 1.6);
    let y = me.y; for (let i = 1, n = Math.ceil(d / .4); i <= n; i++) { const x = me.x + dx * i / n, z = me.z + dz * i / n, on = near.filter(s => over(s, x, z, W)), floor = on.reduce((b, s) => s.y1 <= y + FEEL.step ? Math.max(b, s.y1) : b, -Infinity); if (floor < y - .5 || on.some(s => s.y1 > floor + .01 && s.y0 < floor + TALL)) return false; y = floor; } return true;
  }
  // Прыгает за тобой, а ты стоишь там, куда он приземлится: садится рядом, на шаг вбок. Места рядом нет: ждёт у толчка, пока отойдёшь
  const stands = (x, y, z) => Math.abs(floorUnder(level, { x, y: y + .3, z }) - y) < .35 && !level.solids.some(s => s.y1 > y + .4 && s.y0 < y + TALL && over(s, x, z, HALF));
  function landing(me, friend) {
    const n = path.findIndex(q => !q.air), to = path[n], from = path[0], runs = Math.hypot(friend.vx, friend.vz) > 3; if (runs || !to) return runs; if (to.free || Math.hypot(friend.x - to.x, friend.z - to.z) > 1.3 || Math.abs(friend.y - to.y) > 1.4) return true;
    const dx = to.x - from.x, dz = to.z - from.z, a = Math.hypot(dx, dz) > .6 ? Math.atan2(dx, dz) : Math.atan2(friend.fx, friend.fz), side = (me.x - from.x) * Math.cos(a) - (me.z - from.z) * Math.sin(a) < 0 ? -1 : 1;
    for (const turn of [1.57, -1.57, .8, -.8, 2.35, -2.35, 0, 3.14]) {
      const x = Math.sin(a + turn * side) * 1.35, z = Math.cos(a + turn * side) * 1.35; if (Math.hypot(to.x + x - friend.x, to.z + z - friend.z) < 1.1 || !stands(to.x + x, to.y, to.z + z)) continue;
      const whole = me.ground && stands(from.x + x, me.y, from.z + z) && straight(me, { x: from.x + x, y: me.y, z: from.z + z }); // и толкается сбоку, тогда летит не сквозь тебя
      for (let i = 0; i <= n; i++) { const k = whole || !n ? 1 : me.ground ? i / n : (i + 1) / (n + 1); path[i].x += x * k; path[i].z += z * k; } return to.free = true;
    } return false;
  }
  // Шаг по следам. Отдаёт ввод или null, если следов нет
  function track(me, friend, hid, dt) {
    if (me.ground) for (let i = Math.min(path.length, 40) - 1; i >= 0; i--) { const p = path[i]; if (!p.air && !p.wild && Math.hypot(p.x - me.x, p.z - me.z) < .5 && Math.abs(p.y - me.y) < .4) { path.splice(0, i + 1); idle = 0; break; } }
    const off = p => Math.hypot(p.x - me.x, p.z - me.z), next = () => { path.shift(); idle = 0; }; let p = path[0]; if (!p) return null;
    if (me.ground) while (p?.air && !p.leap && path.some(q => !q.air || q.leap === 'up')) { path.shift(); p = path[0]; } // уже стоит, а здесь ты ещё летел: дальше
    if (!me.ground) while (path.length > 1 && !p.leap && off(p) < .6) { next(); p = path[0]; } if (!p) return null; if (p.wild) return { x: 0, z: 0, low: false, wild: true };
    let way = off(p); for (let i = 1; i < path.length && way < 2.4; i++) way += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z); if (me.ground && way < 2.4 && Math.abs(floor(friend) - me.y) < .6 && !(p.low && !me.low && hid)) return { x: 0, z: 0, low: !!me.low, waits: true }; // уже рядом: скачешь на месте, за тобой не скачет
    if ((!me.ground || p.leap === 'up' && off(p) < 2) && !landing(me, friend) && me.ground && off(p) < .4) return { x: 0, z: 0, low: false, waits: true }; if (p.leap === 'up' && me.ground && off(p) < .4) { me.asked.push('up'); next(); } else if (p.leap === 'second' && !me.ground && !me.air && (off(p) < .5 && me.y > p.y - .3 || me.vy < 1.5)) { me.asked.push('up'); next(); } else if (p.leap === 'down' && (me.ground || off(p) < .7)) { if (!me.ground) me.asked.push('down'); next(); } p = path[0] ?? friend;
    const land = path.find(q => !q.air) ?? friend; if (!me.ground && !me.air && !p.leap && me.vy < 1 && !me.slam && land.y > me.y + .2 && off(land) < 4) me.asked.push('up'); // не долетает: второй прыжок
    let left = off(p); for (let i = 1; i < path.length && left < 9; i++) left += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z); const low = !!(p.low || path[1]?.low), soon = !me.ground || path.slice(0, 7).some(q => q.leap); if (low && hid && path.slice(1).every(q => q.low)) return { x: 0, z: 0, low: false, waits: true }; // ты ещё в этом лазе: ждёт у входа, а не лезет в кадр
    const l = off(p) || 1, k = (soon ? 1 : Math.min(1, Math.max(.35, (left - 2) * .8))) * Math.min(1, l * 4) / l; return { x: (p.x - me.x) * k, z: (p.z - me.z) * k, low };
  }
  // Оказался прямо в тебе (спрыгнул следом, ты подошёл): отходит на шаг вбок, туда, где есть пол и нет стены
  let within = 0, away = null; function apart(me, friend, dt) {
    const dx = me.x - friend.x, dz = me.z - friend.z, d = Math.hypot(dx, dz); if (!me.ground || me.low || friend.low || friend.hang || me.grip || d > (away ? 1.25 : .75) || Math.abs(me.y - floor(friend)) > .9) { within = 0; away = null; return null; } if ((within += dt) < .2) return null;
    if (!away) { const side = dx * friend.fz - dz * friend.fx < 0 ? -1 : 1, face = Math.atan2(friend.fx, friend.fz); for (const turn of [1.6, 1.1, -1.6, -1.1, .5, -.5, 2.2, -2.2, 3.1]) { const a = face + turn * side, to = { x: me.x + Math.sin(a) * 1.3, y: me.y, z: me.z + Math.cos(a) * 1.3 }; if (straight(me, to)) { away = { x: Math.sin(a) * .5, z: Math.cos(a) * .5, low: false }; break; } } if (!away) return null; } return clearOf(me, { ...away });
  }
  // Погиб там, где ездит пылесос: встаёт рядом с тобой, а не там, откуда упал. trail: где ты недавно стоял
  const bare = o => { const { robot } = placeOf(level, o); return !!robot?.on && o.y <= robot.floor; }; // стоит на полу, где ездит пылесос: сюда не вставать
  const mark = friend => { const last = trail.at(-1); if (friend.ground && !friend.low && !friend.falls && !friend.dead && !bare(friend) && (!last || Math.hypot(friend.x - last.x, friend.z - last.z) > .8)) { trail.push({ x: friend.x, y: friend.y, z: friend.z }); if (trail.length > 5) trail.shift(); } };
  function beside(me, friend) { if (!placeOf(level, me).robot?.on || me.dead.rise >= 0) return; mark(friend); const p = trail.findLast(p => Math.hypot(p.x - friend.x, p.z - friend.z) > 1.2 && !taken(level, p)) ?? trail.find(p => !taken(level, p)); if (p && !friend.falls && !friend.dead) { Object.assign(me, p); me.dead.to = { ...p }; } }
  // Большой мяч на дороге (мандарин из ящика) обходит, а не гонит перед собой: мяч катился бы у тебя за спиной и закрывал тебя от камеры. Обойти негде (мандарин стоит пробкой в дыре) или сейчас прыжок: толкает, как раньше
  let round = null; function past(me, go) {
    const l = Math.hypot(go.x, go.z), ux = go.x / l, uz = go.z / l; let t = null, near = 1.6; if (me.ground && !me.low && !go.low && l > .1 && (open || !path.slice(0, 8).some(q => q.leap || q.low))) for (const q of level.things?.list ?? []) {
      if (q.shape !== 'ball' || !q.big || !q.body || q.broken || q.fly || q.p.y - q.r > me.y + TALL + .1 || q.p.y + q.r < me.y + .2) continue; const x = q.p.x - me.x, z = q.p.z - me.z, R = q.r + HALF + .1, along = x * ux + z * uz; if (along > -.1 && along - R < near && Math.abs(x * uz - z * ux) < R) { near = along - R; t = q; } }
    if (!t) { round = null; return go; } const { p } = t, x = p.x - me.x, z = p.z - me.z, d = Math.hypot(x, z), R = t.r + HALF + .2, a = Math.atan2(x, z), at = (k, s) => ({ x: p.x + ux * k + uz * s * R, y: me.y, z: p.z + uz * k - ux * s * R }), free = s => straight(me, at(0, s)) && straight(at(0, s), at(R, s)); // мимо мяча и дальше за ним
    if (round?.t !== t) round = { t, s: x * uz - z * ux > 0 ? -1 : 1 }; if (!free(round.s)) { if (!free(-round.s)) return go; round.s = -round.s; } const b = a + round.s * (d > R ? Math.asin(R / d) : 1.75); return { ...go, x: Math.sin(b) * l, z: Math.cos(b) * l };
  }
  return function think(me, friend, dt) {
    if (me.held) return { x: 0, z: 0, low: false, ...level.mechs?.bot(me, friend, dt) }; note(friend); if (mine && Math.hypot(me.x - mine.x, me.y - mine.y, me.z - mine.z) > 2.5) linked = open = false; mine = { x: me.x, y: me.y, z: me.z }; if (me.dead) { stuck = lost = 0; beside(me, friend); if (me.dead.t > .9 + taps * .15 && taps < FATE.taps) { taps++; me.asked.push('tap'); } return { x: 0, z: 0, low: false }; } taps = 0; // погиб: собирается сам
    if (friend.falls) return { x: 0, z: 0, low: false }; // ты упал со стола: ждёт, тебя сейчас вернёт
    const job = ride(me, friend, dt) ?? level.mechs?.bot(me, friend, dt); if (job) { t += dt; stuck = lost = 0; if (job.anew) { path.length = trail.length = 0; linked = true; open = false; mine = null; } return { x: 0, z: 0, low: false, ...job }; } // второе: своя механика карты (mehaniki.js) знает, что ему делать рядом с ней. anew: его увезли, старые следы забыть
    const trick = tricks.reduce((go, ask) => go ?? ask(me, friend, dt), null); if (trick) { t += dt; stuck = lost = 0; return trick; }
    const off = aside(me, friend); if (off) { t += dt; stuck = lost = 0; return off; }
    const hand = help(me, friend, dt); if (hand) { t += dt; stuck = lost = 0; return hand; }
    const free = apart(me, friend, dt); if (free) { t += dt; stuck = lost = 0; return free; }
    const hid = roofOver(nearby(level, friend, 1), friend, 0) < friend.y + 1.2, last = trail.at(-1), goal = hid && last ? last : friend; // ты уполз в лаз: ждёт у входа, а не лезет в кадр
    let dx = goal.x - me.x, dz = goal.z - me.z; const d = Math.hypot(dx, dz), k = d < 2.4 ? 0 : Math.min(1, (d - 2) * .8) / d; t += dt;
    if (friend.ground && !friend.low && !hid && !bare(friend) && (!last || Math.hypot(friend.x - last.x, friend.z - last.z) > .8)) { trail.push({ x: friend.x, y: friend.y, z: friend.z }); if (trail.length > 5) trail.shift(); }
    // Напрямик нельзя: по следам. Полторы секунды не может пройти дальше: значит, не выйдет
    if ((look -= dt) < 0) { look = .1; open = !hid && !!me.ground && !friend.low && friend.ground && straight(me, friend); } const step = open || !linked ? null : track(me, friend, hid, dt); if (open) { linked = true; path.splice(0, Math.max(0, path.findLastIndex(q => !q.air))); idle = 0; } else idle = step && !step.waits ? idle + dt * (step.wild ? 2 : 1) : 0;
    lost = !hid && (step ? d > 24 || idle > 1.5 : d > 8 || Math.abs(friend.y - me.y) > 1.5 && d < 8) ? lost + dt * (idle > 1.5 ? 9 : 1) : 0; const back = lost > 2.5 ? trail.find(p => !taken(level, p)) : null; // там, где ты прошёл, теперь может стоять вещь
    if (lost > 2.5 && friend.ground && back && Math.hypot(back.x - friend.x, back.z - friend.z) > 1.2) { level.chih?.drop(me); level.tooth?.drop(me); Object.assign(me, back, { vx: 0, vy: 0, vz: 0, ground: true, on: null, loose: 0 }); lost = idle = 0; const from = path.findLastIndex(q => !q.air && Math.hypot(q.x - back.x, q.z - back.z) < .7 && Math.abs(q.y - back.y) < .4); path.splice(0, from < 0 ? path.length : from + 1); linked = from >= 0; mine = null; return { x: 0, z: 0, low: false }; }
    if (step) { const w = past(me, step); if (w !== step) { clearOf(me, w); step.x = w.x; step.z = w.z; } stuck = Math.hypot(step.x, step.z) > .1 && me.ground && !me.low && Math.hypot(me.vx, me.vz) < .6 ? stuck + dt : 0; if (stuck > .25) { stuck = -.6; me.asked.push('up'); } return { x: step.x, z: step.z, low: step.low }; }
    for (const q of level.deadly ?? []) { const p = around(q, me, goal); if (p) { const l = Math.hypot(p[0] - me.x, p[1] - me.z) || 1; dx = (p[0] - me.x) / l * d; dz = (p[1] - me.z) / l * d; } }
    const go = { x: dx * k, z: dz * k, low: false }; for (const q of level.things?.keep ?? []) { // домино, кегли и стенку не топчет: идёт вдоль края
      const in_ = (x, z) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1, v = Math.hypot(go.x, go.z) || 1, ax = me.x + go.x / v * .9, az = me.z + go.z / v * .9; if (in_(me.x, me.z) || !in_(ax, az)) continue; if (in_(ax, me.z)) go.x = 0; if (in_(me.x, az)) go.z = 0; }
    Object.assign(go, past(me, go)); clearOf(me, go);
    stuck = Math.hypot(go.x, go.z) > .1 && me.ground && Math.hypot(me.vx, me.vz) < .6 ? stuck + dt : 0; if (stuck > .25) { stuck = -.6; me.asked.push('up'); }
    return go;
  };
}

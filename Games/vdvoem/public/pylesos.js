// Робот-пылесос: из-за него в зале нельзя на пол. Здесь только правила: куда едет, кого заметил, когда засосал. Рисует pylesos-vid.js, звучит zvuk.js, смерть и возврат в fate.js.
// Спокойный кружит по полу рядом с дедами. Дед коснулся пола: пылесос замирает, взвывает и срывается к нему. За ROBO.grab секунд дед встал на любую вещь: спасён. Не успел: засасывает.
// Прыгать по полу не помогает: время идёт от первого касания, а новое касание после срока последнее. Но прыжок, начатый вовремя, долететь даёт.
// Кто прыгнет ему на крышу, того подбросит, но только раз: дальше ловит на лету, иначе на нём скакали бы по всей комнате (пока никто не катался, прощает трижды). А кто ударит сверху, тот на нём поедет: pylesos-ezda.js. В погоне перемахивает через книжки и подарки, но останавливается только на голом полу и того, кто стоит на вещи, объезжает. Под низкую мебель и в углы не лезет, оттуда вытягивает тягой.
import { floorUnder } from './sim.js';
import { placeOf } from './places.js';
import { makeEzda } from './pylesos-ezda.js';

export const ROBO = { // размеры и скорости в клетках комнаты, время в секундах
  wide: 4.6, high: 3, over: 5.6, // от середины до края, рост и через что перемахнёт с разгона
  floor: .5,                // что не выше, то пол: ковёр, коврик, носок
  wake: .26, grab: .95,     // столько замирает, когда заметил, и столько от касания пола до засасывания
  calm: 10, hurry: 30,      // катается, догоняет ушедших
  late: 170, most: 420,     // опоздал к сроку: догоняет так, и быстрее этого не ездит никогда
  suck: [.3, .012],         // летит в пасть столько, и ещё столько на каждую клетку
  full: 1.3,                // проглотил: стоит и жуёт
  next: .3,                 // а если на полу ещё кто-то, жуёт столько и бросается к нему
  hop: 15.5, daze: .8,      // подбрасывает с крыши, и столько стоит под дедом ошалевший: тот падает обратно на него
  aside: 14,                // до упавшего с голого пола дальше этого: только тогда встаёт на низкую вещь
};
const { min, max, abs, hypot, atan2, sin, cos, PI, round, floor, ceil, random } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (dt, k) => 1 - Math.exp(-dt * k), turned = a => a - round(a / (2 * PI)) * 2 * PI;

// solids и room места, k: сколько мира в клетке комнаты, at: [x, z], где он стоит сначала
export function makeRobot({ solids, room, k = 1, at, zone }) {
  const R = ROBO.wide * k, HIGH = ROBO.high * k, FLOOR = ROBO.floor * k, G = 2 * k, nx = ceil((room.x1 - room.x0) / G), nz = ceil((room.z1 - room.z0) / G), N = nx * nz, X = i => room.x0 + (i % nx + .5) * G, Z = i => room.z0 + (floor(i / nx) + .5) * G, cell = (x, z) => clamp(floor((x - room.x0) / G), 0, nx - 1) + clamp(floor((z - room.z0) / G), 0, nz - 1) * nx;
  // Где он пройдёт: клетки пола. rise: на столько там приподнимается, 0 едет по полу, выше перемахивает через низкое. -1: не пройти. Что висит выше него, не мешает
  const rise = new Float32Array(N), roofed = new Uint8Array(N), OVER = ROBO.over * k, rugs = solids.filter(s => s.y1 > 0 && s.y1 <= FLOOR), stops = solids.filter(s => s.y1 > FLOOR && s.y0 < HIGH + .2 * k), roofs = solids.filter(s => s.y0 >= HIGH && s.y0 < 60 * k), gap = (s, x, z) => hypot(max(s.x0 - x, 0, x - s.x1), max(s.z0 - z, 0, z - s.z1));
  const tops = new Float64Array(N), over = (s, r, act) => { for (let q = max(0, floor((s.z0 - r - room.z0) / G - 1)); q < nz && room.z0 + (q + .5) * G <= s.z1 + r; q++) for (let p = max(0, floor((s.x0 - r - room.x0) / G - 1)); p < nx && room.x0 + (p + .5) * G <= s.x1 + r; p++) act(p + q * nx, gap(s, room.x0 + (p + .5) * G, room.z0 + (q + .5) * G)); }; for (const s of stops) over(s, R, (i, d) => { if (d < R) tops[i] = max(tops[i], s.y1); }); for (const s of roofs) over(s, 0, (i, d) => { if (d === 0) roofed[i] = 1; }); // каждую вещь примеряем только к клеткам под ней, а не к каждой клетке все вещи: игра открывается быстрее
  for (let i = 0; i < N; i++) { const x = X(i), z = Z(i), top = tops[i]; rise[i] = x - R < room.x0 || x + R > room.x1 || z - R < room.z0 || z + R > room.z1 || top > OVER || top && solids.some(s => s.y0 >= HIGH && s.y0 < top + HIGH && s.y1 > top && gap(s, x, z) < R * .7) ? -1 : top; }
  // Клетки по ценам: 10 прямо, 14 наискось. Наискось только если рядом тоже свободно. extra: сколько стоит перелезть через низкое
  const WAYS = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]], FAR = 1e9;
  const dear = new Int32Array(N); // дорогие клетки: там на вещи стоит дед
  function spread(from, extra, first = null) {
    const cost = new Int32Array(N).fill(FAR), lines = []; for (const i of from) { cost[i] = 0; if (first) first[i] = i; (lines[0] ??= []).push(i); }
    for (let c = 0; c < lines.length; c++) for (const i of lines[c] ?? []) { if (cost[i] !== c) continue; const a = i % nx, b = floor(i / nx); for (const [dx, dz, w] of WAYS) { const p = a + dx, q = b + dz, j = p + q * nx; if (p < 0 || q < 0 || p >= nx || q >= nz || extra != null && (rise[j] < 0 || w > 10 && (rise[a + q * nx] < 0 || rise[p + b * nx] < 0))) continue; const to = c + w + (extra ? (rise[j] > 0 ? extra : 0) + dear[j] : 0); if (cost[j] <= to) continue; cost[j] = to; if (first) first[j] = first[i]; (lines[to] ??= []).push(j); } } return cost;
  }
  // Ездит только там, куда может доехать отсюда. near: для каждой клетки пола ближайшая из них. part: куски голого пола, отгороженные вещами: спокойный он через вещи не лезет
  const start = (() => { let best = 0, d = FAR; for (let i = 0; i < N; i++) if (rise[i] === 0) { const q = hypot(X(i) - at[0], Z(i) - at[1]); if (q < d) { d = q; best = i; } } return best; })(), reached = spread([start], 0), open = rise.map((v, i) => v >= 0 && reached[i] < FAR ? 1 : 0), roads = [...open.keys()].filter(i => open[i]), near = new Int32Array(N), flat = new Int32Array(N), part = new Int32Array(N); spread(roads, null, near); spread(roads.filter(i => !rise[i]), null, flat); // near: ближайшая клетка, куда он достаёт, flat: ближайшая на голом полу
  { let n = 0; for (const i of roads) if (!part[i] && !rise[i]) { n++; const line = [i]; part[i] = n; while (line.length) { const c = line.pop(), a = c % nx, b = floor(c / nx); for (const [dx, dz] of WAYS.slice(0, 4)) { const p = a + dx, q = b + dz, j = p + q * nx; if (p >= 0 && q >= 0 && p < nx && q < nz && open[j] && !rise[j] && !part[j]) { part[j] = n; line.push(j); } } } } }
  const clear = (ax, az, bx, bz, flat) => { const n = ceil(hypot(bx - ax, bz - az) / (G * .5)); for (let i = 1; i <= n; i++) { const c = cell(ax + (bx - ax) * i / n, az + (bz - az) * i / n); if (!open[c] || flat && rise[c]) return false; } return true; };

  const bot = { x: X(start), z: Z(start), y: 0, yaw: 0, v: 0, R, high: HIGH, k, floor: FLOOR, mode: 'calm', on: true, prey: null, roar: 0, hum: 1, heat: 0, gape: 0, spin: 0, news: [], open, rise, part, cells: roads.length, step, left, reach }, ezda = makeEzda(bot, { solids, k, over: OVER, rugs, zone }); // ezda: ударил сверху, и пылесос твой
  const eyes = new WeakMap(); let field = null, goal = -1, look = 0, rest = 0, turnBy = 0, chase = null, last = null; // eyes: где каждый был шаг назад. field: сколько от каждой клетки до цели
  const aim = (i, extra) => { if (i !== goal || !field) { goal = i; field = spread([i], extra); } };
  // Кто стоит на вещи, того объезжает
  const shy = here => { dear.fill(0); const n = ceil((R + k) / G); for (const o of here) if (o.y > FLOOR && o.y < OVER + HIGH && !left(o) && !o.dead) { const c = cell(o.x, o.z), a = c % nx, b = floor(c / nx); for (let p = max(0, a - n); p <= min(nx - 1, a + n); p++) for (let q = max(0, b - n); q <= min(nz - 1, b + n); q++) dear[p + q * nx] = 400; } };
  const beside = (x, z) => { const c = cell(x, z), i = flat[c]; return hypot(X(i) - x, Z(i) - z) < ROBO.aside * k ? i : near[c]; };
  // Сколько секунд прошло с первого касания пола, лежит у самого деда в o.down. 0: он не на полу
  function left(o) { return o.down ?? 0; }
  // Как далеко от точки до места, куда он может подъехать
  function reach(x, z) { const i = near[cell(x, z)]; return hypot(X(i) - x, Z(i) - z); }

  function step(level, heroes, h) {
    const here = heroes.filter(o => placeOf(level, o).robot === bot); if (!here.length || !bot.on) { ezda.drop(here); for (const o of here) { o.down = 0; o.held = null; } if (bot.mode !== 'calm' || bot.roar) { Object.assign(bot, { mode: 'calm', prey: null, roar: 0, heat: 0, gape: 0, v: 0, squash: 0 }); chase = field = null; goal = -1; rest = 0; bot.news.length = 0; } return; }
    look -= h; if (ezda.step(level, here, h)) { chase = field = null; goal = -1; rest = turnBy = 0; bot.squash = max(0, (bot.squash ?? 0) - h * 4); if (bot.sign) bot.sign.text = ''; for (const o of here) { const w = eyes.get(o); if (w) { w.over = false; w.hop = 0; w.y = o.y; } } if (look < 0) { look = .04; nudge(level); } return; } // он чей-то: сам не едет
    const peek = look < 0; if (peek) { look = .1; shy(here); }
    for (const o of here) {
      let w = eyes.get(o); if (!w) eyes.set(o, w = { over: false, y: o.y }); if (o.dead || o.seat || o.hang) { o.down = 0; w.over = w.hop = false; w.y = o.y; continue; } if (o.held) continue;
      const low = o.ground && o.y <= FLOOR && !o.on; if (low) { if (!left(o)) { o.news.push('hunt'); if (!bot.prey && !bot.news.includes('zametil')) bot.news.push('zametil'); } o.down = left(o) + h; } else if (o.ground) { if (left(o) && bot.prey === o) bot.news.push('upustil'); o.down = 0; w.hop = false; } else if (left(o)) o.down += h;
      if (peek) w.over = !o.ground && o.vy < 2 && floorUnder(level, o) <= FLOOR; // летит, а внизу голый пол: подъезжает заранее
      // Прыгнул ему на крышу: подбросило
      if (!o.ground && bot.y < .8 * k && o.vy < 0 && o.y <= HIGH + bot.y + .1 && w.y >= HIGH + bot.y - .5 && hypot(o.x - bot.x, o.z - bot.z) < R * .85) { /* уже, чем он сам: иначе цеплял бы тех, кто приземляется на край вещи рядом с ним */ if (w.hop >= (bot.known ? 1 : 3) || left(o) >= ROBO.grab) { grab(level, o); continue; } w.hop = (w.hop || 0) + 1; o.y = HIGH + bot.y + .1; o.vy = ROBO.hop; o.air = false; o.slam = false; o.news.push('bounce', 'jump'); bot.news.push('podbrosil'); bot.squash = 1; bot.ouch = ROBO.daze; bot.hit = null; } w.y = o.y;
    }
    if (bot.sign) Object.assign(bot.sign, { x: bot.x, y: bot.y + 6.4 * k, z: bot.z, text: bot.heat > .3 ? '' : 'Пылесос' }); bot.squash = max(0, (bot.squash ?? 0) - h * 4); const held = here.find(o => o.held && !o.held.by); bot.ouch = max(0, (bot.ouch ?? 0) - h); if (held) { swallow(level, held, h); return; }
    if (rest > 0) { if (here.some(o => left(o) > 0)) rest = min(rest, ROBO.next); rest -= h; calmDown(h); bot.gape += (.25 + .25 * sin(rest * 26) - bot.gape) * ease(h, 20); if (rest > 0) return; bot.mode = 'calm'; }
    const prey = here.reduce((best, o) => left(o) > (best ? left(best) : 0) ? o : best, null); bot.prey = prey; if (prey) hunt(level, prey, left(prey), h, peek); else if (bot.ouch > 0) calmDown(h); else roam(here, h, peek);
    lift(h); if (peek) nudge(level);
  }
  // Шары, пробки и всё, что валяется у него на дороге, отодвигает бампером, а не проезжает насквозь
  function nudge(level) {
    for (const t of level.things?.list ?? []) { const b = t.body; if (!b || t.fixed || t.kin || t.hinge || t.pair && !t.fallen || t.place?.robot !== bot || t.p.y - t.reach > bot.y + HIGH) continue; const dx = t.p.x - bot.x, dz = t.p.z - bot.z, d = hypot(dx, dz) || 1, r = min(t.r ?? t.reach, 3 * k); if (d > R + r + .3 * k) continue; const s = max(min(9, 3 + bot.v / k * .35), bot.mine ? bot.v / k * 1.15 : 0) * k; b.setLinvel({ x: dx / d * s, y: b.linvel().y, z: dz / d * s }, true); }
  }
  const lift = h => { const ahead = G + bot.v * .05, high = max(rise[cell(bot.x, bot.z)], rise[cell(bot.x + sin(bot.yaw) * ahead, bot.z + cos(bot.yaw) * ahead)]), top = high > 0 ? high + .3 * k : rugs.reduce((y, s) => bot.x > s.x0 && bot.x < s.x1 && bot.z > s.z0 && bot.z < s.z1 ? max(y, s.y1) : y, 0); bot.y += (top - bot.y) * ease(h, top > bot.y ? 34 : 11); bot.spin += (4 + bot.roar * 22) * h; };
  const calmDown = h => { bot.roar += (0 - bot.roar) * ease(h, 3); bot.heat += (0 - bot.heat) * ease(h, 2.2); bot.v += (0 - bot.v) * ease(h, 8); lift(h); };
  const face = (a, rate, h) => { const d = turned(a - bot.yaw); bot.yaw = turned(bot.yaw + clamp(d, -rate * h, rate * h)); return abs(d); };
  // Едет к цели по полю: смотрит на несколько клеток вперёд, докуда прямая дорога свободна
  function drive(v, h, turn, flat) {
    if (!field) return 0; let i = cell(bot.x, bot.z); if (!open[i]) i = near[i]; let to = i; for (let n = 0, j = i; n < 14 && field[j] > 0; n++) { const a = j % nx, b = floor(j / nx); let best = j; for (const [dx, dz, w] of WAYS) { const p = a + dx, q = b + dz, m = p + q * nx; if (p < 0 || q < 0 || p >= nx || q >= nz || !open[m] || w > 10 && !(open[a + q * nx] && open[p + b * nx])) continue; if (field[m] < field[best]) best = m; } if (best === j) break; j = best; if (n > 0 && !clear(bot.x, bot.z, X(j), Z(j), flat)) break; to = j; }
    const dx = X(to) - bot.x, dz = Z(to) - bot.z, d = hypot(dx, dz); bot.v += (v - bot.v) * ease(h, v > bot.v ? 14 : 9); if (d < .05) return 0; const off = face(atan2(dx, dz), turn, h), go = min(d, bot.v * h * (turn > 9 ? 1 : clamp(1.35 - off * 1.1, .12))); bot.x += dx / d * go; bot.z += dz / d * go; return field[i] / 10 * G;
  }
  /* ---------- спокойный: акула вокруг дедов ---------- */
  function roam(here, h, peek) {
    bot.mode = 'calm'; calmTone(h); const over = here.find(o => eyes.get(o).over); turnBy -= h; const i = cell(bot.x, bot.z), men = here.filter(o => !o.dead && !o.bot), alive = men.length ? men : here.filter(o => !o.dead); /* держится рядом с людьми, а не с ботом */ if (over) { if (peek || !field) { aim(flat[cell(over.x + over.vx * .4, over.z + over.vz * .4)], 200); turnBy = 1; } bot.heat = max(bot.heat, .45); drive(ROBO.hurry * k, h, 9, true); return; } if (!alive.length) { bot.v = 0; return; }
    const o = alive.includes(last) && turnBy > 0 ? last : alive[floor(random() * alive.length)], far = hypot(o.x - bot.x, o.z - bot.z) / k;
    if (turnBy < 0 || !field || i === goal) { last = o; turnBy = 2.5 + random() * 2.5; const mine = part[cell(bot.x, bot.z)]; let best = null, score = -FAR; for (let n = 0; n < 12; n++) { const a = atan2(o.fx, o.fz) + (random() - .5) * 2.6, d = (9 + random() * 11) * k, j = flat[cell(o.x + sin(a) * d, o.z + cos(a) * d)], q = hypot(X(j) - o.x, Z(j) - o.z) / k, s = -abs(q - 13) - (roofed[j] ? 9 : 0) - (part[j] === mine ? 0 : 25) - (rise[j] ? 60 : 0) + random() * 4; if (s > score) { score = s; best = j; } } aim(best, 600); }
    drive(clamp(far * .55, ROBO.calm, ROBO.hurry) * k, h, 4.5, true);
  }
  const calmTone = h => { bot.roar += (0 - bot.roar) * ease(h, 4); bot.heat += (0 - bot.heat) * ease(h, 1.6); bot.gape += (0 - bot.gape) * ease(h, 6); };
  /* ---------- заметил ---------- */
  function hunt(level, o, t, h, peek) {
    bot.mode = t < ROBO.wake ? 'wake' : 'dash'; bot.roar += (1 - bot.roar) * ease(h, 9); bot.heat = 1; const dx = o.x - bot.x, dz = o.z - bot.z, d = hypot(dx, dz), i = beside(o.x, o.z); if (peek || !field) aim(i, 40); bot.gape += (clamp((t - .4) / .4) - bot.gape) * ease(h, 14);
    if (t < ROBO.wake) { face(atan2(dx, dz), 13, h); bot.v = 0; chase = null; return; }
    // Разгоняется так, чтобы быть рядом ровно к сроку: издалека несётся почти ровно, вблизи прыгает как кошка
    const c = cell(bot.x, bot.z), way = field[open[c] ? c : near[c]] / 10 * G, stop = R + .5 * k, togo = way < G ? 0 : min(way, max(0, max(d, way) - stop)); if (chase?.o !== o) chase = { o, t, all: togo, due: max(ROBO.grab, t + .4) }; const last = chase.due - chase.t, u = last > .05 ? (t - chase.t) / last : 1, p = 2 - .8 * clamp((chase.all / k - 40) / 120), v = u < 1 ? max(0, togo - chase.all * (1 - min(1, u + h / last) ** p)) / h : ROBO.late * k;
    if (d > stop && togo > 0) { bot.v = min(ROBO.most * k, v); drive(bot.v, h, 16, false); } else { bot.v = 0; face(atan2(dx, dz), 16, h); }
    const there = d < stop + 1.5 * k || way < G * 1.5; if (t >= chase.due && (o.ground || o.y < .6 * k && o.vy <= 0) && (there || t > chase.due + .35)) grab(level, o);
  }
  // Засосал: дальше деда ведёт он, а не физика. Издалека тащит по воздуху, поверх всего, что стоит на пути
  function grab(level, o) {
    level.chih?.drop(o); level.tooth?.drop(o); const d = hypot(o.x - bot.x, o.z - bot.z); o.held = { t: 0, all: ROBO.suck[0] + max(0, d - R) / k * ROBO.suck[1], from: { x: o.x, y: o.y, z: o.z }, high: d > R + 3 * k ? 5 * k : .9 * k, gone: false }; Object.assign(o, { ground: false, on: null, grip: null, low: false, slam: false, air: true, jumpT: 0, coyote: 0 }); o.asked.length = 0; o.news.push('blown'); bot.mode = 'suck'; bot.news.push('glotok');
  }
  function swallow(level, o, h) {
    const q = o.held, { from } = q; bot.prey = o; bot.heat = bot.gape = 1; bot.roar += (0 - bot.roar) * ease(h, 7); bot.v = 0; /* вой стихает раньше, чем начнётся звук смерти */ face(atan2(from.x - bot.x, from.z - bot.z), 18, h); lift(h); q.t = min(q.all, q.t + h); const u = q.t / q.all, e = u * u * (1.6 - .6 * u), to = { x: bot.x + sin(bot.yaw) * R * .9, y: bot.y + .5 * k, z: bot.z + cos(bot.yaw) * R * .9 }, was = [o.x, o.y, o.z];
    o.x = from.x + (to.x - from.x) * e; o.z = from.z + (to.z - from.z) * e; o.y = from.y + (to.y - from.y) * e + q.high * 4 * u * (1 - u); o.vx = (o.x - was[0]) / h; o.vy = (o.y - was[1]) / h; o.vz = (o.z - was[2]) / h; o.loose = .2; if (hypot(o.vx, o.vz) > .5) { o.fx = -o.vx / hypot(o.vx, o.vz); o.fz = -o.vz / hypot(o.vx, o.vz); }
    if (q.t >= q.all) { q.gone = true; o.down = 0; bot.prey = chase = null; bot.mode = 'full'; rest = ROBO.full; turnBy = 0; field = null; goal = -1; } // остальное за fate.js
  }
  return bot;
}

// Дрезина: два деда на концах коромысла качают по очереди. Смахнул вниз: надавил, у напарника ручка поднялась, теперь он. Ровно в такт: толчок сильнее.
// Рельсы идут кольцом: разгон, горка, спуск, разрыв над лавой и снова станция. Мало разогнались: до того берега не долетели.
export const CART = {
  push: .85, sweet: 1.3, window: .17, // толчок: на сколько клеток в секунду быстрее, во сколько раз сильнее в такт, и сколько секунд ручка ещё «наверху»
  stroke: .19, rest: .16, rise: .62,    // ручка идёт вниз, ждёт и поднимается сама, если напротив никого
  weight: 12, roll: .32, air: .018, idle: 1.5, brake: 1.9, // тяжесть на склоне, трение, воздух, через сколько секунд без толчков начинает тормозить и как сильно
  fall: 16, forgive: .55,                // тяжесть в полёте и насколько ниже рельсов ещё зацепится
  seat: [1.25, .5], bar: [.44, .47, .21], size: [1.7, .24, 3.3], deck: .5, gauge: .62,
};
const { min, max, abs, sin, cos, hypot, atan2, asin, floor, sqrt, sign } = Math, mix = (a, b, k) => a + (b - a) * k;

/* ---------- рельсы ---------- */
// points: [x, z, y, метка] по кругу. Плавная кривая через них, метки lip и land это края разрыва. at(s): точка на расстоянии s от первой, считая по полу
export function makeTrack(points) {
  const n = points.length, P = i => points[(i % n + n) % n], raw = [], marks = {}, STEP = .25;
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], m = 40; for (let j = 0; j < m; j++) { const t = j / m, q = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); raw.push([q(0), q(1), j ? -1 : i]); } }
  const sum = [0]; for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; sum.push(sum[i - 1] + hypot(b[0] - a[0], b[1] - a[1])); } const len = sum.at(-1), key = []; raw.forEach((r, i) => { if (r[2] >= 0) { key.push([sum[i], points[r[2]][2], points[r[2]][3]]); if (points[r[2]][3]) marks[points[r[2]][3]] = sum[i]; } });
  // Высота между точками без волн: наклон в каждой точке не круче соседних отрезков
  const K = i => { const m = key.length, j = (i % m + m) % m; return [key[j][0] + floor(i / m) * len, key[j][1], key[j][2]]; }, rate = i => { const [a, b] = [K(i), K(i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }, slope = i => { const a = rate(i - 1), b = rate(i), end = K(i)[2]; if (end) return end === 'lip' ? a * 1.25 : b; return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const high = s => { let i = 0; while (i < key.length - 1 && K(i + 1)[0] <= s) i++; const [a, b] = [K(i), K(i + 1)], h = b[0] - a[0], t = (s - a[0]) / h, m0 = slope(i) * h, m1 = slope(i + 1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * m1; };
  const N = Math.round(len / STEP), ds = len / N, X = [], Y = [], Z = []; for (let i = 0, j = 0; i < N; i++) { const s = i * ds; while (sum[j + 1] < s) j++; const a = raw[j], b = raw[(j + 1) % raw.length], k = (s - sum[j]) / (sum[j + 1] - sum[j] || 1); X.push(mix(a[0], b[0], k)); Z.push(mix(a[1], b[1], k)); Y.push(high(s)); }
  const round = s => (s % len + len) % len, at = s => { const u = round(s) / ds, i = floor(u) % N, j = (i + 1) % N, k = u - floor(u), h = (i + N - 1) % N, g = (j + 1) % N, dir = A => mix(A[j] - A[h], A[g] - A[i], k) / (2 * ds); let tx = dir(X), tz = dir(Z), ty = dir(Y); const l = hypot(tx, tz) || 1; tx /= l; tz /= l; return { x: mix(X[i], X[j], k), y: mix(Y[i], Y[j], k), z: mix(Z[i], Z[j], k), tx, tz, ty }; }; // ty: подъём на клетку пути
  const gap = marks.lip != null ? [marks.lip, marks.land] : null, inGap = s => gap && round(s) > gap[0] + .001 && round(s) < gap[1] - .001;
  return { len, at, round, gap, inGap };
}
// Чтобы по рельсам можно было ходить и об них спотыкаться: невидимые плиты вдоль пути, ступеньками
export function trackSolids(track, half = .85) {
  const out = []; let run = null; const flush = () => { if (run) out.push({ x0: run.x0 - half, x1: run.x1 + half, z0: run.z0 - half, z1: run.z1 + half, y0: max(0, run.y - .42), y1: run.y, look: 'rail', hidden: true, bed: true }); run = null; };
  for (let s = 0; s < track.len; s += .5) { if (track.inGap(s)) { flush(); continue; } const p = track.at(s), y = max(.06, Math.round((p.y - .06) / .28) * .28); if (run) { const x0 = min(run.x0, p.x), x1 = max(run.x1, p.x), z0 = min(run.z0, p.z), z1 = max(run.z1, p.z), thin = min(x1 - x0, z1 - z0) < .22 || hypot(x1 - x0, z1 - z0) < 1.1; if (run.y === y && thin) { Object.assign(run, { x0, x1, z0, z1 }); continue; } flush(); } run = { x0: p.x, x1: p.x, z0: p.z, z1: p.z, y }; } flush(); return out;
}

/* ---------- сама дрезина ---------- */
const mul = (a, b) => ({ x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z }), turned = (q, x, y, z) => { const a = 2 * (q.y * z - q.z * y), b = 2 * (q.z * x - q.x * z), c = 2 * (q.x * y - q.y * x); return [x + q.w * a + q.y * c - q.z * b, y + q.w * b + q.z * a - q.x * c, z + q.w * c + q.x * b - q.y * a]; };
export function makeCart(track, home) {
  const [w, h, l] = CART.size, spots = [0, 1].map(() => ({ x: 0, y: 0, z: 0, fx: 0, fz: 1 })), thing = { zone: 'cart', look: 'cart', kin: true, shape: 'box', size: CART.size, at: [0, 0, 0], turn: 0, mass: 400, rub: .8, bounce: 0, grab: false };
  const d = { kind: 'kachalka', walk: false, track, home, s: home, v: 0, r: 1, goal: 1, top: 9, fly: null, crash: 0, spots, thing, news: [], held: 0, slow: false, still: 9, x: 0, y: 0, z: 0, yaw: 0, tilt: 0, q: { x: 0, y: 0, z: 0, w: 1 }, vel: { x: 0, y: 0, z: 0 }, back: null, laps: 0, best: 0, queue: [0, 0], wheel: 0,
    pace: () => d.vel, lean: i => i ? -d.tilt : d.tilt, /* насколько дед откинут вместе с настилом: нос вверх */ over: () => { const s = track.round(d.s); return !!d.fly || track.gap && s > track.gap[0] - 3 && s < track.gap[1] + 1.5; },
    bar: i => { const [seat] = CART.seat, [far, high, r] = CART.bar, side = i ? 1 : -1, a = up(i) * asin(r / (seat - far)), [x, y, z] = turned(d.q, 0, high + sin(a) * (seat - far), side * cos(a) * (seat - far)); const top = turned(d.q, 0, CART.deck, 0); return { x: d.x + top[0] + x, y: d.y + top[1] + y, z: d.z + top[2] + z, half: .32 }; },
    // Куда смотрит камера: вдоль рельсов и чуть сбоку, изнутри круга, чтобы было видно и обоих, и дорогу. Стоит на месте: близко, видно лица. Едет: отъезжает
    look: () => ({ yaw: d.yaw - .42, pitch: d.fly ? .3 : .34 + min(.08, abs(d.v) * .01) - d.tilt * .35, more: min(4, abs(d.v) * .3) - 3.6 + (d.fly ? 1 : 0), speed: 3.4 }),
    leave(o, i, how) { if (how !== 'up') return; const nx = cos(d.yaw), nz = -sin(d.yaw), safe = k => !(level?.deadly ?? []).some(q => { const x = o.x + nx * k * 4 + d.vel.x * .5, z = o.z + nz * k * 4 + d.vel.z * .5; return x > q.x0 - 1 && x < q.x1 + 1 && z > q.z0 - 1 && z < q.z1 + 1; }), k = safe(1) ? 1 : safe(-1) ? -1 : 1; Object.assign(o, { vx: d.vel.x * .75 + nx * k * 4.5, vz: d.vel.z * .75 + nz * k * 4.5, loose: .45, y: o.y + .05 }); },
    step };
  let level = null; const up = i => i ? -d.r : d.r;
  function step(dt, world, crew, heroes) {
    level = world; const men = crew.filter(Boolean).length; if (d.back) { homeward(dt); settle(dt); if (!d.back) aboard(heroes); return; }
    // Коромысло
    const last = d.r; for (const c of crew) { if (!c) continue; const i = c.s.i; if (c.push) { if (up(i) > .55 || up(i) > -.1 && d.goal === (i ? -1 : 1)) d.queue[i] = .16; else { c.o.news.push('clank'); d.queue[i] = 0; } } }
    for (const c of crew) { if (!c) continue; const i = c.s.i; d.queue[i] = max(0, d.queue[i] - dt); if (d.queue[i] > 0 && up(i) > .93) { const sweet = d.top < CART.window && d.still < 1.2; d.queue[i] = 0; d.goal = i ? 1 : -1; d.slow = false; if (!d.crash) d.v += CART.push * (sweet ? CART.sweet : 1) * (d.v < 2 ? 1.5 : 1); d.still = 0; c.s.beat = 0; c.o.news.push('pump'); if (sweet) c.o.news.push('beat'); d.news.push(sweet ? 'beat' : 'pump'); } }
    d.still += dt; const solo = men === 1 ? crew.findIndex(Boolean) : -1; if (d.r === d.goal) { d.held += dt; if (solo >= 0 && up(solo) < 0 && d.held > CART.rest) { d.goal = solo ? -1 : 1; d.slow = true; } } else { d.held = 0; const q = dt * 2 / (d.slow ? CART.rise : CART.stroke); d.r = d.goal > d.r ? min(d.goal, d.r + q) : max(d.goal, d.r - q); } // напротив никого: ручка поднимается сама, медленно
    d.top = abs(d.r) > .97 ? (abs(last) > .97 ? d.top + dt : 0) : 0;
    // Ход
    const T = track, p = T.at(d.s); if (d.crash) { d.crash += dt; d.fallen -= CART.fall * dt; d.y = max(-1.4, d.y + d.fallen * dt); if (d.crash > 1.5) { d.crash = 0; d.back = { t: 0, x: d.x, y: d.y, z: d.z, yaw: d.yaw, tilt: d.tilt }; } settle(dt); return; }
    if (d.fly) { const f = d.fly; f.vy -= CART.fall * dt; f.y += f.vy * dt; d.s = T.round(d.s + f.v * dt); const q = T.at(d.s), over = !T.inGap(d.s); if (over && f.y <= q.y) { if (f.y > q.y - CART.forgive) { d.v = f.v * .97; d.fly = null; d.news.push('clack'); for (const c of crew) c?.o.news.push('clack'); } else wreck(crew); } else if (f.y < .1) wreck(crew); }
    else {
      const rest = d.still > CART.idle || !men ? CART.brake * (men ? 1 : 2.6) : 0, flat = abs(p.ty) < .06; d.v -= CART.weight * p.ty / sqrt(1 + p.ty * p.ty) * dt; const drag = (CART.roll + CART.air * d.v * d.v + (flat || !men ? rest : 0)) * dt; d.v = abs(d.v) <= drag ? 0 : d.v - sign(d.v) * drag;
      const was = T.round(d.s), go = d.v * dt / sqrt(1 + p.ty * p.ty); d.s = T.round(d.s + go); if (T.gap) { if (go > 0 && was <= T.gap[0] && was + go > T.gap[0]) { const lip = T.at(T.gap[0] - .05), c = 1 / sqrt(1 + lip.ty ** 2); d.fly = { v: d.v * c, vy: d.v * c * lip.ty, y: lip.y }; d.best = max(d.best, d.v); d.news.push('hop'); for (const q of crew) q?.o.news.push('hop'); } else if (go < 0 && was >= T.gap[1] && was + go < T.gap[1]) { d.s = T.gap[1]; d.v = 0; } }
      if (go > 0 && was < home && was + go >= home) d.laps++;
    }
    // Никого нет, и никто не рядом: сама возвращается на станцию
    if (!men) { const near = heroes.some(o => !o.dead && hypot(o.x - d.x, o.z - d.z) < 4.5 && abs(o.y - d.y) < 4), there = min(abs(d.s - home), T.len - abs(d.s - home)) < .7; d.wait = !there && !near && !d.v ? (d.wait ?? 0) + dt : 0; if (d.wait > 1.6) { d.wait = 0; d.back = { t: 0, x: d.x, y: d.y, z: d.z, yaw: d.yaw, tilt: d.tilt }; } } else d.wait = 0;
    settle(dt); for (const c of crew) if (c) { const k = up(c.s.i); Object.assign(c.s, { phase: k, speed: (c.s.i ? -1 : 1) * (d.r - last) / dt, effort: c.s.beat < CART.stroke ? 1 : .15, up: k, top: k > .97 ? d.top : 0 }); }
    if (d.v > 2.5 || d.fly) for (const o of heroes) { if (o.seat || o.dead || o.on?.thing === thing || (o.struck ?? 0) > 0) continue; const dx = o.x - d.x, dz = o.z - d.z, f = dx * sin(d.yaw) + dz * cos(d.yaw), a = dx * cos(d.yaw) - dz * sin(d.yaw); if (f > 0 && f < l / 2 + .7 && abs(a) < w / 2 + .35 && o.y < d.y + 1 && o.y > d.y - .9) { const k = a < 0 ? -1 : 1; Object.assign(o, { vx: d.vel.x * .9 + cos(d.yaw) * k * 5, vz: d.vel.z * .9 - sin(d.yaw) * k * 5, vy: 11, ground: false, loose: .6, slam: false, low: false, on: null, grip: null, struck: .7 }); o.news.push('blown'); } } // стоял на рельсах: отбросило
    for (const o of heroes) if (o.struck > 0) o.struck -= dt;
  }
  function wreck(crew) { d.fly = null; d.crash = .001; d.fallen = -2; d.v = 0; d.news.push('wreck'); for (const c of crew) if (c) { const o = c.o; o.seat = null; Object.assign(o, { vx: d.vel.x * -.14, vz: d.vel.z * -.14, vy: 5, y: o.y + .1, ground: false, air: true, on: null, hands: true, loose: 0 }); o.news.push('leave'); } }
  function homeward(dt) { const b = d.back; b.t += dt; const k = min(1, b.t / .8), e = k * k * (3 - 2 * k), p = track.at(home); d.s = home; d.v = 0; d.r = d.goal = 1; let a = atan2(p.tx, p.tz) - b.yaw; a -= Math.round(a / 6.2832) * 6.2832; Object.assign(d, { x: mix(b.x, p.x, e), y: mix(b.y, p.y, e) + sin(k * Math.PI) * 5, z: mix(b.z, p.z, e), yaw: b.yaw + a * e, tilt: mix(b.tilt, 0, e) }); if (k >= 1) { d.back = null; d.still = 9; } }
  // Вернулась на станцию, а там стоят: кто попал внутрь настила, оказался на нём сверху
  function aboard(heroes) { for (const o of heroes) { const dx = o.x - d.x, dz = o.z - d.z, f = dx * sin(d.yaw) + dz * cos(d.yaw), a = dx * cos(d.yaw) - dz * sin(d.yaw), top = d.y + CART.deck; if (!o.seat && !o.dead && abs(f) < l / 2 + .3 && abs(a) < w / 2 + .3 && o.y < top && o.y > d.y - 1.2) Object.assign(o, { y: top + .03, vy: 4, ground: false, low: false, slam: false, on: null, grip: null }); } }
  function settle(dt) {
    const was = { x: d.x, y: d.y, z: d.z }; if (!d.back && !d.crash) { const p = track.at(d.s), half = 1.05, a = track.at(d.s - half), b = track.at(d.s + half); if (d.fly) { d.x = p.x; d.z = p.z; d.y = d.fly.y; d.yaw = atan2(p.tx, p.tz); const to = atan2(d.fly.vy, d.fly.v) * .7; d.tilt += (to - d.tilt) * min(1, dt * 7); } else { const near = track.gap && (track.inGap(d.s - half) || track.inGap(d.s + half)); d.x = p.x; d.z = p.z; d.yaw = atan2(p.tx, p.tz); const to = near ? atan2(p.ty, 1) : atan2(b.y - a.y, 2 * half), y = near ? p.y : (a.y + b.y) / 2; d.tilt += (to - d.tilt) * (dt ? min(1, dt * 22) : 1); d.y = dt ? d.y + (max(p.y, y) - d.y) * min(1, dt * 40) : max(p.y, y); } }
    d.q = mul({ x: 0, y: sin(d.yaw / 2), z: 0, w: cos(d.yaw / 2) }, { x: -sin(d.tilt / 2), y: 0, z: 0, w: cos(d.tilt / 2) }); if (dt) d.vel = d.back ? { x: 0, y: 0, z: 0 } : { x: (d.x - was.x) / dt, y: (d.y - was.y) / dt, z: (d.z - was.z) / dt }; d.wheel += (d.fly ? d.fly.v : d.v) * dt;
    spots.forEach((s, i) => { const k = i ? 1 : -1, v = turned(d.q, 0, CART.seat[1], k * CART.seat[0]); Object.assign(s, { x: d.x + v[0], y: d.y + v[1], z: d.z + v[2], fx: -k * sin(d.yaw), fz: -k * cos(d.yaw) }); });
    const mid = turned(d.q, 0, CART.deck - h / 2, 0); d.shut = !!d.back || !!d.crash; thing.goal = { p: { x: d.x + mid[0], y: d.y + mid[1] - (d.shut ? 60 : 0), z: d.z + mid[2] }, q: d.q }; // разбилась и летит домой: на ней не стоят, иначе она унесёт деда с собой
  }
  settle(0); const g = thing.goal.p; thing.at = [g.x, g.y, g.z]; thing.turn = d.yaw; return d;
}

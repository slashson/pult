// Перо под размер дедов: вдвое длиннее их и почти ничего не весит. Лежит лодочкой, концы приподняты. От чиха, удара вниз и бега рядом взлетает, а вниз планирует: качается, кружит, садится.
// Запись в soft: { kind: 'quill', at: [x, z], long: 2.9, wide: .8, field: [x0, x1, z0, z1] }. field: откуда оно не улетает, сквозняк сносит его обратно к at.
// Настоящая физика твёрдой лёгкой пластинки: воздух держит каждую её часть отдельно, поэтому порыв под один конец её разворачивает. Дедов не толкает. Экрана здесь нет, оси картинки: z НАРУЖУ.

const { min, max, abs, sqrt, hypot, sin, cos, exp, PI, floor } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), soft = v => v * v * (3 - 2 * v);
export const QUILL = {
  step: 1 / 240, near: 26, g: 24,
  fall: 1.5,            // плашмя опускается с такой скоростью, клеток в секунду
  edge: .14,            // ребром режет воздух почти без сопротивления
  swing: 1.8, roll: .4,  // передний край на ходу приподнимает: от этого качается, вдоль сильно, поперёк слабее
  bow: .13, twist: .16, // выгнуто лодочкой и чуть винтом: винт его кружит
  heavy: .035,          // очин тяжелее кончика, на какую часть длины
  right: 0,             // лодочка сама выравнивается, если её закрутило: падает плашмя, а не ребром
  rub: .5, home: 1.1,   // трение о пол; как сильно сквозняк тянет домой
  loft: .5, up: 1.25,   // порыв подхватывает снизу: какая его часть и на сколько секунд
  hang: [1.2, 4],       // а потом тёплый воздух держит: плывёт вниз не спеша, с какой силой и сколько секунд
  top: 7.5,             // пока рядом никого, ждёт наверху: подошли, и оно планирует к ним
};
const H = QUILL.step, HIT = 14;

// Полуширина опахала: t от очина (0) до кончика (1), side −1 узкая сторона, 1 широкая. Одна на физику и картинку
export function vane(t, side, wide) { if (t < .13 || t > 1) return 0; const a = 1 - exp(-(t - .11) / .085), b = t > .5 ? sqrt(max(0, 1 - ((t - .5) / .5) ** 2.7)) : 1; return wide / 2 * a * b * (side > 0 ? 1.16 : .84); }

export function makeQuill(level, { air, rnd, news, placeOf, big }) {
  const spec = (level.soft ?? []).find(s => s.kind === 'quill'); if (!spec) return null;
  const L = spec.long ?? 2.9, wide = spec.wide ?? .8, home = { x: spec.at[0], z: -spec.at[1] }, place = placeOf(level, { x: spec.at[0] }), [fx0, fx1, fz0, fz1] = spec.field ?? [home.x - 8, home.x + 8, -home.z - 8, -home.z + 8], field = { x0: fx0, x1: fx1, z0: -fz1, z1: -fz0 };
  const arch = x => QUILL.bow * (x * x - L * L / 12);
  // Части, за которые держит воздух: место, наклон, доля. Они же дают вес на поворот
  const ribs = []; for (const t of [.06, .24, .42, .59, .76, .93]) for (const s of [-1, 1]) { const x = (t - .5) * L, w = max(.03, vane(t, s, wide)), n = [-2 * QUILL.bow * x, 1, QUILL.twist * (t - .5) * 2], l = hypot(...n); ribs.push({ x: x + QUILL.heavy * L, y: arch(x), z: s * w * .55, n: n.map(v => v / l), k: w, end: abs(t - .5) > .3 ? 1 : -1 }); }
  { const sum = ribs.reduce((a, r) => a + r.k, 0); for (const r of ribs) r.k /= sum; }
  const I = [0, 0, 0]; for (const r of ribs) { I[0] += r.k * (r.y * r.y + r.z * r.z); I[1] += r.k * (r.x * r.x + r.z * r.z); I[2] += r.k * (r.x * r.x + r.y * r.y); } I[0] = max(I[0], .02) * 1.25; I[1] *= 1.05; I[2] *= 1.05;
  // Чем касается пола и вещей
  const feet = []; for (const t of [0, .14, .3, .43, .57, .7, .86, 1]) { const x = (t - .5) * L, y = arch(x) - .018; if (t < .13 || t === 1) feet.push([x + QUILL.heavy * L, y, 0]); else for (const s of [-1, 1]) feet.push([x + QUILL.heavy * L, y, s * vane(t, s, wide) * .85]); }
  const S = { x: home.x, y: QUILL.top, z: home.z, vx: 0, vy: 0, vz: 0, q: [0, sin(.4), 0, cos(.4)], m: new Float64Array(9), wx: 0, wy: 0, wz: 0, bend: 0, vb: 0, skew: 0, vs: 0, lift: 0, age: 9, tilt: 0, state: 'wait', rest: 0, stall: 0, held: 0, free: 0, down: false, v: null };
  const walls = level.solids.filter(s => s.y1 > .08 && s.y0 < 12 && s.x1 > field.x0 - 4 && s.x0 < field.x1 + 4 && -s.z0 > field.z0 - 4 && -s.z1 < field.z1 + 4).map(s => ({ x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2, z: -(s.z0 + s.z1) / 2, w: [(s.x1 - s.x0) / 2, (s.y1 - s.y0) / 2, (s.z1 - s.z0) / 2], m: null, r: hypot(s.x1 - s.x0, s.y1 - s.y0, s.z1 - s.z0) / 2 }));
  let left = H / 2, time = 0, hush = 0, seen = 0;

  function turn(q = S.q, m = S.m) { const [x, y, z, w] = q; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - z * w); m[2] = 2 * (x * z + y * w); m[3] = 2 * (x * y + z * w); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - x * w); m[6] = 2 * (x * z - y * w); m[7] = 2 * (y * z + x * w); m[8] = 1 - 2 * (x * x + y * y); return m; }
  function spin(q, wx, wy, wz, h) { const [x, y, z, w] = q, k = h / 2, a = x + (w * wx + y * wz - z * wy) * k, b = y + (w * wy + z * wx - x * wz) * k, c = z + (w * wz + x * wy - y * wx) * k, d = w - (x * wx + y * wy + z * wz) * k, l = 1 / hypot(a, b, c, d); return [a * l, b * l, c * l, d * l]; } // w в осях самого пера

  /* ---------- воздух ---------- */
  function blow(gale) {
    const { m } = S, K = QUILL.g / (QUILL.fall * QUILL.fall), ux = m[0] * S.vx + m[3] * S.vy + m[6] * S.vz, uy = m[1] * S.vx + m[4] * S.vy + m[7] * S.vz, uz = m[2] * S.vx + m[5] * S.vy + m[8] * S.vz; let fx = 0, fy = 0, fz = 0, tx = 0, ty = 0, tz = 0, ends = 0, twist = 0, sx = 0, sy = 0, sz = 0;
    const dx = home.x - S.x, dz = home.z - S.z, far = hypot(dx, dz), pull = S.down ? 0 : QUILL.home * soft(clamp((far - .8) / 6)) / (far || 1), bx = dx * pull + 3 * (max(0, field.x0 - S.x) - max(0, S.x - field.x1)), bz = dz * pull + 3 * (max(0, field.z0 - S.z) - max(0, S.z - field.z1)), roof = clamp((9 - S.y) / 2), rise_ = S.age < QUILL.up ? S.lift * (1 - S.age / QUILL.up) ** 2 * roof : 0, float = S.age < QUILL.hang[1] ? QUILL.hang[0] * min(1, S.lift / 5) * (1 - S.age / QUILL.hang[1]) * clamp((S.y - .3) * 2) * roof : 0; S.age += H; // выше девяти клеток не уносит
    for (const r of ribs) {
      const X = S.x + m[0] * r.x + m[1] * r.y + m[2] * r.z, Y = S.y + m[3] * r.x + m[4] * r.y + m[5] * r.z, Z = S.z + m[6] * r.x + m[7] * r.y + m[8] * r.z, W = air.at(X, Y, Z, gale), low = clamp(1 - Y / .9), wx = W.x * .6 + bx, wy = (W.y < 0 ? W.y * (1 - low) : W.y) + float + rise_ * (1 + .45 * sin(r.x * 1.9 + S.tilt)), wz = W.z * .6 + bz; // у пола воздух вниз не дует, а порыв забирается под перо и несёт его вверх
      const rx = ux - (m[0] * wx + m[3] * wy + m[6] * wz) + S.wy * r.z - S.wz * r.y, ry = uy - (m[1] * wx + m[4] * wy + m[7] * wz) + S.wz * r.x - S.wx * r.z, rz = uz - (m[2] * wx + m[5] * wy + m[8] * wz) + S.wx * r.y - S.wy * r.x;
      const [nx, ny, nz] = r.n, v = hypot(rx, ry, rz), vn = rx * nx + ry * ny + rz * nz, k = K * (v + .35), kn = k / (1 + k * H), kt = k * QUILL.edge / (1 + k * QUILL.edge * H), e = -(kn - kt) * vn, ax = e * nx - kt * rx, ay = e * ny - kt * ry, az = e * nz - kt * rz;
      fx += ax * r.k; fy += ay * r.k; fz += az * r.k; tx += (r.y * az - r.z * ay) * r.k; ty += (r.z * ax - r.x * az) * r.k; tz += (r.x * ay - r.y * ax) * r.k; ends += ay * r.k * r.end; twist += ay * r.k * (r.x > 0 ? 1 : -1) * (r.z > 0 ? 1 : -1); sx += rx * r.k; sy += ry * r.k; sz += rz * r.k;
    }
    const lead = QUILL.swing * K * sy / (1 + .02 * K * hypot(sx, sy, sz)); tx += lead * sz * wide * QUILL.roll; tz -= lead * sx * L * .5; // давит ближе к переднему краю
    if (!S.down) { const k = QUILL.right * min(1, S.y * 1.5); tx += k * (I[0] * m[5] - I[0] * .12 * S.wx); tz -= k * (I[2] * m[3] + I[2] * .12 * S.wz); }
    S.vx += (m[0] * fx + m[1] * fy + m[2] * fz + bx * 1.3) * H; S.vy += (m[3] * fx + m[4] * fy + m[5] * fz - QUILL.g) * H; S.vz += (m[6] * fx + m[7] * fy + m[8] * fz + bz * 1.3) * H; S.wx += tx / I[0] * H; S.wy += ty / I[1] * H; S.wz += tz / I[2] * H; S.ends = ends; S.warp = twist;
  }

  /* ---------- касания ---------- */
  const lean = { x: 0, z: 0 }; // от кого его отталкивает: туда и падать, если повисло
  // Толчок в точке p (в осях пера) по направлению n: want с какой скоростью точка должна уходить, drag чья поверхность: её скорость. deep не даёт провалиться
  function push(p, nx, ny, nz, want, gx, gy, gz, rub, most = 99) {
    const { m } = S, lx = S.wy * p[2] - S.wz * p[1], ly = S.wz * p[0] - S.wx * p[2], lz = S.wx * p[1] - S.wy * p[0], vx = S.vx + m[0] * lx + m[1] * ly + m[2] * lz - gx, vy = S.vy + m[3] * lx + m[4] * ly + m[5] * lz - gy, vz = S.vz + m[6] * lx + m[7] * ly + m[8] * lz - gz, vn = vx * nx + vy * ny + vz * nz; if (vn >= want) return 0;
    const kick = (ax, ay, az, dv, cap) => { const bx = m[0] * ax + m[3] * ay + m[6] * az, by = m[1] * ax + m[4] * ay + m[7] * az, bz = m[2] * ax + m[5] * ay + m[8] * az, cx = p[1] * bz - p[2] * by, cy = p[2] * bx - p[0] * bz, cz = p[0] * by - p[1] * bx, j = clamp(dv / (1 + cx * cx / I[0] + cy * cy / I[1] + cz * cz / I[2]), -cap, cap); S.vx += ax * j; S.vy += ay * j; S.vz += az * j; S.wx += cx / I[0] * j; S.wy += cy / I[1] * j; S.wz += cz / I[2] * j; return j; };
    const j = kick(nx, ny, nz, want - vn, most), sx = vx - nx * vn, sy = vy - ny * vn, sz = vz - nz * vn, s = hypot(sx, sy, sz); if (s > 1e-3) kick(-sx / s, -sy / s, -sz / s, s, rub * j); return j;
  }
  function touch(boxes) {
    const { m } = S; let on = 0, hit = 0; for (const p of feet) {
      const X = S.x + m[0] * p[0] + m[1] * p[1] + m[2] * p[2], Y = S.y + m[3] * p[0] + m[4] * p[1] + m[5] * p[2], Z = S.z + m[6] * p[0] + m[7] * p[1] + m[8] * p[2]; if (Y < .004) { const j = push(p, 0, 1, 0, min(1.2, -Y * 30), 0, 0, 0, QUILL.rub); on++; hit += j; }
      for (const b of boxes) { const dx = X - b.x, dy = Y - b.y, dz = Z - b.z, M = b.m, [w, h, d] = b.w, u = M ? M[0] * dx + M[3] * dy + M[6] * dz : dx, v = M ? M[1] * dx + M[4] * dy + M[7] * dz : dy, t = M ? M[2] * dx + M[5] * dy + M[8] * dz : dz, a = w - abs(u), c = h - abs(v), e = d - abs(t); if (a < 0 || c < 0 || e < 0) continue; const deep = min(a, c, e), g = deep === c ? [0, v < 0 ? -1 : 1, 0] : deep === a ? [u < 0 ? -1 : 1, 0, 0] : [0, 0, t < 0 ? -1 : 1], [nx, ny, nz] = M ? [M[0] * g[0] + M[1] * g[1] + M[2] * g[2], M[3] * g[0] + M[4] * g[1] + M[5] * g[2], M[6] * g[0] + M[7] * g[1] + M[8] * g[2]] : g; push(p, nx, ny, nz, min(2.5, deep * 25), 0, 0, 0, .3); if (ny > .6) on++; else { lean.x += nx; lean.z += nz; } }
    }
    return [on, hit];
  }
  // Шар (часть деда, петля полотенца) против пластинки: ближайшая к нему точка пера
  function brush(b, x, y, z, vx, vy, vz) {
    const { m } = S, dx = x - S.x, dy = y - S.y, dz = z - S.z, bx = m[0] * dx + m[3] * dy + m[6] * dz - QUILL.heavy * L, by = m[1] * dx + m[4] * dy + m[7] * dz, bz = m[2] * dx + m[5] * dy + m[8] * dz; if (abs(bx) > L / 2 + b.r || abs(by) > .6 + b.r || abs(bz) > wide * .6 + b.r) return false;
    const cx = clamp(bx, -L / 2, L / 2), s = bz < 0 ? -1 : 1, cz = s * min(abs(bz), max(.03, vane(cx / L + .5, s, wide))), cy = arch(cx), ex = cx - bx, ey = cy - by, ez = cz - bz, d = hypot(ex, ey, ez); if (d >= b.r) return false; const l = d || 1, nx = d ? ex / l : 0, ny = d ? ey / l : 1, nz = d ? ez / l : 0; push([cx + QUILL.heavy * L, cy, cz], m[0] * nx + m[1] * ny + m[2] * nz, m[3] * nx + m[4] * ny + m[5] * nz, m[6] * nx + m[7] * ny + m[8] * nz, min(1.5, (b.r - d) * 12), vx, vy, vz, .5, 9); lean.x += m[0] * nx + m[1] * ny + m[2] * nz; lean.z += m[6] * nx + m[7] * ny + m[8] * nz; return true;
  }

  /* ---------- раз в кадр ---------- */
  function rise(y = QUILL.top) { Object.assign(S, { x: home.x + (rnd() - .5) * 2, y, z: home.z + (rnd() - .5) * 2, vx: 0, vy: 0, vz: 0, wx: 0, wy: .4, wz: 0, bend: 0, vb: 0, skew: 0, vs: 0, rest: 0, stall: 0, down: false }); const a = rnd() * PI, t = .25; S.q = spin([0, sin(a), 0, cos(a)], t, 0, t, 1); turn(); }
  const edge = (x, v, a, b) => { const out = x < a && v < 0 ? a - x : x > b && v > 0 ? x - b : 0; return out > 3 ? 0 : out > 0 ? exp(-H * 9) : 1; }; // за краем воздух густой, а дальше трёх клеток от края его не выгнать и бегом: там стены, о которых оно не знает
  const wake = () => { if (S.state === 'lie') { S.state = 'fly'; S.rest = 0; } };
  const boxes = [], balls = [], teeth = new Map();
  function around(here, people, limbs, dt) { // кто и что сейчас рядом
    boxes.length = balls.length = 0; const R = L / 2 + .25; for (const b of walls) if (hypot(b.x - S.x, b.y - S.y, b.z - S.z) < b.r + R) boxes.push(b);
    for (const t of level.stuff?.list ?? level.things?.list ?? []) { if (!t.p || t.gone || t.place && t.place !== here || hypot(t.p.x - S.x, t.p.y - S.y, -t.p.z - S.z) > R + t.reach) continue; if (t.shape === 'ball') { balls.push({ x: t.p.x, y: t.p.y, z: -t.p.z, r: t.r ?? t.reach, vx: t.v?.x ?? 0, vy: t.v?.y ?? 0, vz: -(t.v?.z ?? 0) }); continue; } const q = t.q ?? t.rest, w = t.size ?? [t.r * 1.8, t.h, t.r * 1.8]; if (q) boxes.push({ x: t.p.x, y: t.p.y, z: -t.p.z, w: w.map(v => v / 2), m: turn([-q.x, -q.y, q.z, q.w], new Float64Array(9)), r: t.reach }); }
    for (const b of limbs) if (b.r > 0 && hypot(b.x - S.x, b.y - S.y, b.z - S.z) < R + b.r + .3 && !(b.y < .6 && hypot(b.x - b.px, b.y - b.py, b.z - b.pz) < .5 * dt)) balls.push( // стоит на нём и не шевелится: подошва просто лежит сверху, иначе перо зажато между ней и полом и дрожит
      { x: b.x, y: b.y, z: b.z, r: b.r + .02, vx: (b.x - b.px) / dt, vy: (b.y - b.py) / dt, vz: (b.z - b.pz) / dt, man: true });
    for (const { hero: o } of people) { const z = o.tooth, was = teeth.get(o); if (z?.state !== 'fly' && z?.state !== 'back') { if (was) teeth.delete(o); continue; } teeth.set(o, { x: z.x, y: z.y, z: z.z }); if (was && hypot(z.x - S.x, z.y - S.y, -z.z - S.z) < R + 1) balls.push({ x: z.x, y: z.y, z: -z.z, r: .16, vx: (z.x - was.x) / dt, vy: (z.y - was.y) / dt, vz: (was.z - z.z) / dt, man: true }); } // зуб на нитке пролетел и задел
    S.free = max(0, S.free - dt); if (!S.free) for (const l of big?.lines ?? []) for (const t of l.things) for (let i = t.first; i < t.last; i++) { const j = i * 3, x = l.v[j], y = l.v[j + 1], z = l.v[j + 2]; if (hypot(x - S.x, y - S.y, z - S.z) < R + .3) balls.push({ x, y, z, r: .34, vx: 0, vy: 0, vz: 0 }); }
  }
  function step(here, people, limbs, dt, reset = false) {
    time += dt; const near = min(...people.map(({ hero: o }) => hypot(o.x - S.x, -o.z - S.z))), close = min(...people.map(({ hero: o }) => hypot(o.x - home.x, -o.z - home.z))); me.live = place === here && min(near, close) < QUILL.near && S.state !== 'wait'; if (place !== here) return;
    if (reset) { rise(5); S.state = 'fly'; } if (S.state === 'wait') { if (close > 15) return; rise(); S.state = 'fly'; me.live = true; } // подошли: оно уже летит к ним сверху
    if (min(near, close) > 32) { if ((seen += dt) > 12) { S.state = 'wait'; seen = 0; } return; } seen = 0; if (!me.live) return;
    const gale = air.near(S.x, S.y, S.z, L / 2 + .3); around(here, people, limbs, dt);
    const { m } = S; let gust = 0; if (gale.length) for (const k of [2, 6, 10]) { const r = ribs[k], W = air.at(S.x + m[0] * r.x, S.y + .12 + m[3] * r.x, S.z + m[6] * r.x, gale); gust = max(gust, hypot(W.x, W.y * 1.6, W.z)); }
    if (gust > 2.2 && S.y < 1.6) { const v = min(13, gust * QUILL.loft), now = S.age < QUILL.up ? S.lift * (1 - S.age / QUILL.up) ** 2 : 0; if (v > now * 1.3 && v > 1.4) { S.lift = v; S.age = 0; S.tilt = rnd() * 6.283; } }
    if (S.state === 'lie') { // спит: ни одного лишнего движения, пока воздух не дёрнется или его не заденут
      const hop = air.quakes.length ? air.tremor(S.x, S.z) : 0, away = hypot(S.x - home.x, S.z - home.z);
      if (gust > 2.2 || hop > 25 || balls.some(b => b.man && hypot(b.vx, b.vy, b.vz) > .4 || !b.man && hypot(b.vx, b.vy, b.vz) > .5)) { wake(); if (hop > 25) S.vy += hop * .02; } else { if (away > 6.5 && near > 6 && (hush += dt) > 4) { hush = 0; air.ball(S.x, .3, S.z, (home.x - S.x) / away * 4, 8, (home.z - S.z) / away * 4, 2, .7); } return; }
    }
    const n = min(14, floor((left += dt) / H)); left = min(left - n * H, H); let was = S.vy; lean.x = lean.z = 0; for (let i = 1; i <= n; i++) {
      turn(); blow(gale); const at = i / n - 1; for (const b of balls) brush(b, b.x + b.vx * dt * at, b.y + b.vy * dt * at, b.z + b.vz * dt * at, b.vx, b.vy, b.vz); const before = S.m[1] * S.vx + S.m[4] * S.vy + S.m[7] * S.vz; let on = 0; for (let k = 0; k < 3; k++) on = max(on, touch(boxes)[0]); const jolt = S.m[1] * S.vx + S.m[4] * S.vy + S.m[7] * S.vz - before; S.down = on > 0;
      const v = hypot(S.vx, S.vy, S.vz), w = hypot(S.wx, S.wy, S.wz), a = v > HIT ? HIT / v : 1, c = (w > 13 ? 13 / w : 1) * (on ? exp(-H * 2.6) : 1); S.vx *= a * edge(S.x, S.vx, field.x0, field.x1); S.vy *= a; S.vz *= a * edge(S.z, S.vz, field.z0, field.z1); S.wx *= c; S.wy *= c; S.wz *= c; S.x += S.vx * H; S.y += S.vy * H; S.z += S.vz * H; S.q = spin(S.q, S.wx, S.wy, S.wz, H);
      // Гнётся: концы отстают от середины
      S.vb += (clamp(S.ends, -160, 160) * .9 - jolt * 26 - S.bend * 900) * H; S.vb *= exp(-H * 9); S.bend = clamp(S.bend + S.vb * H, -.24, .24); S.vs += (clamp(S.warp, -160, 160) * 1.3 - S.skew * 900) * H; S.vs *= exp(-H * 9); S.skew = clamp(S.skew + S.vs * H, -.3, .3);
      S.rest = on && v < .09 && w < .16 && abs(S.vb) < .1 ? S.rest + H : 0;
    }
    if (S.vy > 2.4 && was <= 2.4 && S.y < 2.5) news.push({ look: 'pero', power: clamp(S.vy, 1, 9), x: S.x, y: S.y, z: -S.z }); if (!(abs(S.x) < 500 && abs(S.y) < 500 && abs(S.z) < 500)) { rise(5); S.state = 'fly'; }
    S.held = lean.x || lean.z ? .25 : max(0, S.held - dt); if ((S.stall = S.held && !S.down && hypot(S.vx, S.vy, S.vz) < .8 ? S.stall + dt : max(0, S.stall - dt * 3)) > .5) { let { x, z } = lean, l = hypot(x, z); if (l < .1) { x = home.x - S.x; z = home.z - S.z; l = hypot(x, z) || 1; } S.stall = 0; S.free = 1; S.lift = 4; S.age = 0; S.tilt = rnd() * 6.283; S.vx += x / l * 2.2; S.vy += 1.4; S.vz += z / l * 2.2; me.saved++; } // повисло на полотенце, на верёвке или на голове: сквозняк его снимает, и секунду полотенце его не держит: кончик мог зайти между петлями
    if (S.rest > .35) { S.state = 'lie'; S.vx = S.vy = S.vz = S.wx = S.wy = S.wz = S.vb = S.vs = 0; }
  }
  // Где оно на картинке прямо сейчас: шаг у физики постоянный, а кадры нет
  function seenAt(out) { const fly = S.state === 'fly' ? left : 0; out.x = S.x + S.vx * fly; out.y = S.y + S.vy * fly; out.z = S.z + S.vz * fly; out.q = fly ? spin(S.q, S.wx, S.wy, S.wz, fly) : S.q; out.bend = S.bend + S.vb * fly; out.skew = S.skew + S.vs * fly; return out; }
  turn(); const me = { S, L, wide, set: QUILL, feet, home, place, field, shift: QUILL.heavy * L, live: false, saved: 0, step, rise, seenAt, get left() { return left; } }; return me;
}

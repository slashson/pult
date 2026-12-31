// Мыльный угол под размер дедов: лужица с пеной, скользкий кусок мыла, кольцо с плёнкой и пузыри ростом с деда.
// Запись в soft: { kind: 'soap', at: [x, z], blobs: [[dx, dz, r], …], heaps: [[dx, dz, r, high], …], ring: { at: [dx, dz], y, r, turn } }. Само мыло обычная вещь из list с look: 'mylo'. Оно скользит: с разбега, от удара вниз и от чиха назад на нём можно прокатиться, наклон поворачивает.
// Чихнул в кольцо: летит стая. Ударил вниз в лужицу: фонтан. Подошёл тихо: пузырь отодвинется, налетел бегом или зацепил зубом: лопнет. Двое встретились: слиплись, повисели и слились в один.
// Дедов пузыри не толкают и не держат. Экрана здесь нет, рисует zhivoe-mylo-vid.js. Оси картинки: z НАРУЖУ.

const { min, max, abs, sqrt, cbrt, hypot, sin, cos, exp, PI, floor, round } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = k => k * k * (3 - 2 * k);
export const SOAP = {
  step: 1 / 240, near: 28, most: 36,
  warm: 1.15, cold: .40, cool: 2.3, // надутый дедом тёплый и всплывает, потом остывает и опускается: скорости и за сколько секунд остывает
  lag: [.10, .36],                  // за сколько секунд ветер уносит его с собой: маленький и большой
  tight: 13, damp: .07,             // как туго натянут и как скоро перестаёт дрожать
  poke: 3.4,                        // задел медленнее: отодвинулся, быстрее: лопнул
  gale: 23,                         // такой порыв рвёт плёнку
  dry: 1.3,                         // сколько секунд терпит сухое: пол, доску, ткань
  life: [9, 19],
  stick: [1, 2.4],                  // слиплись и через столько секунд слились
  big: .86,                         // больше не бывает
  film: 1.5,                        // порвали плёнку на кольце: через столько секунд затянется
  slick: [.05, .16], wet: 9,        // трение мокрого и сухого мыла. Из лужицы оно выезжает мокрым и за столько клеток высыхает
  slide: .9, squirt: 7.5, sneeze: 6.5, // запрыгнул с разбега: какая часть скорости достаётся мылу. Ударил на нём вниз: выстрелило вперёд. Чихнул с него: едет в обратную сторону
  slip: .7, hold: 3, steer: 1.5,    // едет быстрее hold: ноги скользят на месте, с мыла не сойти, только спрыгнуть, а палец его поворачивает (радиан в секунду). Замедлилось: сначала семенит со скоростью slip
  back: 7,                          // укатилось и лежит без дела столько секунд: вернулось к лужице
};
const H = SOAP.step, HAIR = 1e-4;

// Насколько выгнуть плёнку на кольце, чтобы под ней уместился пузырь радиусом r
export function cap(ring, r) { const V = 8 * r ** 3; let h = r; for (let i = 0; i < 12; i++) h -= (h * (3 * ring * ring + h * h) - V) / (3 * ring * ring + 3 * h * h); return h; }

// Поворот вещи из осей игры в оси картинки, девять чисел
const turned = q => { const x = -q.x, y = -q.y, z = q.z, w = q.w; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; };

export function makeSoap(level, { air, news, placeOf, wet, big, gazeta }) {
  const spec = (level.soft ?? []).find(s => s.kind === 'soap'); if (!spec) return null;
  const mid = { x: spec.at[0], z: -spec.at[1] }, place = placeOf(level, { x: spec.at[0] }), list = [], flecks = [], told = {}, blown = new WeakSet(), paws = new Map(), teeth = new Map(), things = () => level.stuff?.list ?? level.things?.list ?? []; let dice = 4177; const rnd = () => (dice = dice * 16807 % 2147483647) / 2147483647;
  const B = spec.blobs.map(([x, z, r]) => [mid.x + x, mid.z - z, r]), reach = max(...B.map(([x, z, r]) => hypot(x - mid.x, z - mid.z) + r)); let left = H / 2, time = 0, idle = 2, fizz = 1;
  // Сколько тут мыльной воды: меньше нуля сухо, 1 самая середина. Круги слиты, берег неровный
  const deep = (x, z) => { let dry = 1; for (const [bx, bz, r] of B) dry *= 1 - clamp(1 - ((x - bx) ** 2 + (z - bz) ** 2) / (r * r)); return min(1, (1 - dry - .17 + .05 * sin(x * 4.9 + z * 2.3) * sin(z * 4.3 - x * 1.7)) / .5); };
  const say = (look, power, x, y, z, rest = .05) => { if ((told[look] ?? -9) > time - rest) return; told[look] = time; news.push({ look, power, x, y, z: -z }); };
  const walls = level.solids.filter(s => s.y1 > .06 && s.x1 > mid.x - 24 && s.x0 < mid.x + 34 && -s.z0 > mid.z - 38 && -s.z1 < mid.z + 20 && max(s.x1 - s.x0, s.z1 - s.z0) < 60).map(s => s.q ? { x: s.p.x, y: s.p.y, z: -s.p.z, w: [...s.e], m: turned(s.q), r: hypot(...s.e), vx: 0, vy: 0, vz: 0 } : ({ x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2, z: -(s.z0 + s.z1) / 2, w: [(s.x1 - s.x0) / 2, (s.y1 - s.y0) / 2, (s.z1 - s.z0) / 2], m: null, r: hypot(s.x1 - s.x0, s.y1 - s.y0, s.z1 - s.z0) / 2, vx: 0, vy: 0, vz: 0 }));

  /* ---------- пена ---------- */
  // Горка из пузырьков: крупные внутри, мелкие сверху. Наступили: лопаются, а потом нарастают снова
  const foam = []; for (const [dx, dz, R, high] of spec.heaps) {
    const first = foam.length, X = mid.x + dx, Z = mid.z - dz; for (const [tries, r0, r1, lift, gap] of [[60, .20, .30, .25, .95], [420, .10, .20, .72, .70], [520, .045, .10, .98, .78]]) for (let i = 0; i < tries * R; i++) {
      const a = rnd() * 2 * PI, d = sqrt(rnd()) * R, r = mix(r0, r1, rnd() ** 1.6) * mix(1, .6, d / R), h = high * (1 - (d / R) ** 2) ** .8, x = X + cos(a) * d, z = Z + sin(a) * d * .9, y = max(r * .1, h * lift * (.85 + .15 * rnd()) - r * .3); let ok = deep(x, z) > .05; for (let k = first; ok && k < foam.length; k++) { const f = foam[k]; if (hypot(f.x - x, f.y - y, f.z - z) < (f.r + r) * gap) ok = false; } if (ok) foam.push({ x, y, z, r, k: 1, v: 0, on: true, wait: 0, seed: rnd() });
    }
  }
  let stirred = true; const hurt = new Set(); // hurt: кто из пенки сейчас меняется, остальных не трогаем
  function stamp(x, z, r, y = 0, k = 1) { let n = 0; for (const f of foam) { if (!f.on || f.y - f.r > y + .5) continue; const d = hypot(f.x - x, f.z - z); if (d > r + f.r * .5 || k < 1 && rnd() > k) continue; f.on = false; f.wait = 3 + 5 * rnd() + 2 * d / r; hurt.add(f); n++; } return n; }
  function froth(dt) { for (const f of hurt) { if (!f.on && (f.wait -= dt) <= 0) f.on = true; const to = f.on ? 1 : 0; f.v += ((to - f.k) * (f.on ? 60 : 900) - f.v * (f.on ? 9 : 50)) * dt; f.k = clamp(f.k + f.v * dt, 0, 1.25); if (abs(to - f.k) < .004 && abs(f.v) < .02) { f.k = to; f.v = 0; if (f.on) hurt.delete(f); } stirred = true; } }
  function fleck(x, y, z, vx, vy, vz, r) { if (flecks.length > 59) flecks.shift(); flecks.push({ x, y, z, vx, vy, vz, r, k: 1, down: 0 }); }
  function scraps(dt) { for (let i = flecks.length; i--;) { const f = flecks[i], q = exp(-dt * 2.2); if (f.down) { f.down += dt; f.k = max(0, 1 - max(0, f.down - .7) / 1.1); if (!f.k) flecks.splice(i, 1); continue; } f.vy -= 13 * dt; f.vx *= q; f.vy *= q; f.vz *= q; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < f.r * .3) { f.y = f.r * .3; f.down = HAIR; } } }

  /* ---------- пузыри ---------- */
  // e: как он вытянут, шесть чисел симметричной таблицы (xx yy zz xy xz yz), w: как быстро она меняется. dome: сел на мокрое и стал куполом, 0…1. push: ветер, с которым родился
  function blow(x, y, z, r, vx = 0, vy = 0, vz = 0, more = {}) {
    if (list.length >= SOAP.most) { let old = null; for (const b of list) if (!b.pop && !b.mate && (!old || b.age / b.life > old.age / old.life)) old = b; if (old) burst(old, 0, 1, 0, .4); if (list.length >= SOAP.most + 6) return null; }
    const seed = rnd(), b = { x, y, z, vx, vy, vz, r, e: [0, 0, 0, 0, 0, 0], w: [0, 0, 0, 0, 0, 0], age: 0, life: mix(...SOAP.life, rnd()), seed, dome: 0, set: false, grow: 1, heat: .7 + .6 * rnd(), free: .5, dry: 0, pop: null, mate: null, glued: 0, until: 0, drip: r > .25 ? .5 + rnd() : 9, push: null, W: [0, 0, 0], men: [], hard: [], ...more }; list.push(b); return b;
  }
  const kick = (b, x, y, z, k) => { const l = hypot(x, y, z) || 1, w = b.w; x /= l; y /= l; z /= l; w[0] += k * (x * x - 1 / 3); w[1] += k * (y * y - 1 / 3); w[2] += k * (z * z - 1 / 3); w[3] += k * x * y; w[4] += k * x * z; w[5] += k * y * z; }; // k > 0 вытянуть вдоль, k < 0 сплющить
  const lean = (b, x, y, z, k) => { const l = hypot(x, y, z) || 1, e = b.e; x /= l; y /= l; z /= l; e[0] += k * (x * x - 1 / 3); e[1] += k * (y * y - 1 / 3); e[2] += k * (z * z - 1 / 3); e[3] += k * x * y; e[4] += k * x * z; e[5] += k * y * z; };
  const wide = (b, x, y, z) => { const e = b.e; return b.r * (b.grow ?? 1) * (1 + .26 * soft(b.dome)) * (1 + e[0] * x * x + e[1] * y * y + e[2] * z * z + 2 * (e[3] * x * y + e[4] * x * z + e[5] * y * z)); }, om = b => min(36, SOAP.tight / (b.r * sqrt(b.r))), high = b => b.y * (1 - soft(b.dome));
  // Лопнул: плёнка сбегает от дырки, а дырка там, куда показывает (x, y, z) от середины
  function burst(b, x, y, z, loud = 1) {
    if (b.pop) return; const l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l; b.pop = { x, y, z, t: 0, full: .07 + .11 * b.r }; const m = b.mate; if (m) { m.mate = b.mate = null; m.free = .6; kick(m, b.x - m.x, b.y - m.y, b.z - m.z, 7); }
    const Y = high(b), r = b.r * b.grow, n = round(4 + 20 * r); for (let i = 0; i < n; i++) { const a = rnd() * 2 * PI, c = rnd() * 2 - 1, s = sqrt(1 - c * c); let dx = s * cos(a), dy = c, dz = s * sin(a); if (b.dome && dy < 0) dy = -dy; const q = dx * x + dy * y + dz * z, go = 1.2 + 2.2 * rnd(); wet?.drop(b.x + dx * r, max(.02, Y + dy * r), b.z + dz * r, b.vx * .5 + (dx * q - x) * go + dx * .5, b.vy * .5 + (dy * q - y) * go + dy * .5 + .6, b.vz * .5 + (dz * q - z) * go + dz * .5, .009 + .013 * rnd() + .012 * r); }
    if (r > .3) air.ball(b.x, Y, b.z, 0, .8, 0, r * 2, .3); say('puzyr', clamp(1 + 9 * r * loud, 1, 9), b.x, Y, b.z, .02); me.popped++;
  }
  // Упёрся: n куда его выталкивает, gap насколько вошёл, g скорость того, во что упёрся
  function bounce(b, nx, ny, nz, gap, gx, gy, gz, rest, hard) {
    const vn = (b.vx - gx) * nx + (b.vy - gy) * ny + (b.vz - gz) * nz; if (-vn > hard) { burst(b, -nx, -ny, -nz); return true; }
    const go = gap * .3; b.x += nx * go; b.z += nz * go; if (!b.dome) b.y += ny * go; if (vn < 0) { const k = -vn * (1 + rest); b.vx += nx * k; b.vz += nz * k; if (!b.dome) b.vy += ny * k; kick(b, nx, ny, nz, vn * 2.1 / b.r); } lean(b, nx, ny, nz, -min(.02, gap / b.r * .06)); return false;
  }
  // Ящик, доска, мыло: ближайшая к пузырю точка
  function crate(b, t) {
    const y = high(b), dx = b.x - t.x, dy = y - t.y, dz = b.z - t.z, R = b.r * 1.3; if (dx * dx + dy * dy + dz * dz > (R + t.r) ** 2) return; if (!t.w) { const l = hypot(dx, dy, dz) || 1, g = t.r + wide(b, dx / l, dy / l, dz / l) - l; if (g > 0) touch(b, dx / l, dy / l, dz / l, g, t); return; }
    const { m, w } = t, u = m ? [m[0] * dx + m[3] * dy + m[6] * dz, m[1] * dx + m[4] * dy + m[7] * dz, m[2] * dx + m[5] * dy + m[8] * dz] : [dx, dy, dz], c = u.map((v, i) => clamp(v, -w[i], w[i])), q = u.map((v, i) => v - c[i]); let l = hypot(q[0], q[1], q[2]), back = 1;
    if (l < HAIR) { const d = w.map((v, i) => v - abs(u[i])), i = d.indexOf(min(...d)); q[0] = q[1] = q[2] = 0; q[i] = u[i] < 0 ? -1 : 1; l = 1; back = 0; } const n = [q[0] / l, q[1] / l, q[2] / l], [nx, ny, nz] = m ? [m[0] * n[0] + m[1] * n[1] + m[2] * n[2], m[3] * n[0] + m[4] * n[1] + m[5] * n[2], m[6] * n[0] + m[7] * n[1] + m[8] * n[2]] : n, g = wide(b, nx, ny, nz) - l * back; if (g > 0) touch(b, nx, ny, nz, g, t);
  }
  const touch = (b, nx, ny, nz, g, t) => { if (bounce(b, nx, ny, nz, min(g, .3), t.vx, t.vy, t.vz, .25, t.hard ?? 3.6)) return; if (!t.kind) b.dry += H; };

  function one(b, at) {
    b.age += H; b.free -= H; if (b.pop) { b.pop.t += H; b.x += b.vx * H * .5; b.z += b.vz * H * .5; return; } if (b.grow < 1) b.grow = min(1, b.grow + H * (b.pace ?? 1.4)); const { W } = b, big_ = clamp(b.r / .7);
    if (b.dome) { // сидит на мокром
      b.dome = clamp(b.dome + (b.set ? H / .17 : -H / .15)); const q = exp(-H * 3.2); b.vx = (b.vx + W[0] * .5 * H) * q; b.vz = (b.vz + W[2] * .5 * H) * q; b.y = b.r; b.vy = 0; if (!b.set && b.dome <= 0) { b.dome = 0; b.vy = .5; b.free = .4; } if (deep(b.x, b.z) < .02 && b.set) b.dry += H * 2;
    } else {
      const c = exp(-b.age / SOAP.cool), tau = mix(...SOAP.lag, big_), k = 1 - exp(-H / tau), p = b.push; let x = W[0], y = W[1] * .8 + (SOAP.warm * c * b.heat - SOAP.cold * (1 - c)), z = W[2]; if (p) { const g = exp(-(p.t += H) / p.life); x += p.x * g; y += p.y * g; z += p.z * g; if (g < .02) b.push = null; }
      b.vx += (x - b.vx) * k; b.vy += (y - b.vy) * k; b.vz += (z - b.vz) * k; b.x += b.vx * H; b.y += b.vy * H; b.z += b.vz * H;
      const low = b.y - wide(b, 0, -1, 0); if (low < 0) { const water = deep(b.x, b.z) > .06 || wet?.pools.some(p => p !== pool && p.live && p.at(b.x, b.z) > .1); if (water && b.vy > -3.6) { b.set = true; b.dome = HAIR; kick(b, 0, 1, 0, b.vy * 2 / b.r); say('sel', 1 + 5 * b.r, b.x, 0, b.z); } else if (!bounce(b, 0, 1, 0, -low, 0, 0, 0, .55, 5)) b.dry += H; }
    }
    // Форма: упругая плёнка. Ветер её плющит, толчок раскачивает, и она долго и всё тише дрожит
    const rx = W[0] - b.vx, ry = b.dome ? 0 : W[1] - b.vy, rz = W[2] - b.vz, s = rx * rx + ry * ry + rz * rz, a = s > .05 ? -min(.20, s * .0045 * (.4 + b.r)) / s : 0, o = om(b), kk = o * o * H, c = exp(-2 * SOAP.damp * o * H), { e, w } = b, t = s / 3;
    w[0] = (w[0] - (e[0] - a * (rx * rx - t)) * kk) * c; w[1] = (w[1] - (e[1] - a * (ry * ry - t)) * kk) * c; w[2] = (w[2] - (e[2] - a * (rz * rz - t)) * kk) * c; w[3] = (w[3] - (e[3] - a * rx * ry) * kk) * c; w[4] = (w[4] - (e[4] - a * rx * rz) * kk) * c; w[5] = (w[5] - (e[5] - a * ry * rz) * kk) * c; for (let i = 0; i < 6; i++) e[i] = clamp(e[i] + w[i] * H, -.34, .34);
    for (const q of b.men) { const x = mix(q.px, q.x, at), y = mix(q.py, q.y, at), z = mix(q.pz, q.z, at), Y = high(b), dx = b.x - x, dy = Y - y, dz = b.z - z, l = hypot(dx, dy, dz) || HAIR, g = q.r + wide(b, dx / l, dy / l, dz / l) - l; if (g > 0 && bounce(b, dx / l, dy / l, dz / l, min(g, .3), q.vx, q.vy, q.vz, .15, SOAP.poke)) return; }
    for (const t of b.hard) { crate(b, t); if (b.pop) return; }
    if (b.age > b.life || b.dry > SOAP.dry * (.5 + b.seed)) burst(b, .3 * sin(b.seed * 40), 1, .3 * cos(b.seed * 40), .7);
  }

  // Двое встретились. Свободные слипаются (стенка между ними плоская), а потом стенка рвётся, и пузырь один. Третьего они мягко отодвигают
  function join(A, C) {
    if (C.r > A.r) [A, C] = [C, A]; const Va = A.r ** 3, Vc = C.r ** 3, k = Vc / (Va + Vc), dx = C.x - A.x, dy = high(C) - high(A), dz = C.z - A.z, d = hypot(dx, dy, dz) || HAIR, r = min(SOAP.big, cbrt(Va + Vc)), long = clamp((d + A.r + C.r) / 2 / r - 1, 0, .3) * 1.5; A.x += dx * k; A.z += dz * k; if (!A.dome) A.y += dy * k; for (const c of ['vx', 'vy', 'vz']) A[c] = mix(A[c], C[c], k); A.r = r; for (let i = 0; i < 6; i++) { A.e[i] = mix(A.e[i], C.e[i], k); A.w[i] = mix(A.w[i], C.w[i], k); } lean(A, dx, dy, dz, long); A.age = mix(A.age, C.age, k); A.life = max(A.life, A.age + 2.5); A.mate = null; A.free = .5; A.dry = 0; list.splice(list.indexOf(C), 1); me.merged++; say('slilis', 1 + 8 * r, A.x, high(A), A.z);
  }
  function meet() {
    for (let i = 0; i < list.length; i++) { const A = list[i]; if (A.pop) continue; for (let j = i + 1; j < list.length; j++) {
      const C = list[j]; if (C.pop) continue; const dx = C.x - A.x, dz = C.z - A.z, s = (A.r + C.r) * 1.3; if (abs(dx) > s || abs(dz) > s) continue; const dy = high(C) - high(A), d = hypot(dx, dy, dz) || HAIR, nx = dx / d, ny = dy / d, nz = dz / d, gap = wide(A, nx, ny, nz) + wide(C, nx, ny, nz) - d; if (gap <= 0) continue;
      if (A.dome && C.dome) { if (A.grow >= 1 && C.grow >= 1 && gap > .02) { join(A, C); return; } continue; }
      const vn = (C.vx - A.vx) * nx + (C.vy - A.vy) * ny + (C.vz - A.vz) * nz, m = A.r * A.r, n = C.r * C.r, kA = n / (m + n), kC = m / (m + n);
      if (A.mate === C) { // висят вдвоём: каждый тянет другого, пока стенка между ними не встанет, где положено
        const to = sqrt(m + n - A.r * C.r), f = clamp((d - to) * 46 + vn * 9, -60, 60) * H; A.vx += nx * f * kA; A.vy += ny * f * kA; A.vz += nz * f * kA; C.vx -= nx * f * kC; C.vy -= ny * f * kC; C.vz -= nz * f * kC; if ((A.glued += H) > A.until) { if (cbrt(A.r ** 3 + C.r ** 3) > SOAP.big * 1.12) { A.mate = C.mate = null; A.free = C.free = 3; burst(C, -nx, -ny, -nz); } else { join(A, C); return; } } continue;
      }
      if (!A.mate && !C.mate && !A.dome && !C.dome && A.free < 0 && C.free < 0 && vn > -5) { A.mate = C; C.mate = A; A.glued = C.glued = 0; A.until = C.until = mix(...SOAP.stick, rnd()); kick(A, nx, ny, nz, 2.4); kick(C, nx, ny, nz, 2.4); say('sliplis', 1 + 5 * min(A.r, C.r), A.x + dx / 2, high(A), A.z + dz / 2); continue; }
      const push = min(gap, .2) * 40 * H, k = vn < 0 ? -vn * .9 : 0; A.vx -= nx * (push + k) * kA; A.vy -= ny * (push + k) * kA; A.vz -= nz * (push + k) * kA; C.vx += nx * (push + k) * kC; C.vy += ny * (push + k) * kC; C.vz += nz * (push + k) * kC; if (vn < -.4) { kick(A, nx, ny, nz, vn * .8 / A.r); kick(C, nx, ny, nz, vn * .8 / C.r); }
    } }
  }

  /* ---------- кольцо ---------- */
  // bulge: насколько плёнка выгнута вдоль n, клеток. hole: дырка, от которой она сбегает к краю. fill: затягивается снизу, 0…1. breath: дуют, и пузыри выходят один за другим
  const R = spec.ring && (() => { const { at: [dx, dz], y, r, turn = 0 } = spec.ring; return { x: mid.x + dx, y, z: mid.z - dz, r, nx: sin(turn), nz: -cos(turn), bulge: 0, v: 0, fill: 1, gone: 0, hole: null, breath: null, wind: 0, calm: 0 }; })();
  const flat = (x, y, z) => (x - R.x) * R.nx + (z - R.z) * R.nz, off = (x, y, z) => hypot((x - R.x) * R.nz - (z - R.z) * R.nx, y - R.y); // вдоль n и поперёк
  function rip(x, y, z) { if (R.hole || R.gone || R.fill < 1) return; R.hole = { x: (x - R.x) * -R.nz + (z - R.z) * R.nx, y: y - R.y, t: 0 }; R.breath = null; for (let i = 0; i < 16; i++) { const a = rnd() * 2 * PI, q = R.r * (.5 + .5 * rnd()), s = cos(a) * q; wet?.drop(R.x - R.nz * s, R.y + sin(a) * q, R.z + R.nx * s, R.nx * R.v * .1 + (rnd() - .5) * 2, sin(a) + rnd() * 1.4, R.nz * R.v * .1 + (rnd() - .5) * 2, .010 + .016 * rnd()); } say('puzyr', 5, R.x, R.y, R.z); }
  function ringAt() { let s = 0; for (const [a, b] of [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]]) { const W = air.at(R.x - R.nz * a * R.r, R.y + b * R.r, R.z + R.nx * a * R.r); s += (W.x * R.nx + W.z * R.nz) / 5; } return s; }
  function hoop(dt, balls, boxes) { // раз в кадр
    const W = R.wind = ringAt(), full = !R.hole && !R.gone && R.fill >= 1; if (R.hole && (R.hole.t += dt) > .16) { R.hole = null; R.gone = SOAP.film; R.bulge = R.v = 0; } else if (R.gone && (R.gone = max(0, R.gone - dt)) === 0) { R.fill = 0; say('plenka', 3, R.x, .1, R.z); } else if (R.fill < 1) R.fill = min(1, R.fill + dt / .6); R.calm = abs(W) < 4 ? R.calm + dt : 0; if (!full) return;
    for (const b of balls) { if (!b.r || hypot(b.x - R.x, b.y - R.y, b.z - R.z) > R.r + b.r + 1.5) continue; const s0 = flat(b.px, b.py, b.pz), s1 = flat(b.x, b.y, b.z); if ((s0 * s1 < 0 || abs(s1) < b.r * .55) && off(b.x, b.y, b.z) < R.r + b.r * .4) { rip(b.x, b.y, b.z); return; } }
    for (const t of boxes) if (t.w && !t.kind && hypot(t.x - R.x, t.y - R.y, t.z - R.z) < t.r + R.r) for (const [a, b] of [[0, 0], [.7, 0], [-.7, 0], [0, .7], [0, -.7], [.4, -.5], [-.4, -.5]]) { const x = R.x - R.nz * a * R.r, y = R.y + b * R.r, z = R.z + R.nx * a * R.r, d = [x - t.x, y - t.y, z - t.z], m = t.m ?? [1, 0, 0, 0, 1, 0, 0, 0, 1]; if ([0, 1, 2].every(i => abs(m[i] * d[0] + m[i + 3] * d[1] + m[i + 6] * d[2]) < t.w[i])) { rip(x, y, z); return; } }
    if (!R.breath && abs(W) > 5.5 && R.calm === 0 && !R.tired) { const p = clamp((abs(W) - 3) / 15); R.breath = { way: W < 0 ? -1 : 1, p, n: round(2 + 7 * p), t: 0, first: true, from: R.bulge, full: mix(.30, .17, p) }; R.tired = true; } if (R.calm > .12 && !R.breath) R.tired = false;
  }
  function pinch(r, side = 0, up = 0, along = 0) { const { way, p } = R.breath, q = R.breath.first ? 0 : 1, a = rnd() * 2 * PI, s = q * (.10 + .24 * rnd()), nx = R.nx * way, nz = R.nz * way, go = mix(3.2, 7.4, p) * (.72 + .5 * rnd()) * mix(1, .72, clamp(r / .7)), b = blow(R.x - R.nz * side + nx * along, max(r + .04, R.y + up), R.z + R.nx * side + nz * along, r, nx * go * .8, .2, nz * go * .8, { free: .7 }); if (!b) return; b.push = { x: nx * go - R.nz * cos(a) * s * go, y: .3 + sin(a) * s * go, z: nz * go + R.nx * cos(a) * s * go, t: 0, life: .55 }; lean(b, nx, 0, nz, .24); say('vyduv', 1 + 9 * r, b.x, b.y, b.z, .03); }
  function film() { // один шаг плёнки
    if (R.hole || R.gone || R.fill < 1) return; const q = R.breath; if (q) {
      q.t += H; const k = q.t / q.full; if (q.first) { const r = R.r * mix(.80, 1.12, q.p), top = cap(R.r, r); R.bulge = mix(q.from, q.way * top, soft(clamp(k))); R.v = 0; if (k >= 1) { const c = top - (R.r * R.r + top * top) / (2 * top); pinch(r, 0, 0, max(c, r * .5)); q.first = false; q.n--; q.t = 0; q.full = .07; R.v = -q.way * 6; R.bulge = q.way * R.r * .5; } }
      else { R.v += ((q.way * R.r * .5 * (1 + .5 * sin(q.t * 90)) - R.bulge) * 900 - R.v * 14) * H; R.bulge += R.v * H; if (k >= 1) { const a = rnd() * 2 * PI, d = R.r * .5 * sqrt(rnd()), r = R.r * mix(.22, .74, rnd() ** 1.7); pinch(r, cos(a) * d, sin(a) * d, abs(R.bulge) * .5 + r * .6); q.n--; q.t = 0; q.full = .05 + .07 * rnd(); R.v -= q.way * 5; if (q.n <= 0) R.breath = null; } } return;
    }
    const to = clamp(R.wind * .045, -.55, .55) * R.r; R.v += ((to - R.bulge) * 520 - R.v * 3.4) * H; R.bulge = clamp(R.bulge + R.v * H, -R.r, R.r);
  }

  /* ---------- лужица ---------- */
  // Для всего мокрого (zhivoe-voda.js) это такая же лужа: в ней мочат ноги, от удара вниз над ней встаёт корона, а пол под ней не трескается
  const rings = Array.from({ length: 4 }, () => ({ x: 0, z: 0, t: 9, p: 0 })); let turn = 0; function circle(x, z, p) { Object.assign(rings[turn = (turn + 1) % 4], { x, z, t: 0, p }); } // круги по мыльной воде
  function boom(x, z, p) { circle(x, z, p);
    const n = round(2 + 13 * p); for (let i = 0; i < n; i++) { const a = rnd() * 2 * PI, d = (.25 + .8 * rnd()) * (.4 + .6 * p), r = i < 3 * p ? mix(.34, .56, rnd()) : mix(.07, .30, rnd() ** 1.8), up = mix(2.6, 6.2, rnd()) * (.45 + .55 * p), out = mix(.4, 2.4, rnd()) * p, b = blow(x + cos(a) * d, r + .06, z + sin(a) * d, r, cos(a) * out, up * .7, sin(a) * out, { free: .8, heat: .5 + .4 * rnd() }); if (!b) break; b.push = { x: cos(a) * out, y: up, z: sin(a) * out, t: 0, life: .34 }; lean(b, cos(a) * .3, 1, sin(a) * .3, .25); }
    const hit = stamp(x, z, .5 + 1.1 * p, 0); for (let i = 0; i < min(34, 6 + hit * .5) * p; i++) { const a = rnd() * 2 * PI, v = 1 + 3.4 * rnd(); fleck(x + cos(a) * .4, .15, z + sin(a) * .4, cos(a) * v, 2.4 + 5 * rnd() * p, sin(a) * v, .028 + .055 * rnd() ** 2); } if (hit > 6) say('pena', clamp(2 + 7 * p, 1, 9), x, 0, z);
  }
  const pool = { place, mid: { x: mid.x, z: mid.z, reach }, soapy: true, get live() { return me.live; }, at: deep, dent: (x, z, r, a, power = 0) => { if (abs(power) > .25) circle(x, z, clamp(abs(power) * .35, .1, .6)); }, boom };
  function wade(people, balls, dt) { // ноги в пене: топчут её, и из-под подошв всплывает мелочь
    for (const b of balls) if (b.r && b.y - b.r < .55 && hypot(b.x - mid.x, b.z - mid.z) < reach + .6 && hypot(b.x - b.px, b.z - b.pz) > .25 * dt) stamp(b.x, b.z, b.r * .75, b.y - b.r);
    for (const { hero: o } of people) { const m = paws.get(o) ?? { x: o.x, z: o.z, way: 0 }, v = hypot(o.x - m.x, o.z - m.z) / dt; m.x = o.x; m.z = o.z; paws.set(o, m); if (o.dead || !o.ground || o.y > .3 || v > 40 || v < 1.6 || deep(o.x, -o.z) < .1) continue; if ((m.way += v * dt) < .62) continue; m.way = 0; const r = mix(.05, .15, rnd() ** 1.6), a = rnd() * 2 * PI; blow(o.x + cos(a) * .3, r + .05, -o.z + sin(a) * .3, r, cos(a) * .5, 1.4 + rnd(), sin(a) * .5, { free: .4, life: 3 + 5 * rnd() }); if (rnd() < .5) fleck(o.x + cos(a) * .2, .1, -o.z + sin(a) * .2, cos(a) * 1.4, 1.6 + 1.6 * rnd(), sin(a) * 1.4, .03 + .04 * rnd()); }
  }
  // Сама по себе лужица живёт потихоньку: вздулся купол, посидел, оторвался и поплыл. А в пене изредка лопается пузырёк
  function doze(dt, close) {
    if ((fizz -= dt) < 0) { fizz = .5 + 1.4 * rnd(); const f = foam[floor(rnd() * foam.length)]; if (f?.on) { f.on = false; f.wait = 1 + 2 * rnd(); hurt.add(f); } } if (close > 24 || (idle -= dt) > 0) return; idle = mix(2.2, 6, rnd()); let few = 0; for (const b of list) if (!b.pop) few++; if (few > 5) return;
    for (let i = 0; i < 12; i++) { const [x0, z0, r0] = B[floor(rnd() * B.length)], a = rnd() * 2 * PI, d = r0 * .8 * sqrt(rnd()), x = x0 + cos(a) * d, z = z0 + sin(a) * d; if (deep(x, z) < .3 || R && hypot(x - R.x, z - R.z) < R.r + .2 || foam.some(f => f.on && hypot(f.x - x, f.z - z) < f.r + .08) || list.some(b => hypot(b.x - x, b.z - z) < b.r * 1.3 + .35)) continue; const b = blow(x, 0, z, mix(.12, .36, rnd() ** 1.5), 0, 0, 0, { dome: 1, set: true, grow: .08, pace: .7 + .6 * rnd(), life: 99, free: 1 }); if (b) b.off = 2.4 + 3.4 * rnd(); break; }
  }

  /* ---------- кусок мыла ---------- */
  const bar = things().find(t => t.look === 'mylo') ?? null; let slick = null, lain = 0, trail = 0, way = 0, rub = 0, dash = null;
  // Толкнуть мыло вместе с тем, кто на нём стоит: движок уже прибавил его вес, поэтому масса берётся у тела. top: быстрее этого не разгонять
  // Приземлился: движок ещё вдавливает мыло в пол, и трение съело бы разгон. Поэтому трогаемся через пару сотых секунды (dash)
  function shoot({ x, z, v }, top = 9) { const { body } = bar, m = body.mass(), w = body.linvel(); let gx = x * v, gz = z * v; const l = hypot(w.x + gx, w.z + gz); if (l > top) { gx = (w.x + gx) * top / l - w.x; gz = (w.z + gz) * top / l - w.z; } body.applyImpulse({ x: gx * m, y: 0, z: gz * m }, true); me.rides++; say('mylo', clamp(l, 2, 9), bar.p.x, bar.p.y, -bar.p.z, .3); }
  function slip(people, dt, reset) {
    if (!bar?.p) return; const { body } = bar; me.slide = 0; if (!body) { slick = null; return; } if (body !== slick) { slick = body; way = 0; rub = 0; dash = null; } const v = bar.v ?? { x: 0, y: 0, z: 0 }, go = hypot(v.x, v.z), low = bar.p.y < bar.size[1] * .5 + .12, x = bar.p.x, z = -bar.p.z, pond = deep(x, z) > .05;
    way = pond ? 0 : way + (low ? go * dt : 0); const f = mix(...SOAP.slick, clamp(way / SOAP.wet)); if (abs(f - rub) > .004 || !rub) { rub = f; for (let i = 0; i < body.numColliders(); i++) { body.collider(i).setFriction(f); body.collider(i).setFrictionCombineRule(1); } } // 1: из двух трений берётся меньшее, иначе по шершавому полу мыло не поедет
    for (const { hero: o, events = [] } of people) {
      if (o.dead || o.seat || !o.ground || o.on?.thing !== bar) continue; const m = paws.get(o); if (events.includes('thud')) dash = { x: o.fx, z: o.fz, v: SOAP.squirt, wait: .025 }; else if (events.includes('land')) { const vx = m?.vx ?? o.vx, vz = m?.vz ?? o.vz, h = hypot(vx - v.x, vz - v.z); if (h > 1.6) dash = { x: (vx - v.x) / h, z: (vz - v.z) / h, v: h * SOAP.slide, wait: .025 }; }
      for (const g of level.chih?.gusts ?? []) if (g.by === o && !g.down) shoot({ x: -g.dx, z: -g.dz, v: SOAP.sneeze * mix(.4, 1, g.power) });
      if (go < 1.3) continue; const rx = o.vx - v.x, rz = o.vz - v.z, l = hypot(rx, rz), most = SOAP.slip * clamp((SOAP.hold - go) / 1.7) - (o.push > .1 ? 38 * dt : 0); /* за кадр он успеет разогнаться ещё, отнимаем это заранее: тогда на любых кадрах одинаково */ if (l > most) { o.vx = v.x + rx * most / l; o.vz = v.z + rz * most / l; } const turn = clamp(((o.iz ?? 0) * v.x - (o.ix ?? 0) * v.z) / go, -1, 1) * SOAP.steer * dt; if (abs(turn) > 1e-4) { const c = cos(turn), s = sin(turn), w = body.linvel(); body.setLinvel({ x: w.x * c - w.z * s, y: w.y, z: w.x * s + w.z * c }, true); }
    }
    if (dash && (dash.wait -= dt) < 0) { shoot(dash); dash = null; }
    if (low && go > .6) { me.slide = go; if ((trail += go * dt) > .55) { trail = 0; const damp = 1 - clamp(way / SOAP.wet); if (!pond && damp > .1) wet?.blot(x - v.x * .06, 0, z + v.z * .06, .34, null, Math.atan2(v.x, -v.z), 1.3 * damp); if (list.length < 22 && rnd() < .75 * damp) { const a = rnd() * 2 * PI, r = mix(.05, .14, rnd() ** 1.7); blow(x - v.x / go * 1.2 + cos(a) * .5, r + .05, z + v.z / go * 1.2 + sin(a) * .5, r, v.x * .3, 1 + rnd(), -v.z * .3, { free: .5, life: 2.5 + 4 * rnd() }); } }
      const q = bar.q, m = turned(q); for (const f of foam) { if (!f.on) continue; const dx = f.x - bar.p.x, dz = f.z + bar.p.z; if (hypot(dx, dz) > 1.6) continue; if (abs(m[0] * dx + m[6] * dz) < bar.size[0] / 2 && abs(m[2] * dx + m[8] * dz) < bar.size[2] / 2) { f.on = false; f.wait = 3 + 4 * rnd(); hurt.add(f); } } }
    const far = hypot(bar.p.x - bar.home.x, bar.p.z - bar.home.z); lain = far > 1.5 && go < .1 && people.every(({ hero: o }) => hypot(o.x - bar.p.x, o.z - bar.p.z) > 7 && hypot(o.x - bar.home.x, o.z - bar.home.z) > 3) ? lain + dt : 0; if (reset || lain > SOAP.back) { lain = 0; if (far > .05) level.things?.reset?.(bar.zone); }
  }
  /* ---------- раз в кадр ---------- */
  const boxes = []; function gather(here) { // вещи рядом с пузырями и с кольцом
    boxes.length = 0; const spots = list.map(b => [b.x, high(b), b.z, b.r * 1.3 + .5]); if (R) spots.push([R.x, R.y, R.z, R.r]); for (const t of things()) { if (!t.p || t.gone || t.broken || t.place && t.place !== here || !spots.some(([x, y, z, r]) => hypot(t.p.x - x, t.p.y - y, -t.p.z - z) < r + t.reach)) continue; const q = t.q ?? t.rest, w = t.shape === 'ball' ? null : t.size ?? [t.r * 1.8, t.h, t.r * 1.8]; if (w && !q) continue; const v = t.v ?? { x: 0, y: 0, z: 0 }; boxes.push({ x: t.p.x, y: t.p.y, z: -t.p.z, w: w?.map(v => v / 2) ?? null, m: w ? turned(q) : null, r: t.reach, vx: v.x, vy: v.y, vz: -v.z, kind: t === bar ? 'mylo' : null }); }
    if (gazeta?.live && list.some(b => hypot(b.x - gazeta.S.mid.x, b.z - gazeta.S.mid.z) < gazeta.S.reach + 2)) for (const q of gazeta.boxes()) boxes.push({ x: q.p.x, y: q.p.y, z: -q.p.z, w: q.e, m: turned(q.q), r: hypot(...q.e), vx: 0, vy: 0, vz: 0, kind: null, paper: true });
  }
  function bite(people) { // зуб летит: всё, что у него на пути, лопается, и плёнка тоже
    for (const { hero: o } of people) { const z = o.tooth, old = teeth.get(o); if (z?.state !== 'fly' && z?.state !== 'back') { if (old) teeth.delete(o); continue; } const p = { x: z.x, y: z.y, z: -z.z }; teeth.set(o, p); if (!old || hypot(p.x - old.x, p.y - old.y, p.z - old.z) > 6) continue; const dx = p.x - old.x, dy = p.y - old.y, dz = p.z - old.z, l2 = dx * dx + dy * dy + dz * dz || 1;
      for (const b of list) { if (b.pop) continue; const y = high(b), k = clamp(((b.x - old.x) * dx + (y - old.y) * dy + (b.z - old.z) * dz) / l2), ex = old.x + dx * k - b.x, ey = old.y + dy * k - y, ez = old.z + dz * k - b.z; if (hypot(ex, ey, ez) < b.r * b.grow + .06) burst(b, ex - dx * .5, ey - dy * .5, ez - dz * .5); }
      if (R) { const s0 = flat(old.x, old.y, old.z), s1 = flat(p.x, p.y, p.z); if (s0 * s1 < 0) { const k = s0 / (s0 - s1), x = old.x + dx * k, y = old.y + dy * k, z = old.z + dz * k; if (off(x, y, z) < R.r) rip(x, y, z); } } }
  }
  function step(here, people, balls, dt, reset = false) {
    me.live = false; if (place !== here || !dt) return; const close = min(...people.map(({ hero: o }) => hypot(o.x - mid.x, -o.z - mid.z))); if (close > SOAP.near && !list.length && !hurt.size && !flecks.length) return; me.live = true; time += dt; for (const q of rings) if (q.p && (q.t += dt) > 1.6) q.p = 0; slip(people, dt, reset);
    for (const { hero: o } of people) { const m = paws.get(o); if (m) { if (o.ground && o.on?.thing === bar) continue; m.vx = o.vx; m.vz = o.vz; } } gather(here); bite(people); wade(people, balls, dt); if (close < SOAP.near) doze(dt, close);
    for (const g of level.chih?.gusts ?? []) { if (blown.has(g)) continue; blown.add(g); if (g.down && deep(g.x, -g.z) > .05 && g.y < 1.5) boom(g.x, -g.z, .35 + .5 * g.power); }
    for (const { hero: o, events = [] } of people) if (events.includes('thud')) for (const b of [...list]) { const y = high(b); if (!b.pop && b.age > .1 && hypot(b.x - o.x, b.z + o.z) < 1.25 + b.r && abs(y - o.y - .4) < 1.5 + b.r) burst(b, o.x - b.x, o.y - y, -o.z - b.z); }
    const cloth = []; for (const l of big?.lines ?? []) if (l.live !== false) for (const t of l.things) for (let i = t.first; i < t.last; i++) cloth.push(i * 3, l);
    for (const b of list) {
      if (b.pop) continue; const y = high(b), W = air.at(b.x, max(.1, y), b.z), R1 = b.r * 1.3; b.W[0] = W.x; b.W[1] = W.y; b.W[2] = W.z; const s = hypot(W.x - b.vx, W.y - b.vy, W.z - b.vz); if (s > SOAP.gale) { burst(b, -W.x, -W.y, -W.z); continue; }
      if (b.dome && b.set) { const g = hypot(W.x, W.z); if (g > 5.5 || b.off && b.age > b.off) { if (g < 5.5 && b.seed < .3) { burst(b, 0, 1, 0, .6); continue; } b.set = false; b.off = 0; b.age = 0; b.life = mix(...SOAP.life, rnd()); kick(b, 0, 1, 0, 5); if (g > 5.5) b.push = { x: W.x * .4, y: 2.2, z: W.z * .4, t: 0, life: .4 }; } }
      if ((b.drip -= dt) < 0) { b.drip = 99; if (!b.dome) wet?.drop(b.x, y - b.r - .02, b.z, b.vx, b.vy - .3, b.vz, .022 + .014 * b.r); } // внизу набралась капля и упала
      b.men.length = b.hard.length = 0; for (const q of balls) if (q.r && hypot(q.x - b.x, q.y - y, q.z - b.z) < R1 + q.r + .35) b.men.push(q); for (const t of walls) if (hypot(t.x - b.x, t.y - y, t.z - b.z) < R1 + t.r + .2) b.hard.push(t); for (const t of boxes) if (hypot(t.x - b.x, t.y - y, t.z - b.z) < R1 + t.r + .2) b.hard.push(t);
      for (let i = 0; i < cloth.length; i += 2) { const j = cloth[i], { v } = cloth[i + 1], dx = v[j] - b.x, dy = v[j + 1] - y, dz = v[j + 2] - b.z; if (dx * dx + dy * dy + dz * dz < (R1 + .5) ** 2) b.hard.push({ x: v[j], y: v[j + 1], z: v[j + 2], r: .26, w: null, m: null, vx: 0, vy: 0, vz: 0, hard: 3 }); }
    }
    for (const q of balls) { q.vx = (q.x - q.px) / dt; q.vy = (q.y - q.py) / dt; q.vz = (q.z - q.pz) / dt; } if (R) hoop(dt, balls, boxes);
    const old = left, n = min(14, floor((left += dt) / H)); left = min(left - n * H, H); for (let k = 1; k <= n; k++) { const at = clamp((k * H - old) / dt); for (const b of [...list]) one(b, at); if (k & 1 || n === 1) meet(); if (R) film(); }
    for (let i = list.length; i--;) { const b = list[i]; if (b.pop && b.pop.t > b.pop.full) list.splice(i, 1); else if (!(abs(b.x) < 500 && abs(b.y) < 90 && abs(b.z) < 500)) list.splice(i, 1); } if (hurt.size) froth(dt); if (flecks.length) scraps(dt);
  }
  const me = { place, mid, reach, deep, blobs: B, list, foam, flecks, rings, ring: R, pool, bar, walls, live: false, slide: 0, popped: 0, merged: 0, rides: 0, step, blow, burst, rip, boom, stamp, wide, high, get stirred() { const s = stirred; stirred = false; return s; }, get left() { return left; }, get time() { return time; } }; return me;
}

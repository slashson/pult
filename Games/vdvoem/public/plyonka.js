// Плёнка, которая рвётся: прогибается под ногами, от удара вниз лопается, разрывы бегут к раме, лоскуты заворачиваются и висят. Экрана здесь нет: рисует plyonka-scena.js, материал в plyonka-vid.js, как держит ноги: plyonka-pol.js.
// Считаем в осях самой плёнки: начало посередине окна, x вдоль ширины, z вдоль глубины и НАРУЖУ, как в картинке, y = 0 это верх крышки. Мест, рам и дедов она не знает: их приносит step.
// Целая это мембрана: сетка высот, по которой бежит волна. Рваная это веер от точки удара: лучи до самой рамы, по лучам она и расходится. Каждый луч сначала цел, у обеих его сторон одни и те же точки. Порвалось: у второй стороны своя копия.
const { min, max, abs, sqrt, hypot, sin, cos, exp, floor, ceil, round, atan2, sign, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = k => (k = clamp(k)) * k * (3 - 2 * k);
export const PLY = {
  // целая
  cell: .165, hz: 240, wave: 16, calm: 5.5, melt: .05, slack: 3.2, foot: .24, // клетка сетки, шагов в секунду, скорость волны, затухание, вязкость, собственный провис, под какой частью деда она плоская
  // рваная
  ray: .42, rings: 13, tiny: 480,   // лучи через столько клеток по раме, колец от удара до рамы, шагов в секунду
  hole: .11, taut: .055,            // дырка от пятки; насколько плёнка в раме растянута: лопнула и сжалась
  burst: [.85, .05],                // лопается, когда её продавили настолько глубоко или прошло столько секунд
  run: [42, 78],                    // с какой скоростью бегут разрывы
  snap: 13, part: [3, 8],           // лопнула: продавленное отскакивает обратно вверх (в секунду от глубины), края разрыва отлетают друг от друга
  wake: [.75, .16],                 // летит мимо: на таком расстоянии от себя тянет плёнку за собой и как сильно
  g: 15, air: [6.5, 1.5], side: .5, // тяжесть, воздух поперёк плёнки (лёгкая: не падает, а планирует) и вдоль
  bend: .055, hold: .035, give: [.42, 16], // упругость на изгиб, у рамы; с какого угла и как быстро остаётся залом
  curl: [[.9, 2.8], [.5, 1.8]],     // насколько круто сами заворачиваются кончик и края
  tire: [5, 15], still: .1,         // улеглась: воздух держит крепче, сначала так, потом ещё и так; медленнее стольких клеток в секунду это уже покой
  most: 26,                         // быстрее не летит
};
const dice = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const sheet = (n, tris) => ({ n, position: new Float32Array(n * 3), normal: new Float32Array(n * 3), rest: new Float32Array(n * 2), state: new Float32Array(n * 3), index: new Uint16Array(tris * 3) });

/* ---------- целая ---------- */
function makeWhole(w, d) {
  const nx = round(w / PLY.cell), nz = round(d / PLY.cell), q = nx + 1, n = q * (nz + 1), dx = w / nx, dz = d / nz, H = new Float32Array(n), V = new Float32Array(n), A = new Float32Array(n), mesh = sheet(n, nx * nz * 2), h = 1 / PLY.hz, X = i => (i % q) * dx - w / 2, Z = i => floor(i / q) * dz - d / 2;
  for (let i = 0, k = 0; i < n; i++) { mesh.position[i * 3] = mesh.rest[i * 2] = X(i); mesh.position[i * 3 + 2] = mesh.rest[i * 2 + 1] = Z(i); mesh.normal[i * 3 + 1] = 1; mesh.state[i * 3] = 9; if (i % q < nx && i < n - q) { mesh.index.set([i, i + q, i + 1, i + 1, i + q, i + q + 1], k); k += 6; } }
  const inner = []; for (let i = 0; i < n; i++) if (i % q && i % q < nx && i >= q && i < n - q) inner.push(i); const a = PLY.wave ** 2 / dx / dx, b = PLY.wave ** 2 / dz / dz, ma = PLY.melt / dx / dx, mb = PLY.melt / dz / dz;
  // feet: [{ x, z, y, v }], y: на какой высоте ступни. shake: толчок снизу (рядом ударили в пол). Отдаёт, насколько ещё движется
  function step(feet, shake) {
    let fast = 0; for (const i of inner) { const u = H[i], v = V[i]; A[i] = (H[i - 1] + H[i + 1] - 2 * u) * a + (H[i - q] + H[i + q] - 2 * u) * b + ((V[i - 1] + V[i + 1] - 2 * v) * ma + (V[i - q] + V[i + q] - 2 * v) * mb) / h * .02 - PLY.slack - PLY.calm * v + shake; }
    for (const i of inner) { V[i] += A[i] * h; H[i] += V[i] * h; }
    for (const f of feet) { const R = PLY.foot + .3, i0 = max(1, ceil((f.x + w / 2 - R) / dx)), i1 = min(nx - 1, floor((f.x + w / 2 + R) / dx)), j0 = max(1, ceil((f.z + d / 2 - R) / dz)), j1 = min(nz - 1, floor((f.z + d / 2 + R) / dz)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const r = hypot(i * dx - w / 2 - f.x, j * dz - d / 2 - f.z); if (r > R) continue; const top = f.y + max(0, r - PLY.foot) ** 2 * 1.6, k = j * q + i; if (H[k] > top) { H[k] = top; if (V[k] > f.v) V[k] = f.v; } } }
    for (const i of inner) if (abs(V[i]) > fast) fast = abs(V[i]); return fast;
  }
  function show(rest) {
    const { position: P, normal: N, state: S } = mesh; for (const i of inner) P[i * 3 + 1] = H[i] + V[i] * rest;
    for (let i = 0; i < n; i++) { const c = i % q, l = c ? i - 1 : i, r = c < nx ? i + 1 : i, t = i >= q ? i - q : i, b = i < n - q ? i + q : i, gx = (P[r * 3 + 1] - P[l * 3 + 1]) / ((r - l) * dx), gz = (P[b * 3 + 1] - P[t * 3 + 1]) / ((b - t) / q * dz), k = 1 / sqrt(1 + gx * gx + gz * gz); N[i * 3] = -gx * k; N[i * 3 + 1] = k; N[i * 3 + 2] = -gz * k; S[i * 3 + 1] = min(1, (gx * gx + gz * gz) * 5.5); }
  }
  const at = (F, x, z) => { const u = clamp((x + w / 2) / dx, 0, nx - 1e-4), v = clamp((z + d / 2) / dz, 0, nz - 1e-4), i = floor(u), j = floor(v), k = j * q + i, s = u - i, t = v - j; return mix(mix(F[k], F[k + 1], s), mix(F[k + q], F[k + q + 1], s), t); };
  // Вернулась на место: чуть дрожит, как барабан
  function born(kick = 0) { H.fill(0); V.fill(0); if (kick) for (const i of inner) V[i] = -kick * cos(X(i) / w * PI) * cos(Z(i) / d * PI); }
  return { mesh, step, show, born, high: (x, z) => at(H, x, z), rush: (x, z) => at(V, x, z), H, V };
}

/* ---------- рваная ---------- */
const BITS = 10, RIM = 6; // обрывки: сколько и сколько у каждого углов
function makeTorn(w, d, { floor: low, under, lid }) {
  const W = w / 2, D = d / 2, nw = round(w / PLY.ray), nd = round(d / PLY.ray), J = 2 * (nw + nd), I = PLY.rings, R1 = I + 1, ALL = J * R1, MOST = ALL * 2, h = 1 / PLY.tiny, corner = [0, nw, nw + nd, 2 * nw + nd], sideOf = j => j < corner[1] ? 0 : j < corner[2] ? 1 : j < corner[3] ? 2 : 3;
  // Точка луча j на кольце i стоит под номером j * R1 + i, её копия по ту сторону разрыва на ALL дальше. x где она, p где была шаг назад, was где была, когда последний раз меряли скорость, n нормаль, f где лежала в раме (x, z), m подвижность (0: приклеена)
  const x = new Float32Array(MOST * 3), p = new Float32Array(MOST * 3), v = new Float32Array(MOST * 3), n = new Float32Array(MOST * 3), was = new Float32Array(MOST * 3), from = new Float32Array(MOST * 3), f = new Float32Array(ALL * 2), m = new Float32Array(MOST);
  const rip = new Float32Array(MOST), pull = new Float32Array(MOST), scar = new Float32Array(MOST), loose = new Float32Array(MOST); // до рваного края, натянуто, залом побелел, висит свободно
  const L = new Int32Array(ALL), R = new Int32Array(ALL), tip = new Int32Array(J), gone = new Int32Array(J); // чьи точки у луча слева (сектор до него) и справа (после него), номер * 3; сколько колец уже разошлось; сколько вырвало совсем
  const lr = new Float32Array(ALL), lh = new Float32Array(ALL), da = new Float32Array(ALL), db = new Float32Array(ALL); // длины в покое: вдоль луча, поперёк, две косые
  const kr = new Float32Array(ALL), kh = new Float32Array(ALL), fold = new Float32Array(ALL * 3), base = new Float32Array(J * 2); // куда сама заворачивается вдоль и поперёк, какие заломы остались (вдоль справа, вдоль слева, поперёк), угол у рамы
  // Связи и сгибы списком: пересобираем, только когда что-то порвалось, а каждый шаг бежим подряд
  const ta = new Int32Array(ALL * 7), tb = new Int32Array(ALL * 7), tl = new Float32Array(ALL * 7), fa = new Float32Array(ALL * 7), fb = new Float32Array(ALL * 7), tk = new Float32Array(ALL * 7), ca = new Int32Array(ALL * 3), cb = new Int32Array(ALL * 3), cc = new Int32Array(ALL * 3), cf = new Int32Array(ALL * 3), cu = new Float32Array(ALL * 3), cl = new Float32Array(ALL * 3), cq = new Float32Array(ALL * 3), cw = new Float32Array(ALL * 3), kept = new Float32Array(ALL * 3), ga = new Float32Array(ALL * 3), gb = new Float32Array(ALL * 3), gc = new Float32Array(ALL * 3), on = new Int32Array(MOST), whose = new Int16Array(MOST); let ties = 0, arcs = 0, dots = 0;
  const next = j => j + 1 === J ? 0 : j + 1, prev = j => j ? j - 1 : J - 1, COLS = 3, ROWS = 2 * I + 1, first = J * ROWS * COLS, bitsAt = first + J + 1, mesh = sheet(bitsAt + BITS * (RIM + 1), J * (ROWS - 1) * (COLS - 1) * 2 + J + BITS * RIM), side = new Float32Array(J * 2 * ROWS * 9); // side: точки обеих сторон каждого луча с половинками, по девять чисел: место, нормаль, состояние
  { let k = 0; const tri = (a, b, c) => { mesh.index[k++] = a; mesh.index[k++] = b; mesh.index[k++] = c; }; for (let j = 0; j < J; j++) for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) { const a = (j * ROWS + r) * COLS + c; tri(a, a + 1, a + COLS); tri(a + 1, a + COLS + 1, a + COLS); } for (let j = 0; j < J; j++) tri(first + J, first + next(j), first + j); for (let b = 0; b < BITS; b++) for (let i = 0; i < RIM; i++) tri(bitsAt + b * (RIM + 1) + RIM, bitsAt + b * (RIM + 1) + (i + 1) % RIM, bitsAt + b * (RIM + 1) + i); }
  let rnd = dice(1), t = 0, tick = 0, burst = -1, seams = [], petals = [], dirty = true, woven = false, placed = false, hit = [0, 0], calm = 0, shaped = false, spent = 0, drift = 9, back = -1; const home = new Int16Array(J), bits = Array.from({ length: BITS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, on: false, still: false, r: .1, turn: 0, spin: 0, a: 0, wa: 0, rx: 0, rz: 0, edge: new Float32Array(RIM) }));
  const span = (a, b, k = 1) => a + (b - a) * rnd() ** k;

  // Удар в точку cx, cz: разложить веер. high, rush: какой высоты и с какой скоростью была целая плёнка
  function open(cx, cz, high, rush, seed) {
    rnd = dice(seed * 48271 % 2147483646 + 1); for (let i = 0; i < 4; i++) rnd(); t = tick = calm = spent = 0; drift = 9; shaped = false; burst = back = -1; dirty = true; woven = placed = false; cx = clamp(cx, -W + .36, W - .36); cz = clamp(cz, -D + .36, D - .36); hit = [cx, cz]; for (const q of [tip, gone, scar, pull, loose, fold, base, kr, kh]) q.fill(0);
    const rim = j => { const s = sideOf(j), k = j - corner[s], e = [nw, nd, nw, nd][s], u = (k + (k ? span(-.16, .16) : 0)) / e * 2 - 1; return s === 0 ? [u * W, -D] : s === 1 ? [W, u * D] : s === 2 ? [-u * W, D] : [-W, -u * D]; };
    const a = [span(0, 6.28), span(0, 6.28), span(0, 6.28), span(0, 6.28)], warp = (X, Z) => [sin(X * 1.9 + a[0] + sin(Z * 1.3 + a[1]) * .8), sin(Z * 1.8 + a[2] + sin(X * 1.5 + a[3]) * .8)]; // общий изгиб: соседние лучи гнутся вместе и не пересекаются
    for (let j = 0; j < J; j++) {
      const [ex, ez] = rim(j), far = hypot(ex - cx, ez - cz), s0 = min(.2, PLY.hole / far), ox = -(ez - cz) / far, oz = (ex - cx) / far; let zig = 0;
      for (let i = 0; i <= I; i++) {
        const s = s0 + (1 - s0) * i / I, k = i < I ? sin(PI * s) ** .8 * .15 : 0, o = j * R1 + i, q = o * 3, room = .012 + (I - i) * .012, [wx, wz] = warp(cx + (ex - cx) * s, cz + (ez - cz) * s); zig = i && i < I ? zig * .4 + span(-1, 1) * .2 * PLY.ray * s : 0;
        const X = i < I ? clamp(cx + (ex - cx) * s + wx * k + ox * zig, room - W, W - room) : ex, Z = i < I ? clamp(cz + (ez - cz) * s + wz * k + oz * zig, room - D, D - room) : ez; L[o] = R[o] = q; f[o * 2] = X; f[o * 2 + 1] = Z; x[q] = p[q] = X; x[q + 1] = i < I ? high(X, Z) : 0; x[q + 2] = p[q + 2] = Z; p[q + 1] = x[q + 1] - (i < I ? rush(X, Z) * h : 0); m[o] = i < I ? 1 : 0;
      }
    }
    const len = (a, b) => hypot(f[a * 2] - f[b * 2], f[a * 2 + 1] - f[b * 2 + 1]) * (1 - PLY.taut), area = o => { const j = floor(o / R1), i = o % R1; return (lh[o] + lh[prev(j) * R1 + i]) * (lr[i < I ? o : o - 1] + lr[i ? o - 1 : o]); }; let mean = 0;
    for (let j = 0; j < J; j++) for (let i = 0; i <= I; i++) { const o = j * R1 + i, e = next(j) * R1 + i; lh[o] = len(o, e); if (i < I) { lr[o] = len(o, o + 1); da[o] = len(o, e + 1); db[o] = len(o + 1, e); } }
    for (let o = 0; o < ALL; o++) mean += area(o) / ALL; for (let o = 0; o < ALL; o++) if (m[o]) m[o] = clamp(mean / area(o), .6, 3); // у острого кончика точки стоят тесно, и каждая весит меньше
    plan(); shape(); for (const b of bits) b.on = false; normals();
  }

  // Какие лучи порвутся. Главные бегут к углам: тогда лоскут держится за одну сторону рамы и может повиснуть. Ещё один или два делят самые широкие. У остальных только короткие надрывы
  function plan() {
    const main = new Set(), far = j => hypot(f[(j * R1 + I) * 2] - hit[0], f[(j * R1 + I) * 2 + 1] - hit[1]); for (const c of corner) { if (far(c) < .8 && rnd() < .5) continue; const k = rnd(); main.add((c + (k < .28 ? 0 : (k < .72 ? 1 : 2) * (rnd() < .5 ? 1 : -1)) + J) % J); }
    const sorted = () => [...main].sort((a, b) => a - b), widest = () => { const s = sorted(); return s.map((a, i) => ({ a, n: ((s[(i + 1) % s.length] - a + J) % J) || J })).sort((p, q) => q.n - p.n)[0]; };
    for (let k = 1 + (rnd() < .55); k--;) { const g = widest(); if (g.n < 7) break; main.add((g.a + round(g.n * span(.34, .66))) % J); }
    seams = Array.from({ length: J }, (_, j) => { const big = main.has(j), torn = !big && rnd() < .3; return { j, main: big, goal: big ? R1 : torn ? round(I * span(.15, .45)) : 0, wait: big ? span(0, .022) : span(.01, .06), speed: span(...PLY.run) * (big ? 1 : .6), tough: big ? .10 : span(.95, 1.7), last: big ? R1 : round(I * .86) }; });
    { const a = span(0, 6), b = span(0, 6); for (let j = 0; j < J; j++) gone[j] = max(0, round((1.2 + 1.1 * sin(j * .9 + a) + .9 * sin(j * 2.3 + b) + span(-.7, .7)) * I / 14)); }
    const cuts = sorted(); petals = cuts.map((a, i) => {
      const b = cuts[(i + 1) % cuts.length], k = ((b - a + J) % J) || J, pins = Array.from({ length: k + 1 }, (_, q) => (a + q) % J), count = [0, 0, 0, 0]; pins.forEach((j, q) => { if (q < k) count[sideOf(j)] += 1; }); const s = count.indexOf(max(...count)), held = pins.map((j, q) => q < k ? sideOf(j) === s || q > 0 && sideOf(prev(j)) === s : sideOf(prev(j)) === s);
      let A = held.indexOf(true), B = k - held.lastIndexOf(true); if (A < 0) A = B = 0; if (A * PLY.ray > 1.7) A = 0; if (B * PLY.ray > 1.7) B = 0; // за угол держится коротким хвостиком: отклеится. Длинный хвост остаётся, такой лоскут висит карманом
      const spare = k + 1 - A - B, more = rnd() < .5 && spare > 5 ? round(spare * span(.15, .42)) : 0, left = rnd() < .5, bite = rnd() < .4 ? span(1, 4) * I / 14 : 0; for (let q = 0; q < k; q++) { home[pins[q]] = i; if (q) gone[pins[q]] += round(bite * sin(PI * q / k)); }
      return { a, b, k, side: s, peel: [{ n: A + (left ? more : 0), slow: A, wait: span(.0, .05), speed: span(7, 14) }, { n: B + (left ? 0 : more), slow: B, wait: span(.0, .05), speed: span(7, 14) }], done: [0, 0], late: span(.25, .7), under: rnd() < .74 ? 1 : -1, tipCurl: span(...PLY.curl[0]), sideCurl: span(...PLY.curl[1]) * (rnd() < .75 ? 1 : -1), long: span(.8, 1.5), wind: [0, 0, 0] };
    });
  }
  // Свои завитки: кончик и края. Плюс: выпукло вверх, то есть заворачивается вниз и под крышку
  function shape() { petals.forEach((q, me) => { for (let k = 0; k <= q.k; k++) { const j = (q.a + k) % J; if (home[j] !== me && k < q.k) continue; for (let i = 0; i <= I; i++) { const o = j * R1 + i, r = hypot(f[o * 2] - hit[0], f[o * 2 + 1] - hit[1]), u = min(k, q.k - k) * lh[o]; kr[o] = q.under * q.tipCurl * soft(1 - r / q.long) + span(-.4, .4); kh[o] = q.sideCurl * exp(-u / .45) + span(-.6, .6); } } }); }

  // Кольцо луча j разошлось: у левой стороны своя копия точки, и края отлетают друг от друга
  function split(j) {
    const i = tip[j]++, o = j * R1 + i, a = o * 3, b = (ALL + o) * 3; for (let c = 0; c < 3; c++) { x[b + c] = x[a + c]; p[b + c] = p[a + c]; n[b + c] = n[a + c]; was[b + c] = was[a + c]; } m[ALL + o] = m[o]; scar[ALL + o] = scar[o]; fold[ALL + o] = fold[o]; L[o] = b; dirty = true; woven = false; if (i === I) { base[J + j] = base[j]; return; }
    const e = next(j) * R1 + i, c = prev(j) * R1 + i, X = f[e * 2] - f[c * 2], Z = f[e * 2 + 1] - f[c * 2 + 1], l = hypot(X, Z) || 1, k = span(...PLY.part) * (seams[j].main ? 1 : .55) * (1 - .6 * i / I) * h, y = span(-.2, .7) * k; for (const [q, s] of [[a, 1], [b, -1]]) { p[q] -= X / l * k * s; p[q + 1] -= y; p[q + 2] -= Z / l * k * s; }
  }
  function grow(world) {
    let live = false; for (const s of seams) {
      const { j } = s, i = tip[j]; if (i > I || i >= s.last && !s.main) continue; s.wait -= h; if (i < s.goal) live = true; if (s.wait > 0) continue;
      if (i < s.goal) { split(j); s.wait += (i < I ? lr[j * R1 + i] : .1) / s.speed; continue; }
      if (!i || (tick + j) % 5) continue; const o = j * R1 + i - 1, a = L[o], b = R[o], gap = hypot(x[a] - x[b], x[a + 1] - x[b + 1], x[a + 2] - x[b + 2]); if (gap > lr[o] * s.tough) { split(j); s.wait = .02; world.tore?.(.35); } // губы разошлись шире, чем держит плёнка: рвётся дальше
    }
    for (const q of petals) for (const e of [0, 1]) { const g = q.peel[e]; if (q.done[e] >= g.n || tip[e ? q.b : q.a] <= I) continue; g.wait -= h; if (g.wait > 0) { live = true; continue; } const k = q.done[e]++, at = e ? q.k - k : k, o = (q.a + at) % J * R1 + I; m[(at === q.k ? L[o] : R[o]) / 3] = 1; dirty = true; woven = false; g.wait = k + 1 === g.slow ? q.late : PLY.ray / g.speed * (k >= g.slow ? 3 : 1); live = true; if (k >= g.slow) world.tore?.(.3); } // край отклеивается от рамы
    return live;
  }
  // Собрать списки. Связи идут от рамы к кончику: так натяжение доходит за один проход
  function weave() {
    woven = true; shaped = false; ties = arcs = dots = 0; const tie = (a, b, len, k) => { const u = m[a / 3], v = m[b / 3]; if (u + v === 0) return; ta[ties] = a; tb[ties] = b; tl[ties] = len; fa[ties] = u / (u + v); fb[ties] = v / (u + v); tk[ties++] = k; }, arc = (a, b, c, la, lc, want, o) => { const u = lc / (la + lc), v = 1 - u, A = m[a / 3], B = m[b / 3], C = m[c / 3], S = B + A * u * u + C * v * v; if (!S) return; ca[arcs] = a; cb[arcs] = b; cc[arcs] = c; cu[arcs] = u; cl[arcs] = la * lc / 2; cq[arcs] = 1 / sqrt(la * lc); cw[arcs] = want; cf[arcs] = o; ga[arcs] = A * u / S; gb[arcs] = B / S; gc[arcs++] = C * v / S; };
    for (let i = I - 1; i >= 0; i--) for (let j = 0; j < J; j++) { const o = j * R1 + i, e = next(j) * R1 + i, a = R[o], b = R[o + 1], c = L[e], d = L[e + 1]; tie(b, a, lr[o], 1); if (c !== R[e] || d !== R[e + 1]) tie(d, c, lr[e], 1); if (i === I - 1) tie(b, d, lh[o + 1], 1); tie(a, c, lh[o], 1); tie(a, d, da[o], .7); tie(b, c, db[o], .7); }
    for (let j = 0; j < J; j++) { const o0 = j * R1, a0 = prev(j) * R1, c0 = next(j) * R1; for (let i = 1; i < I; i++) { const o = o0 + i; arc(R[o - 1], R[o], R[o + 1], lr[o - 1], lr[o], kr[o], o); if (L[o] !== R[o]) arc(L[o - 1], L[o], L[o + 1], lr[o - 1], lr[o], kr[o], ALL + o); } for (let i = tip[j]; i <= I; i++) { const o = o0 + i; arc(R[a0 + i], R[o], L[c0 + i], lh[a0 + i], lh[o], kh[o], ALL * 2 + o); } }
    for (let j = 0; j < J; j++) for (let i = 0; i <= I; i++) { const o = j * R1 + i, a = R[o], b = L[o]; if (m[a / 3]) { on[dots] = a; whose[dots++] = home[j]; } if (b !== a && m[b / 3]) { on[dots] = b; whose[dots++] = home[prev(j)]; } }
  }

  /* один шаг */
  function normals() {
    n.fill(0); for (let j = 0; j < J; j++) { const e = next(j) * R1; for (let i = 0, o = j * R1; i < I; i++, o++) { const a = R[o], b = R[o + 1], c = L[e + i], d = L[e + i + 1], ux = x[d] - x[a], uy = x[d + 1] - x[a + 1], uz = x[d + 2] - x[a + 2], vx = x[c] - x[b], vy = x[c + 1] - x[b + 1], vz = x[c + 2] - x[b + 2], X = vy * uz - vz * uy, Y = vz * ux - vx * uz, Z = vx * uy - vy * ux; n[a] += X; n[a + 1] += Y; n[a + 2] += Z; n[b] += X; n[b + 1] += Y; n[b + 2] += Z; n[c] += X; n[c + 1] += Y; n[c + 2] += Z; n[d] += X; n[d + 1] += Y; n[d + 2] += Z; } }
    for (let i = 0; i < MOST * 3; i += 3) { const X = n[i], Y = n[i + 1], Z = n[i + 2], q = X * X + Y * Y + Z * Z; if (q < 1e-14) { n[i] = n[i + 2] = 0; n[i + 1] = 1; continue; } const l = 1 / sqrt(q); n[i] = X * l; n[i + 1] = Y * l; n[i + 2] = Z * l; }
  }
  // Полёт: скорость, тяжесть, воздух. Поперёк плёнки он держит крепко, вдоль почти нет
  function fly() {
    const [K1, K2] = PLY.air, most = PLY.most * h, hh = h * h, s = 1 - (PLY.side + calm) * h, g = PLY.g * hh, winds = petals.map(q => q.wind); for (let k = 0; k < dots; k++) {
      const q = on[k], W = winds[whose[k]], X = x[q], Y = x[q + 1], Z = x[q + 2], nx = n[q], ny = n[q + 1], nz = n[q + 2]; let vx = X - p[q], vy = Y - p[q + 1], vz = Z - p[q + 2]; const l = vx * vx + vy * vy + vz * vz; if (l > most * most) { const c = most / sqrt(l); vx *= c; vy *= c; vz *= c; }
      const vn = (vx * nx + vy * ny + vz * nz) / h - (W[0] * nx + W[1] * ny + W[2] * nz), a = -vn * min(120, K1 + K2 * abs(vn)) * hh; p[q] = X; p[q + 1] = Y; p[q + 2] = Z; x[q] = X + vx * s + nx * a; x[q + 1] = Y + vy * s + ny * a - g; x[q + 2] = Z + vz * s + nz * a;
    }
  }
  function hold(hard) { for (let i = 0; i < ties; i++) { const a = ta[i], b = tb[i], len = tl[i], X = x[b] - x[a], Y = x[b + 1] - x[a + 1], Z = x[b + 2] - x[a + 2], l = sqrt(X * X + Y * Y + Z * Z) + 1e-6, k = (l - len) / l * (l > len ? hard * tk[i] : .3), u = k * fa[i], v = k * fb[i]; x[a] += X * u; x[a + 1] += Y * u; x[a + 2] += Z * u; x[b] -= X * v; x[b + 1] -= Y * v; x[b + 2] -= Z * v; } }
  // Изгиб: средняя из трёх точек подряд стремится на свою высоту над серединой двух крайних. Перегнули сильнее, чем плёнка терпит: остаётся залом, и он белеет.
  // Улеглась: запоминает прогиб, до которого свернулась, и держит его вдоль него самого, а не по нормали. Нормаль на смятом кончике скачет каждый шаг, и лоскут от неё вечно дрожал бы, а то и махал сам
  function bend(stiff, roll) {
    if (calm < 1) shaped = false; else {
      for (let i = 0; i < arcs; i++) {
        const a = ca[i], b = cb[i], c = cc[i], u = cu[i], v = 1 - u, dx = x[b] - u * x[a] - v * x[c], dy = x[b + 1] - u * x[a + 1] - v * x[c + 1], dz = x[b + 2] - u * x[a + 2] - v * x[c + 2], l = sqrt(dx * dx + dy * dy + dz * dz) + 1e-9; if (!shaped) kept[i] = max(0, (cw[i] * roll + fold[cf[i]]) * cl[i] * (dx * n[b] + dy * n[b + 1] + dz * n[b + 2]) / l);
        const k = (1 - kept[i] / l) * stiff, X = l < 1e-6 ? 0 : dx * k, Y = l < 1e-6 ? 0 : dy * k, Z = l < 1e-6 ? 0 : dz * k, A = ga[i], B = gb[i], C = gc[i]; x[b] -= X * B; x[b + 1] -= Y * B; x[b + 2] -= Z * B; x[a] += X * A; x[a + 1] += Y * A; x[a + 2] += Z * A; x[c] += X * C; x[c + 1] += Y * C; x[c + 2] += Z * C;
      } shaped = true;
    }
    const [G0, G1] = PLY.give; if (!shaped) for (let i = 0; i < arcs; i++) {
      const a = ca[i], b = cb[i], c = cc[i], o = cf[i], u = cu[i], v = 1 - u, l2 = cl[i], nx = n[b], ny = n[b + 1], nz = n[b + 2], dx = x[b] - u * x[a] - v * x[c], dy = x[b + 1] - u * x[a + 1] - v * x[c + 1], dz = x[b + 2] - u * x[a + 2] - v * x[c + 2], goal = (cw[i] * roll + fold[o]) * l2, off = (dx * nx + dy * ny + dz * nz - goal) * cq[i]; // off: на сколько радиан, примерно, согнуто сильнее, чем хочет
      if (off > G0 || off < -G0) { const more = off > 0 ? off - G0 : off + G0; fold[o] = clamp(fold[o] + more * cq[i] * G1 * h * 1.4, -9, 9); if (more > .12 || more < -.12) scar[b / 3] = min(1, scar[b / 3] + abs(more) * 5 * h); }
      const X = (dx - nx * goal) * stiff, Y = (dy - ny * goal) * stiff, Z = (dz - nz * goal) * stiff, A = ga[i], B = gb[i], C = gc[i]; x[b] -= X * B; x[b + 1] -= Y * B; x[b + 2] -= Z * B; x[a] += X * A; x[a + 1] += Y * A; x[a + 2] += Z * A; x[c] += X * C; x[c + 1] += Y * C; x[c + 2] += Z * C;
    }
    // У рамы: приклеена, поэтому сгибается о край, и залом там остаётся
    for (let j = 0; j < J; j++) for (let s = tip[j] > I ? 1 : 0; s >= 0; s--) { const M = s ? L : R, o = j * R1 + I, a = M[o], b = M[o - 1]; if (m[a / 3]) continue; const q = s ? J + j : j, l = lr[o - 1], X = f[o * 2 - 2] - f[o * 2], Z = f[o * 2 - 1] - f[o * 2 + 1], k = 1 / sqrt(X * X + Z * Z), ux = X * k, uz = Z * k, now = atan2(x[a + 1] - x[b + 1], (x[b] - x[a]) * ux + (x[b + 2] - x[a + 2]) * uz), off = now - base[q]; if (abs(off) > G0) base[q] = clamp(base[q] + (abs(off) - G0) * sign(off) * G1 * h, -.6, 1.5); const c = cos(base[q]) * l, d = sin(base[q]) * l, H = PLY.hold; x[b] += (x[a] + ux * c - x[b]) * H; x[b + 1] += (x[a + 1] - d - x[b + 1]) * H; x[b + 2] += (x[a + 2] + uz * c - x[b + 2]) * H; }
  }
  // Тела дедов, рама и пол. k: какая часть кадра прошла, dk: сколько занимает один шаг. Улеглась: упор гасит скорость, а из толщи крышки выходит кратчайшим путём, иначе её толкало бы туда и обратно
  function bump(balls, k, dk) {
    let touch = 0; const still = calm > 0; for (let e = 0; e < dots; e++) {
      const q = on[e]; let X = x[q], Y = x[q + 1], Z = x[q + 2];
      for (let c = 0; c < balls.length; c++) {
        const b = balls[c], mx = b.x - b.px, my = b.y - b.py, mz = b.z - b.pz, dx = X - b.px - mx * k, dy = Y - b.py - my * k, dz = Z - b.pz - mz * k, r = b.r + .05, far = b.fast ? r + PLY.wake[0] : r, dd = dx * dx + dy * dy + dz * dz; if (dd >= far * far) continue;
        if (dd >= r * r) { const s = (1 - dd / far / far) ** 2 * PLY.wake[1]; X += (mx * dk - X + p[q]) * s * .5; Y += (my * dk - Y + p[q + 1]) * s; Z += (mz * dk - Z + p[q + 2]) * s * .5; continue; } // летит мимо и тянет за собой
        const g = r / (sqrt(dd) || 1e-4) - 1; X += dx * g; Y += dy * g; Z += dz * g; touch++; if (still) { p[q] += (X - mx * dk - p[q]) * .9; p[q + 1] += (Y - my * dk - p[q + 1]) * .9; p[q + 2] += (Z - mz * dk - p[q + 2]) * .9; continue; } X += (mx * dk - X + p[q]) * .12; Y += (my * dk - Y + p[q + 1]) * .12; Z += (mz * dk - Z + p[q + 2]) * .12;
      }
      const ex = abs(X) - W, ez = abs(Z) - D, out = max(ex, ez), X0 = X, Y0 = Y, Z0 = Z;
      if (out > 0) { if (Y >= .01) ; else if (Y > -lid) { if (still && min(-Y, Y + lid) < out) Y = Y > -lid / 2 ? .012 : -lid; else if (out > .1 && Y > -lid * .4) Y = .012; else if (out > .1 && Y < -lid * .7) Y = -lid; else { if (ex > 0) X = sign(X) * W; if (ez > 0) Z = sign(Z) * D; } } else { if (ex > under) X = sign(X) * (W + under); if (ez > under) Z = sign(Z) * (D + under); } }
      if (Y < low) { Y = low; p[q] += (X - p[q]) * .3; p[q + 2] += (Z - p[q + 2]) * .3; } if (still) { if (X !== X0) p[q] = X; if (Z !== Z0) p[q + 2] = Z; if (Y !== Y0) { p[q + 1] = Y; p[q] += (X - p[q]) * .3; p[q + 2] += (Z - p[q + 2]) * .3; } } x[q] = X; x[q + 1] = Y; x[q + 2] = Z;
    } return touch;
  }
  // Лопнула: всё, что было продавлено, рвётся обратно вверх и к раме
  function recoil() { for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const o = j * R1 + i, q = R[o], k = PLY.snap * -x[q + 1] * h, e = j * R1 + I, X = f[e * 2] - f[o * 2], Z = f[e * 2 + 1] - f[o * 2 + 1], l = hypot(X, Z) || 1; p[q] = x[q] - X / l * k * .35; p[q + 1] = x[q + 1] - k; p[q + 2] = x[q + 2] - Z / l * k * .35; } }
  // Обрывки: лёгкие, вылетают вверх и падают, качаясь
  function scatter() { bits.forEach((b, i) => { const a = i / BITS * 6.28 + span(-.4, .4), r = span(.05, .3), s = span(.6, 3.4); Object.assign(b, { on: true, still: false, x: hit[0] + cos(a) * r, y: .05, z: hit[1] + sin(a) * r, vx: cos(a) * s, vy: span(2.6, 7.5), vz: sin(a) * s, r: span(.07, .19, 1.4), turn: span(0, 6.28), spin: span(-7, 7), a: span(0, 6.28), wa: span(5, 13) * (rnd() < .5 ? 1 : -1), rx: span(-W * .7, W * .7), rz: span(-D * .7, D * .7) }); for (let k = 0; k < RIM; k++) b.edge[k] = span(.55, 1.15); }); }
  function float(dt, wind) { let live = false; for (const b of bits) { if (!b.on || b.still) continue; live = true; const k = min(1, 4.2 * dt), sway = sin(t * 5 + b.a) * 2.2; b.vx += (wind[0] + sway * cos(b.turn) - b.vx) * k; b.vz += (wind[2] + sway * sin(b.turn) - b.vz) * k; b.vy += (-PLY.g * .62 - b.vy * (b.vy < 0 ? 5 : 1.6)) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.turn += b.spin * dt; b.a += b.wa * dt; if (b.y < low + .012) { b.y = low + .012; b.still = true; } else if (b.y < 0 && b.y > -lid - .1 && (abs(b.x) > W - .05 || abs(b.z) > D - .05)) { if (b.y > -.12) { b.y = .012; b.still = true; } else { b.x = clamp(b.x, .05 - W, W - .05); b.z = clamp(b.z, .05 - D, D - .05); } } } return live; }

  // count мелких шагов за этот кадр. world: { balls тела, wind(j) ветер у луча j, tore(сила), popped() }. Отдаёт, трогали ли её и рвётся ли она ещё
  function step(count, world) {
    let touch = 0, live = false; for (const q of petals) q.wind = world.wind?.(x, R[(q.a + (q.k >> 1)) % J * R1 + 4]) ?? q.wind;
    for (let k = 1; k <= count; k++, tick++) {
      t += h; if (burst < 0) { let deep = 0; for (let j = 0; j < J; j += 5) deep = max(deep, -x[j * R1 * 3 + 1]); if (deep > PLY.burst[0] || t > PLY.burst[1]) { burst = t; dirty = true; recoil(); scatter(); world.popped?.(); } } else live = grow(world) || live;
      if (!woven) weave(); if (tick % 2 === 0) normals(); fly(); const roll = burst < 0 ? 0 : soft((t - burst - .04) / .4), hard = burst < 0 ? .5 : .92; hold(hard); bend(PLY.bend, roll); hold(hard); touch += bump(world.balls, k / count, 1 / count);
    }
    return { touch, live: float(count * h, petals[0].wind) || live };
  }
  // Как быстро движется самое быстрое из того, что видно: на сколько сместилось за пятую долю секунды. Мелкая дрожь на месте это не движение, а вырванные кончики не рисуются
  function pace(dt) {
    if ((spent += dt) < .2) return drift; let s = 0; for (let k = 0; k < dots; k++) { const q = on[k], o = q / 3 % ALL; if (o % R1 < gone[floor(o / R1)]) continue; const X = x[q] - was[q], Y = x[q + 1] - was[q + 1], Z = x[q + 2] - was[q + 2], l = X * X + Y * Y + Z * Z; if (l > s) s = l; } drift = sqrt(s) / spent; was.set(x); spent = 0; return drift;
  }

  /* для картинки */
  // Сколько от каждой точки до ближайшего рваного края, по целой плёнке. Дальше .6 клетки уже всё равно
  function measure() {
    dirty = false; const near = (X, Z, a, b) => { const ax = f[a * 2], az = f[a * 2 + 1], dx = f[b * 2] - ax, dz = f[b * 2 + 1] - az, k = clamp(((X - ax) * dx + (Z - az) * dz) / (dx * dx + dz * dz || 1)), ex = X - ax - dx * k, ez = Z - az - dz * k; return ex * ex + ez * ez; }, cut = []; for (let j = 0; j < J; j++) if (tip[j]) cut.push(j); const freed = (j, s) => m[(s ? L : R)[j * R1 + I] / 3] > 0;
    for (let j = 0; j < J; j++) for (let i = 0; i <= I; i++) {
      const o = j * R1 + i, X = f[o * 2], Z = f[o * 2 + 1], reach = min(9, ceil(.75 * I / (i + 1) / PLY.ray)); let best = 9; if (tip[j] && i <= tip[j] || burst >= 0 && i <= gone[j]) best = 0; else for (const k of cut) { const gap = min((k - j + J) % J, (j - k + J) % J); if (gap > reach) continue; const e = min(tip[k], I), a = clamp(i - 4, 0, e), b = clamp(i + 4, 0, e); if (a === b) best = min(best, near(X, Z, k * R1 + a, k * R1 + a)); for (let r = a; r < b; r++) best = min(best, near(X, Z, k * R1 + r, k * R1 + r + 1)); }
      if (best && burst >= 0 && i < 8) for (let g = -3; g < 3; g++) { const a = (j + g + J) % J, b = next(a); best = min(best, near(X, Z, a * R1 + gone[a], b * R1 + gone[b])); }
      if (best && i > I - 5) for (let g = -3; g < 3; g++) { const a = (j + g + J) % J, b = next(a); if (freed(a, 0) && freed(b, 1)) best = min(best, near(X, Z, a * R1 + I, b * R1 + I)); } rip[L[o] / 3] = rip[R[o] / 3] = min(3, sqrt(best));
    }
  }
  // Натянуто там, где связи длиннее своих. Плёнка была растянута в раме, и это за натяжение не считаем
  function strain(age) {
    const T = PLY.taut * .9; pull.fill(0); for (let i = 0; i < ties; i++) { if (tk[i] < 1) continue; const a = ta[i], b = tb[i], X = x[a] - x[b], Y = x[a + 1] - x[b + 1], Z = x[a + 2] - x[b + 2], l = sqrt(X * X + Y * Y + Z * Z) / tl[i] - 1 - T; if (l > 0) { pull[a / 3] += l; pull[b / 3] += l; } } for (let i = 0; i < MOST; i++) pull[i] = min(1, pull[i] * 6 + scar[i] * .55);
    const free = soft(age / .3); for (let j = 0; j < J; j++) for (let i = 0; i <= I; i++) { const o = j * R1 + i; loose[R[o] / 3] = loose[L[o] / 3] = free * sqrt(1 - i / I); }
  }
  function show(rest, heal = 0) {
    if (!woven) weave(); if (dirty) measure(); strain(burst < 0 ? 0 : t - burst); const { position: P, normal: N, rest: F, state: S } = mesh; for (let i = 0; i < MOST * 3; i++) v[i] = x[i] + (x[i] - p[i]) * rest;
    // Точки обеих сторон лучей, между кольцами по кривой
    for (let j = 0, k = 0; j < J; j++) for (let s = 0; s < 2; s++) { const M = s ? R : L, own = j * R1; for (let r = 0; r < ROWS; r++, k += 9) { const i = r >> 1, a = M[own + i], A = a / 3; if (r & 1) { const b = M[own + i + 1], B = b / 3, z = i ? M[own + i - 1] : a, y = i + 2 <= I ? M[own + i + 2] : b, q = i ? -.0625 : 0, w = i + 2 <= I ? -.0625 : 0, u = (1 - q - w) / 2; for (let c = 0; c < 3; c++) { side[k + c] = (v[a + c] + v[b + c]) * u + v[z + c] * q + v[y + c] * w; side[k + 3 + c] = (n[a + c] + n[b + c]) / 2; } side[k + 6] = (rip[A] + rip[B]) / 2; side[k + 7] = (pull[A] + pull[B]) / 2; side[k + 8] = (loose[A] + loose[B]) / 2; } else { side[k] = v[a]; side[k + 1] = v[a + 1]; side[k + 2] = v[a + 2]; side[k + 3] = n[a]; side[k + 4] = n[a + 1]; side[k + 5] = n[a + 2]; side[k + 6] = rip[A]; side[k + 7] = pull[A]; side[k + 8] = loose[A]; } } }
    const more = .5 * heal, less = 1 - heal; for (let j = 0, q = 0; j < J; j++) {
      const e = next(j), A0 = (j * 2 + 1) * ROWS * 9, B0 = e * 2 * ROWS * 9, Y0 = (prev(j) * 2 + 1) * ROWS * 9, G0 = next(e) * 2 * ROWS * 9; for (let r = 0; r < ROWS; r++) {
        const i = r >> 1, A = A0 + r * 9, B = B0 + r * 9, Y = Y0 + r * 9, G = G0 + r * 9, l = i >= tip[j], z = i >= tip[e], a = l ? z ? .5625 : .75 : z ? .375 : .5, b = l ? z ? .5625 : .375 : z ? .75 : .5, c = l ? z ? -.0625 : -.125 : 0, d = z ? l ? -.0625 : -.125 : 0; // середина клетки по кривой через соседние лучи, а у разрыва без соседа
        for (let k = 0; k < 3; k++, q++) { const U = k < 2 ? A : B, V = k ? B : A, q3 = q * 3; for (let g = 0; g < 3; g++) { P[q3 + g] = k === 1 ? side[A + g] * a + side[B + g] * b + side[Y + g] * c + side[G + g] * d : side[U + g]; N[q3 + g] = (side[U + 3 + g] + side[V + 3 + g]) / 2; S[q3 + g] = (side[U + 6 + g] + side[V + 6 + g]) / 2; } S[q3] += more; S[q3 + 2] *= less; }
        if (!placed) { const o = j * R1 + i, u = e * R1 + i, g = r & 1, fx = k => g ? (f[k * 2] + f[k * 2 + 2]) / 2 : f[k * 2], fz = k => g ? (f[k * 2 + 1] + f[k * 2 + 3]) / 2 : f[k * 2 + 1], k = (q - 3) * 2; F[k] = fx(o); F[k + 1] = fz(o); F[k + 4] = fx(u); F[k + 5] = fz(u); F[k + 2] = (F[k] + F[k + 4]) / 2; F[k + 3] = (F[k + 1] + F[k + 5]) / 2; }
      }
    }
    // Крышечка посередине: пока не лопнула
    { let X = 0, Y = 0, Z = 0; for (let j = 0; j < J; j++) { const a = R[j * R1]; X += v[a] / J; Y += v[a + 1] / J; Z += v[a + 2] / J; } const whole = burst < 0; for (let j = 0; j <= J; j++) { const q = first + j, a = R[(j % J) * R1], at = whole && j < J; P[q * 3] = at ? v[a] : X; P[q * 3 + 1] = at ? v[a + 1] : Y; P[q * 3 + 2] = at ? v[a + 2] : Z; N[q * 3] = n[a]; N[q * 3 + 1] = n[a + 1]; N[q * 3 + 2] = n[a + 2]; F[q * 2] = j < J ? f[j * R1 * 2] : hit[0]; F[q * 2 + 1] = j < J ? f[j * R1 * 2 + 1] : hit[1]; S[q * 3] = 9; S[q * 3 + 1] = pull[a / 3]; S[q * 3 + 2] = 0; } }
    bits.forEach((b, k) => { const at = bitsAt + k * (RIM + 1), c = cos(b.turn), s = sin(b.turn), flat = b.still ? 0 : sin(b.a) * 1.1, e = cos(flat), g = sin(flat), size = b.on ? b.r * less : 0; for (let i = 0; i <= RIM; i++) { const q = at + i, a = i / RIM * 6.283, r = i < RIM ? size * b.edge[i] : 0, u = cos(a) * r, w = sin(a) * r, lift = i < RIM ? (i % 2 ? .12 : -.05) * size : 0, X = u * e - lift * g; P[q * 3] = b.x + X * c - w * s; P[q * 3 + 1] = b.y + u * g + lift * e; P[q * 3 + 2] = b.z + X * s + w * c; N[q * 3] = -g * c; N[q * 3 + 1] = e; N[q * 3 + 2] = -g * s; F[q * 2] = b.rx + u; F[q * 2 + 1] = b.rz + w; S[q * 3] = i < RIM ? .012 : .16; S[q * 3 + 1] = .5; S[q * 3 + 2] = 1; } });
    placed = true;
  }
  // Собирается обратно: k от 0 до 1
  function heal(k) { if (back < 0) from.set(x); back = k; const s = soft(k), up = sin(PI * s) * .05; for (let o = 0; o < ALL; o++) for (const q of [R[o], L[o]]) { x[q] = mix(from[q], f[o * 2], s); x[q + 1] = mix(from[q + 1], 0, s) + up; x[q + 2] = mix(from[q + 2], f[o * 2 + 1], s); } p.set(x); normals(); show(0, s); }
  return { mesh, open, step, show, heal, pace, fast: () => drift, bits, get petals() { return petals; }, get age() { return burst < 0 ? 0 : t - burst; }, get popped() { return burst >= 0; }, get hit() { return hit; }, calmer(k) { calm = k; }, get stats() { return { J, I, tip, m, x, p, L, R, R1, f, base, on, dots, ties, arcs }; } };
}

/* ---------- одна плёнка ---------- */
// floor: где под ней пол, under: сколько места под крышкой за краем окна, lid: толщина крышки
export function makeFilm({ w, d, seed = 1, floor: low = -4.88, under = .12, lid = .4 }) {
  const whole = makeWhole(w, d), torn = makeTorn(w, d, { floor: low, under, lid }), film = { w, d, whole, torn, stage: 'whole', awake: false, news: [], count: 0 }; let rest = 0, quiet = 0, since = 0, creak = 0, rustle = 0; whole.show(0);
  const say = (e, power, more) => film.news.push({ e, power, ...more }), speed = b => hypot(b.x - b.px, b.y - b.py, b.z - b.pz);
  // feet: [{ x, z, y, v, on, land, step }] ступни дедов над плёнкой: y от верха крышки, on стоит на ней, land с какой скоростью приземлился, step шагнул. balls: тела дедов шарами, как в zhivoe.js. hit: { x, z } если её пробили, back: 0…1, если собирают
  // wind(x, i): ветер у точки, которая лежит в x с номера i, windy: рядом правда дует, shake: толчок пола
  film.step = (dt, { feet = [], balls = [], hit = null, back = 0, wind = null, windy = false, shake = 0 }) => {
    film.news.length = 0; if (!dt) return; dt = min(dt, .05); creak -= dt; rustle -= dt;
    if (film.stage === 'whole' && hit) { torn.open(hit.x, hit.z, whole.high, whole.rush, seed * 131 + ++film.count * 17); film.stage = 'torn'; film.awake = true; rest = quiet = since = 0; }
    if (film.stage === 'torn' && !hit) { film.stage = 'whole'; whole.born(1.4); film.awake = true; rest = quiet = 0; say('celaya', .5); }
    if (film.stage === 'whole') {
      const on = feet.filter(q => q.y < .3 && abs(q.x) < w / 2 + .3 && abs(q.z) < d / 2 + .3); for (const q of on) if (creak <= 0 && (q.land || q.step)) { say('skrip', q.land ? clamp(q.land / 16, .3, 1) : .25, q); creak = q.land ? .16 : .3; }
      if (!film.awake) { if (!on.some(q => q.moved || q.land) && abs(shake) < 2) return; film.awake = true; quiet = 0; }
      const h = 1 / PLY.hz; let fast = 0; rest += dt; while (rest >= h) { rest -= h; fast = whole.step(on, shake); } quiet = fast > .012 || on.some(q => q.moved) ? 0 : quiet + dt; if (quiet > .3) film.awake = false; whole.show(film.awake ? rest : 0); return;
    }
    if (back > 0) { torn.heal(back); film.awake = true; return; } since += dt;
    const near = balls.filter(b => b.r > 0 && abs(b.x) < w / 2 + .6 && abs(b.z) < d / 2 + .6 && min(b.y, b.py) < .9 && max(b.y, b.py) > -3.4), moving = near.some(b => speed(b) > dt * .4); for (const b of near) b.fast = speed(b) > dt * 9; if (windy || moving) { if (!film.awake) quiet = 0; film.awake = true; } if (!film.awake) return;
    const h = 1 / PLY.tiny, count = min(30, floor((rest += dt) / h)); rest = min(rest - count * h, h); const out = torn.step(count, { balls: near, wind, popped: () => { say('hlop', 1); say('tresk', 1, { secs: .22 }); }, tore: k => { if (rustle <= 0) { say('tresk', k, { secs: .3 }); rustle = .3; } } }), fast = torn.pace(dt), hurt = moving && out.touch > 4;
    if (hurt || windy) since = min(since, 1); if (since > .25 && rustle <= 0 && (hurt || fast > 3.2)) { say('shurh', clamp(fast / (hurt ? 9 : 14), .12, hurt ? 1 : .7)); rustle = .2; } // задели или качнулась сама
    torn.calmer(clamp((since - 1.2) * 1.2, 0, PLY.tire[0]) + clamp((since - 2.6) / 2) * PLY.tire[1]); quiet = out.live || hurt || fast > PLY.still + clamp((since - 4) * .1, 0, .6) + max(0, since - 8) ? 0 : quiet + dt; // чем дольше не трогали, тем охотнее засыпает, а после десяти секунд уже точно
    if (quiet > .35) film.awake = false; torn.show(film.awake ? rest / h : 0);
  };
  // Прогреть: первый разрыв иначе шёл бы на неразогретом коде, а это длинный кадр ровно в момент удара
  film.warm = (frames = 45) => { for (let i = 0; i < 12; i++) film.step(1 / 120, { feet: [{ x: 0, z: 0, y: -.1, v: 0, on: true, moved: true }] }); for (let i = 0; i < frames; i++) film.step(1 / 120, { hit: { x: .1, z: .1 }, balls: [{ x: 0, y: -i * .3, z: 0, px: 0, py: .3 - i * .3, pz: 0, r: .3 }] }); since = 3; for (let i = 0; i < frames / 2; i++) film.step(1 / 120, { hit: { x: .1, z: .1 } }); film.step(1 / 120, { hit: { x: .1, z: .1 }, back: .5 }); film.stage = 'whole'; film.awake = false; film.count = 0; film.news.length = 0; rest = 0; whole.born(); whole.show(0); torn.mesh.position.fill(0); };
  return film;
}

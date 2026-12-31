// Газета под размер дедов: стоит на полу домиком, сгибом вверх, и они пробегают под ней, как под крышей. От бега стенки вздрагивают, от удара вниз она подпрыгивает, чих её сдувает, и она ложится как упала.
// Запись в soft: { kind: 'paper', at: [x, z], turn: .4, w: 7.4, h: 5.1, open: 1.2, field: [x0, x1, z0, z1] }. w вдоль сгиба, h длина одной стенки, open угол между стенками, turn куда повёрнут сгиб (0 вдоль x), field место, за край которого она не вылезает: внутри него должно быть пусто.
// Бумага не тянется и не сжимается, а гнётся упруго и помнит сгиб. Точек мало, гладкой её делает видеокарта, как большое полотенце. Дедов не толкает и не держит. Экрана здесь нет, оси картинки: z НАРУЖУ.
import { knit, press, smoothThrough } from './zhivoe-tolsto.js';

const { min, max, abs, sqrt, hypot, sin, cos, exp, PI, floor } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), NONE = [];
export const PAPER = {
  step: 1 / 240, near: 34, g: 20,
  drag: 1.7, gust: .95, slide: .25, // лист держит воздух: плашмя опускается около трёх клеток в секунду
  turns: 4, more: 8,       // сколько раз за шаг расправляется, и сколько ещё, если её растянули: бумага жёсткая
  stiff: .85, far: .7,     // как держит изгиб: через клетку и через три
  fold: .035,              // пружина сгиба
  numb: 14, calm: .25,     // дрожь листа гаснет сразу, а весь он качается дольше
  rub: .55,                // трение о пол
  shock: 620,              // удар вниз рядом бьёт снизу
  wide: .7, up: .8,        // чих для такого листа шире, чем для мелочи, и забирается под него: поднимает, а не прижимает
  lift: 6, sky: 4.5,       // подбрасывает её вверх, край у деда сильнее. Выше sky уже не поднимает
  chute: 4,                // домиком она держит под собой воздух и опускается парашютом
  top: .75,                // сгиб легче краёв: в воздухе лист летит сгибом вверх и садится домиком
  bow: 18,                 // бегущий раздвигает воздух перед собой и тянет за собой: стенки вздрагивают
  touch: .75, past: .7,    // ближе этого дед касается стенки, и столько секунд после этого камера её не замечает
  edge: 60,                // насколько твёрдый край поля
  hush: 25,                // все ушли, и через столько секунд она снова стоит
};
const H = PAPER.step;

export function makePaper(level, { air, news, placeOf }) {
  const spec = (level.soft ?? []).find(s => s.kind === 'paper'); if (!spec) return null;
  const { w: wide = 7.4, h: high = 5.1, open = 1.2, turn = 0 } = spec, nx = spec.nx ?? 8, m = spec.ny ?? 6, ny = m * 2, home = { x: spec.at[0], z: -spec.at[1] }, place = placeOf(level, { x: spec.at[0] }), [fx0, fx1, fz0, fz1] = spec.field ?? [home.x - 6, home.x + 6, -home.z - 6, -home.z + 6], field = { x0: fx0, x1: fx1, z0: -fz1, z1: -fz0 };
  const N = (nx + 1) * (ny + 1), x = new Float32Array(N * 3), p = new Float32Array(N * 3), v = new Float32Array(N * 3), a = new Float32Array(N * 3), last = new Float32Array(N * 3), id = (i, j) => j * (nx + 1) + i, su = wide / nx, sv = high / m, LOW = .03, A = [], B = [], R = [], K = [], C = [], tie = (a, b, r, k, c) => { A.push(a * 3); B.push(b * 3); R.push(r); K.push(k); C.push(c); };
  function stand(up = 0) { const s = sin(open / 2), c = cos(open / 2), ct = cos(turn), st = sin(turn); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const d = j - m, u = (i - nx / 2) * su, o = d * sv * s, k = id(i, j) * 3; x[k] = home.x + u * ct - o * st; x[k + 1] = LOW + up + (m - abs(d)) * sv * c; x[k + 2] = home.z + u * st + o * ct; } p.set(x); v.set(x); last.set(x); Object.assign(S, { rest: 0, asleep: false, push: 0, away: 0, fast: 0 }); }
  // Лист: рёбра и косые не дают тянуться и мяться, через клетку и через три держат изгиб, через сгиб пружина
  for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) tie(id(i, j), id(i + 1, j), su, 1, 1); for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) tie(id(i, j), id(i, j + 1), sv, 1, 1); const edges = A.length, quads = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const d = hypot(su, sv); tie(id(i, j), id(i + 1, j + 1), d, 1, 1); tie(id(i + 1, j), id(i, j + 1), d, 1, 1); quads.push(id(i, j) * 3, id(i + 1, j) * 3, id(i + 1, j + 1) * 3, id(i, j + 1) * 3); }
  for (const [n, k] of [[2, PAPER.stiff], [4, PAPER.far]]) for (let j = 0; j <= ny; j++) for (let i = 0; i + n <= nx; i++) tie(id(i, j), id(i + n, j), su * n, 0, k);
  for (const [n, k] of [[2, PAPER.stiff], [3, PAPER.far]]) for (let j = 0; j + n <= ny; j++) if (j >= m || j + n <= m) for (let i = 0; i <= nx; i++) tie(id(i, j), id(i, j + n), sv * n, 0, k);
  for (let k = 1; k <= m; k++) for (let i = 0; i <= nx; i++) { if (k % 2 === 0) tie(id(i, m - k), id(i, m + k), 2 * k * sv * sin(open / 2), PAPER.fold, PAPER.fold); tie(id(i, m - k), id(i, m + k), .14, 0, 1); }
  const S = { x, p, v, A: Int32Array.from(A), B: Int32Array.from(B), R: Float32Array.from(R), K: Float32Array.from(K), C: Float32Array.from(C), fa: new Float32Array(A.length).fill(.5), fb: new Float32Array(A.length).fill(.5), rest: 0, asleep: false, push: 0, away: 0, mid: { x: 0, y: 0, z: 0 }, reach: 0 }, t = { quads: Int32Array.from(quads), thick: .05 };
  // Две стенки для картинки: у каждой своя гладкая поверхность, поэтому сгиб между ними острый. u слева направо и v сверху вниз, если смотреть снаружи
  const halves = [-1, 1].map(side => ({ nx, ny: m, first: 0, c: new Float32Array((nx + 3) * (m + 3) * 4), v: new Float32Array((nx + 1) * (m + 1) * 3), at: (i, j) => id(side < 0 ? nx - i : i, m + side * j) }));
  const heavy = Float32Array.from({ length: ny + 1 }, (_, j) => PAPER.top + (1 - PAPER.top) * 2 * abs(j - m) / m); let left = H / 2, time = 0, said = 0; const seen = new Map(), balls = [];
  function measure() { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (let j = 0; j < x.length; j += 3) { x0 = min(x0, x[j]); x1 = max(x1, x[j]); y0 = min(y0, x[j + 1]); y1 = max(y1, x[j + 1]); z0 = min(z0, x[j + 2]); z1 = max(z1, x[j + 2]); } Object.assign(S, { box: [x0, x1, y0, y1, z0, z1], reach: hypot(x1 - x0, y1 - y0, z1 - z0) / 2 }); Object.assign(S.mid, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 }); }
  const near = (b, more) => { const [x0, x1, y0, y1, z0, z1] = S.box, r = b.r + more; return b.x > x0 - r && b.x < x1 + r && b.y > y0 - r && b.y < y1 + r && b.z > z0 - r && b.z < z1 + r; };

  /* ---------- один шаг ---------- */
  function forces(gale, men) {
    const q = 1 / H, P = PAPER, shaky = air.quakes.length > 0, jet = S.core && gale.some(w => w.range) ? P.up : 0, lift = jet && P.lift * S.blow * clamp(1 - (S.mid.y - P.sky) / 3); for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k += 3) {
      const l = id(max(0, i - 1), j) * 3, r = id(min(nx, i + 1), j) * 3, u = id(i, max(0, j - 1)) * 3, d = id(i, min(ny, j + 1)) * 3, ax = x[r] - x[l], ay = x[r + 1] - x[l + 1], az = x[r + 2] - x[l + 2], bx = x[u] - x[d], by = x[u + 1] - x[d + 1], bz = x[u + 2] - x[d + 2]; let mx = ay * bz - az * by, my = az * bx - ax * bz, mz = ax * by - ay * bx; const s = 1 / (sqrt(mx * mx + my * my + mz * mz) || 1); mx *= s; my *= s; mz *= s;
      const o = S.core, w = gale.length && o ? P.wide : 0, W = air.at(x[k] + (w && (o.x - x[k]) * w), x[k + 1] + (w && (o.y - x[k + 1]) * w), x[k + 2] + (w && (o.z - x[k + 2]) * w), gale), vx = (x[k] - p[k]) * q, vy = (x[k + 1] - p[k + 1]) * q, vz = (x[k + 2] - p[k + 2]) * q, low = clamp(1 - x[k + 1] / .8), wy = W.y < 0 ? W.y * (1 - low) : W.y + jet * hypot(W.x, W.z), e = clamp((W.x - vx) * mx + (wy - vy) * my + (W.z - vz) * mz, -14, 14), f = e * (P.drag + P.gust * abs(e)), g = P.slide;
      a[k] = f * mx + (W.x - vx) * g - vx * P.calm; a[k + 1] = f * my + (wy - vy) * g - vy * P.calm - P.g * heavy[j]; a[k + 2] = f * mz + (W.z - vz) * g - vz * P.calm;
      if (shaky) for (const h of air.quakes) { const dx = x[k] - h.x, dz = x[k + 2] - h.z, l = hypot(dx, dz) || .01, late = h.age - l / 18; if (late < 0 || late > .11 || l > 6.5 || x[k + 1] > 3) continue; const s = P.shock * h.s / 170 * (1 - l / 6.5) * (1 - x[k + 1] / 3); a[k] += dx / l * s * .35; a[k + 1] += s; a[k + 2] += dz / l * s * .35; }
      if (S.box[2] > .12 && vy < 0) a[k + 1] -= vy * P.chute;
      if (lift) { const dx = x[k] - o.x, dz = x[k + 2] - o.z; a[k + 1] += lift * (.55 + .9 * exp(-(dx * dx + dz * dz) / 14)); }
      for (const o of men) { const dx = x[k] - o.x, dy = x[k + 1] - o.y, dz = x[k + 2] - o.z, l = hypot(dx, dy, dz) || .1; if (l > 3.4) continue; const s = P.bow * (dx * o.vx + dz * o.vz) / l * o.v * (1 - l / 3.4) ** 2, c = (dx * mx + dy * my + dz * mz) / l; a[k] += mx * c * s; a[k + 1] += my * c * s; a[k + 2] += mz * c * s; }
      const ox = max(-2, min(2, max(field.x0 - x[k], 0) + min(field.x1 - x[k], 0))), oz = max(-2, min(2, max(field.z0 - x[k + 2], 0) + min(field.z1 - x[k + 2], 0))); if (ox) a[k] += ox * P.edge - vx * 9; if (oz) a[k + 2] += oz * P.edge - vz * 9; // за край поля не пускает сквозняк: мягко отжимает обратно
    }
  }
  const taut = () => { for (let i = 0; i < edges; i++) { const a = S.A[i], b = S.B[i], X = x[a] - x[b], Y = x[a + 1] - x[b + 1], Z = x[a + 2] - x[b + 2], r = S.R[i] * 1.04; if (X * X + Y * Y + Z * Z > r * r) return true; } return false; };
  function tick(gale, men, at, part) {
    forces(gale, men); const hh = H * H; for (let j = 0; j < x.length; j++) { const X = x[j]; x[j] = X + (X - p[j]) + a[j] * hh; p[j] = X; }
    for (let n = 0; n < PAPER.turns; n++) { knit(S); if (n & 1) for (const b of balls) S.hits += press(S, t, b, at, part); }
    for (let n = 0; n < PAPER.more && taut(); n++) knit(S); // двое тянут в разные стороны: бумага скорее соскользнёт с деда, чем растянется
    const q = (1 - exp(-PAPER.numb * H)) * .5; for (let i = 0; i < edges; i++) { const a = S.A[i], b = S.B[i]; for (let c = 0; c < 3; c++) { const d = (x[b + c] - p[b + c] - x[a + c] + p[a + c]) * q; p[a + c] -= d; p[b + c] += d; } } // соседи сравнивают скорость
    for (let j = 1; j < x.length; j += 3) if (x[j] < LOW) { const deep = LOW - x[j], dx = x[j - 1] - p[j - 1], dz = x[j + 1] - p[j + 1], d = hypot(dx, dz), hold = deep * PAPER.rub * 2 + .0005; x[j] = p[j] = LOW; if (d < hold) { x[j - 1] = p[j - 1]; x[j + 1] = p[j + 1]; } else { const k = hold / d; x[j - 1] -= dx * k; x[j + 1] -= dz * k; } } // лежит на полу и держится за него
  }

  /* ---------- раз в кадр ---------- */
  // grip: дотолкал газету до края поля, и дальше проскальзывает сквозь неё
  function around(people, limbs, dt) {
    balls.length = 0; let stir = 0; const [x0, x1, , , z0, z1] = S.box, out = max(field.x0 - x0, x1 - field.x1, field.z0 - z0, z1 - field.z1, 0), grip = clamp(1 - out / .9); const add = (key, X, Y, Z, r) => { const o = seen.get(key) ?? { x: X, y: Y, z: Z }, b = { x: X, y: Y, z: Z, r, px: o.x, py: o.y, pz: o.z }; seen.set(key, { x: X, y: Y, z: Z }); if (!near(b, .5)) return; const v = hypot(X - o.x, Y - o.y, Z - o.z) / dt; if (v > 60) return; b.r *= grip; balls.push(b); if (near(b, .12)) stir = max(stir, v); };
    for (const b of limbs) if (b.r > 0 && near(b, .5)) { const v = hypot(b.x - b.px, b.y - b.py, b.z - b.pz) / dt; if (v > 60 || v < 1.5 && b.y - b.r < .12) continue; if (grip > 0) balls.push(grip < 1 ? { ...b, r: b.r * grip } : b); if (near(b, .12)) stir = max(stir, v); }
    for (const T of level.stuff?.list ?? level.things?.list ?? []) if (T.p && !T.fixed && !T.gone && T.reach > .2 && hypot(T.p.x - S.mid.x, T.p.y - S.mid.y, -T.p.z - S.mid.z) < S.reach + T.reach + 1) add(T, T.p.x, T.p.y, -T.p.z, T.shape === 'ball' ? T.r ?? T.reach : T.reach * .62); else seen.delete(T);
    for (const { hero: o } of people) { const z = o.tooth; if (z?.state === 'fly' || z?.state === 'back') add(z, z.x, z.y, -z.z, .16); else if (z) seen.delete(z); } return stir;
  }
  function show(k) { for (let j = 0; j < v.length; j++) v[j] = x[j] + (x[j] - p[j]) * k; for (const h of halves) { for (let j = 0; j <= m; j++) for (let i = 0; i <= nx; i++) { const q = h.at(i, j) * 3, k = (j * (nx + 1) + i) * 3; h.v[k] = v[q]; h.v[k + 1] = v[q + 1]; h.v[k + 2] = v[q + 2]; } smoothThrough(h, h.v); } me.fresh = true; }
  function step(here, people, limbs, dt, reset = false) {
    time += dt; const far = min(...people.map(({ hero: o }) => hypot(o.x - S.mid.x, -o.z - S.mid.z))); me.live = place === here && far - S.reach < PAPER.near; if (place !== here) return; if (reset) { stand(.5); measure(); }
    if (!me.live) { if (S.moved && (S.away += dt) > PAPER.hush) { stand(); measure(); S.moved = false; show(0); } return; } S.away = 0; S.hits = 0;
    const stir = around(people, limbs, dt), gale = air.near(S.mid.x, S.mid.y, S.mid.z, S.reach + .5), men = people.map(({ hero: o }) => ({ x: o.x, y: o.y + .6, z: -o.z, vx: o.vx ?? 0, vz: -(o.vz ?? 0), v: hypot(o.vx ?? 0, o.vz ?? 0) })).filter(o => o.v > 2 && hypot(o.x - S.mid.x, o.z - S.mid.z) < S.reach + 2); let gust = 0; S.core = null; S.blow = 0; if (gale.length) for (let j = 0; j <= ny; j += 3) for (let i = 0; i <= nx; i += 4) { const k = id(i, j) * 3, W = air.at(x[k], x[k + 1], x[k + 2], gale), h = hypot(W.x, W.y, W.z); if (h > gust) { S.blow = gust = h; if (h > 5) S.core = { x: x[k], y: x[k + 1], z: x[k + 2] }; } }
    const hop = air.quakes.some(h => h.age < .4 && hypot(h.x - S.mid.x, h.z - S.mid.z) < S.reach + 5); if (S.asleep) { if (stir > .4 || gust > 1.6 || hop || men.some(o => hypot(o.x - S.mid.x, o.z - S.mid.z) < S.reach)) S.asleep = false; else return; } // спит: ни одного движения
    const was = left, n = min(14, floor((left += dt) / H)); left = min(left - n * H, H); for (let k = 1; k <= n; k++) tick(gale, men, min(1, (k * H - was) / dt), H / dt); if (!Number.isFinite(x[0] + x[x.length - 1])) stand(); measure(); S.moved = true;
    // Скорость меряем от кадра к кадру: прижатая дедом бумага мелко спорит сама с собой внутри шага, глазу и уху это ни к чему
    if (n) { let sum = 0; S.fast = 0; for (let j = 0; j < x.length; j++) { const d = abs(x[j] - last[j]) / (n * H); sum += d * d; S.fast = max(S.fast, d); last[j] = x[j]; } S.push += (sqrt(sum / N) - S.push) * min(1, dt * 14); } S.rest = S.fast < .11 && stir < .4 && gust < 1.6 && !hop && !men.length ? S.rest + dt : 0; if (S.rest > .4) { S.asleep = true; p.set(x); S.push = 0; }
    if (S.push > .9 && time > said) { said = time + .4; news.push({ look: 'gazeta', power: clamp(S.push * 1.6, 1, 9), x: S.mid.x, y: S.mid.y, z: -S.mid.z }); } show(S.asleep ? 0 : left / H);
  }
  /* ---------- стенки для камеры ---------- */
  // Пока газета стоит домиком, для камеры она такая же стена, как книга или коробка: заслонила деда, и камера подъезжает к нему ближе, а внутрь домика заезжает за ним. Отдаём стенки косыми ящиками в осях игры (z ВНУТРЬ), по два на каждую. Летит или лежит: стен нет
  const corner = (i, j) => { const k = id(i, j) * 3; return [v[k], v[k + 1], -v[k + 2]]; }, less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function boxes() { if (S.boxes?.time === time) return S.boxes; const list = []; for (const [j0, j1] of [[0, m >> 1], [m >> 1, m], [m + (m >> 1), ny], [m, m + (m >> 1)]]) { // низ и верх одной стенки, низ и верх другой
    const a = corner(0, j0), b = corner(nx, j0), c = corner(0, j1), d = corner(nx, j1), U = unit([0, 1, 2].map(i => b[i] + d[i] - a[i] - c[i])), V0 = [0, 1, 2].map(i => c[i] + d[i] - a[i] - b[i]), k = dot(V0, U), V = unit(V0.map((q, i) => q - U[i] * k)), W = cross(U, V), mid = [0, 1, 2].map(i => (a[i] + b[i] + c[i] + d[i]) / 4), lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let j = j0; j <= j1; j++) for (let i = 0; i <= nx; i++) { const q = less(corner(i, j), mid); [U, V, W].forEach((e, n) => { const s = dot(q, e); lo[n] = min(lo[n], s); hi[n] = max(hi[n], s); }); }
    const e = [0, 1, 2].map(n => (hi[n] - lo[n]) / 2 + .03), p = [0, 1, 2].map(i => mid[i] + [U, V, W].reduce((s, w, n) => s + w[i] * (hi[n] + lo[n]) / 2, 0)), far = [0, 1, 2].map(i => abs(U[i]) * e[0] + abs(V[i]) * e[1] + abs(W[i]) * e[2]); // оси ящика в столбцах, из них поворот
    const tr = U[0] + V[1] + W[2], q = tr > 0 ? { w: 1 + tr, x: V[2] - W[1], y: W[0] - U[2], z: U[1] - V[0] } : U[0] > V[1] && U[0] > W[2] ? { w: V[2] - W[1], x: 1 + U[0] - V[1] - W[2], y: V[0] + U[1], z: W[0] + U[2] } : V[1] > W[2] ? { w: W[0] - U[2], x: V[0] + U[1], y: 1 + V[1] - U[0] - W[2], z: W[1] + V[2] } : { w: U[1] - V[0], x: W[0] + U[2], y: W[1] + V[2], z: 1 + W[2] - U[0] - V[1] }, l = hypot(q.x, q.y, q.z, q.w); for (const n in q) q[n] /= l;
    list.push({ x0: p[0] - far[0], x1: p[0] + far[0], y0: p[1] - far[1], y1: p[1] + far[1], z0: p[2] - far[2], z1: p[2] + far[2], q, e, p: { x: p[0], y: p[1], z: p[2] }, soft: true }); } list.time = time; return S.boxes = list; }
  // Дед толкает стенку или лезет сквозь неё: эту стенку камера не замечает ещё чуть-чуть после, иначе она прыгнула бы ему в затылок. Тогда его видно тенью на бумаге. men: за кем эта камера
  const touched = new WeakMap(); function walls(men) {
    if (!me.live || !men.length || S.box[2] > .5 || S.box[3] < 1.8 || men.every(o => hypot(o.x - S.mid.x, -o.z - S.mid.z) > S.reach + 16)) return NONE; const list = boxes(), skip = [false, false];
    for (const o of men) { let own = touched.get(o); if (!own) touched.set(o, own = [-9, -9]); if (hypot(o.x - S.mid.x, -o.z - S.mid.z) < S.reach + 1) for (const n of [0, 1]) for (let j = n * m; j <= (n + 1) * m; j++) for (let i = 0; i <= nx; i++) { const k = id(i, j) * 3; if (hypot(v[k] - o.x, v[k + 1] - max(o.y + .1, min(o.y + 1.1, v[k + 1])), v[k + 2] + o.z) < PAPER.touch) own[n] = time; } for (const n of [0, 1]) if (time - own[n] < PAPER.past) skip[n] = true; }
    return skip[0] || skip[1] ? list.filter((_, i) => !skip[i >> 1]) : list;
  }
  const me = { S, t, nx, m, wide, high, open, turn, home, place, field, halves, set: PAPER, live: false, fresh: true, step, stand, balls, walls, boxes, get quiet() { return S.asleep; } }; stand(); measure(); show(0); return me;
}

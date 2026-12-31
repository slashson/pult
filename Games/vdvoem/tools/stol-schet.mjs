// Счёт света стола: копия public/svet-schet.js, которая понимает повёрнутые ящики. rot: { x, z, c, s } у ящика: lo и hi это ящик, стоящий ровно, а потом он повёрнут вокруг точки x, z. Всё остальное слово в слово.
const out3 = (r, x, z) => [r.x + (x - r.x) * r.c + (z - r.z) * r.s, r.z - (x - r.x) * r.s + (z - r.z) * r.c], in3 = (r, x, z) => [r.x + (x - r.x) * r.c - (z - r.z) * r.s, r.z + (x - r.x) * r.s + (z - r.z) * r.c];
const wide = b => { if (!b.rot) return [b.lo[0], b.lo[2], b.hi[0], b.hi[2]]; const P = [[b.lo[0], b.lo[2]], [b.lo[0], b.hi[2]], [b.hi[0], b.lo[2]], [b.hi[0], b.hi[2]]].map(p => out3(b.rot, ...p)); return [min(...P.map(p => p[0])), min(...P.map(p => p[1])), max(...P.map(p => p[0])), max(...P.map(p => p[1]))]; };
// Счёт света заранее. Для каждой точки неподвижных ящиков: сколько к ней приходит от неба, от ламп, от лавы и от освещённых солнцем соседей, видно ли ей солнце.
// То же самое по точкам воздуха: этим светятся деды и вещи. Без three и без страницы: считает и tools/svet-karta.mjs, и отдельный поток браузера, если карту забыли пересчитать.
// Оси как на экране: z уже с обратным знаком. Свет везде поделён на пи: цвет поверхности умножить на него, и это готовый цвет.
const VERSION = 1, { min, max, abs, sqrt, ceil, floor, cos, sin, PI, pow, hypot } = Math;
export const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], AXES = [[2, 1], [0, 2], [0, 1]]; // стороны ящика и вдоль каких осей лежит её рисунок

/* небо: одни и те же числа здесь и в шейдере (svet.js) */
const lin = hex => [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : pow((c + .055) / 1.055, 2.4); }), times = (c, k) => c.map(v => v * k), unit = v => { const l = hypot(...v); return v.map(x => x / l); };
export const SKY = {
  way: unit([-9, 8.6, 5]), sun: times(lin('#ffe6cb'), 2.6), // откуда светит солнце и сколько
  top: times(lin('#6d9be0'), .85), rim: times(lin('#eec3b6'), .80), gold: times(lin('#ffd09a'), 1.45), under: times(lin('#d9b3ac'), .62), // зенит, край неба, край у солнца, то, что под площадкой
  lamp: times(lin('#ffcfa6'), 3.6), lava: times(lin('#ff6418'), 9),
};
export function sky(d, out) {
  const { way, top, rim, gold, under } = SKY, h = d[1], flat = hypot(d[0], d[2]) || 1e-6, side = .5 + .5 * (d[0] * way[0] + d[2] * way[2]) / (flat * hypot(way[0], way[2])), s = max(0, d[0] * way[0] + d[1] * way[1] + d[2] * way[2]), up = pow(max(0, h), .5), low = min(1, max(0, -h / .3)), dip = low * low * (3 - 2 * low), near = side * side, halo = .22 * pow(s, 6) + .35 * pow(s, 40);
  for (let i = 0; i < 3; i++) { const edge = rim[i] + (gold[i] - rim[i]) * near, over = edge + (top[i] - edge) * up; out[i] = over + (under[i] * (.75 + .5 * near) - over) * dip + gold[i] * halo * (1 - dip); } return out;
}

/* рисунок света на гранях: где на общей картинке лежит каждая сторона каждого ящика. Один и тот же порядок ящиков даёт одну и ту же раскладку */
export function layout(boxes, res) {
  const list = []; boxes.forEach((b, i) => { if (!b.draw) return; for (let k = 0; k < 6; k++) { if (k === 3 && b.lo[1] <= 0) continue; const [u, v] = AXES[k >> 1], nu = max(2, ceil((b.hi[u] - b.lo[u]) * res - .01) + 1), nv = max(2, ceil((b.hi[v] - b.lo[v]) * res - .01) + 1), turn = nv > nu; list.push({ i, k, nu, nv, turn, w: (turn ? nv : nu) + 2, h: (turn ? nu : nv) + 2, x: 0, y: 0 }); } });
  const order = [...list].sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i || a.k - b.k), area = list.reduce((s, c) => s + c.w * c.h, 0), W = max(...list.map(c => c.w), 256, ceil(sqrt(area * 1.06) / 64) * 64);
  let line = [[0, 0, W]], H = 0; // верхний край уже уложенного: [x, y, ширина]
  for (const c of order) {
    let best = null; for (let i = 0; i < line.length; i++) { const x = line[i][0]; if (x + c.w > W) break; let y = 0, left = c.w; for (let j = i; left > 0; j++) { y = max(y, line[j][1]); left -= line[j][2]; } if (!best || y < best[1]) best = [x, y]; }
    const [x, y] = best; c.x = x + 1; c.y = y + 1; H = max(H, y + c.h); const next = []; for (const s of line) { const a = s[0], b = a + s[2]; if (b <= x || a >= x + c.w) { next.push(s); continue; } if (a < x) next.push([a, s[1], x - a]); if (b > x + c.w) next.push([x + c.w, s[1], b - x - c.w]); } next.push([x, y + c.h, c.w]); next.sort((a, b) => a[0] - b[0]);
    line = []; for (const s of next) { const p = line.at(-1); if (p && p[1] === s[1]) p[2] += s[2]; else line.push(s); }
  }
  const of = new Map(list.map(c => [c.i * 6 + c.k, c])); return { list, of, w: W, h: ceil(H / 4) * 4, res };
}
// Точка картинки света для точки p на стороне k ящика b
export function spot(map, b, i, k, p) {
  const c = map.of.get(i * 6 + k); if (!c) return null; const [u, v] = AXES[k >> 1], s = min(1, max(0, (p[u] - b.lo[u]) / (b.hi[u] - b.lo[u]))) * (c.nu - 1) + .5, t = min(1, max(0, (p[v] - b.lo[v]) / (b.hi[v] - b.lo[v]))) * (c.nv - 1) + .5;
  return [(c.x + (c.turn ? t : s)) / map.w, (c.y + (c.turn ? s : t)) / map.h];
}

// Сумма всего, от чего зависит свет: поменялся уровень или эти числа, и старая карта уже не подходит
export function sum({ boxes, lamps, lava, room }, how) {
  let a = 0x811c9dc5, b = 0x9e3779b9; const add = v => { const n = Math.round(v * 1000) | 0; a = Math.imul(a ^ n, 0x01000193); b = Math.imul(b ^ (n + 0x7f4a7c15 | 0), 0x85ebca6b); b ^= b >>> 13; };
  add(VERSION); for (const k in SKY) SKY[k].forEach(add); for (const b of boxes) { b.lo.forEach(add); b.hi.forEach(add); b.color.forEach(add); add(b.draw ? 1 : 0); } for (const l of lamps) [...l.at, l.power, ...l.size, ...(l.color ?? [])].forEach(add); for (const z of lava) z.forEach(add); room.forEach(add); how.forEach(add); return `${(a >>> 0).toString(16)}-${(b >>> 0).toString(16)}`;
}

const CLOSE = 1.6; // ближе этого сосед заслоняет сильнее, чем по правде: тень в стыке гуще
const TALL = 1; // лава чуть выпуклая: жар и всплески светят на пол рядом. Плоская не осветила бы его вовсе
// Лучи: ящики разложены по клеткам пола, луч идёт от клетки к клетке. Пол и лава считаются отдельно, они везде
function makeRays({ boxes, lava, room }) {
  const CELL = 2, solid = boxes.map((b, i) => ({ ...b, i })).filter(b => b.i), n = solid.length, B = new Float64Array(n * 6), X0 = room[0] - 2, Z0 = room[1] - 2, nx = ceil((room[2] + 2 - X0) / CELL), nz = ceil((room[3] + 2 - Z0) / CELL), lists = Array.from({ length: nx * nz }, () => []), top = new Float32Array(nx * nz); let high = 0;
  solid.forEach((b, j) => { B.set([...b.lo, ...b.hi], j * 6); high = max(high, b.hi[1]); const c = (v, o, m) => min(m - 1, max(0, floor((v - o) / CELL))); const E = wide(b); for (let z = c(E[1] - 1e-3, Z0, nz); z <= c(E[3] + 1e-3, Z0, nz); z++) for (let x = c(E[0] - 1e-3, X0, nx); x <= c(E[2] + 1e-3, X0, nx); x++) { lists[z * nx + x].push(j); top[z * nx + x] = max(top[z * nx + x], b.hi[1]); } });
  const from = new Int32Array(nx * nz + 1), items = []; lists.forEach((l, i) => { from[i] = items.length; items.push(...l); }); from[nx * nz] = items.length; const IT = Int32Array.from(items), seen = new Int32Array(n), ids = Int32Array.from(solid, b => b.i), F = boxes[0], R = solid.map(b => b.rot ?? null); let turn = 0;
  const hit = { t: 0, i: -1, k: 0, lava: false }; // чем кончился луч: ящик i, сторона k. i = -1: небо
  function cast(wx, oy, wz, ax0, dy, az0, far = 1e9) {
    let ox = wx, oz = wz, dx = ax0, dz = az0;
    if (abs(dx) < 1e-7) dx = 1e-7; if (abs(dy) < 1e-7) dy = 1e-7; if (abs(dz) < 1e-7) dz = 1e-7; const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let best = far, box = -1, side = 0; turn++;
    if (dy < 0) { const t = -oy * iy, x = ox + dx * t, z = oz + dz * t; if (t < best && x > F.lo[0] && x < F.hi[0] && z > F.lo[2] && z < F.hi[2]) { best = t; box = 0; side = 2; } }
    if (oy < high || dy < 0) {
      let cx = floor((ox - X0) / CELL), cz = floor((oz - Z0) / CELL); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, stepx = CELL * abs(ix), stepz = CELL * abs(iz); let tx = (X0 + (cx + (dx > 0 ? 1 : 0)) * CELL - ox) * ix, tz = (Z0 + (cz + (dz > 0 ? 1 : 0)) * CELL - oz) * iz, t = 0;
      while (cx >= 0 && cx < nx && cz >= 0 && cz < nz) {
        const out = tx < tz ? tx : tz, y0 = oy + dy * t, y1 = oy + dy * (out < best ? out : best), c = cz * nx + cx;
        if ((y0 < y1 ? y0 : y1) <= top[c]) for (let q = from[c], e = from[c + 1]; q < e; q++) {
          const j = IT[q]; if (seen[j] === turn) continue; seen[j] = turn; const o = j * 6;
          let px = ox, pz = oz, ex = dx, ez = dz, jx = ix, jz = iz; const w3 = R[j]; if (w3) { const qx = ox - w3.x, qz = oz - w3.z; px = w3.x + qx * w3.c - qz * w3.s; pz = w3.z + qx * w3.s + qz * w3.c; ex = dx * w3.c - dz * w3.s; ez = dx * w3.s + dz * w3.c; if (abs(ex) < 1e-7) ex = 1e-7; if (abs(ez) < 1e-7) ez = 1e-7; jx = 1 / ex; jz = 1 / ez; }
          let a = (B[o] - px) * jx, b = (B[o + 3] - px) * jx, n0, f; if (a < b) { n0 = a; f = b; } else { n0 = b; f = a; } let ax = 0;
          a = (B[o + 1] - oy) * iy; b = (B[o + 4] - oy) * iy; if (a > b) { const w = a; a = b; b = w; } if (a > n0) { n0 = a; ax = 1; } if (b < f) f = b;
          a = (B[o + 2] - pz) * jz; b = (B[o + 5] - pz) * jz; if (a > b) { const w = a; a = b; b = w; } if (a > n0) { n0 = a; ax = 2; } if (b < f) f = b;
          if (n0 < best && n0 > -2e-3 && f > n0 + 1e-5 && f > 1e-4) { best = n0 < 0 ? 0 : n0; box = ids[j]; side = ax * 2 + ((ax === 0 ? ex : ax === 1 ? dy : ez) > 0 ? 1 : 0); }
        }
        if (best <= out) break; t = out; if (dy > 0 && oy + dy * t > high) break; if (tx < tz) { cx += sx; tx += stepx; } else { cz += sz; tz += stepz; }
      }
    }
    hit.lava = false; for (let q = 0; q < lava.length; q++) { const z = lava[q]; let a = (z[0] - ox) * ix, b = (z[2] - ox) * ix, n0 = a < b ? a : b, f = a < b ? b : a; a = (.0 - oy) * iy; b = (TALL - oy) * iy; n0 = max(n0, min(a, b)); f = min(f, max(a, b)); a = (z[1] - oz) * iz; b = (z[3] - oz) * iz; n0 = max(n0, min(a, b)); f = min(f, max(a, b)); if (f > max(n0, 1e-4) && n0 < best) { best = max(0, n0); hit.lava = true; } }
    hit.t = best; hit.i = box; hit.k = side; return best;
  }
  const inside = (x, y, z, but) => { const cx = floor((x - X0) / CELL), cz = floor((z - Z0) / CELL); if (y < 0 && x > F.lo[0] && x < F.hi[0] && z > F.lo[2] && z < F.hi[2]) return true; if (cx < 0 || cz < 0 || cx >= nx || cz >= nz) return false; const c = cz * nx + cx; for (let q = from[c]; q < from[c + 1]; q++) { const j = IT[q], o = j * 6, [X, Z] = R[j] ? in3(R[j], x, z) : [x, z]; if (ids[j] !== but && X > B[o] - 1e-6 && X < B[o + 3] + 1e-6 && y > B[o + 1] - 1e-6 && y < B[o + 4] + 1e-6 && Z > B[o + 2] - 1e-6 && Z < B[o + 5] + 1e-6) return true; } return false; };
  return { cast, hit, inside };
}

// Направления: ровно по полусфере, гуще там, куда смотрит поверхность. Одни на все точки: шума нет совсем
const GOLD = PI * (3 - sqrt(5)), half = n => Array.from({ length: n }, (_, i) => { const r = sqrt((i + .5) / n), a = i * GOLD; return [r * cos(a), r * sin(a), sqrt(1 - (i + .5) / n)]; }), ball = n => Array.from({ length: n }, (_, i) => { const y = 1 - (i + .5) / n * 2, r = sqrt(1 - y * y), a = i * GOLD; return [r * cos(a), y, r * sin(a)]; });
const turned = (list, n) => { const a = n.findIndex(Boolean), u = (a + 1) % 3, v = (a + 2) % 3; return list.map(([x, y, z]) => { const d = [0, 0, 0]; d[a] = z * n[a]; d[u] = x; d[v] = y; return d; }); };

// world: { boxes: [{ lo, hi, color, draw }] первый ящик пол, lamps: [{ at, size, power }], lava: [[x0, z0, x1, z1]], room: [x0, z0, x1, z1] }
// how: { res точек на клетку, rays лучей на точку, soft проб солнца, air: { step, rays } }. part: { i, n } считать только свою долю: так работу делят между потоками
export function bake(world, how, part = { i: 0, n: 1 }, tell = () => {}) {
  const { boxes, lamps, room } = world, rays = makeRays(world), { cast, hit, inside } = rays, { way, sun, lamp } = SKY, coarse = layout(boxes.map(b => ({ ...b, draw: true })), 1), rough = new Float32Array(coarse.w * coarse.h * 4), c3 = [0, 0, 0], skies = new Map();
  const a = unit([way[2], 0, -way[0]]), b = [way[1] * a[2] - way[2] * a[1], way[2] * a[0] - way[0] * a[2], way[0] * a[1] - way[1] * a[0]], disc = n => Array.from({ length: n }, (_, i) => { const r = sqrt((i + .5) / n) * .035, q = i * GOLD, x = r * cos(q), y = r * sin(q); return unit([0, 1, 2].map(k => way[k] + a[k] * x + b[k] * y)); });
  const seenSun = (x, y, z, list) => { let n = 0; for (let i = 0; i < list.length; i++) { const d = list[i]; if (cast(x, y, z, d[0], d[1], d[2]) >= 1e9) n++; if (i === 5 && (n === 0 || n === 6)) return n / 6; } return n / list.length; }; // крайние пробы согласны: дальше не считаем
  const near = (x, z) => lamps.filter(l => abs(l.at[0] - x) < 13 && abs(l.at[2] - z) < 13), bulbs = (x, y, z, n, list, out) => { for (const l of list) { const dx = l.at[0] - x, dy = l.at[1] - l.size[1] / 2 - .02 - y, dz = l.at[2] - z, d2 = dx * dx + dy * dy + dz * dz, d = sqrt(d2); if (d > 11 || d < 1e-3) continue; const facing = (dx * n[0] + dy * n[1] + dz * n[2]) / d; if (facing <= 0) continue; const t = cast(x, y, z, dx / d, dy / d, dz / d, d - .03); if (t < d - .04 && !hit.lava) continue; const w = max(0, 1 - pow(d / 11, 4)), e = l.power * .16 * facing * (.4 + .6 * max(0, dy / d)) * w * w / (d2 + .35); for (let i = 0; i < 3; i++) out[i] += (l.color ?? lamp)[i] * e; } };
  // Одна точка: небо и соседи по лучам. dirs: куда смотреть
  const skyOf = (d, dirs, i) => { let s = skies.get(dirs); if (!s) { s = new Float32Array(dirs.length * 3); dirs.forEach((q, j) => s.set(sky(q, c3), j * 3)); skies.set(dirs, s); } return s; };
  const ray = (x, y, z, d, S, i, out) => { cast(x, y, z, d[0], d[1], d[2]); out[3] = 0; if (hit.lava) { out[0] = out[1] = out[2] = 0; out[3] = 1; return; } if (hit.i < 0) { out[0] = S[i * 3]; out[1] = S[i * 3 + 1]; out[2] = S[i * 3 + 2]; return; }
    const q = boxes[hit.i], c = coarse.of.get(hit.i * 6 + hit.k); if (!c) { out[0] = out[1] = out[2] = 0; return; } const ax = hit.k >> 1, u = ax === 0 ? 2 : 0, v = ax === 1 ? 2 : 1, wx = x + d[0] * hit.t, wz = z + d[2] * hit.t, [hx, hz] = q.rot ? in3(q.rot, wx, wz) : [wx, wz], px = u === 0 ? hx : hz, py = v === 1 ? y + d[1] * hit.t : hz; let s = Math.round((px - q.lo[u]) / (q.hi[u] - q.lo[u]) * (c.nu - 1)), t = Math.round((py - q.lo[v]) / (q.hi[v] - q.lo[v]) * (c.nv - 1)); s = s < 0 ? 0 : s >= c.nu ? c.nu - 1 : s; t = t < 0 ? 0 : t >= c.nv ? c.nv - 1 : t; const o = ((c.y + (c.turn ? s : t)) * coarse.w + c.x + (c.turn ? t : s)) * 4; out[0] = rough[o]; out[1] = rough[o + 1]; out[2] = rough[o + 2]; out[3] = rough[o + 3]; };
  const spun = (q, k) => { const n = SIDES[k], r = q.rot; return r ? [n[0] * r.c + n[2] * r.s, n[1], n[2] * r.c - n[0] * r.s] : n; }, lists = new Map(), aim = (q, k, dirs) => { const r = q.rot; if (!r) return dirs[k]; const key = `${r.c} ${r.s} ${k} ${dirs[k].length}`; if (!lists.has(key)) lists.set(key, dirs[k].map(([x, y, z]) => [x * r.c + z * r.s, y, z * r.c - x * r.s])); return lists.get(key); };
  const grid = (map, c, fn) => { const q = boxes[c.i], n = SIDES[c.k], N3 = spun(q, c.k), ax = c.k >> 1, [u, v] = AXES[ax], p = [0, 0, 0]; p[ax] = (n[ax] > 0 ? q.hi : q.lo)[ax] + n[ax] * .004; for (let t = 0; t < c.nv; t++) for (let s = 0; s < c.nu; s++) { p[u] = q.lo[u] + (q.hi[u] - q.lo[u]) * s / (c.nu - 1); p[v] = q.lo[v] + (q.hi[v] - q.lo[v]) * t / (c.nv - 1); if (s === 0) p[u] += .004; if (s === c.nu - 1) p[u] -= .004; if (t === 0) p[v] += .004; if (t === c.nv - 1) p[v] -= .004; if (q.rot) { const w = out3(q.rot, p[0], p[2]); fn([w[0], p[1], w[1]], N3, (c.y + (c.turn ? s : t)) * map.w + c.x + (c.turn ? t : s), s, t); continue; } fn(p, n, (c.y + (c.turn ? s : t)) * map.w + c.x + (c.turn ? t : s), s, t); } };
  const gather = (p, dirs, out, tight = 0) => { const S = skyOf(0, dirs), n = dirs.length; let r = 0, g = 0, b = 0, l = 0; for (let i = 0; i < n; i++) { ray(p[0], p[1], p[2], dirs[i], S, i, Q); const k = tight && hit.i >= 0 && hit.t < CLOSE ? 1 - tight * (1 - hit.t / CLOSE) : 1; if (tight && hit.i >= 0) { const m = Q[0] * .3 + Q[1] * .55 + Q[2] * .15; for (let j = 0; j < 3; j++) Q[j] = max(0, m + (Q[j] - m) * 1.7); } r += Q[0] * k; g += Q[1] * k; b += Q[2] * k; l += Q[3]; } out[0] = r / n; out[1] = g / n; out[2] = b / n; out[3] = l / n; }, Q = [0, 0, 0, 0], E = [0, 0, 0, 0];

  // Сначала грубо, по точке на клетку: сколько света отдаёт каждая сторона с учётом трёх отскоков. Этим светятся соседи
  { const direct = new Float32Array(rough.length), ok = new Uint8Array(coarse.w * coarse.h), few = SIDES.map(n => turned(half(how.bounce), n)), dots = disc(6);
    for (const c of coarse.list) { const n = spun(boxes[c.i], c.k), f = max(0, n[0] * way[0] + n[1] * way[1] + n[2] * way[2]), q = boxes[c.i], [u, v] = AXES[c.k >> 1], list = near((q.lo[0] + q.hi[0]) / 2, (q.lo[2] + q.hi[2]) / 2), big = q.rot || max(q.hi[0] - q.lo[0], q.hi[2] - q.lo[2]) > 8; grid(coarse, c, (p, n, o) => { if (inside(p[0], p[1], p[2], c.i)) return; ok[o] = 1; E[0] = E[1] = E[2] = 0; const e = f ? f * seenSun(p[0], p[1], p[2], dots) : 0; bulbs(p[0], p[1], p[2], n, big ? near(p[0], p[2]) : list, E); for (let i = 0; i < 3; i++) direct[o * 4 + i] = E[i] + sun[i] * e; }); }
    const light = Float32Array.from(direct), give = () => { for (const c of coarse.list) { const col = boxes[c.i].color, lum = col[0] * .5 + col[1] * .35 + col[2] * .15; grid(coarse, c, (p, n, o) => { for (let i = 0; i < 3; i++) rough[o * 4 + i] = light[o * 4 + i] * col[i]; rough[o * 4 + 3] = light[o * 4 + 3] * lum; }); } };
    for (let pass = 0; pass < how.passes; pass++) { give(); for (const c of coarse.list) grid(coarse, c, (p, n, o) => { if (!ok[o]) return; gather(p, aim(boxes[c.i], c.k, few), E); for (let i = 0; i < 4; i++) light[o * 4 + i] = direct[o * 4 + i] + E[i]; }); tell('отскок', pass); } give(); }

  // Потом начисто
  const map = layout(boxes, how.res), out = { w: map.w, h: map.h, light: new Float32Array(map.w * map.h * 4), sun: new Float32Array(map.w * map.h), ok: new Uint8Array(map.w * map.h) }, many = SIDES.map(n => turned(half(how.rays), n)), dots = disc(how.soft); let row = 0;
  for (const c of map.list) { const n = spun(boxes[c.i], c.k), f = n[0] * way[0] + n[1] * way[1] + n[2] * way[2]; let mine = false, last = -1; grid(map, c, (p, n, o, s, t) => { if (t !== last) { last = t; mine = row++ % part.n === part.i; } if (!mine || inside(p[0], p[1], p[2], c.i)) return; gather(p, aim(boxes[c.i], c.k, many), E, .8); bulbs(p[0], p[1], p[2], n, near(p[0], p[2]), E); for (let i = 0; i < 4; i++) out.light[o * 4 + i] = E[i]; out.sun[o] = f > 0 ? seenSun(p[0], p[1], p[2], dots) : 0; out.ok[o] = 1; }); }
  // Воздух: снизу и сверху по цвету, сбоку на сколько ярче. Три числа на точку: up (свет сверху, наклон по x), down (снизу, наклон по z), lava (откуда светит лава и сколько)
  const air = airGrid(room, how.air.step), full = ball(how.air.rays), S = skyOf(0, full), N = full.length; Object.assign(out, { air, up: new Float32Array(air.n * 4), down: new Float32Array(air.n * 4), hot: new Float32Array(air.n * 4), free: new Uint8Array(air.n) });
  for (let j = 0, o = 0; j < air.ny; j++) for (let k = 0; k < air.nz; k++) { const mine = row++ % part.n === part.i; for (let i = 0; i < air.nx; i++, o++) { if (!mine) continue; const x = air.x0 + (i + .5) * air.step, z = air.z0 + (k + .5) * air.step, y = airY(j); if (inside(x, y, z, -1)) continue; out.free[o] = 1; const u = [0, 0, 0], d = [0, 0, 0]; let hx = 0, hz = 0, lum = 0, l0 = 0, lx = 0, ly = 0, lz = 0;
    for (let q = 0; q < N; q++) { const v = full[q]; ray(x, y, z, v, S, q, Q); const m = Q[0] * .3 + Q[1] * .55 + Q[2] * .15, to = v[1] > 0 ? u : d, w = abs(v[1]); to[0] += Q[0] * w; to[1] += Q[1] * w; to[2] += Q[2] * w; lum += m; hx += m * v[0]; hz += m * v[2]; l0 += Q[3]; lx += Q[3] * v[0]; ly += Q[3] * v[1]; lz += Q[3] * v[2]; }
    const L = [[0, 1, 0], [0, -1, 0]].map(n => { const e = [0, 0, 0]; bulbs(x, y, z, n, near(x, z), e); return e; }); for (let i = 0; i < 3; i++) { out.up[o * 4 + i] = u[i] * 4 / N + L[0][i]; out.down[o * 4 + i] = d[i] * 4 / N + L[1][i] + L[0][i] * .15; } const m = max(lum / N, 1e-4); out.up[o * 4 + 3] = 2 * hx / N / m; out.down[o * 4 + 3] = 2 * hz / N / m; out.hot.set([2 * lx / N, 2 * ly / N, 2 * lz / N, l0 / N], o * 4); } }
  return out;
}
// Слои воздуха: у пола через полклетки, выше четырёх через одну. Так в низкой трубе есть свои точки
export const LOW = 8, TOP = 12, airY = j => j < LOW ? (j + .5) * .5 : LOW * .5 + (j - LOW + .5);
export const airGrid = (room, step) => { const nx = ceil((room[2] - room[0]) / step), nz = ceil((room[3] - room[1]) / step), ny = LOW + TOP; return { x0: room[0], z0: room[1], step, nx, ny, nz, n: nx * ny * nz }; };

// Собрать доли потоков в одно и залатать дыры: точки под ящиками и внутри стен берут свет у ближних соседей, иначе у края стены вылезла бы чёрная кайма
export function finish(world, how, parts) {
  const map = layout(world.boxes, how.res), first = parts[0]; for (const p of parts.slice(1)) { for (const k of ['light', 'sun', 'up', 'down', 'hot']) { const a = first[k], b = p[k]; for (let i = 0; i < a.length; i++) a[i] += b[i]; } for (const k of ['ok', 'free']) for (let i = 0; i < first[k].length; i++) first[k][i] |= p[k][i]; }
  const { w, light, sun, ok } = first;
  // Грань целиком спрятана за соседом: по шву её всё равно видно ниточкой, поэтому не чёрная, а как остальные грани ящика
  const mean = new Map(); for (const c of map.list) { const W = c.turn ? c.nv : c.nu, H = c.turn ? c.nu : c.nv, m = mean.get(c.i) ?? [0, 0, 0, 0, 0, 0]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (c.y + y) * w + c.x + x; if (!ok[o]) continue; for (let q = 0; q < 4; q++) m[q] += light[o * 4 + q]; m[4] += sun[o]; m[5]++; } mean.set(c.i, m); }
  for (const c of map.list) { const W = c.turn ? c.nv : c.nu, H = c.turn ? c.nu : c.nv; let left = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!ok[(c.y + y) * w + c.x + x]) left.push([x, y]);
    for (let round = 0; left.length && round < 400; round++) { const done = [], rest = []; for (const [x, y] of left) { let n = 0; const s = [0, 0, 0, 0, 0]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const o = (c.y + Y) * w + c.x + X; if (!ok[o]) continue; const k = i && j ? .7 : 1; n += k; for (let q = 0; q < 4; q++) s[q] += light[o * 4 + q] * k; s[4] += sun[o] * k; } if (n) done.push([(c.y + y) * w + c.x + x, s.map(v => v / n)]); else rest.push([x, y]); } if (!done.length) break; for (const [o, s] of done) { light.set(s.slice(0, 4), o * 4); sun[o] = s[4]; ok[o] = 1; } left = rest; }
    if (left.length) { const m = mean.get(c.i); if (m[5]) for (const [x, y] of left) { const o = (c.y + y) * w + c.x + x; for (let q = 0; q < 4; q++) light[o * 4 + q] = m[q] / m[5]; sun[o] = m[4] / m[5]; } }
    for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) if (x < 0 || y < 0 || x === W || y === H) { const o = (c.y + y) * w + c.x + x, q = (c.y + min(H - 1, max(0, y))) * w + c.x + min(W - 1, max(0, x)); for (let i = 0; i < 4; i++) light[o * 4 + i] = light[q * 4 + i]; sun[o] = sun[q]; } }
  const { air, free, up, down, hot } = first, { nx, ny, nz } = air; for (let round = 0; round < 3; round++) { const done = []; for (let j = 0, o = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++, o++) { if (free[o]) continue; let n = 0; const s = new Float64Array(12), add = q => { if (!free[q]) return; n++; for (let e = 0; e < 4; e++) { s[e] += up[q * 4 + e]; s[4 + e] += down[q * 4 + e]; s[8 + e] += hot[q * 4 + e]; } }; if (i) add(o - 1); if (i < nx - 1) add(o + 1); if (k) add(o - nx); if (k < nz - 1) add(o + nx); if (!n) { if (j) add(o - nx * nz); if (j < ny - 1) add(o + nx * nz); } if (n) done.push([o, s.map(v => v / n)]); } for (const [o, s] of done) { free[o] = 1; up.set(s.slice(0, 4), o * 4); down.set(s.slice(4, 8), o * 4); hot.set(s.slice(8), o * 4); } }
  return first;
}
// Место игры в том виде, в каком его понимает счёт. colors: цвета видов из stage.js или функция «ящик → цвет»
export function worldOf(place, colors) {
  const hue = typeof colors === 'function' ? colors : s => s.color ?? colors[s.look], boxes = place.solids.map(s => ({ lo: [s.x0, s.y0, -s.z1], hi: [s.x1, s.y1, -s.z0], color: lin(hue(s) ?? '#888888').map(v => v * .88), draw: !s.hidden })), r = place.room;
  return { boxes, room: [r.x0, -r.z1, r.x1, -r.z0], lamps: [...(place.lamps ?? []), ...(place.lights ?? [])].map(l => ({ at: [l.x, l.y, -l.z], size: l.size ?? [.1, .1, .1], power: l.power ?? 3, ...(l.color ? { color: lin(l.color) } : {}) })), lava: (place.deadly ?? []).map(d => [d.x0, -d.z1, d.x1, -d.z0]) };
}
export const FINE = { res: 5, rays: 256, soft: 24, bounce: 128, passes: 3, air: { step: 1, rays: 128 } }, QUICK = { res: 2, rays: 28, soft: 6, bounce: 20, passes: 1, air: { step: 2, rays: 28 } }; // начисто: заранее, в файл; наскоро: прямо в игре, когда файл устарел
export const keyOf = (world, how) => sum(world, [how.res, how.rays, how.soft, how.bounce, how.passes, how.air.step, how.air.rays]);

// Пакет муки у теста: мятая бумага, осевшие бока, верх закатан в тугой валик и прижат скотчем, внутрь не залезть.
// Печать лежит двумя отдельными картинками, их можно просто заменить: muka-licevaya.png (1000×1200, две широкие стороны) и muka-bok.png (1090×1200, две боковые).
// Подойдёт любой размер с теми же пропорциями. Где прозрачно, видна бумага. Подключает stol-vid.js: PAKET в одежду вещей, makePaket после сборки.
import * as T from './lib/three.js';
import { col, hash, paint } from './stol-lepka.js';
import { pack } from './materialy.js';
import { matte } from './stol-svet.js';
import { AGE } from './stol-starost.js';

const { min, max, hypot, cos, sin, abs, exp, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k, step = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const old = (g, kind, seed = 0) => { const k = g.attributes.aKind, v = -(200 + AGE.indexOf(kind) * 10 + seed % 10); for (let i = 0; i < k.count; i++) k.setY(i, v); return g; };
const PAPER = '#e9e0cc', INNER = '#cdb48c';
const FRONT = [1000, 1200], SIDE = [1090, 1200], GAP = 8, SHEET = [FRONT[0] + SIDE[0] + GAP * 3, FRONT[1] + GAP * 2];

/* ---------- форма ---------- */
// Мерим от середины дна. HX: к лицу и назад (лицо смотрит на x−), HZ: вбок. По кругу четыре стороны, между ними скруглённые углы
const HX = 1.25, HZ = 1.15, R = .17, SEG = 18, ARC = 4, PRINT = [.20, 2.76], ROLL = 3.30;
// [высота, полутолщина, полуширина, радиус угла]
const ROWS = [[0, 1.12, 1.03, .10], [.05, 1.20, 1.11, .14], [.12, HX, HZ, R]]; { const n = 21; for (let i = 0; i <= n; i++) ROWS.push([mix(PRINT[0], PRINT[1], i / n), HX, HZ, R]); } ROWS.push([2.81, 1.225, HZ, .15], [2.86, 1.14, HZ, .12], [2.93, .97, HZ, .09], [3.01, .77, HZ, .07], [3.09, .57, HZ, .05], [3.17, .37, HZ, .035], [3.24, .19, HZ, .03], [3.31, .08, HZ, .03], [3.42, .05, HZ, .03]);
const N = 4 * (SEG + ARC), ROUND = 2 * (2 * (HX - R) + 2 * (HZ - R)) + 2 * PI * R;
// Точка следа номер i: место, куда смотрит, путь по кругу, сторона (0 x+, 1 z−, 2 x−, 3 z+) и доля вдоль неё
const WAY = Array.from({ length: N + 1 }, (_, i) => { const k = i % N, f = Math.floor(k / (SEG + ARC)), j = k % (SEG + ARC), flat = j <= SEG, u = flat ? j / SEG : 1, turn = flat ? 0 : (j - SEG) / ARC, half = f % 2 ? HX - R : HZ - R; return { f, u, turn, s: (f >> 1) * (2 * (HX - R) + 2 * (HZ - R)) + (f % 2) * 2 * (HZ - R) + f * R * PI / 2 + u * half * 2 + turn * R * PI / 2 + (i === N ? ROUND : 0) }; });
const NORMAL = [[1, 0], [0, -1], [-1, 0], [0, 1]], RIGHT = [[0, -1], [-1, 0], [0, 1], [1, 0]];
// Заломы: прямые острые складки вразброс, у плеч гуще. Одни внутрь, другие наружу
const FOLDS = Array.from({ length: 84 }, (_, i) => { const high = hash(i, 3), low = i < 20; return { s: hash(i, 1) * ROUND, y: low ? 2.15 + .85 * high : i < 30 ? .12 + .5 * high : .3 + 2.5 * high, a: (hash(i, 5) - .5) * (low ? 2.6 : 5.2) + (low ? PI / 2 : 0), l: (low ? .32 : .30) + .55 * hash(i, 7), w: .05 + .06 * hash(i, 9), k: (hash(i, 11) < .62 ? -1 : .7) * (.05 + .06 * hash(i, 13)) * (i < 58 ? 1 : .6) * (low ? 1.25 : 1) }; });
const crumple = (s, y) => { let h = 0; for (const f of FOLDS) { let d = s - f.s; d -= Math.round(d / ROUND) * ROUND; const c = cos(f.a), q = sin(f.a), e = y - f.y, along = (d * c + e * q) / f.l, off = abs(e * c - d * q); if (abs(along) > 1 || off > .5) continue; h += f.k * (1 - along * along) * (exp(-off / f.w) - .30 * exp(-off / (f.w * 4))); } return h; };
const nod = y => .075 * step(1.6, 3.4, y); // верх чуть сбит набок
function spot(i, y, hx, hz, r) {
  const { f, u, turn, s } = WAY[i], [nx, nz] = NORMAL[f], [rx, rz] = RIGHT[f], m = NORMAL[(f + 1) % 4], q = min(r, hx, hz), out = f % 2 ? hz : hx, half = (f % 2 ? hx : hz) - q, c = cos(turn * PI / 2), e = sin(turn * PI / 2);
  let x = nx * (out - q) + rx * mix(-half, half, u) + (nx * c + m[0] * e) * q, z = nz * (out - q) + rz * mix(-half, half, u) + (nz * c + m[1] * e) * q; const dx = nx * c + m[0] * e, dz = nz * c + m[1] * e, belly = turn ? 0 : sin(u * PI), v = y / 3;
  let d = belly * (.085 * sin(PI * clamp(v * 1.12) ** .72) + .02 * sin(y * 2.3 + f * 2)) - .035 * step(.5, 0, abs(v - .62)) * belly * (f === 1 || f === 2 ? 1 : .3); d += crumple(s, y) * (y < .06 ? 0 : 1) * step(3.35, 3.0, y); if (f === 0 && !turn) d += .022 * step(.60, .62, u); // клеевой шов сзади: дальше бумага в два слоя

  // Бока сверху подогнуты внутрь клином: туда ушла бумага, когда сводили верх
  if (f % 2 && !turn && y > PRINT[1] + .03) d -= min(.62, Math.sqrt(max(0, HX * HX - hx * hx)) * .62) * (1 - abs(u * 2 - 1));
  x += dx * d; z += dz * d; return [x + .02 * sin(y * 1.9), y, z + nod(y)];
}
// Сетка по точкам: нормали по соседям, ложбины и рёбра для шейдера старости
function grid(P, nu, nv, { mat = 'card', color = PAPER, seed = 3, uv = null, flip = false, kind = 'card', loop = false } = {}) {
  const out = pack(), id = out.kind(mat), tint = col(color), W = nu + 1, at = (i, j) => P[j * W + i], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => hypot(...a) || 1e-9, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (let j = 0; j <= nv; j++) { let way = 0; for (let i = 0; i <= nu; i++) { const p = at(i, j), l = i ? at(i - 1, j) : loop ? at(nu - 1, j) : p, r = i < nu ? at(i + 1, j) : loop ? at(1, j) : p, d = at(i, max(0, j - 1)), t = at(i, min(nv, j + 1)), du = sub(r, l), n = cross(du, sub(t, d)), nl = len(n) * (flip ? -1 : 1), bow = (a, b) => { const A = sub(a, p), B = sub(b, p); return hypot(...A) < 1e-5 || hypot(...B) < 1e-5 ? 0 : (dot(n, A) / len(A) + dot(n, B) / len(B)) / nl * .5; }, k = bow(l, r) + bow(d, t); if (i) way += len(sub(p, at(i - 1, j)));
    out.add(p, n.map(v => v / nl), [way + seed * 3.1, p[1] + seed * 1.7], [clamp(k * 1.7), clamp(-k * 1.5 - .06), -1, 0], [...du.map(v => v / len(du)), flip ? -1 : 1], id, seed, tint); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W, e = c + 1; if (flip) out.index.push(a, c, b, b, c, e); else out.index.push(a, b, c, b, e, c); }
  const g = out.done(); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); else g.deleteAttribute('uv'); return old(g, kind, seed);
}
// Мука на бумаге: осела на плечах, в складках и понизу, где пакет стоит в куче
const dusty = g => { const rim = g.attributes.aRim; let i = 0; return paint(g, (c, x, y, z, nx, ny) => { const cav = rim ? clamp(rim.getX(i++)) : 0, spots = .5 + .5 * sin(x * 5.1 + sin(z * 4.3) * 1.7) * sin(z * 6.7 + y * 3.1 + sin(x * 3.7)), k = max(step(1.0, .1, y + .35 * spots) * .75, ny > .25 ? step(.2, .8, ny) * (.35 + .5 * spots) : 0, cav * .35); c.multiplyScalar(1 - cav * .14).lerp(col('#fbf8f1'), k); }); };

/* ---------- бумага ---------- */
// all: общий ящик пакета в мерках стола. Нижние углы и место берём из него, поэтому с кучей муки он сходится
const base = all => [(all.lo[0] + all.hi[0]) / 2, all.lo[1], (all.lo[2] + all.hi[2]) / 2], shift = (g, [x, y, z]) => { g.translate(x, y, z); return g; };
function wound() { // валик: лента закатана от гребня к лицу, полтора витка с хвостом, на торцах видно слои
  const NU = 46, NV = 14, list = []; const line = u => { const a = u * 2 * PI * 2.15, k = 1 - u * .80, X = .46 * k, Y = .285 * k; return [sin(a) * X + .02, ROLL + .285 - cos(a) * Y]; };
  for (const side of [1, -1]) { const P = []; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const v = j / NV, u = i / NU, [x, y] = line(u), z = mix(-1, 1, v) * (HZ + .035 - .05 * u + .02 * sin(u * 23)), squash = 1 - .16 * exp(-(((v - .36) / .12) ** 2)) - .10 * exp(-(((v - .78) / .08) ** 2)), low = ROLL, wob = .018 * sin(v * 19 + u * 9) + .012 * sin(v * 37 + u * 21); P.push([x * (1 + wob) + .05 * (v - .5) + side * .0, low + (y - low) * squash + wob * .5 + .05 * (v - .5), z + nod(3.4)]); }
    list.push(grid(P, NU, NV, { seed: 5, color: side > 0 ? PAPER : INNER, flip: side < 0 })); }
  return list;
}
const plug = z => { const n = 20, P = []; for (let j = 0; j <= 1; j++) for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI * (z > 0 ? 1 : -1); P.push([.02 + cos(a) * .40 * (1 - j * .96) + .025 * sign1(z), ROLL + .27 + sin(a) * .22 * (1 - j * .96) + .025 * sign1(z), z + nod(3.4)]); } return grid(P, n, 1, { color: '#7d6848', seed: 2 }); }, sign1 = v => v < 0 ? -1 : 1;
export const PAKET = {
  muka: ({ all, add }) => {
    const O = base(all), P = ROWS.flatMap(([y, hx, hz, r]) => WAY.map((_, i) => spot(i, y, hx, hz, r))), g = dusty(grid(P, N, ROWS.length - 1, { loop: true })), list = [g, ...wound().map(dusty), plug(HZ - .16), plug(-HZ + .16)];
    // Скотч: через валик и вниз на лицо, держит закатанное
    { const path = [[.36, ROLL + .47], [.14, ROLL + .575], [-.14, ROLL + .57], [-.36, ROLL + .44], [-.47, ROLL + .26], [-.52, ROLL + .04], [-.60, 3.15], [-.78, 3.06], [-.98, 2.97], [-1.16, 2.89], [-1.27, 2.79], [-1.325, 2.66], [-1.35, 2.48], [-1.36, 2.36]], Q = []; path.forEach(([x, y], j) => { for (let i = 0; i <= 4; i++) Q.push([x - (j > 4 ? .035 : .012), y + (j > 4 ? .04 : .014), mix(-.21, .21, i / 4) + .16 + nod(3.4) + (j === path.length - 1 || !j ? .0 : .004 * sin(j * 5))]); }); const t = grid(Q, 4, path.length - 1, { mat: 'card', color: '#c79f60', seed: 8, flip: true }); list.push(t); }
    for (const q of list) add(shift(q, O));
  },
};

/* ---------- печать ---------- */
export function makePaket({ root, place, origin }) {
  const solid = place.solids.find(s => s.part === 'muka'); if (!solid) return { done: null }; const [X, Y, Z] = origin, f0 = solid.flat ?? solid, O = [(f0.x0 + f0.x1) / 2 - X, solid.y0 - Y, -(f0.z0 + f0.z1) / 2 - Z];
  const el = document.createElement('canvas'); [el.width, el.height] = SHEET; const c = el.getContext('2d'), map = new T.CanvasTexture(el); map.colorSpace = T.NoColorSpace; map.anisotropy = 8; map.premultiplyAlpha = true;
  const slot = [[GAP, GAP, ...FRONT], [GAP * 2 + FRONT[0], GAP, ...SIDE]], load = (name, [x, y, w, h]) => new T.ImageLoader().loadAsync(new URL(`./${name}`, import.meta.url).href).then(img => { c.clearRect(x, y, w, h); c.drawImage(img, x, y, w, h); worn(c, x, y, w, h, name.includes('bok') ? 1 : 0); map.needsUpdate = true; }).catch(() => console.warn('стол: нет картинки', name));
  const rows = ROWS.filter(r => r[0] >= PRINT[0] - 1e-6 && r[0] <= PRINT[1] + 1e-6), P = [], uv = [], list = [], half = ARC / 2;
  // Печать лежит на тех же точках, что и бумага, на волос выше. От середины угла до середины угла: на рёбрах рисунки сходятся
  for (let f = 0; f < 4; f++) { const Q = [], U = [], from = f * (SEG + ARC) - half, n = SEG + ARC, [sx, sy, sw, sh] = slot[f % 2 ? 1 : 0], s0 = (WAY[(from + N) % N].s - (from < 0 ? ROUND : 0)), s1 = WAY[from + n].s;
    rows.forEach(([y, hx, hz, r], j) => { for (let i = 0; i <= n; i++) { const k = (from + i + N) % N, p = spot(k, y, hx, hz, r), w = WAY[k], a = NORMAL[w.f], b = NORMAL[(w.f + 1) % 4], e = w.turn * PI / 2; Q.push([p[0] + (a[0] * cos(e) + b[0] * sin(e)) * .012, p[1], p[2] + (a[1] * cos(e) + b[1] * sin(e)) * .012]); const s = w.s - (from + i < 0 ? ROUND : 0); U.push((sx + .5 + (sw - 1) * (s - s0) / (s1 - s0)) / SHEET[0], 1 - (sy + sh - .5 - (sh - 1) * j / (rows.length - 1)) / SHEET[1]); } });
    list.push(grid(Q, n, rows.length - 1, { color: '#ffffff', uv: U })); }
  const film = matte(map, true), all = []; for (const g of list) { shift(g, O); const a = -(solid.turn?.a ?? 0), cs = cos(a), sn = sin(a), px = (solid.turn?.x ?? 0) - X, pz = -(solid.turn?.z ?? 0) - Z; if (a) for (const [name, m] of [['position', 1], ['normal', 0], ['aTan', 0]]) { const q = g.attributes[name]; for (let i = 0; i < q.count; i++) { const u = q.getX(i) - px * m, v = q.getZ(i) - pz * m; q.setX(i, u * cs + v * sn + px * m); q.setZ(i, v * cs - u * sn + pz * m); } } all.push(g); }
  const mesh = new T.Mesh(glue(all), film); mesh.position.set(X, Y, Z); mesh.renderOrder = 1; mesh.receiveShadow = true; mesh.castShadow = false; mesh.frustumCulled = false; root.add(mesh); let seen = 0; mesh.onBeforeRender = () => { if (++seen > 40) { mesh.frustumCulled = true; mesh.onBeforeRender = () => {}; } };
  return { mesh, done: Promise.all([load('muka-licevaya.png', slot[0]), load('muka-bok.png', slot[1])]) };
}
// Поверх любой картинки: на заломах краска треснула, понизу и пятнами осела мука
function worn(c, x, y, w, h, side) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const tall = PRINT[1] - PRINT[0], k = h / tall, long = 2 * (side ? HX - R : HZ - R) + R * PI / 2; c.lineCap = 'round';
  c.globalCompositeOperation = 'destination-out'; for (const face of side ? [1, 3] : [0, 2]) { const s0 = WAY[(face * (SEG + ARC) - ARC / 2 + N) % N].s - (face ? 0 : ROUND); for (const [i, f] of FOLDS.entries()) { let d = f.s - s0; d -= Math.floor(d / ROUND) * ROUND; if (d > long + f.l && d < ROUND - f.l) continue; if (d > long + f.l) d -= ROUND; const px = x + d / long * w, py = y + h - (f.y - PRINT[0]) * k, cs = cos(f.a), sn = -sin(f.a); for (let j = 0; j < 26; j++) { const a = (j / 13 - 1) * .8 * f.l * k, e = (hash(i, j) - .5) * 7; c.globalAlpha = (.25 + .6 * hash(j, i, 3)) * (1 - abs(j / 13 - 1) * .7) * .8; c.lineWidth = 1.2 + 4.2 * hash(i, j, 5) ** 2; c.beginPath(); c.moveTo(px + cs * a - sn * e, py + sn * a + cs * e); c.lineTo(px + cs * (a + 11) - sn * e * .6, py + sn * (a + 11) + cs * e * .6); c.stroke(); } } }
  c.globalCompositeOperation = 'source-over'; const puff = (px, py, r, a) => { const g = c.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(250,246,236,${a})`); g.addColorStop(.6, `rgba(250,246,236,${a * .5})`); g.addColorStop(1, 'rgba(250,246,236,0)'); c.fillStyle = g; c.fillRect(px - r, py - r, r * 2, r * 2); }; c.globalAlpha = 1;
  for (let i = 0; i < 150; i++) { const q = hash(i, 21 + side); puff(x + w * hash(i, 22 + side), y + h * (1 - .30 * q * q), 22 + 60 * hash(i, 23), .10 + .22 * (1 - q)); } for (let i = 0; i < 16; i++) puff(x + w * hash(i, 31 + side), y + h * hash(i, 32 + side), 30 + 70 * hash(i, 33), .16); for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(252,249,242,${.3 + .5 * hash(i, 41)})`; const q = hash(i, 42 + side); c.beginPath(); c.arc(x + w * hash(i, 43 + side), y + h * (1 - q ** 2.2), .8 + 2.4 * hash(i, 44) ** 3, 0, 7); c.fill(); } c.restore();
}
function glue(list) { const g = new T.BufferGeometry(), I = []; let at = 0; for (const q of list) { for (const i of q.index.array) I.push(i + at); at += q.attributes.position.count; } for (const [name, a] of Object.entries(list[0].attributes)) { const all = new a.array.constructor(list.reduce((n, q) => n + q.attributes[name].array.length, 0)); let o = 0; for (const q of list) { all.set(q.attributes[name].array, o); o += q.attributes[name].array.length; } g.setAttribute(name, new T.BufferAttribute(all, a.itemSize, a.normalized)); } g.setIndex(I); g.computeBoundingSphere(); return g; }

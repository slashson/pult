// Кисти дедов: предплечье от рукава, ладонь и пальцы одним куском (dedy-lepka.js), ногти утоплены в пальцы. Ещё кольцо и часы.
// Лепим расправленную кисть в своих осях: u к большому пальцу, y к кончикам, z к ладони, 0 запястье. Потом сгибаем пальцы и ставим на руку.
import * as T from './lib/three.js';
import { sculpt, shade, smin } from './dedy-lepka.js';
import { KIND } from './dedy-skin.js';

const { sin, cos, abs, exp, sqrt, max, min, hypot, PI } = Math, V = (x, y, z) => new T.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, bell = (x, w) => exp(-((x / w) ** 2));
const look = (table, x, k = 1) => { if (x <= table[0][0]) return table[0][k]; for (let i = 1; i < table.length; i++) if (x <= table[i][0]) return mix(table[i - 1][k], table[i][k], soft(table[i - 1][0], table[i][0], x)); return table[table.length - 1][k]; }; // между строками гладко
const curve = pts => new T.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0))).getPoints(9).map(p => [p.x, p.y]);
let along = 0; const near = (pts, x, y) => { let best = 9; for (let i = 1; i < pts.length; i++) { const ax = pts[i - 1][0], ay = pts[i - 1][1], bx = pts[i][0] - ax, by = pts[i][1] - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by)), d = hypot(x - ax - bx * t, y - ay - by * t); if (d < best) { best = d; along = (i - 1 + t) / (pts.length - 1); } } return best; }; // до ломаной; along: место на ней
const known = new Map(), ink = c => { if (typeof c !== 'string') return c; if (!known.has(c)) known.set(c, new T.Color(c)); return known.get(c); }, blend = (a, b, t) => ink(a).clone().lerp(ink(b), clamp(t));

/* ---------- мерки ---------- */
// Сустав у ладони (u, y, z), уклон в сторону, длины трёх косточек, толщина. От указательного к мизинцу
const FINGER = [{ m: [.312, .585, -.01], a: .3, len: [.4, .245, .155], r: .112 }, { m: [.108, .625, -.02], a: .07, len: [.435, .285, .165], r: .117 }, { m: [-.1, .595, -.015], a: -.16, len: [.41, .26, .16], r: .111 }, { m: [-.288, .53, 0], a: -.42, len: [.34, .19, .14], r: .096 }];
const THUMB = { from: [.14, .08, .05], m: [.43, .32, .07], a: .95, len: [.315, .215], r: .125 };
// Предплечье и ладонь: y, середина, полширины, полтолщины, насколько прямоугольная
const ARM = [[-1.3, 0, .42, .4, 2], [-.75, 0, .385, .35, 2], [-.42, 0, .325, .275, 2.1], [-.16, .005, .272, .205, 2.2], [-.02, .008, .268, .19, 2.3], [.1, .01, .315, .188, 2.4], [.28, .01, .388, .19, 2.6], [.46, .012, .42, .172, 2.8], [.6, .015, .4, .142, 2.8], [.8, .015, .38, .12, 2.8]];
const LINES = [[[.37, .5], [.24, .43], [.13, .3], [.09, .15], [.12, .02]], [[.38, .47], [.2, .425], [0, .37], [-.2, .28]], [[-.4, .46], [-.22, .5], [0, .54], [.14, .6]]].map(curve), DEEP = [.016, .012, .013]; // линии на ладони
const VEINS = [[[-.12, .02], [-.17, .16], [-.13, .3], [-.21, .46]], [[-.13, .3], [-.03, .4], [0, .52]], [[.16, .0], [.1, .14], [.2, .3], [.205, .5]]].map(curve);

/* ---------- поле ---------- */
// fat: 1 худые пальцы, 1.18 толстые и короткие. small: морщинки, жилки, валик у ногтя
function shape(fat, small) {
  const F = FINGER.map(({ m, a, len, r }) => ({ m, a, d: [sin(a), cos(a)], j: [len[0], len[0] + len[1]], L: len[0] + len[1] + len[2] * (fat > 1 ? .8 : 1), r: r * fat, X: [cos(a), -sin(a), 0], Y: [sin(a), cos(a), 0], Z: [0, 0, 1] })), turn = .98, c = cos(turn), s = sin(turn), tx = sin(THUMB.a), ty = cos(THUMB.a);
  const th = { m: THUMB.m, a: THUMB.a, thumb: true, d: [tx, ty], j: [THUMB.len[0]], L: THUMB.len[0] + THUMB.len[1], r: THUMB.r * fat, X: [ty * c, -tx * c, s], Y: [tx, ty, 0], Z: [-ty * s, tx * s, c] }, all = [...F, th], knob = fat > 1 ? .04 : 0; // ноготь большого смотрит вбок
  for (const f of all) { const [p, d] = f.j; f.table = (f.thumb ? [[-.4, 1.2], [-.1, 1.22], [0, 1.16], [p * .5, .98], [p, 1.06], [p + .09, 1.02], [f.L, .8]] : [[-.12, 1.1], [0, 1.1], [p * .5, 1], [p - .02, 1.1 + knob], [p + .03, 1.1 + knob], [(p + d) / 2, .96], [d, 1 + knob], [d + .07, .97], [f.L, .8]]).map(([t, w]) => [t, w * f.r]); f.end = look(f.table, f.L); f.last = f.j[f.j.length - 1]; f.from = f.thumb ? -.36 : -.1; f.k = f.r / .116; f.nail = { t0: f.L - f.r * (f.thumb ? .98 : 1.02), t1: f.L + f.end * (f.thumb ? .56 : .52), w: f.r * (f.thumb ? .82 : .77) }; }
  // До края ногтя, минус внутри
  const rim = (f, a, t) => { const { t0, t1, w } = f.nail, hl = (t1 + .1 - t0) / 2, rad = w * .7, x = abs(a) * 1.06 - (w - rad), y = abs(t - t0 - hl) - (hl - rad); return hypot(max(x, 0), max(y, 0)) + min(max(x, y), 0) - rad; };
  const finger = (f, x, y, z, best = 9) => {
    const ux = x - f.m[0], uy = y - f.m[1], uz = z - f.m[2], a = ux * f.X[0] + uy * f.X[1] + uz * f.X[2], t = ux * f.Y[0] + uy * f.Y[1], h = ux * f.Z[0] + uy * f.Z[1] + uz * f.Z[2], tc = clamp(t, f.from, f.L), e = t - tc, l = sqrt(a * a + h * h) + 1e-6, far = sqrt(l * l + e * e); if (far - f.r * 1.5 > best) return far - f.r * 1.5;
    let r = look(f.table, tc); const back = h < 0, side = h / l; // подушечки со стороны ладони, спинка у кончика площе
    if (!back) r += f.r * side * (.1 * bell(t - f.j[0] * .52, .1) + (f.thumb ? 0 : .08 * bell(t - (f.j[0] + f.last) / 2, .07)) + .13 * bell(t - (f.last + (f.L - f.last) * .62), .075)); else r -= f.r * side * side * .13 * soft(f.last + .02, f.L, t);
    let d = far - r; if (!small || d > .05) return d;
    if (back) { for (let i = 0; i < f.j.length; i++) for (const k of i ? [-.018, .018] : [-.044, -.0145, .0145, .044]) d += .0065 * bell(t - f.j[i] - k * f.k - .9 * a * a * Math.sign(k), .0105) * soft(1, .3, abs(a) / f.r) * side * side; const q = rim(f, a, t); if (q < .06) d += .012 * soft(.006, -.014, q) - .0125 * bell(q - .015, .015) * soft(f.nail.t1 - .03, f.nail.t1 - .1, t); }
    else { for (let i = 0; i < f.j.length; i++) for (const k of i ? [0] : [-.019, .018]) d += .0115 * bell(t - f.j[i] - k, .0115) * soft(.05, .6, side); if (!f.thumb) d += .0115 * bell(t - .2, .013) * soft(.05, .6, side); }
    return d; };
  const lump = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz; return (sqrt(a * a + b * b + c * c) - 1) * min(rx, ry, rz); }, tendon = F.map(f => [[f.m[0] * .28, .02], [f.m[0], f.m[1] - .04]]);
  const palm = (x, y, z) => { const wide = mix(1, fat, soft(0, .4, y)), w = look(ARM, y, 2) * mix(1, wide, .6), h = look(ARM, y, 3) * wide, p = look(ARM, y, 4), qx = abs(x - look(ARM, y)), qz = abs(z + .012), l = sqrt(qx * qx + qz * qz) + 1e-6, k = ((qx / w) ** p + (qz / h) ** p) ** (1 / p); let d = k < 1e-3 ? -h : l - l / k; const e = y - .57; if (e > 0) d = sqrt(max(d + .12, 0) ** 2 + e * e) - .12; if (d > .3) return d;
    d = smin(d, lump(x, y, z, .235, .215, .075, .17, .27, .165 * fat), .1); d = smin(d, lump(x, y, z, -.235, .22, .06, .15, .29, .15 * fat), .09); // бугры у большого пальца и у мизинца
    if (z > 0) d += .05 * bell(x, .17) * bell(y - .33, .17) * soft(0, .12, z);
    else { d = smin(d, lump(x, y, z, -.175, -.1, -.115, .09, .12, .085), .11); if (y > 0) for (let i = 0; i < 4; i++) { const f = F[i], n = near(tendon[i], x, y); if (n < .1) d -= .017 * bell(n, .03) * soft(0, .35, along) * soft(0, .1, -z); d = smin(d, lump(x, y, z, f.m[0], f.m[1] - .005, -.085, .088 * fat, .095, .088 * fat), .045); } }
    if (small && d < .05) { if (z > 0) { for (let i = 0; i < 3; i++) { const n = near(LINES[i], x, y); if (n < .04) d += DEEP[i] * bell(n, .0125) * sqrt(sin(PI * clamp(.06 + .88 * along))) * soft(.05, .12, z); } for (const k of [-.045, 0]) d += .0085 * bell(y - k - .12 * x * x, .0105) * soft(.03, .1, z) * soft(.26, .16, abs(x)); } else for (const v of VEINS) { const n = near(v, x, y); if (n < .06) d -= .011 * bell(n, .019) * sqrt(sin(PI * clamp(.04 + .92 * along))) * soft(.05, .11, -z); } }
    return d; };
  const [ax, ay, az] = THUMB.from, bx = THUMB.m[0] - ax, by = THUMB.m[1] - ay, bz = THUMB.m[2] - az, bb = bx * bx + by * by + bz * bz, root = (x, y, z) => { const t = clamp(((x - ax) * bx + (y - ay) * by + (z - az) * bz) / bb); return hypot(x - ax - bx * t, y - ay - by * t, z - az - bz * t) - mix(.145, .15, t) * fat; };
  const f = (x, y, z) => { let d = palm(x, y, z); if (y < -.3) return d; d = smin(d, smin(root(x, y, z), finger(th, x, y, z), .05), .12); if (y > .35) { let q = 9; for (const g of F) q = min(q, finger(g, x, y, z, q)); d = smin(d, q, small ? mix(.06, .012, soft(.64, .8, y)) : mix(.07, .03, soft(.64, .85, y))); } return d; };
  return { f, F, all, small, finger };
}

/* ---------- сгиб ---------- */
const BEND = [[.75, .75, .7], [1, 1, 1], [1.15, 1.12, 1.05], [1.25, 1.2, 1.1]], TOGETHER = [.19, .04, -.075, -.2]; // мизинец согнут сильнее указательного; TOGETHER сводит пальцы
const turn = (p, n, J, A, w) => { if (abs(w) < 1e-4) return; const c = cos(w), s = sin(w); for (const [v, ox, oy, oz] of [[p, ...J], [n, 0, 0, 0]]) { const x = v.x - ox, y = v.y - oy, z = v.z - oz, k = (A[0] * x + A[1] * y + A[2] * z) * (1 - c); v.set(ox + x * c + (A[1] * z - A[2] * y) * s + A[0] * k, oy + y * c + (A[2] * x - A[0] * z) * s + A[1] * k, oz + z * c + (A[0] * y - A[1] * x) * s + A[2] * k); } };
function bend(f, i, curl, p, n, t) {
  const at = t => f.m.map((v, i) => v + f.Y[i] * t), h = .065;
  if (f.thumb) { turn(p, n, at(f.j[0]), f.X, (.15 + curl * .5) * soft(f.j[0] - .07, f.j[0] + .07, t)); turn(p, n, f.m, f.X, (.05 + .3 * curl) * soft(-.15, .12, t)); turn(p, n, THUMB.from, [0, 0, 1], .3 * soft(-.45, .1, t)); return; }
  const [a, b, c] = BEND[i]; turn(p, n, at(f.j[1]), f.X, .4 * curl * c * soft(f.j[1] - h, f.j[1] + h, t)); turn(p, n, at(f.j[0]), f.X, .78 * curl * b * soft(f.j[0] - h, f.j[0] + h, t)); turn(p, n, f.m, f.X, .46 * curl * a * soft(-.1, .12, t)); turn(p, n, f.m, [0, 0, 1], TOGETHER[i] * (.5 + .5 * min(1, curl * 1.6)) * soft(-.08, .2, t));
}

/* ---------- сетка расправленной кисти: одна на обе руки ---------- */
const made = new Map();
function blank(fat, fine) {
  const key = fat + ' ' + fine; if (made.has(key)) return made.get(key);
  const small = fine > .6, S = shape(fat, small), cell = small ? .0175 * fine ** -.5 : .036 * fine ** -.5, g = sculpt(S.f, [-.85, -.95, -.5], [1.2, 1.74, .42], cell, { relax: 3, eps: cell * (small ? .55 : .4), keep: (x, y) => y > -.9 }), p = g.attributes.position, ao = shade(S.f, g, .16), info = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let best = 9, own = 0, t = 0, low = 0; const ds = S.all.map((f, k) => { const ux = x - f.m[0], uy = y - f.m[1], uz = z - f.m[2], a = ux * f.X[0] + uy * f.X[1] + uz * f.X[2], b = ux * f.Y[0] + uy * f.Y[1], c = ux * f.Z[0] + uy * f.Z[1] + uz * f.Z[2], d = hypot(a, b - clamp(b, f.thumb ? -.4 : -.05, f.L), c); if (d < best) { best = d; own = k; t = b; low = c; } return [d, b]; }); info.push({ own, t, low, ds, ao: ao[i] }); }
  const out = { S, g, info }; made.set(key, out); return out;
}
// Сетка (nu + 1) x (nv + 1) из точек. round: по u замкнута
const patch = (nu, nv, fn, round) => { const p = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...fn(i / nu, j / nv, j)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, c, b, b, c, d); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); if (round) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, m = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); } } return g; };

/* ---------- кисть на руке ---------- */
// clay, wet: куда лепить. s: сторона. e, w: локоть и запястье. f: куда смотрят пальцы, n: куда ладонь (обе единичные, под прямым углом). curl: 0 расправлена, 1 почти кулак
// arm(p), fingers(p): кости для предплечья с ладонью и для пальцев, hang ставит привязку (dedy.js). fine: подробность, fat: толщина. watch: часы, ring: кольцо, hair: цвет волосков
export function makeHand({ clay, wet, s, e, w, f, n, curl, fine, fat = 1, skin, deep, blush, rnd, hang, arm, fingers, watch = false, ring = false, hair = '#d8c3b0' }) {
  const { S, g, info } = blank(fat, fine), frame = up => { const o = n.clone().addScaledVector(up, -n.dot(up)).normalize(); return new T.Matrix3().setFromMatrix4(new T.Matrix4().makeBasis(up.clone().cross(o).normalize().multiplyScalar(-s), up, o)); };
  const hand = frame(f), fore = frame(w.clone().sub(e).normalize()), a = V(0, 0, 0), b = V(0, 0, 0), p0 = V(0, 0, 0), n0 = V(0, 0, 0);
  // Точка расправленной кисти -> место на руке. ds: далеко ли до каждого пальца и где вдоль него, null: выше запястья
  const put = (p, m, ds) => {
    if (ds) { let best = 9, sum = 0; for (const q of ds) best = min(best, q[0]); const k = ds.map(q => exp((best - q[0]) / .02)); for (const q of k) sum += q; p0.copy(p); n0.copy(m); p.set(0, 0, 0); m.set(0, 0, 0); S.all.forEach((q, i) => { const w = k[i] / sum; if (w < .004) return; a.copy(p0); b.copy(n0); bend(q, i, curl, a, b, ds[i][1]); p.addScaledVector(a, w); m.addScaledVector(b, w); }); }
    const h = soft(-.17, .1, p.y); a.copy(p).applyMatrix3(fore); b.copy(p).applyMatrix3(hand); p.copy(a).lerp(b, h).add(w); a.copy(m).applyMatrix3(fore); b.copy(m).applyMatrix3(hand); m.copy(a).lerp(b, h).normalize(); };
  const place = (geo, dsOf) => { const q = geo.clone(), P = q.attributes.position, N = q.attributes.normal, p = V(0, 0, 0), m = V(0, 0, 0); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); m.fromBufferAttribute(N, i); put(p, m, dsOf?.(i, p)); P.setXYZ(i, p.x, p.y, p.z); N.setXYZ(i, m.x, m.y, m.z); } if (s > 0) { const ix = q.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } return q; };
  const on = (q, i) => (_, p) => { const t = (p.x - q.m[0]) * q.Y[0] + (p.y - q.m[1]) * q.Y[1]; return S.all.map((_, o) => [o === i ? 0 : 9, t]); }; // точка целиком на пальце i
  const reach = (o, d, q) => { let lo = 0, hi = q ? q.r * 1.6 : .75; for (let k = 0; k < 15; k++) { const m = (lo + hi) / 2, x = o[0] + d[0] * m, y = o[1] + d[1] * m, z = o[2] + d[2] * m; if ((q ? S.finger(q, x, y, z) : S.f(x, y, z)) < 0) lo = m; else hi = m; } return lo; }; // от оси до кожи

  // Кожа: ладонь и подушечки розовее, суставы красные, в складках темно, на тыльной стороне жилки и пятна
  const raw = g.attributes.position, base = blend(skin, blush, .16), pink = blend(blend(skin, '#ffd2bd', .35), blush, .24), red = blend(skin, blush, .5), spots = Array.from({ length: 7 }, () => [(rnd() - .5) * .75, rnd() * .75 - .3, .022 + rnd() * .04]);
  const tone = (_, i) => { const x = raw.getX(i), y = raw.getY(i), z = raw.getZ(i), { own, t, low, ao } = info[i], q = S.all[own], inside = t > .02 ? soft(-.02, .05, low) : soft(0, .09, z) * soft(-.2, .1, y); let c = blend(base, pink, .8 * inside);
    if (t > .1 || own === 4 && y > .2) c.lerp(red, .55 * (1 - inside) * bell(t - q.j[0], .07) + (q.j[1] ? .4 * (1 - inside) * bell(t - q.j[1], .05) : 0) + .42 * soft(q.L - .12, q.L + .06, t));
    if (z < -.05 && y < .8 && own < 4) for (const k of S.F) c.lerp(red, .5 * bell(hypot(x - k.m[0], y - k.m[1]), .08));
    if (z < 0 && y < .62) { for (const l of VEINS) c.lerp(ink('#8d7f95'), .24 * bell(near(l, x, y), .02) * soft(.04, .1, -z)); for (const [sx, sy, r] of spots) c.lerp(ink('#a4653f'), S.small ? .45 * soft(r * 1.3, r * .5, hypot(x - sx, y - sy)) : .3 * soft(r + .1, 0, hypot(x - sx, y - sy))); }
    if (S.small && z > .05) for (const l of LINES) c.lerp(ink(deep), .4 * bell(near(l, x, y), .014)); if (S.small && t > 0) for (const j of q.j) c.lerp(ink(deep), (low > 0 ? .32 : .18) * bell(t - j, .024));
    return c.lerp(ink(deep), .85 * (1 - ao) ** 1.2); };
  let k = 0; hang(p => { const i = k++, y = raw.getY(i), { own, ds } = info[i]; if (y < .3) return arm(p); const q = fingers(p), m = own === 4 ? 0 : clamp((ds[4][0] - ds[own][0]) / .08 + .5); return [q[0], 1 - (1 - q[1]) * m, q[2], q[3] * m, q[4], q[5] * m]; }); // большой палец с остальными не гнётся
  clay.add(place(g, i => raw.getY(i) > .02 ? info[i].ds : null), tone, null, KIND.skin);

  /* ногти: пластина лежит в ложе по форме пальца, края и корень уходят под кожу, спереди короткий край */
  const nu = S.small ? 14 : 4, nv = S.small ? 14 : 4, thick = S.small ? .0125 : .014;
  S.all.forEach((q, i) => { const { t0, t1, w: half } = q.nail, index = []; let o = 0;
    const plate = patch(nu, nv + 1, (u, _, j) => { const front = j > nv, v = min(1, j / nv), x = u * 2 - 1, slim = v < .36 ? sqrt(1 - ((.36 - v) / .36) ** 2 * .8) : 1 - .05 * soft(.7, 1, v), t = mix(t0, t1, v) - .018 * x * x * soft(.55, 1, v) - (front ? .004 : 0), round = t > q.L ? sqrt(max(1e-4, q.end ** 2 - (t - q.L) ** 2)) : look(q.table, t), a = Math.asin(clamp(half * 1.05 * x * slim / round, -.96, .96)), edge = max(abs(x) ** 7, v < .001 ? 1 : 0), dir = [0, 1, 2].map(k => q.X[k] * sin(a) - q.Z[k] * cos(a)), at = q.m.map((v, k) => v + q.Y[k] * min(t, q.L)), over = max(0, t - q.L), r = reach(at.map((v, k) => v + q.Y[k] * over), dir, q), lift = front ? -.03 : thick * (1 - 2.1 * edge);
      index.push([x, v, front]); return at.map((v, k) => v + q.Y[k] * over + dir[k] * (r + lift)); });
    hang(i === 4 ? arm : fingers); clay.add(place(plate, on(q, i)), (_, o) => { const [u, v, front] = index[o]; let c = blend(blend(skin, '#ffd2c4', .5), blush, .24 + .18 * soft(.25, .6, v) * (1 - .4 * u * u)); c.lerp(ink('#ffdccd'), .55 * bell(hypot(u * .8, v - .03), .27)); c.lerp(ink('#ffe6d6'), .8 * soft(.88, .93, v - .05 * u * u)); return front ? blend(c, deep, .2) : c.lerp(ink(deep), .45 * abs(u) ** 8 + .3 * soft(.07, 0, v)); }, null, () => [KIND.nail ?? KIND.plain, index[o++][0] * .45]); });

  /* обручальное кольцо: на безымянном */
  if (ring) { const q = S.F[2], t = .285, N = S.small ? 40 : 12, M = S.small ? 10 : 5, rs = Array.from({ length: N + 1 }, (_, k) => { const a = k / N * PI * 2, dir = [0, 1, 2].map(o => q.X[o] * sin(a) - q.Z[o] * cos(a)); return [dir, reach(q.m.map((v, o) => v + q.Y[o] * t), dir, q)]; }), top = max(...rs.map(r => r[1]));
    const band = patch(N, M, (u, v) => { const [dir, r] = rs[Math.round(u * N)], b = v * PI * 2, h = mix(r, top, .55) + .008 + .015 * cos(b), l = t + .03 * sin(b); return q.m.map((v, o) => v + q.Y[o] * l + dir[o] * h); }, true); hang(fingers); wet.add(place(band, on(q, 2)), '#dfae45', null); }

  /* предплечье: редкие седые волоски лежат к кисти. Издалека их не видно, в игре не лепим */
  const Y = -.27, fromAxis = (a, y) => { const o = [look(ARM, y), y, -.012], d = [sin(a), 0, -cos(a)]; return [o, d, reach(o, d)]; }; hang(arm);
  if (S.small) for (let i = 0; i < 110; i++) { const y = -.72 + rnd() * .74, a = (rnd() - .5) * 3.6; if (watch && y > Y - .2 && y < Y + .12) continue; const long = .05 + rnd() * .05, way = -.5 + (rnd() - .5) * .7, P = [0, .5, 1].map(t => { const [o, d, r] = fromAxis(a + way * long * t * 3, y + long * t); return o.map((v, k) => v + d[k] * (r + .002 + .02 * sin(t * 2.2))); });
    const h = patch(3, 2, (u, v) => { const c = P[Math.round(v * 2)], r = .0042 * (1 - .8 * v), b = u * PI * 2; return [c[0] + cos(b) * r, c[1], c[2] + sin(b) * r]; }, true); clay.add(place(h), hair, null, KIND.hair); }

  /* часы: ремешок по руке, корпус с циферблатом на тыльной стороне. На них 22:40 */
  if (watch) {
    const N = S.small ? 48 : 16, edge = [[-1, -.2], [-1, .6], [-.86, 1], [0, 1.08], [.86, 1], [1, .6], [1, -.2]], cx = look(ARM, Y), strap = Array.from({ length: N + 1 }, (_, k) => fromAxis(k / N * PI * 2, Y - .06)), top = strap[0][2] + .082;
    clay.add(place(patch(N, edge.length - 1, (u, _, j) => { const [y, h] = edge[j], [, d, r] = strap[Math.round(u * N)]; return [cx + d[0] * (r + .03 * h), Y + y * .088, -.012 + d[2] * (r + .03 * h)]; }, true)), (_, i) => blend('#4a2c1b', '#2b180e', Math.floor(i / (N + 1)) % 6 ? 0 : 1), null, KIND.leather ?? KIND.plain);
    const disc = (prof, seg) => patch(seg, prof.length - 1, (u, _, j) => { const a = u * PI * 2; return [cx + cos(a) * prof[j][0], Y + sin(a) * prof[j][0], .012 - top + prof[j][1]]; }, true), seg = S.small ? 48 : 14;
    wet.add(place(disc([[.15, .1], [.165, .055], [.165, .02], [.156, .004], [.143, 0], [.132, .004], [.128, .014]], seg)), '#c9ccd0'); wet.add(place(disc([[.13, .014], [.07, .012], [.0005, .012]], seg)), '#f4efe2');
    // На циферблате 12 смотрит к мизинцу, 3 к пальцам
    const stick = (h, from, to, half, z, color) => { const a = h / 12 * PI * 2, d = [-cos(a), sin(a)], q = [-d[1], d[0]]; wet.add(place(patch(4, 1, (u, v) => { const k = [[-1, 0], [-1, 1], [1, 1], [1, 0], [-1, 0]][Math.round(u * 4)], l = mix(from, to, v); return [cx + d[0] * l + q[0] * k[0] * half, Y + d[1] * l + q[1] * k[0] * half, .012 - top + .012 - z * k[1]]; })), color); };
    if (S.small) for (let h = 0; h < 12; h++) stick(h, h % 3 ? .104 : .092, .12, h % 3 ? .0028 : .0045, .004, '#2a2320'); stick(10.67, -.015, .066, .007, .009, '#1b1614'); stick(8, -.02, .1, .0048, .012, '#1b1614');
    const crown = new T.CylinderGeometry(.021, .021, .036, S.small ? 16 : 6); wet.add(place(crown.applyMatrix4(new T.Matrix4().makeTranslation(cx, Y + .178, .012 - top + .04))), '#b9bcc0');
  }
}

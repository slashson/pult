// Стулья у новогоднего стола: спинки видно почти весь путь, поэтому они такие же настоящие, как всё на столе. Собрали со всей квартиры: два из одного набора, третий с кухни.
// Подключение: STULYA в общий список одежды в stol-vid.js. Ящики с part: 'stul' и no: 0…2 ставит zal.js, столкновения не меняются
import * as T from './lib/three.js';
import { ball, bend, cover, hash, loft, move, paint, sheet, tube } from './stol-lepka.js';
import { old } from './stol-posuda.js';

const { PI, abs, cos, floor, hypot, max, min, pow, sin, sqrt } = Math, mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mid = b => [0, 1, 2].map(k => (b.lo[k] + b.hi[k]) / 2), ext = b => [0, 1, 2].map(k => b.hi[k] - b.lo[k]);
// Изнанка ткани: та же сетка, повёрнутая наружу другой стороной
const inside = g => { const r = g.clone(); for (const a of Object.values(r.attributes)) { const n = a.itemSize, q = a.array; for (let i = 0; i + 2 < a.count; i += 3) for (let k = 0; k < n; k++) { const t = q[(i + 1) * n + k]; q[(i + 1) * n + k] = q[(i + 2) * n + k]; q[(i + 2) * n + k] = t; } } const n = r.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return r; };
// dress: чем обит, wood: дерево, seam: 'rubchik' стёжка столбиками или 'pugovicy' две пуговицы, hang: что повесили на спинку и забыли
const KINDS = [
  { cloth: '#a24a42', deep: '#7c332f', wood: '#8a5836', seam: 'rubchik', hang: 'polotence', roll: .012 },
  { cloth: '#5f8a76', deep: '#44665a', wood: '#a9764a', seam: 'pugovicy', hang: 'mishura', roll: -.016 },
  { cloth: '#a24a42', deep: '#7c332f', wood: '#8a5836', seam: 'rubchik', hang: 'galstuk', roll: -.01 },
];

export const STULYA = {
  stul: ({ list, all, no, add }) => {
    const K = KINDS[(no ?? 0) % KINDS.length], back = list.reduce((a, b) => ext(b)[1] * ext(b)[2] > ext(a)[1] * ext(a)[2] ? b : a), seat = list.reduce((a, b) => ext(b)[0] * ext(b)[2] > ext(a)[0] * ext(a)[2] ? b : a), legs = list.filter(b => b !== back && b !== seat), side = Math.sign(mid(back)[0]), [bx, , bz] = mid(back), [thick, tall, wide] = ext(back), y0 = back.lo[1], y1 = back.hi[1], W = wide / 2, all_ = [];
    const put = (...g) => all_.push(...g);
    // Всё лепится в осях спинки: u вбок, v вверх, w наружу к столу. Потом спинка чуть откинута назад и стоит не совсем по линейке
    const place = g => { for (const [name, at] of [['position', 1], ['normal', 0], ['aTan', 0]]) { const q = g.attributes[name]; if (!q) continue; for (let i = 0; i < q.count; i++) { const u = q.getX(i), v = q.getY(i), w = q.getZ(i), lean = .026, c = cos(K.roll), s = sin(K.roll), U = u * c - v * s, V = u * s + v * c, O = w - V * lean; q.setXYZ(i, at * bx - side * (at * (w - (V - at * y0) * lean) + (1 - at) * O), V, at * bz + side * U); } } return g; };

    /* ---------- рама ---------- */
    const e = .16, w = W - e, top = y1 - e, P = new T.Shape(); P.moveTo(-w, y0); P.lineTo(-w, top - 2.6); P.quadraticCurveTo(-w, top - 1.05, -w + 1.5, top - .85); P.quadraticCurveTo(-w * .45, top - .15, 0, top); P.quadraticCurveTo(w * .45, top - .15, w - 1.5, top - .85); P.quadraticCurveTo(w, top - 1.05, w, top - 2.6); P.lineTo(w, y0); P.lineTo(w - 1.5, y0); P.lineTo(w - 1.5, y0 + 2.4); P.lineTo(-w + 1.5, y0 + 2.4); P.lineTo(-w + 1.5, y0); P.lineTo(-w, y0);
    const hu = w - 1.75, h0 = y0 + 4.6, h1 = top - 3.4, r = 1.1, H = new T.Path(); H.moveTo(-hu + r, h0); H.lineTo(hu - r, h0); H.quadraticCurveTo(hu, h0, hu, h0 + r); H.lineTo(hu, h1 - r); H.quadraticCurveTo(hu, h1, hu - r, h1 + .12); H.quadraticCurveTo(0, h1 + .75, -hu + r, h1 + .12); H.quadraticCurveTo(-hu, h1, -hu, h1 - r); H.lineTo(-hu, h0 + r); H.quadraticCurveTo(-hu, h0, -hu + r, h0); P.holes.push(H);
    const frame = cover(new T.ExtrudeGeometry(P, { depth: thick - e * 2, curveSegments: 4, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 1 }).translate(0, 0, -(thick - e * 2) / 2), 'wood', { color: K.wood, seed: 11 + no * 7 });
    put(old(paint(frame, (c, u, v, q) => { const hand = step(3.4, .2, hypot((u - 3) * .55, v - top)), dirt = step(1.2, 0, min(abs(abs(u) - hu), abs(v - h0), abs(v - h1))) * .22; c.multiplyScalar((1 + .20 * hand) * (1 - dirt)); }), 'wood', no));

    /* ---------- обивка: спереди пухлая, сзади натянута ---------- */
    const cw = hu * 2 + .5, ch = h1 - h0 + 1.3, cy = (h0 + h1) / 2 + .3, n = 5, butt = [[-hu * .42, cy + .6], [hu * .42, cy + .6]];
    const puff = (u, v) => { const a = abs(u * 2 - 1), b = abs(v * 2 - 1), rim = pow(max(0, 1 - pow(a, 5)), .55) * pow(max(0, 1 - pow(b, 5)), .55); let h = -.34 + 1.06 * rim; if (K.seam === 'rubchik') h -= .30 * rim * pow(abs(cos(u * n * PI)), 7); else for (const [x, y] of butt) { const d = hypot((u - .5) * cw - x, (v - .5) * ch + cy - y); h -= .62 * Math.exp(-d * d / .55) + .10 * Math.exp(-pow(d - 1.5, 2) / .8) * sin(Math.atan2((v - .5) * ch + cy - y, (u - .5) * cw - x) * 6); } return h + .05 * sin(u * 9 + v * 13 + no) * rim; };
    const rub = (c, u, v, q) => { const worn = step(5.2, .8, hypot(u * .62, v - (h1 - 2.2))) * .30 + .08 * sin(u * 1.3 + v * .7), seam = K.seam === 'rubchik' ? pow(abs(cos(((u / cw) + .5) * n * PI)), 9) : 0; c.lerp(new T.Color(K.deep), min(.75, seam * .7 + step(1.1, .1, min(hu - abs(u), v - h0, h1 - v)) * .5)); c.multiplyScalar(.94 + worn); };
    const front = sheet([0, cy, 0], [1, 0, 0], [0, 1, 0], cw, ch, null, 'cloth', K.cloth, { nx: K.seam === 'rubchik' ? 30 : 16, ny: K.seam === 'rubchik' ? 8 : 14, bend: puff, seed: 3 + no }), rear = sheet([0, cy, -.42], [-1, 0, 0], [0, 1, 0], cw, ch, null, 'cloth', K.deep, { nx: 3, ny: 3, bend: (u, v) => .12 * (1 - pow(abs(u * 2 - 1), 3)) * (1 - pow(abs(v * 2 - 1), 3)), seed: 9 + no });
    put(paint(front, rub), rear); if (K.seam === 'pugovicy') for (const [x, y] of butt) put(ball(.36, 'cloth', K.deep, { x, y, z: .14, size: [1, 1, .5], fine: 8 }));
    // Кант по краю обивки
    const E = [], corner = (cx, cy2, a) => { for (let i = 0; i <= 2; i++) { const t = a + i / 2 * PI / 2; E.push([cx + cos(t) * r * .9, cy2 + sin(t) * r * .9, thick / 2 - .30]); } }; corner(hu - r, h1 - r + .1, 0); E.push([0, h1 + .34, thick / 2 - .30]); corner(-hu + r, h1 - r + .1, PI / 2); corner(-hu + r, h0 + r - .05, PI); corner(hu - r, h0 + r - .05, PI * 1.5); put(tube(E, .13, 'cloth', K.deep, { sides: 4, smooth: 2, closed: true }));

    /* ---------- что повесили и забыли ---------- */
    // Лента, перекинутая через верх: s вдоль неё от конца со стороны стола до конца сзади, k поперёк. edge: верх рамы в этом месте
    const over = (u0, len, front_, wide_, color, mat, { nx = 8, ny = 26, tint = null, fold = .12, tilt = 0, off = .06, seed = 0, shear = 0 } = {}) => {
      const edge = u => top + e - .85 * pow(abs(u) / (w - 1.5), 1.65), R = thick / 2 + off, arc = PI * R, g = cover(new T.PlaneGeometry(1, 1, nx, ny), mat, { color, seed }), uv = g.attributes.aUv; for (let i = 0; i < uv.count; i++) uv.setXY(i, g.attributes.position.getX(i) * wide_(.5) * 1.0 + seed, g.attributes.position.getY(i) * len);
      // Красим целыми рядами сетки, поэтому край полосы резкий. У галстука ряды идут наискосок
      { const p = g.attributes.position, c = g.attributes.color, q = new T.Color(); for (let i = 0; i + 2 < p.count; i += 3) { const row = floor(((p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 + .5) * ny), hue = tint?.(row, ny); if (hue) { q.set(hue); for (let j = 0; j < 3; j++) c.setXYZ(i + j, q.r, q.g, q.b); } } }
      return bend(g, (x, y) => { const k = x, s = max(0, min(len, (y + .5) * len + shear * k)), half_ = wide_(s / len), u = u0 + k * half_ + tilt * (s - front_), yTop = edge(u) - .43, wav = fold * sin(k * 9 + s * .35 + seed) * step(0, 2.2, abs(s - front_)); if (s < front_ - arc / 2) return [u, yTop - (front_ - arc / 2 - s), R + wav + .05]; if (s > front_ + arc / 2) return [u, yTop - (s - front_ - arc / 2), -R - wav - .05]; const a = (s - front_) / R; return [u, yTop + sqrt(max(0, cos(a))) * .5, -Math.sign(a) * sqrt(abs(sin(a))) * R]; });
    };
    if (K.hang === 'polotence') { // вытирали руки: вафельное, с красной каймой
      const L = 17, g = over(-5.4, L, 9.6, () => 5.2, '#e6dcc8', 'knit', { nx: 7, ny: 30, fold: .17, tilt: .02, seed: 5, tint: (r, n) => [1, 3].includes(min(r, n - 1 - r)) ? '#a33a34' : null }); put(g, inside(g)); }
    if (K.hang === 'galstuk') { // сняли, когда пошли танцевать
      const L = 19.4, wide_ = t => { const s = t * L; return s < 1.5 ? mix(.02, 2.7, s / 1.5) : s > L - .8 ? mix(1.5, .02, (s - L + .8) / .8) : mix(2.7, 1.15, step(1.5, L * .62, s)) + .35 * step(L * .7, L - 1, s); }, g = over(6.1, L, 10.4, wide_, '#46639a', 'cloth', { nx: 4, ny: 44, fold: .05, tilt: .05, seed: 8, shear: 1.7, tint: r => r % 6 === 0 ? '#c25046' : r % 6 === 1 ? '#e6c77c' : null }); put(g, inside(g)); }
    if (K.hang === 'mishura') { // дождик с ёлки
      const U = [[-6.6, 4.2, .95], [-6.3, 7.6, .98], [-5.4, 10.4, .92], [-3.4, 11.85, .2], [-1.2, 12.0, -.5], [1.2, 12.05, .4], [3.4, 11.7, .98], [5.0, 10.3, 1.0], [6.1, 11.4, .1], [7.2, 9.6, -.8]].map(([u, v, q]) => [u, v - 11.8 + y1, q]), at = t => { const k = t * (U.length - 1), i = min(U.length - 2, floor(k)), f = k - i; return U[i].map((v, q) => mix(v, U[i + 1][q], f)); };
      put(tube(U, .05, 'plastic', '#b98f3c', { sides: 4, smooth: 4 })); const m = 230; for (let i = 0; i < m; i++) { const p = at((i + .5) / m), a = i * 2.399, l = .55 + hash(i, 1) * .40; put(move(sheet([0, l / 2, 0], [1, 0, 0], [0, 1, 0], .075, l, null, 'plastic', i % 3 ? '#d2a648' : '#f0dc9c', { nx: 1, ny: 1, both: true }), p, [a, i * 1.3, a * .7])); } }
    for (const g of all_) place(g); add(...all_);

    /* ---------- сиденье и ножки: их видно с пола ---------- */
    const [sx, , sz] = mid(seat), [sw, sh, sd] = ext(seat), s0 = seat.lo[1]; add(old(loft({ x: sx, z: sz, w: sw, d: sd, r: 1.6 }, [[.12, s0 - 1.5], [0, s0 - 1.4], [0, s0 + .35], [.1, s0 + .5]], 'wood', K.wood, { step: 9, corner: 2, seed: no }), 'wood', no + 3), paint(loft({ x: sx, z: sz, w: sw - .5, d: sd - .5, r: 1.9 }, [[.1, s0 + .45], [0, s0 + .8], [.12, s0 + sh - .35], [.8, s0 + sh - .06], [2.6, s0 + sh]], 'cloth', K.cloth, { step: 9, corner: 3, seed: no }), c => c));
    for (const [i, b] of legs.entries()) { const [x, , z] = mid(b), q = ext(b); add(old(loft({ x, z, w: q[0], d: q[2], r: .42 }, [[.42, b.lo[1]], [.32, b.lo[1] + 3], [0, b.hi[1] - 3], [0, b.hi[1]]], 'wood', K.wood, { step: 9, corner: 1, seed: i, caps: '' }), 'wood', i)); }
  },
};

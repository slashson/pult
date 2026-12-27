// Звери «Аквапарка»: акула-ворота, осьминог, кит, мелкие акулы, скаты, черепахи, рыбы, медузы. Морда у всех к +z.
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, ball, ring, cut, pipe } from './world-kit.js';

// Поверхность по сетке: at(u, v) → [x, y, z], u и v от 0 до 1
export function skin(rows, cols, at, flip = false) {
  const p = [], idx = [], W = cols + 1; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { p.push(...at(i / rows, j / cols)); if (i && j) { const d = i * W + j, c = d - 1, b = d - W, a = b - 1; flip ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Щупальце: труба, что сужается к концу. pts: точки, r: [в начале, в конце]
export function arm(pts, r, long = 34, n = 9) {
  const line = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), F = line.computeFrenetFrames(long), q = new T.Vector3();
  return skin(long, n, (u, v) => { const i = Math.round(u * long), a = v * TAU, R = mix(r[0], r[1], u ** .8); line.getPointAt(u, q); const N = F.normals[i], B = F.binormals[i], c = Math.cos(a) * R, s = Math.sin(a) * R; return [q.x + N.x * c + B.x * s, q.y + N.y * c + B.y * s, q.z + N.z * c + B.z * s]; }, true);
}

/* ---------- акула: дорога уходит ей в пасть и там сворачивается в трубу ---------- */
// Ноль: дорога у начала трубы. far: сколько метров до стены аквариума, base: земля под нулём, need(z) → [полуширина, центр, высота] глотки, чтобы свёрнутая дорога не торчала
const BACK = ['#3d86b8', '#1d4f7e'], hide = (x, y, z) => { const e = 1.5 * Math.sin(z * .3 + .6), k = smooth(y - 4.2 - e, -.9, .9); return blend('#eef5f4', blend(BACK[0], BACK[1], smooth(y, 5, 21)), k); };
export function shark({ far, base, need }) {
  const o = new Shape(), jaw = q => { const s = Math.sin(q), c = Math.cos(q); return [19.6 * Math.sign(c) * Math.abs(c) ** .8, 2.6 + 13 * Math.max(0, s) ** .75, -6 + 17.5 * Math.max(0, s) ** .9]; };
  const body = (q, z) => { const t = clamp((-z - 11) / (far - 11)), W = mix(22.6, 21, t) + 1.4 * Math.sin(t * PI), H = mix(26.6, 25.4, t); return [W * Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** .86, base + H * Math.max(0, Math.sin(q)) ** .8, z]; };
  o.add(skin(16, 40, (u, v) => { const q = PI * v, a = jaw(q), b = body(q, -11), k = smooth(u), up = Math.sin(u * PI) * 2.6; return [mix(a[0], b[0], u) + Math.cos(q) * up, mix(a[1], b[1], k) + Math.sin(q) * up * 1.1, mix(a[2], b[2], u ** 1.15)]; }), hide);
  o.add(skin(12, 40, (u, v) => body(PI * v, -11 - (far - 11) * u)), hide);
  // Нёбо, глотка с рёбрами
  const gum = (x, y, z) => blend('#ff7d8e', '#8e1f3d', smooth(-z, -9, 12)), rib = (x, y, z) => blend('#b8304f', '#3f0b26', clamp(smooth(-z, 4, far) * .9 + (Math.sin(z * 2.1) > .2 ? .16 : 0)));
  const hall = (q, z) => { const [a, yc, b] = need(z); return [a * Math.cos(q), yc + b * Math.sin(q), z]; };
  o.add(skin(8, 40, (u, v) => { const q = PI * v, a = jaw(q), b = hall(q, -7), k = Math.sin(u * PI) * 1.2; return [mix(a[0] * .985, b[0], u), mix(a[1] - .1, b[1], u) + k * Math.sin(q), mix(a[2] - .2, b[2], u)]; }, true), gum);
  o.add(skin(22, 40, (u, v) => hall(mix(-.75, PI + .75, v), -7 - (far - 7.2) * u), true), rib);
  // Губа, зубы в два ряда
  o.add(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const [x, y, z] = jaw(PI * i / 24); return new T.Vector3(x, y - .15, z - .1); })), 60, .75, 8), '#ff96a2');
  const tooth = (h, w) => new T.ConeGeometry(w, h, 5).translate(0, -h / 2, 0);
  for (let i = 0; i < 19; i++) { const q = mix(.2, PI - .2, i / 18), [x, y, z] = jaw(q), big = .62 + .38 * Math.sin(q); o.add(tooth(3.3 * big, 1.02 * big), ['#ffffff', '#dfe9ee'], { at: [x * .985, y - .3, z - .3], turn: [.14, 0, -Math.cos(q) * .22] }); if (i < 18) { const p = q + .078, [a, b, c] = jaw(p); o.add(tooth(2.2 * big, .8 * big), ['#f4f8fa', '#cfd9e2'], { at: [a * .94, b - .1, c - 2.4] }); } }
  // Нижняя челюсть: два валика по сторонам дороги
  for (const k of [-1, 1]) { o.add(pipe([[k * 21, base + 2, -13], [k * 20.2, -1.6, -7], [k * 19.4, -1.3, 0], [k * 18.7, -1.5, 7], [k * 17.9, -2.4, 12]], 2.5, 18, 9), (x, y, z) => y > .1 ? C('#ff96a2') : hide(x, y, z)).add(ball(2.5, 12, 8), hide, { at: [k * 17.9, -2.4, 12] }).add(skin(3, 10, (u, v) => [k * mix(20.5, 17, v), mix(-2, base - 1, u), mix(-13, 13.4, v)]), '#eef5f4').add(skin(3, 10, (u, v) => [k * mix(20.5, 17, v), mix(-2, base - 1, u), mix(-13, 13.4, v)], true), '#eef5f4');
    for (let i = 0; i < 7; i++) { const z = mix(-6, 11, i / 6), x = 19.9 - (z + 7) * .115, h = 2.5 - .16 * i; o.add(new T.ConeGeometry(.85, h, 5).translate(0, h / 2, 0), ['#dfe9ee', '#ffffff'], { at: [k * x, .3 - i * .12, z], turn: [0, 0, k * .16] }); }
    // Глаз под сердитой бровью, ноздря, жабры, плавник на воде
    o.add(ball(3.1, 18, 12), '#ffffff', { at: [k * 13.6, 17.2, 2.2] }).add(ball(1.75, 14, 9), '#1a1f3c', { at: [k * 14.3, 17.3, 4.1] }).add(ball(.62, 8, 6), '#ffffff', { at: [k * 14.2, 18.4, 5.3] }).add(new T.CapsuleGeometry(1.05, 5.4, 5, 10), BACK, { at: [k * 13.4, 20.3, 3.4], turn: [.5, 0, PI / 2 + k * .42] }).add(ball(.75, 9, 6), '#16314f', { at: [k * 4.4, 18.1, 9.1], size: [1.2, .7, .6] });
    for (let i = 0; i < 4; i++) { const z = -15 - i * 3.6; o.add(pipe(Array.from({ length: 7 }, (_, j) => { const q = mix(.42, 1.02, j / 6), [x, y, c] = body(q, z - Math.sin(j / 6 * PI) * 1.4); return [k * (x + .12), y, c]; }), .42, 12, 6), '#16314f'); }
    o.add(skin(8, 8, (u, v) => { const s = mix(1, .16, u); return [k * mix(20, 41, u), base + 5.4 - 4.6 * u + .9 * Math.sin(v * PI) * s, mix(-29, -13, v) * s + (1 - s) * -12 + u * 9 - 6]; }), (x, y, z) => blend(BACK[0], BACK[1], .4)).add(skin(8, 8, (u, v) => { const s = mix(1, .16, u); return [k * mix(20, 41, u), base + 5 - 4.6 * u, mix(-29, -13, v) * s + (1 - s) * -12 + u * 9 - 6]; }, true), '#dfe9ee'); }
  const top = base + 26; o.add(cut([[-11, -2], [7, -2], [-3, 9], [-8.5, 15.5], [-10, 15], [-8.6, 7]], 1.4, .45), (x, y) => blend(BACK[0], BACK[1], .35 + y * .03), { at: [0, top, -19], turn: [0, -PI / 2, 0] });
  return o;
}

/* ---------- осьминог: сидит на стене над выездом, щупальца держат арку ---------- */
const OCTO = ['#b03bd6', '#ff6fb0'], blush = (x, y, z) => blend(OCTO[0], OCTO[1], smooth(y + 1.5 * noise(x * .4, z * .4), -5, 12));
// Щупальце с присосками изнутри. way(u) → [x, y, z], куда смотрят присоски: inner
export function tentacle(o, pts, r, inner = [0, -1, 0], tone = OCTO, long = 36) {
  o.add(arm(pts, r, long, 10), (x, y, z, t) => blend(tone[0], tone[1], .35 + .3 * Math.sin(x * .6 + y * .9 + z * .5))); const line = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), q = new T.Vector3(), n = Math.round(line.getLength() / 2.1), to = new T.Vector3(...(typeof inner === 'function' ? [0, 0, 1] : inner)), m = new T.Quaternion(), e = new T.Euler();
  for (let i = 1; i < n; i++) { const u = i / n, R = mix(r[0], r[1], u ** .8); line.getPointAt(u, q); const w = new T.Vector3().copy(typeof inner === 'function' ? to.set(...inner(u, q)) : to); const t = line.getTangentAt(u); w.addScaledVector(t, -w.dot(t)).normalize(); m.setFromUnitVectors(new T.Vector3(0, 0, 1), w); e.setFromQuaternion(m, 'YXZ'); o.add(ring(R * .36, R * .16, 5, 9), '#ffd9ec', { at: [q.x + w.x * R * .93, q.y + w.y * R * .93, q.z + w.z * R * .93], turn: [e.x, e.y, e.z] }); }
  return o;
}
export function octopus() { // ноль: верх стены, лицом к +z
  const o = new Shape(); o.add(skin(20, 30, (u, v) => { const a = (v + .5) * TAU, k = u * PI, wide = mix(9.4, 13.4, smooth(1 - u, .35, .75)), r = wide * Math.sin(k) ** .74; return [Math.sin(a) * r, 10.4 + 11 * Math.cos(k), Math.cos(a) * r * .86 - 4.6 * smooth(1 - u, .4, 1)]; }), blush);
  for (const k of [-1, 1]) o.add(ball(3.1, 18, 12), '#ffffff', { at: [k * 4.3, 10.2, 7.4] }).add(ball(1.75, 14, 10), '#23184a', { at: [k * 4.1, 10, 9.4] }).add(ball(.62, 8, 6), '#ffffff', { at: [k * 3.5, 11, 10.7] }).add(ball(3.3, 16, 8), OCTO, { at: [k * 4.3, 11.6, 7], size: [1.05, .62, 1], turn: [-.25, 0, -k * .2] }).add(ball(1.5, 10, 7), '#ff8fc0', { at: [k * 7.4, 6.6, 7], size: [1.2, .6, .5] });
  o.add(new T.TorusGeometry(2.1, .42, 7, 18, PI), '#5c1a6e', { at: [0, 6.5, 9.9], turn: [.1, 0, PI] }); for (const [x, y, z, r] of [[-5.5, 18.9, 3.6, 1.3], [3.4, 20.2, 1.6, 1.7], [9.6, 16.4, 3.6, 1.1], [-10.6, 14.4, 2.6, 1.5], [-1.5, 21.2, -3, 1.2]]) o.add(ball(r, 10, 7), '#ffa3d2', { at: [x, y, z], size: [1, 1, .55] }); return o;
}

/* ---------- кит ---------- */
export function whale() { // длина 26, ноль в середине тела
  const o = new Shape(), L = 26, r = u => 3.75 * Math.sin(PI * clamp(u * .96 + .03) ** .62) ** .72, mid = u => -.5 * smooth(u, .55, 1) + .9 * smooth(1 - u, .55, 1);
  o.add(skin(34, 24, (u, v) => { const a = v * TAU, R = r(1 - u) * Math.min(1, ((1 - u) * 24) ** .5) * (u < .02 ? .3 : 1), z = L * (u - .5); return [Math.sin(a) * R * 1.06, mid(u) + Math.cos(a) * R * .92, z]; }), (x, y, z) => { const u = z / L + .5, belly = -.5 + 1.3 * smooth(u, .3, .95), k = smooth(y - belly * .7 + .25 * Math.sin(z * .7), -.35, .35), groove = z > 0 && y < belly - .5 && Math.sin(x * 5.2) > .35 ? .22 : 0; return blend(blend('#eaf6fb', '#7fb0c8', groove), blend('#3f7fb4', '#1d3f78', smooth(y, 0, 3.4)), k); });
  for (const k of [-1, 1]) { o.add(skin(6, 6, (u, v) => [k * (3 + 7.4 * u), -1.4 - 1.5 * u + .22 * Math.sin(v * PI) * (1 - u), 4.6 - 5.4 * u + (v - .5) * 3 * (1 - u * .72)]), '#2d5f98').add(skin(6, 6, (u, v) => [k * (3 + 7.4 * u), -1.55 - 1.5 * u, 4.6 - 5.4 * u + (v - .5) * 3 * (1 - u * .72)], true), '#cfe6f0'); // плавники
    o.add(skin(7, 6, (u, v) => [k * 5.4 * u, .95 + .5 * u + .16 * Math.sin(v * PI), -12.4 - 2.3 * u ** 1.6 - (v - .15) * 2.6 * (1 - u * .82)]), '#1d3f78').add(skin(7, 6, (u, v) => [k * 5.4 * u, .8 + .5 * u, -12.4 - 2.3 * u ** 1.6 - (v - .15) * 2.6 * (1 - u * .82)], true), '#5f93bf'); // хвост
    o.add(ball(.62, 11, 8), '#ffffff', { at: [k * 3.62, .3, 7.2] }).add(ball(.4, 9, 7), '#10203c', { at: [k * 3.98, .3, 7.45] }).add(ball(.13, 6, 4), '#ffffff', { at: [k * 4.24, .52, 7.7] }); }
  return o;
}
/* ---------- мелкая акула, скат, черепаха, рыба ---------- */
export function hunter() { // 8 м
  const o = new Shape(), r = u => .98 * Math.sin(PI * clamp(u * .94 + .05) ** .66) ** .85; o.add(skin(18, 12, (u, v) => { const a = v * TAU, R = r(1 - u) * Math.min(1, ((1 - u) * 7) ** .6); return [Math.sin(a) * R * .9, Math.cos(a) * R, 8 * (u - .5)]; }), (x, y, z) => blend('#e8f2f4', '#4f7fa4', smooth(y + .15 * Math.sin(z * 3), -.3, .05)));
  const fin = (pts, d, at, turn) => o.add(cut(pts, d, .05), '#3e6a90', { at, turn }); fin([[-1, 0], [.8, 0], [-.7, 1.7], [-1.1, 1.6]], .14, [0, .8, .4], [0, -PI / 2, 0]); fin([[-.4, 0], [.7, 0], [-.8, 2.1], [-1.2, 2]], .12, [0, .1, -3.8], [0, -PI / 2, 0]); fin([[-.3, 0], [.6, 0], [-.6, -1.4], [-.9, -1.3]], .12, [0, 0, -3.8], [0, -PI / 2, 0]);
  for (const k of [-1, 1]) o.add(cut([[0, -.5], [0, .7], [2.3, -.9], [2.1, -1.2]], .12, .04), '#3e6a90', { at: [k * .6, -.3, 1.2], turn: [-PI / 2, 0, k > 0 ? 0 : PI], size: [1, k > 0 ? 1 : -1, 1] }).add(ball(.14, 7, 5), '#10182c', { at: [k * .74, .2, 2.7] }); return o;
}
export function dolphin() { // 11 м
  const o = new Shape().add(ball(2, 20, 12), (x, y) => y < -.5 ? C('#f2fbff') : blend('#2f7fc4', '#7cc8f4', clamp(y / 2)), { size: [.95, 1, 2.6] }).add(ball(.75, 12, 8), ['#d8ecfa', '#7cc8f4'], { at: [0, -.2, 5.6], size: [1, .7, 1.7] }).add(cut([[-1.4, 0], [1.6, 0], [-1.2, 2.6]], .4, .1), '#2f7fc4', { at: [0, 1.5, -.4], turn: [0, -PI / 2, 0] });
  for (const k of [-1, 1]) o.add(ball(1.5, 10, 6), '#2f7fc4', { at: [k * 1.2, .4, -6], turn: [0, k * .6, 0], size: [1.1, .2, .7] }).add(ball(1.3, 10, 6), '#2f7fc4', { at: [k * 2, -1, 1.6], turn: [0, -k * .5, -k * .6], size: [1.1, .2, .6] }).add(ball(.24, 7, 5), '#16203c', { at: [k * 1.35, .4, 4] }); return o.add(ball(1.3, 12, 7), '#7cc8f4', { at: [0, .2, -5], size: [.6, .5, 1.6] });
}
export function manta() { // размах 11
  const o = new Shape(), at = (k, up) => (u, v) => { const x = (u * 2 - 1), a = Math.abs(x), w = (1 - a ** 1.25) * 2.6 + .12; return [x * 5.5, up * .55 * (1 - a) ** 1.4 * Math.sin(v * PI), (v - .5) * 2 * w - a * 1.6 + .3]; }; o.add(skin(16, 6, at(1, 1), true), (x, y, z) => blend('#1c2d52', '#3a5f94', smooth(Math.abs(x), 2.2, 5))).add(skin(16, 6, at(1, -1)), '#e6f3f6').add(pipe([[0, 0, -2.2], [0, .1, -4.5], [0, 0, -7]], .09, 6, 5), '#1c2d52');
  for (const k of [-1, 1]) o.add(cut([[0, 0], [.55, 0], [.4, 1.2], [.1, 1.3]], .12, .03), '#3a5f94', { at: [k * .9, 0, 2.6], turn: [PI / 2, 0, 0] }).add(ball(.16, 6, 5), '#ffffff', { at: [k * 1.2, .2, 2.2] }); return o;
}
export function turtle() { // 5 м
  const o = new Shape().add(new T.SphereGeometry(2, 16, 8, 0, TAU, 0, PI / 2), (x, y, z) => blend(blend('#2f7a4a', '#7fc05a', noise(x * 1.6 + 5, z * 1.6)), '#d8c46a', Math.abs(Math.sin(x * 2.4)) < .16 || Math.abs(Math.sin(z * 2)) < .16 ? .55 : 0), { size: [1, .62, 1.25] }).add(new T.SphereGeometry(1.98, 14, 6, 0, TAU, PI / 2, PI / 2), '#f0dc9a', { size: [1, .3, 1.24] }).add(ball(.72, 11, 8), '#7fc07a', { at: [0, .3, 3], size: [.85, .8, 1.2] });
  for (const k of [-1, 1]) o.add(ball(.15, 7, 5), '#10202c', { at: [k * .5, .5, 3.4] }).add(ball(1, 9, 6), '#66ac6c', { at: [k * 2.4, 0, 1.7], size: [1.7, .16, .62], turn: [0, k * .55, 0] }).add(ball(.7, 8, 5), '#66ac6c', { at: [k * 1.6, 0, -2.2], size: [1, .16, .7], turn: [0, -k * .7, 0] }); return o;
}
export function fish() { // длина 1, сорок треугольников; цвет частей в color.r: 0 тело, .5 полоса, 1 хвост и плавник
  const o = new Shape(), tone = v => new T.Color(v, v, v), flat = pts => { const g = new T.BufferGeometry(), p = []; for (const [a, b, c] of pts) p.push(...a, ...b, ...c, ...a, ...c, ...b); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
  o.add(skin(5, 4, (u, v) => { const a = v * TAU, R = [.02, .2, .27, .22, .1, .03][Math.round(u * 5)]; return [Math.sin(a) * R * .5, Math.cos(a) * R * 1.1, .5 - u * .84]; }), (x, y, z) => tone(z > .12 && z < .3 ? .5 : 0)); return o.add(flat([[[0, 0, -.28], [0, .27, -.56], [0, 0, -.47]], [[0, 0, -.28], [0, 0, -.47], [0, -.27, -.56]], [[0, .2, .14], [0, .42, -.16], [0, .2, -.14]]]), tone(1));
}
export function jelly() { // купол радиусом 1 и щупальца вниз; color.g: сколько качаться
  const p = [], c = [], idx = [], grid = (rows, cols, at, sway) => { const b = p.length / 3, W = cols + 1; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { p.push(...at(i / rows, j / cols)); c.push(sway ? 0 : 1, sway * i / rows, i / rows); if (i && j) { const d = b + i * W + j; idx.push(d - W - 1, d - W, d - 1, d - W, d, d - 1); } } };
  grid(6, 16, (u, v) => { const a = v * TAU, k = u * PI * .56, r = Math.sin(k) * (1 + .06 * Math.cos(a * 8) * u); return [Math.cos(a) * r, Math.cos(k) * .85, Math.sin(a) * r]; }, 0); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = i % 2 ? .62 : .3; grid(8, 1, (u, v) => [Math.cos(a) * r + (v - .5) * .14 * Math.sin(a) * (1 - u * .7), -.1 - u * (2.3 + (i % 3) * .5), Math.sin(a) * r - (v - .5) * .14 * Math.cos(a) * (1 - u * .7)], 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

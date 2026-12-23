// Машины по угару: ванна, диван, хот-дог и тапок. Формат модели в cars.js. Крупные формы тянутся сеткой sheet() по формуле, мелочь из кирпичиков drivers.js
import * as T from './lib/three.js';
import { PI, ball, tube, box, donut, lathe, hose, hull, put, clamp, mix } from './drivers.js';
import { group, label, bake, words, fur } from './heroes-kit.js';

const p = (g, o) => put(g, { look: 0, ...o }), { sin, cos, abs, sign, exp } = Math, both = f => [-1, 1].map(f), INK = '#1b1626', STEEL = '#cfd8e8', BRASS = '#e8b04a', OUT = [.33, .5, 1.16]; // OUT: откуда бьёт огонь
const pow = (v, e) => sign(v) * abs(v) ** e, step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

/* ---------- формы ---------- */
// Сетка n × m по формуле at(u, v) → [x, y, z]. loop: по u замкнута без шва. two: видна с обеих сторон. Лицо наружу находит сама, плоским подсказывает face: куда смотреть
function sheet(n, m, at, { loop = true, two = false, face = null } = {}) {
  const w = loop ? n : n + 1, pos = [], idx = [], g = new T.BufferGeometry(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), mid = new T.Vector3(), dir = new T.Vector3(...face ?? [0, 0, 0]); let out = 0;
  for (let j = 0; j <= m; j++) for (let i = 0; i < w; i++) pos.push(...at(i / n, j / m));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % w, q = j * w; idx.push(q + i, q + k, q + w + i, q + k, q + w + k, q + w + i); }
  const get = (v, i) => v.fromArray(pos, i * 3); for (let i = 0; i < pos.length / 3; i++) mid.add(get(a, i)); mid.multiplyScalar(3 / pos.length);
  for (let i = 0; i < idx.length; i += 3) { get(a, idx[i]).sub(mid); get(b, idx[i + 1]).sub(mid); get(c, idx[i + 2]).sub(mid); out += face ? b.sub(a).cross(c.sub(a)).dot(dir) : a.dot(b.cross(c)); }
  if (out < 0) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const norm = g.attributes.normal;
  // Ряд, стянутый в точку: одна нормаль на всех
  for (const j of [0, m]) if (loop && get(a, j * w).distanceTo(get(b, j * w + (w >> 1))) < 1e-5) { c.set(0, 0, 0); for (let i = 0; i < w; i++) c.add(a.fromBufferAttribute(norm, j * w + i)); c.normalize(); for (let i = 0; i < w; i++) norm.setXYZ(j * w + i, c.x, c.y, c.z); }
  if (!two) return g; const k = pos.length / 3, h = new T.BufferGeometry(), N = Array.from(norm.array);
  h.setAttribute('position', new T.Float32BufferAttribute([...pos, ...pos], 3)); h.setAttribute('normal', new T.Float32BufferAttribute([...N, ...N.map(v => -v)], 3)); const back = []; for (let i = 0; i < idx.length; i += 3) back.push(idx[i + 1] + k, idx[i] + k, idx[i + 2] + k); h.setIndex([...idx, ...back]); return h;
}
// Цвет по месту на сетке, а не в пространстве
const dye = (n, m, f, loop = true) => { let i = 0; const w = loop ? n : n + 1; return () => { const k = i++ % (w * (m + 1)); return f(k % w / n, Math.floor(k / w) / m); }; };
// Подушка: контур в плоскости xy угловатостью a, толщина по z угловатостью b
const puff = ([x, y, z], a = 4, b = 2.4, n = 24, m = 12, warp = v => v) => sheet(n, m, (u, v) => { const t = u * 2 * PI, f = v * PI, s = sin(f) ** (2 / b); return warp([x * pow(cos(t), 2 / a) * s, y * pow(sin(t), 2 / a) * s, z * pow(cos(f), 2 / b)]); });
const swell = ([X, Y, Z], a, b) => (x, y) => Z * Math.max(0, 1 - (abs(x / X) ** a + abs(y / Y) ** a) ** (b / a)) ** (1 / b);
// Корыто: ряды [полуширина, полудлина, высота, доля подъёма борта], снизу наружу, через борт и внутрь
const oval = (t, x, z, e) => [x * pow(cos(t), e), z * pow(sin(t), e)];
const tub = (rows, rise, n = 40, e = .72, z0 = 0) => sheet(n, rows.length - 1, (u, v) => { const [x, z, y, k] = rows[Math.round(v * (rows.length - 1))], [a, b] = oval(u * 2 * PI, x, z, e); return [a, y + k * rise(b + z0), b + z0]; });
// Лента толщиной t вдоль кривой, поперёк вытянута по side. Полотенце, плед
function strap(points, side, w, t, { n = 16, from = 0, to = 1 } = {}) {
  const c = new T.CatmullRomCurve3(points.map(q => new T.Vector3(...q))), s = new T.Vector3(...side).normalize(), a = new T.Vector3(), d = new T.Vector3(), k = 10;
  return sheet(k, n + 2, (u, v) => { const j = Math.round(v * (n + 2)), r = mix(from, to, clamp((j - 1) / n)), end = j === 0 || j === n + 2 ? 0 : 1; c.getPointAt(r, a); c.getTangentAt(r, d).cross(s).normalize();
    const f = u * 2 * PI, x = pow(cos(f), .35) * w / 2 * (end || .97), y = pow(sin(f), .6) * t / 2 * end; return [a.x + s.x * x + d.x * y, a.y + s.y * x + d.y * y, a.z + s.z * x + d.z * y]; });
}
const move = (list, at, turn = [0, 0, 0], size = 1) => { const m = new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn)), new T.Vector3(size, size, size)); return list.flat(9).filter(Boolean).map(g => g.applyMatrix4(m)); };
const pin = (a, b, r, o, top = r, n = 8) => { const d = new T.Vector3(...b).sub(new T.Vector3(...a)), g = tube(r, d.length(), n, top).translate(0, d.length() / 2, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); return p(g, { at: a, ...o }); };
// Подложка под номер, чуть больше таблички: на ней он не тонет в кузове
const board = ({ at, tilt, size: [w, h] }, paint, deep = .035, wide = .035) => p(puff([w / 2 + wide, h / 2 + wide, deep], 5, 6, 24, 6), { at: [at[0], at[1] - sin(tilt) * -deep, at[2]], turn: [tilt, 0, 0], paint });
const lay = (o, far = .04) => ({ ...o, at: [o.at[0], o.at[1] - sin(o.tilt) * far, o.at[2] + cos(o.tilt) * far] });
// Табличка и подложка к ней разом. Спереди номер смотрит в −Z
const plates = (back, nose, paint) => ({ plate: { back: lay(back), nose: nose && { ...nose, at: [nose.at[0], nose.at[1] + sin(nose.tilt) * .034, nose.at[2] - cos(nose.tilt) * .034] } }, boards: [board(back, paint), nose && board(nose, paint, .03, .025)] });
// Колесо: ось x, радиус 1. cap() даёт ступицу правой стороны, наружу +X
function wheel(cap) {
  const side = both(s => move([cap()], [0, 0, 0], [0, s > 0 ? 0 : PI, 0]));
  return joined([p(lathe([[.3, -.42], [.84, -.44], [.97, -.32], [1, 0], [.97, .32], [.84, .44], [.3, .42]], 22), { turn: [0, 0, PI / 2], paint: '#25232f' }), range(12, i => { const a = i / 12 * 2 * PI; return p(box(.72, .09, .17), { at: [0, cos(a) * .965, sin(a) * .965], turn: [a, 0, 0], paint: '#3b394a' }); }), side]);
}
const joined = list => { const flat = list.flat(9).filter(Boolean), g = new T.BufferGeometry(), idx = []; let base = 0; for (const q of flat) { const n = q.attributes.position.count; if (q.index) for (const i of q.index.array) idx.push(i + base); else for (let i = 0; i < n; i++) idx.push(i + base); base += n; }
  for (const k of ['position', 'normal', 'color']) { const all = new Float32Array(base * 3); let at = 0; for (const q of flat) { all.set(q.attributes[k].array, at); at += q.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(all, 3)); } g.setIndex(idx); return g; };
const disc = (r, h, x, paint, n = 20, top = r) => p(tube(r, h, n, top), { at: [x, 0, 0], turn: [0, 0, -PI / 2], paint });
const hole = (r, z = OUT[2], turn = 0) => both(s => p(tube(r, .02, 14), { at: [s * OUT[0], OUT[1], z], turn: [PI / 2 + turn, 0, 0], paint: '#17141f' }));

/* ---------- надписи и узоры ---------- */
const flower = (c, x, y, r, petal, heart) => { c.fillStyle = petal; for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + x; c.beginPath(); c.ellipse(x + cos(a) * r * .55, y + sin(a) * r * .55, r * .5, r * .36, a, 0, 2 * PI); c.fill(); } c.fillStyle = heart; c.beginPath(); c.arc(x, y, r * .3, 0, 2 * PI); c.fill(); };
words({ bloom: [390, 830, 300, 188], lace: [694, 830, 130, 130], dog: [694, 964, 130, 56], check: [828, 830, 188, 188] }, {
  bloom(c) {
    const leaf = (x, y, a) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#8fbf7a'; c.beginPath(); c.ellipse(17, 0, 15, 6, 0, 0, 2 * PI); c.fill(); c.restore(); };
    for (const [x, y, r, a] of [[52, 50, 30, .8], [152, 96, 34, 3.6], [252, 46, 28, 2.4], [56, 146, 27, 5.6], [246, 146, 31, .3]]) { leaf(x + cos(a) * r * .7, y + sin(a) * r * .7, a); leaf(x + cos(a + 2) * r * .7, y + sin(a + 2) * r * .7, a + 2); flower(c, x, y, r, '#ffe9d2', '#ffb53e'); }
    for (const [x, y] of [[104, 22], [104, 150], [200, 24], [198, 162], [20, 98], [282, 96], [150, 40]]) flower(c, x, y, 10, '#ff9fb0', '#fff3d6');
  },
  lace(c, w) { c.translate(w / 2, w / 2); c.fillStyle = '#fffaf0'; for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; c.beginPath(); c.arc(cos(a) * 52, sin(a) * 52, 12, 0, 2 * PI); c.fill(); } c.beginPath(); c.arc(0, 0, 53, 0, 2 * PI); c.fill();
    c.globalCompositeOperation = 'destination-out'; for (const [n, r, s] of [[14, 53, 4.5], [14, 40, 4.5], [10, 26, 5], [6, 12, 4]]) for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 * PI; c.beginPath(); c.arc(cos(a) * r, sin(a) * r, s, 0, 2 * PI); c.fill(); } },
  dog(c, w, h) { c.fillStyle = '#fffdf4'; c.font = '900 40px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ГАВ!', w / 2, h / 2 + 2, w - 8); },
  check(c, w) { c.fillStyle = '#f7e3b0'; c.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) { const a = i * 47 + 8; c.fillStyle = '#c9483fa0'; c.fillRect(a, 0, 21, w); c.fillRect(0, a, w, 21); c.fillStyle = '#2f5f8fa0'; c.fillRect(a + 30, 0, 6, w); c.fillRect(0, a + 30, w, 6); } },
});

/* ---------- ванна ---------- */
function bath() {
  const white = '#fffaf0', rise = z => .24 * step(.35, .95, z) + .06 * step(-.5, -1, z), rnd = dice(77);
  const rows = [[.001, .001, .19, 0], [.25, .74, .19, 0], [.36, .89, .25, 0], [.43, .97, .37, 0], [.46, 1, .5, .15], [.485, 1.025, .59, .5], [.54, 1.055, .655, .9], [.6, 1.08, .675, 1], [.665, 1.115, .655, 1], [.72, 1.165, .68, 1], [.735, 1.18, .725, 1], [.71, 1.16, .77, 1], [.66, 1.115, .79, 1], [.605, 1.065, .765, 1], [.575, 1.04, .71, 1], [.505, .985, .65, .8], [.45, .945, .55, .4]];
  const back = { at: [0, .775, 1.15], tilt: -.13, size: [.5, .37] }, nose = { at: [0, .5, -1.08], tilt: .12, size: [.32, .25] }, { plate, boards } = plates(back, nose, { coat: 1 });
  // Поясок на боку цвета игрока
  const band = (y0, y1, x0, x1, z0, z1, paint) => p(sheet(42, 1, (u, v) => { const [a, b] = oval(u * 2 * PI, mix(x0, x1, v), mix(z0, z1, v), .72); return [a, mix(y0, y1, v), b]; }), { paint });
  const foam = [], bubble = (x, y, z, r) => foam.push(p(ball(r > .1 ? 10 : 8, r > .1 ? 6 : 5), { at: [x, y, z], size: [r, r * .95, r], paint: ['#ffffff', '#f3faff', '#ffffff', '#eaf6ff', '#fbf5ff'][Math.floor(rnd() * 5)] })), heap = (x, y, z, w, h, d, n, r) => { for (let i = 0; i < n; i++) { const a = rnd() * 2 * PI, k = Math.sqrt(rnd()), q = r * (.6 + rnd() * .7) * (1.15 - k * .5); bubble(x + cos(a) * k * w, y + h * (1 - k * k) - q * .4, z + sin(a) * k * d, q); } };
  heap(0, .68, -.84, .42, .2, .14, 12, .14); heap(0, .85, .86, .46, .2, .1, 12, .15); // спереди и за спиной
  for (const s of [-1, 1]) for (const z of [-.52, -.3, -.08, .14, .36]) bubble(s * .425, .62 + rnd() * .015, z, .045 + rnd() * .012);
  // Через борт: справа сзади под уточкой, слева спереди, справа у носа
  for (const [x, y, z, r] of [[.5, 1.0, .9, .13], [.63, .93, .84, .12], [.56, .9, 1.04, .12], [.7, .82, .9, .1], [.62, .77, 1.08, .1], [.68, .84, .72, .09], [.57, .65, 1.1, .075], [.7, .7, 1.02, .07], [.55, .55, 1.09, .05], [-.62, .84, -.66, .11], [-.7, .77, -.56, .09], [-.72, .8, -.74, .085], [-.73, .67, -.64, .07], [-.5, .87, -.84, .11], [.52, .86, -.84, .1], [.64, .81, -.72, .085], [.6, .74, -.92, .075]]) bubble(x, y, z, r);
  const duck = move([p(ball(14, 9), { size: [.15, .115, .18], paint: '#ffd21f' }), p(ball(10, 7), { at: [0, .06, -.17], turn: [.7, 0, 0], size: [.07, .05, .09], paint: '#ffd21f' }), p(ball(14, 9), { at: [0, .175, .09], size: .118, paint: '#ffdc3a' }), both(s => [p(ball(10, 7), { at: [s * .135, .02, -.02], turn: [.25, s * .15, 0], size: [.04, .07, .11], paint: '#f7b90f' }),
    p(ball(10, 7), { at: [s * .05, .21, .178], size: [.034, .042, .02], paint: '#ffffff' }), p(ball(8, 6), { at: [s * .046, .207, .194], size: [.019, .026, .012], paint: INK })]), p(ball(12, 7), { at: [0, .155, .21], size: [.065, .024, .06], paint: '#ff7a1f' }), p(ball(10, 6), { at: [0, .13, .2], size: [.045, .016, .045], paint: '#e25b12' })], [.6, 1.11, .88], [0, .22, .05]);
  // Душ: стойка на заднем левом углу, лейка над бортом
  const X = -.66, shower = [p(hose([[X, .8, .85], [X, 1.0, .86], [X, 1.46, .86], [X, 1.63, .8], [X, 1.68, .66], [X, 1.62, .54]], .03, 16, 7), { paint: STEEL }), p(ball(10, 6), { at: [X, .79, .85], size: .036, paint: BRASS }), p(hull([[X, .97, .86], [X + .07, .95, .84]], .045, { mirror: false, detail: 1 }), { paint: BRASS }), p(tube(.05, .05, 12), { at: [X, 1.42, .86], paint: BRASS }),
    move([p(lathe([[0, .1], [.035, .09], [.05, .05], [.15, -.01], [.165, -.03], [.16, -.05]].reverse(), 22), { paint: STEEL }), p(tube(.155, .015, 22), { at: [0, -.045, 0], paint: '#8d9ab3' }), range(7, i => p(ball(6, 4), { at: i ? [cos(i) * .095, -.055, sin(i) * .095] : [0, -.055, 0], size: .016, paint: '#3b4560' }))], [X, 1.56, .5], [.45, 0, 0]),
    [[0, 1.38, .4], [.07, 1.3, .36], [-.07, 1.27, .42], [.02, 1.18, .33], [-.05, 1.1, .36], [.08, 1.09, .38]].map(([x, y, z]) => p(ball(6, 4), { at: [X + x, y, z], size: [.018, .034, .018], paint: '#6fd6f5' }))];
  // Мочалка на верёвочке висит на стойке
  const puffy = p(sheet(20, 9, (u, v) => { const a = u * 2 * PI, f = v * PI, r = .125 * (1 + .13 * sin(a * 6 + v * 9) * sin(f * 7)); return [r * sin(f) * cos(a), r * cos(f), r * sin(f) * sin(a)]; }), { at: [X - .02, 1.12, 1.0], paint: dye(20, 9, (u, v) => sin(u * 12 * PI + v * 9) * sin(v * 7 * PI) > .1 ? '#ff8fc0' : '#ef5f9f') });
  const valve = (x, y, z, paint) => move([p(tube(.025, .07, 8), { paint: STEEL }), p(hull([[.055, 0, 0]], .018, { detail: 1 }), { at: [0, .045, 0], paint: STEEL }), p(hull([[.055, 0, 0]], .018, { detail: 1 }), { at: [0, .045, 0], turn: [0, PI / 2, 0], paint: STEEL }), p(ball(10, 6), { at: [0, .055, 0], size: [.032, .024, .032], paint })], [x, y, z]);
  const towel = [[.52, .62, .33], [.575, .74, .33], [.665, .82, .33], [.76, .755, .33], [.79, .64, .33], [.795, .5, .33]], tape = (from, to, paint, w = .3, t = .035, n = 5) => p(strap(towel, [0, 0, 1], w, t, { from, to, n }), { paint });
  return { plate, radius: [.26, .3], wheel: wheel(() => [disc(.7, .06, .41, '#fffaf0'), disc(.3, .06, .44, STEEL), range(2, i => p(box(.07, .9, .17), { at: [.475, 0, 0], turn: [i * PI / 2 + PI / 4, 0, 0], paint: STEEL })), range(4, i => { const a = i * PI / 2 + PI / 4; return p(ball(6, 4), { at: [.475, cos(a) * .46, sin(a) * .46], size: [.08, .13, .13], paint: STEEL }); }), p(ball(8, 5), { at: [.51, 0, 0], size: [.07, .19, .19], paint: '#ff5a4a' })]),
    parts: [p(tub(rows, rise, 42), { paint: white }), band(.375, .5, .44, .468, .98, 1.006, { coat: 1 }), band(.335, .375, .425, .44, .955, .98, BRASS), band(.5, .53, .468, .477, 1.006, 1.012, BRASS), boards,
      p(sheet(30, 2, (u, v) => { const [x, z] = oval(u * 2 * PI, .475 * v + .001, .95 * v + .001, .72); return [x, .6 + sin(x * 14 + z * 11) * .008, z]; }, { face: [0, 1, 0] }), { paint: '#7fdcf0' }), foam, duck, shower, puffy, p(hose([[X, 1.36, .89], [X - .01, 1.3, .97], [X - .02, 1.22, 1.0]], .009, 6, 4), { paint: '#fff3d9' }),
      // кран на носу, вентили горячей и холодной
      p(hose([[0, .8, -1.12], [0, .98, -1.12], [0, 1.03, -1.03], [0, .98, -.94], [0, .92, -.93]], .042, 16, 10), { paint: STEEL }), p(tube(.055, .03, 12), { at: [0, .915, -.93], paint: STEEL }), p(hull([[.2, .86, -1.1]], .035, { detail: 2 }), { paint: STEEL }), valve(-.2, .92, -1.1, '#ff4a3d'), valve(.2, .92, -1.1, '#3f8bff'),
      tape(0, .74, { coat: 1 }, .3, .035, 12), tape(.74, .81, '#fffaf0'), tape(.81, .86, { coat: 1 }), tape(.86, .93, '#fffaf0'), tape(.93, 1, { coat: 1 }),
      // золочёные лапы держат колёса, под дном сифоны: из них и огонь
      both(s => [[-.6, .26], [.62, .3]].map(([z, r]) => [p(hull([[s * .34, r + .12, z], [s * .4, r, z]], .075, { mirror: false, detail: 2 }), { paint: BRASS }), pin([s * .36, r, z], [s * .56, r, z], .05, { paint: BRASS })])),
      both(s => [p(hose([[s * .2, .3, .72], [s * .26, .22, .92], [s * .33, .3, 1.03], [s * OUT[0], .42, 1.06], [s * OUT[0], OUT[1], OUT[2]]], .068, 14, 9), { paint: STEEL }), p(donut(.075, .026, 16, 6), { at: [s * OUT[0], OUT[1], OUT[2]], turn: [-.55, 0, 0], paint: BRASS }), p(donut(.068, .022, 16, 6), { at: [s * .285, .235, .965], turn: [0, s * .8, 0], paint: BRASS })]), hole(.07, OUT[2], -.55),
      // затычка на цепочке
      range(6, i => p(donut(.022, .007, 7, 3), { at: [.02 * sin(i), .53 - i * .034, 1.1 + i * .003], turn: [0, i % 2 * PI / 2, 0], paint: STEEL })), p(tube(.075, .045, 16, .06), { at: [.01, .3, 1.115], turn: [.15, 0, 0], paint: '#3a3648' })] };
}

/* ---------- диван ---------- */
function sofa() {
  const cloth = '#a5324b', dark = '#7c2138', wood = '#8a5127', root = group(null), wool = { coat: 1 }, mark = (kind, point, n = 8, m = 5) => label(root, kind, point, n, m);
  const B = [.68, .34, .16], bc = [0, .7, .86], face = swell(B, 6, 3), pits = [[-.5, .16], [-.5, -.1], [.5, .16], [.5, -.1]], dent = (x, y) => pits.reduce((s, [a, b]) => s + .035 * exp(-((x - a) ** 2 + (y - b) ** 2) / .006), 0);
  const back = { at: [0, .775, 1.03], tilt: -.08, size: [.5, .37] }, nose = { at: [0, .45, -1.195], tilt: .1, size: [.3, .23] }, { plate, boards } = plates(back, nose, { coat: 1 });
  const parts = [];
  // Спинка с пуговицами и кантом
  parts.push(p(puff(B, 6, 3, 30, 15, ([x, y, z]) => [x, y, z > 0 ? z - dent(x, y) : z]), { at: bc, paint: cloth }), pits.map(([x, y]) => p(ball(10, 6), { at: [x, bc[1] + y, bc[2] + face(x, y) - .025], size: [.035, .035, .02], paint: '#ffd98a' })),
    p(sheet(40, 5, (u, v) => { const t = u * 2 * PI, f = v * 2 * PI; return [(B[0] + .022 * cos(f)) * pow(cos(t), 2 / 6), (B[1] + .022 * cos(f)) * pow(sin(t), 2 / 6), .06 + .022 * sin(f)]; }), { at: bc, paint: wool }));
  for (const s of [-1, 1]) mark('bloom', (u, v) => { const x = s * .325 + (u - .5) * .6, y = (v - .5) * .56; return [x, bc[1] + y, bc[2] + face(x, y) - dent(x, y) + .004]; }, 14, 10);
  mark('bloom', (u, v) => { const x = (.5 - u) * 1.1, y = -.05 + v * .33; return [x, bc[1] + y, bc[2] - face(x, y) - .004]; }, 14, 6); mark('bloom', (u, v) => [(u - .5) * .84, .632, -.02 - v * .42], 6, 4);
  // Подлокотники: валики с розеткой на торце
  for (const s of [-1, 1]) {
    const roll = (t, f, r = .13) => { const y = mix(.67, .76, step(-.2, .6, t)); return [s * .715 + cos(f) * r, y + sin(f) * r, t]; };
    parts.push(p(sheet(18, 14, (u, v) => { const w = .5 - .5 * cos(v * PI), e = clamp(Math.min(w, 1 - w) * 13); return roll(mix(-.5, .8, w), u * 2 * PI, .13 * Math.sqrt(1 - (1 - e) ** 2) + .0001); }), { paint: cloth }),
      p(donut(.105, .02, 18, 6), { at: [s * .715, .67, -.475], paint: wool }), p(ball(12, 6), { at: [s * .715, .67, -.5], size: [.04, .04, .025], paint: '#ffd98a' }),
      p(puff([.29, .19, .11], 6, 3, 20, 8), { at: [s * .58, .52, 0], turn: [0, PI / 2, 0], paint: dark }));
    mark('bloom', (u, v) => { const t = mix(-.4, .66, s > 0 ? 1 - u : u), f = s > 0 ? mix(-.5, 1.5, v) : PI - mix(-.5, 1.5, v); return roll(t, f, .134); }, 12, 8);
  }
  // Основание, сиденье, пуфик впереди
  parts.push(p(hull([[.36, .3, -.8], [.38, .3, .88], [.38, .46, .88], [.36, .42, -.7]], .08), { paint: dark }), p(puff([.52, .56, .1], 6, 3, 24, 8), { at: [0, .53, .06], turn: [PI / 2, 0, 0], paint: cloth }));
  const P = [.43, .33, .2], top = swell(P, 2.6, 2.6), dimple = (x, y) => .03 * exp(-(x * x + y * y) / .006), pc = [0, .46, -.86];
  parts.push(p(puff(P, 2.6, 2.6, 28, 12), { at: pc, turn: [-PI / 2, 0, 0], paint: cloth }), p(sheet(32, 5, (u, v) => { const t = u * 2 * PI, f = v * 2 * PI; return [(P[0] + .02 * cos(f)) * pow(cos(t), 2 / 2.6), .02 * sin(f), (P[1] + .02 * cos(f)) * pow(sin(t), 2 / 2.6)]; }), { at: [0, .43, -.86], paint: wool }));
  mark('lace', (u, v) => { const x = (u - .5) * .5, y = (v - .5) * .42; return [x, pc[1] + top(x, y) + .004, pc[2] - y]; }, 8, 8);
  // Бахрома: кисточки по низу дивана и пуфика
  const tassel = (x, y, z, k = 1) => [p(tube(.032 * k, .1 * k, 6, .014), { at: [x, y - .05 * k, z], paint: '#ffd98a' }), p(ball(6, 5), { at: [x, y, z], size: .022 * k, paint: '#f0b84a' })];
  parts.push(range(11, i => tassel(-.4 + i * .08, .33, .985)), p(hull([[.4, .345, .97]], .022, { detail: 2 }), { paint: '#f0b84a' }), range(13, i => { const a = PI + (i + .5) / 13 * PI; return tassel(cos(a) * .4, .36, -.86 + sin(a) * .3); }));
  // Плед через спинку, на нём кот
  const plaid = [[.475, .76, .67], [.475, .95, .7], [.475, 1.055, .8], [.475, 1.055, .92], [.475, .95, 1.03], [.475, .74, 1.05], [.475, .5, 1.055]], piece = (from, to, paint, n = 3) => p(strap(plaid, [1, 0, 0], .3, .03, { from, to, n }), { paint });
  range(7, i => parts.push(piece(i / 7, (i + 1) / 7, i % 2 ? '#fff3d9' : wool))); range(7, i => parts.push(p(tube(.016, .07, 5, .01), { at: [.35 + i * .042, .465, 1.055], paint: '#fff3d9' })));
  const fur1 = '#f59a3a', fur2 = '#fff1da', stripe = '#cf6d1c';
  parts.push(move([p(ball(16, 10), { at: [0, .1, 0], size: [.19, .13, .13], paint: x => sin(x * 75) > .55 ? stripe : fur1 }), p(ball(14, 10), { at: [-.1, .2, .06], size: [.12, .105, .1], paint: fur1 }), both(s => [p(tube(.045, .09, 6, .004), { at: [-.1 + s * .068, .3, .05], turn: [0, 0, -s * .25], paint: stripe }), p(donut(.024, .008, 8, 4, PI), { at: [-.1 + s * .045, .212, .153], turn: [-.15, s * .3, PI], paint: INK }), p(ball(8, 6), { at: [-.1 + s * .025, .168, .15], size: [.034, .026, .024], paint: fur2 }), p(ball(8, 6), { at: [s * .05 + .02, .025, .1], size: [.045, .03, .05], paint: fur2 }),
    [-1, 1].map(k => p(box(.09, .005, .005), { at: [-.1 + s * .1, .168 + k * .012, .145], turn: [0, 0, s * k * .15], paint: '#ffffff' }))]), p(ball(6, 5), { at: [-.1, .185, .166], size: [.014, .01, .01], paint: '#ff7a8a' }),
    range(3, i => p(hull([[.0, .012, 0]], .008, { detail: 1 }), { at: [-.1 + (i - 1) * .03, .27, .135], turn: [-.5, 0, 0], paint: stripe })), p(hose([[.14, .08, .02], [.24, .05, .1], [.25, -.1, .17], [.23, -.25, .18], [.28, -.33, .19]], .032, 16, 7), { paint: dye(6, 16, (u, v) => v > .85 ? fur2 : Math.floor(v * 9) % 2 ? stripe : fur1) })], [.555, 1.05, .86], [0, .08, 0]));
  // Торшер
  const X = -.7, Z = .9; parts.push(p(tube(.022, 1.0, 8), { at: [X, .95, Z], paint: BRASS }), p(tube(.05, .05, 10, .03), { at: [X, .95, Z], paint: BRASS }), p(tube(.1, .05, 14, .05), { at: [X, .47, Z], paint: BRASS }), p(lathe([[.15, 0], [.152, .012], [.135, .08], [.105, .17], [.075, .25], [.07, .255], [.13, .06], [.14, 0]], 20), { at: [X, 1.4, Z], paint: (x, y) => y > 1.62 ? '#fff0c0' : '#ffd36a' }), p(ball(10, 7), { at: [X, 1.45, Z], size: [.05, .06, .05], paint: '#fffbe0' }), p(ball(8, 6), { at: [X, 1.67, Z], size: .024, paint: BRASS }),
    p(donut(.15, .016, 24, 6), { at: [X, 1.405, Z], turn: [PI / 2, 0, 0], paint: wool }), range(14, i => p(tube(.013, .06, 5, .006), { at: [X + cos(i / 14 * 2 * PI) * .15, 1.37, Z + sin(i / 14 * 2 * PI) * .15], paint: wool })));
  // Пружина вырвалась наружу вместе с ватой
  parts.push(p(hose(range(41, i => { const t = i / 40, a = t * 5 * 2 * PI, r = .062 - t * .012; return [-.44 - t * t * .1 + cos(a) * r, .98 + t * .32, .9 + sin(a) * r + t * .05]; }), .0125, 66, 4), { paint: STEEL }), [[0, 0, 0, .06], [.07, -.01, .02, .05], [-.07, -.005, .01, .05], [.03, .0, .07, .045], [-.03, .01, .07, .05], [.0, 0, -.06, .05]].map(([x, y, z, r]) => p(ball(8, 6), { at: [-.44 + x, 1.03 + y, .9 + z], size: r, paint: '#fffaf0' })));
  // Точёные ножки вместо труб
  const leg = lathe([[.045, -.42], [.05, -.36], [.085, -.3], [.09, -.25], [.05, -.2], [.055, -.16], [.075, -.08], [.085, -.01], [.07, 0]], 16).rotateX(PI / 2);
  parts.push(both(s => [p(leg, { at: [s * OUT[0], OUT[1], OUT[2]], paint: (x, y, z) => z > 1.05 ? BRASS : wood }), pin([s * .3, .3, .62], [s * .56, .3, .62], .045, { paint: wood }), pin([s * .3, .25, -.6], [s * .56, .25, -.6], .045, { paint: wood })]), hole(.068), boards);
  return { plate, radius: [.25, .3], parts, decals: bake(root, { look: 0 }).decals, wheel: wheel(() => [disc(.72, .06, .41, wood), disc(.42, .02, .45, '#6b3b1a', 16), range(8, i => { const a = i / 8 * 2 * PI; return p(tube(.08, .05, 6), { at: [.46, cos(a) * .56, sin(a) * .56], turn: [0, 0, PI / 2], paint: BRASS }); }), p(ball(10, 6), { at: [.44, 0, 0], size: [.1, .26, .26], paint: BRASS })]) };
}

/* ---------- хот-дог ---------- */
function hotdog() {
  const root = group(null), parts = [], crumb = '#ffe7b5', red = '#cf4630', rnd = dice(5);
  const { plate, boards } = plates({ at: [0, .885, 1.02], tilt: -.1, size: [.5, .36] }, { at: [0, .33, -1.12], tilt: .05, size: [.28, .22] }, { coat: 1 });
  // Половинка булки: сечение по кругу от корки к мякишу, к концам сужается, у локтей примята
  const cut = new T.CatmullRomCurve3([[.03, .24], [.3, .23], [.45, .36], [.5, .54], [.66, .63], [.79, .74], [.77, .88], [.63, .96], [.48, .92], [.43, .78], [.36, .6], [.2, .42]].map(([x, y]) => new T.Vector3(x, y, 0)), true), q = new T.Vector3();
  const bun = (s, u, v, grow = 1) => { cut.getPoint((u + 1) % 1, q); const t = v * 2 - 1, k = Math.sqrt(Math.max(0, 1 - abs(t) ** 6)), low = .3 * step(-.75, -.5, t * 1.04) * (1 - step(.12, .62, t * 1.04)), cx = .42, cy = .58, y = .24 + (q.y - .24) * (1 - low); return [s * (cx + (q.x - cx) * k * grow), cy + (y - cy) * k * grow, t * 1.04 * (1 + (grow - 1) * .4)]; };
  const rows = 20, at = v => .5 - .5 * cos(v * PI) * mix(1, .92, sin(v * PI)); // к концам ряды гуще: края круглые
  for (const s of [-1, 1]) parts.push(p(sheet(30, rows, (u, v) => bun(s, u, at(v))), { paint: dye(30, rows, u => u > .67 && u < .985 ? crumb : u > .35 && u < .62 ? '#dc8d3c' : u > .6 ? '#c97a30' : '#eab163') }));
  parts.push(p(hull([[.08, .27, -.86], [.08, .27, .86]], .07, { detail: 2 }), { paint: '#eab163' }));
  // Бумажный кулёк полосками цвета игрока
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) parts.push(p(sheet(3, 9, (u, v) => bun(s, mix(.07, .5, (i + u) / 6), mix(.62, .985, sin(v * PI / 2)), 1.035), { loop: false, two: true }), { paint: i % 2 ? '#fffaf0' : { coat: 1 } }));
  // Сосиска одна, но под гонщиком проседает
  const way = new T.CatmullRomCurve3([[0, .67, -1.24], [0, .58, -1], [0, .5, -.6], [0, .4, -.2], [0, .38, .3], [0, .47, .8], [0, .5, 1.22]].map(a => new T.Vector3(...a))), c = new T.Vector3(), d = new T.Vector3(), X = new T.Vector3(1, 0, 0);
  const skin = (t, f, r) => { way.getPointAt(clamp(t), c); way.getTangentAt(clamp(t), d).cross(X).normalize(); return [cos(f) * r, c.y + d.y * sin(f) * r, c.z + d.z * sin(f) * r]; };
  parts.push(p(sheet(18, 28, (u, v) => { const w = .5 - .5 * cos(v * PI), e = Math.min(w, 1 - w) * 2.52, r = .2 * Math.sqrt(1 - (1 - clamp(e / .2)) ** 2) + .0001; return skin(w, u * 2 * PI, r); }), { paint: (x, y, z) => abs(z) > 1.17 ? '#a83222' : red }), [[-1.225, .67], [1.215, .5]].map(([z, y]) => p(ball(8, 6), { at: [0, y, z], size: [.035, .035, .03], paint: '#8d2a1c' })));
  // Соусы: горчица и кетчуп змейкой по сосиске, кетчуп ещё и по кромке булки, с потёками
  const wave = (from, to, turns, shift, paint) => { const path = range(26, i => { const t = i / 25; return skin(mix(from, to, t), PI / 2 + .8 * sin(t * turns * 2 * PI + shift), .205); }); return [p(hose(path, .028, 48, 5), { paint }), [path[0], path[25]].map(at => p(ball(8, 6), { at, size: .036, paint }))]; };
  parts.push(wave(.06, .27, 2.5, 0, '#ffc81f'), wave(.082, .3, 2.5, PI, '#e8261c'), wave(.775, .9, 2, 0, '#ffc81f'), wave(.785, .915, 2, PI, '#e8261c'));
  for (const s of [-1, 1]) { const path = range(40, i => bun(s, .655 + .035 * sin(i * 1.35), mix(.09, .9, i / 39), 1.03)); parts.push(p(hose(path, .027, 66, 5), { paint: s > 0 ? '#ffc81f' : '#e8261c' }), [path[0], path[39]].map(at => p(ball(7, 5), { at, size: .036, paint: s > 0 ? '#ffc81f' : '#e8261c' }))); }
  // Салат волнами лезет из-под сосиски на булку
  for (const s of [-1, 1]) parts.push(p(sheet(72, 2, (u, v) => { const z = mix(.08, .92, u), [x, y, w] = bun(s, .79 - v * .065, z, 1.02), k = v * v, a = u * 50 + s; return [x + s * k * (.02 + .03 * cos(a * 1.7)), y + .014 + k * (.045 + .04 * sin(a)), w + k * .035 * cos(a)]; }, { loop: false, two: true }), { paint: dye(72, 2, (u, v) => v > .8 ? (sin(u * 50 + s) > 0 ? '#b2ea5c' : '#8fd644') : v > .4 ? '#5cb636' : '#3f9a30', false) }));
  // Кружки огурца за спиной, кунжут на корке
  parts.push(both(s => move([p(tube(.135, .035, 18), { paint: '#4f9a34' }), both(k => p(tube(.115, .004, 18), { at: [0, k * .018, 0], paint: '#cfe98a' })), range(5, i => p(ball(5, 4), { at: [cos(i * 1.257) * .06, .02, sin(i * 1.257) * .06], size: [.016, .006, .01], paint: '#f8f7cf' }))], [s * .27, .75, .73], [1.1, 0, s * -.35])),
    both(s => range(11, i => { const a = bun(s, .5 + rnd() * .1, .06 + i * .083 + rnd() * .02, 1.015); return p(ball(5, 4), { at: a, turn: [0, rnd() * 3, 0], size: [.013, .01, .024], paint: '#fff0c4' }); })));
  // Флажок на шпажке с оливкой
  const F = [-.575, 1.53, .5]; parts.push(pin([-.6, .8, .46], [-.575, 1.68, .5], .013, { paint: '#e9c98a' }), p(ball(10, 7), { at: [-.593, 1.06, .475], size: [.055, .065, .055], paint: '#8aa83a' }), p(ball(7, 5), { at: [-.575, 1.69, .5], size: .024, paint: '#ff4a3d' }));
  const pennant = (u, v) => [F[0] - .27 * u + .02 * sin(u * 7), F[1] - .02 * u + (v - .5) * .25 * (1 - u * .7), F[2] + .3 * u + .025 * sin(u * 7)];
  parts.push(p(sheet(10, 2, pennant, { loop: false, two: true }), { paint: { coat: 1 } })); label(root, 'dog', (u, v) => { const [x, y, z] = pennant(.62 - u * .57, .2 + v * .6); return [x + .003, y, z + .003]; }, 6, 1);
  // Огонь бьёт из бутылок с горчицей и кетчупом
  const flask = lathe([[0, -.36], [.085, -.36], [.1, -.33], [.1, -.14], [.085, -.1], [.062, -.085], [.068, -.05], [.052, 0]], 16).rotateX(PI / 2);
  parts.push(both(s => [p(flask, { at: OUT.map((v, i) => i ? v : v * s), paint: s > 0 ? '#ffc81f' : '#e8261c' }), p(donut(.066, .016, 16, 5), { at: [s * .33, .5, 1.085], paint: '#fffaf0' }), p(tube(.1025, .1, 16), { at: [s * .33, .5, .925], turn: [PI / 2, 0, 0], paint: '#fffaf0' }), p(tube(.1035, .03, 16), { at: [s * .33, .5, .925], turn: [PI / 2, 0, 0], paint: '#3f9a30' })]), hole(.047),
    both(s => [pin([s * .16, .55, .97], [s * .16, .75, 1.0], .014, { paint: '#e9c98a' }), pin([s * .2, .27, -.6], [s * .56, .26, -.6], .045, { paint: '#b9672a' }), pin([s * .2, .3, .62], [s * .56, .3, .62], .045, { paint: '#b9672a' })]), boards);
  // Колёса с помидорными кружками
  return { plate, radius: [.26, .3], parts, decals: bake(root, { look: 0 }).decals, wheel: wheel(() => [disc(.72, .07, .41, '#d92f22', 20, .7), disc(.6, .02, .45, '#ff6a4d'), range(5, i => { const a = i / 5 * 2 * PI; return [p(tube(.15, .02, 7), { at: [.455, cos(a) * .36, sin(a) * .36], turn: [0, 0, PI / 2], paint: '#ffb04a' }), p(ball(5, 4), { at: [.47, cos(a) * .37, sin(a) * .37], turn: [a, 0, 0], size: [.02, .08, .05], paint: '#fff0b8' })]; }), p(ball(8, 5), { at: [.455, 0, 0], size: [.03, .12, .12], paint: '#ffd9b0' })]) };
}

/* ---------- тапок ---------- */
function slipper() {
  const root = group(null), parts = [], plush = '#ff9cc3', shade = '#ea6fa3', cream = '#fff4e2', wool = { coat: 1 }, rise = z => .22 * step(.3, .95, z);
  const { plate, boards } = plates({ at: [0, .775, 1.15], tilt: -.12, size: [.5, .37] }, { at: [0, .31, -1.235], tilt: .05, size: [.27, .21] }, wool);
  // Верх от подошвы до опушки и стелька внутри
  const wall = [[.4, 1.0, .3, 0], [.45, 1.03, .38, 0], [.475, 1.05, .48, .1], [.49, 1.055, .56, .4], [.55, 1.07, .625, .8], [.63, 1.085, .67, 1], [.655, 1.08, .7, 1], [.59, 1.03, .7, 1], [.51, .98, .63, .8], [.45, .94, .56, .4], [.3, .7, .54, 0], [.001, .001, .54, 0]];
  parts.push(p(tub(wall, rise, 44), { paint: dye(44, wall.length - 1, (u, v) => v > .55 ? cream : plush) }));
  const skin = (t, v) => { const k = clamp(v) * 5, i = Math.min(4, Math.floor(k)), [x, z, y, h] = wall[i].map((a, j) => mix(a, wall[i + 1][j], k - i)), [a, b] = oval(t, x + .006, z + .006, .72); return [a, y + h * rise(b), b]; };
  // Мысок: пухлый купол, к низу у́же, чтобы не задеть колёса
  const Z = -.68, toe = (u, v, far = 0) => { const f = u * 2 * PI, a = v * PI / 2, s = sin(a) ** .8, up = Math.max(0, sin(f)), down = Math.max(0, -sin(f)); return [cos(f) * s * (.66 + far) * (1 - .32 * Math.sqrt(down)), .6 + sin(f) * s * (.3 + far), Z - cos(a) ** .8 * (.54 + far) + .22 * (1 - up) * v ** 3]; };
  parts.push(p(sheet(36, 12, (u, v) => toe(u, v)), { paint: plush }), p(sheet(36, 2, (u, v) => { const [x, y, z] = toe(u, 1); return [x * (1 - v * .999), mix(y, .6, v), mix(z, -.92, v)]; }, { face: [0, 0, 1] }), { paint: shade }));
  // Опушка: валик по краю и торчащий ворс
  const edge = [...range(9, i => toe(.465 - i / 8 * .43, 1)), ...range(17, i => { const a = -.06 + i / 16 * (PI + .12), [x, z] = oval(a, .645, 1.065, .72); return [x, .7 + rise(z), z]; })], loop = new T.CatmullRomCurve3(edge.map(a => new T.Vector3(...a)), true), frame = loop.computeFrenetFrames(126, true), lump = new T.Vector3();
  const roll = p(sheet(9, 126, (u, v) => { const i = Math.round(v * 126) % 126, f = u * 2 * PI, r = .07 * (1 + .16 * sin(i * 1.45 + 2.2 * sin(f * 2)) + .1 * sin(f * 3 + i * .8)); loop.getPointAt(i / 126, lump).addScaledVector(frame.normals[i], cos(f) * r).addScaledVector(frame.binormals[i], sin(f) * r); return lump.toArray(); }), { paint: cream });
  parts.push(roll, fur(roll, 620, .036, ['#ffffff', '#fff4e2'], .1));
  // Подошва: резина отклеилась у носка, на ней полоса цвета игрока и нитки
  const sag = z => -.1 * step(-.8, -1.2, z), base = [[.001, .001, .15, 1], [.4, 1.1, .15, 1], [.45, 1.16, .19, 1], [.46, 1.17, .3, 1], [.44, 1.15, .335, 1], [.001, .001, .335, 1]], strip = (y0, y1, far, paint) => p(sheet(44, 1, (u, v) => { const [x, z] = oval(u * 2 * PI, .46 + far, 1.17 + far, .72); return [x, mix(y0, y1, v) + sag(z), z]; }), { paint });
  parts.push(p(tub(base, sag, 44), { paint: (x, y, z) => y < .17 + sag(z) ? '#6d4a3a' : abs(z) > .75 && sin(x * 23 + z * 9) + sin(x * 11 - z * 17) > .55 ? '#c79a63' : '#f3dcb0' }), strip(.215, .275, .006, wool), range(9, i => { const z = -.98 + i * .245, w = 2 * .46 * (1 - (abs(z) / 1.17) ** 2.78) ** .36 + .02; return p(box(w, .06, .1), { at: [0, .145 + sag(z) * .8, z], paint: '#5a3d31' }); }),
    range(30, i => { const a = (i + .5) / 30 * 2 * PI, [x, y, z] = skin(a, .28); return z < -.7 ? null : p(box(.055, .016, .016), { at: [x, y, z], turn: [0, Math.atan2(pow(cos(a), .72) / .45 ** 2 * .45, pow(sin(a), .72) / 1.03 ** 2 * 1.03), .3], paint: '#fff4e2' }); }));
  // Заплатки в клетку
  label(root, 'check', (u, v) => skin(mix(1.12, .55, u), mix(.32, .98, v)), 8, 6); label(root, 'check', (u, v) => toe(mix(.47, .33, u), mix(.72, .38, v), .005), 8, 6);
  // Морда зайца
  const eye = (s, r) => { const [x, y, z] = toe(.25 + s * .07, .55); return move([p(ball(14, 9), { size: [r, r * 1.2, r * .7], paint: '#fffdf6' }), p(ball(10, 6), { at: [-s * r * .3, -r * .1, -r * .5], size: [r * .5, r * .62, r * .32], paint: INK }), p(ball(6, 4), { at: [-s * r * .3 - r * .15, r * .18, -r * .78], size: r * .16, paint: '#ffffff' })], [x, y + .03, z - .02]); };
  parts.push(eye(-1, .12), eye(1, .1), p(ball(12, 8), { at: [0, .7, -1.21], size: [.065, .045, .045], paint: '#e8447c' }), both(s => [p(ball(12, 8), { at: [s * .075, .6, -1.185], size: [.1, .075, .06], paint: cream }), p(box(.05, .1, .03), { at: [s * .028, .505, -1.2], turn: [0, 0, s * .04], paint: '#ffffff' }), [-1, 0, 1].map(k => p(box(.2, .008, .008), { at: [s * .25, .61 + k * .035, -1.19], turn: [0, s * .25, s * k * .2], paint: '#ffffff' })), p(ball(8, 5), { at: [s * .36, .63, -1.08], turn: [0, s * .7, 0], size: [.07, .05, .025], paint: '#ff6f9f' })]));
  // Уши: левое торчком, правое сломалось
  const ear = (s, bend) => { const warp = (k, dz) => ([x, y, z]) => { const t = (y + .36) / .72, w = k * (.55 + .75 * sin(clamp(t * .85 + .1) * PI)), a = bend * step(.45, .85, t), o = y - .1; return o > 0 ? [x * w * cos(a) + sin(a) * o, .1 + o * cos(a) - x * w * sin(a), z + dz] : [x * w, y, z + dz]; };
    return move([p(puff([.125, .36, .05], 2.4, 2.2, 18, 14, warp(1, 0)), { paint: plush }), p(puff([.08, .29, .03], 2.4, 2.2, 14, 10, warp(1, -.03)), { paint: '#ffd6e6' })], [s * .47, 1.08, -.84], [.12, -s * .25, -s * .52]); };
  parts.push(ear(-1, 0), ear(1, 1.9));
  // Бант у уха
  parts.push(move([both(s => p(ball(12, 7), { at: [s * .09, 0, 0], turn: [0, 0, s * .35], size: [.095, .065, .045], paint: wool })), p(ball(8, 6), { size: [.04, .045, .05], paint: { coat: .8 } })], [-.36, .9, -.76], [-.1, .1, .4]));
  // Хвост-помпон
  const tail = p(ball(14, 10), { at: [0, .44, 1.12], size: .1, paint: '#ffffff' }); parts.push(tail, fur(tail, 260, .05, ['#ffffff', '#fff0dc'], .1));
  // Морковки вместо труб, ботва вокруг огня
  const carrot = lathe([[0, -.56], [.03, -.52], [.06, -.36], [.085, -.18], [.1, -.05], [.09, -.01], [.07, 0]], 14).rotateX(PI / 2);
  parts.push(both(s => [p(carrot, { at: [s * .33, .5, 1.16], paint: (x, y, z) => z > 1.14 ? '#d9660f' : '#ff8a1f' }), [[-.12, .097], [-.24, .08], [-.36, .064]].map(([z, r]) => p(donut(r, .007, 12, 4), { at: [s * .33, .5, 1.16 + z], paint: '#e06c10' })), range(7, i => { const a = i / 7 * 2 * PI + .4; return p(ball(6, 5).translate(0, 1, 0), { at: [s * .33 + cos(a) * .075, .5 + sin(a) * .075, 1.14], turn: [.35, 0, a - PI / 2], size: [.028, .062, .014], paint: i % 2 ? '#4fb53a' : '#79d24a' }); })]), hole(.068),
    both(s => [pin([s * .3, .26, -.6], [s * .56, .26, -.6], .045, { paint: shade }), pin([s * .3, .3, .62], [s * .56, .3, .62], .045, { paint: shade })]), boards);
  // Колёса с пуговицами
  return { plate, radius: [.26, .3], parts, decals: bake(root, { look: 0 }).decals, wheel: wheel(() => [disc(.72, .08, .41, '#ffd23e', 20, .66), disc(.5, .02, .452, '#f2b21c'), range(4, i => { const a = i * PI / 2 + PI / 4; return p(tube(.1, .02, 8), { at: [.462, cos(a) * .24, sin(a) * .24], turn: [0, 0, PI / 2], paint: '#6b4310' }); }), range(2, i => p(hull([[0, .22, 0], [0, -.22, 0]], .05, { mirror: false, detail: 1 }), { at: [.47, 0, 0], turn: [PI / 4 + i * PI / 2, 0, 0], paint: '#ff5f9a' }))]) };
}

export const FUN = { bath, sofa, hotdog, slipper };

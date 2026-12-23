// Уличные машины: раллийная синяя, почтовый фургон, «Копейка» без крыши и магазинная тележка. Формат модели описан в cars.js.
import { PI, ball, tube, box, donut, lathe, hose, hull, put, join, clamp, mix } from './drivers.js';
import { T, group, label as stick, bake, words } from './heroes-kit.js';

const p = (g, o) => put(g, { look: 0, ...o });
const DARK = '#23222e', BLACK = '#15131c', CHROME = '#d5dcea', STEEL = '#9aa3b8', RED = '#d8202f', AMBER = '#ff9d2e', PIPE = [.34, .48, 1.195];
const both = make => [-1, 1].map(make), coat = (k = 1) => ({ coat: k });
// Плавный ход через точки [z, значение]
const way = (...at) => z => { let i = 1; while (i < at.length - 1 && z > at[i][0]) i++; const [a, u] = at[i - 1], [b, v] = at[i], t = clamp((z - a) / (b - a)); return mix(u, v, t * t * (3 - 2 * t)); };
// Прямой пруток между точками
function rod(a, b, r, paint, n = 6, open = true) {
  const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), g = new T.CylinderGeometry(r, r, d.length(), n, 1, open);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); return p(g, { at: A.addScaledVector(d, .5).toArray(), paint });
}

// Надпись без самых краёв клетки: иначе издали просвечивает соседняя
const label = (root, kind, point, n, m) => { const g = stick(root, kind, point, n, m), uv = g.geometry.attributes.uv, [cx, cy] = [0, 1].map(j => { let a = 9, b = -9; for (let i = j; i < uv.array.length; i += 2) { a = Math.min(a, uv.array[i]); b = Math.max(b, uv.array[i]); } return (a + b) / 2; }), k = kind === 'rug' ? .98 : .92;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, cx + (uv.getX(i) - cx) * .985, cy + (uv.getY(i) - cy) * k); return g; };

/* ---------- кузов ---------- */
// Оболочка из поперечных сечений вдоль z с настоящими колёсными арками и ванной кабины.
// form(z): w полуширина, top верх борта, low низ, r скругление, tuck завал борта внутрь, crown горб посередине, tub полуширина ванны, dip её глубина
const SIDE = 16; // точек в половине сечения
function shell({ from, to, end = .09, arches = [], cuts = [], form, paint, inside = DARK }) {
  const ring = z => {
    const f = { r: .07, tuck: .04, crown: .03, tub: .485, dip: 0, ...form(z) }, u = 1 - clamp(Math.min(z - from, to - z) / end), k = end * (1 - Math.sqrt(1 - u * u));
    let low = f.low + k * .6; for (const [at, y, R] of arches) { const d = Math.abs(z - at); if (d < R) low = Math.max(low, y + Math.sqrt(R * R - d * d)); }
    // Ширина борта зависит только от высоты, поэтому над аркой он не идёт ступеньками
    const w = f.w - k, top = f.top - k, side = w - f.tuck, r = f.r, i = Math.min(f.tub, side - r - .005), edge = top - r, belt = mix(f.low, top, .5), arc = a => [side - r + r * Math.sin(a), edge + r * Math.cos(a)];
    const X = y => y > belt ? mix(w, side, clamp((y - belt) / (edge - belt)) ** 1.6) : w - .03 * clamp((belt - y) / (belt - f.low)) ** 2, at = q => { const y = mix(low, edge - .008, q); return [X(y), y]; }, pit = Math.min(.488, w - .08);
    return { dip: f.dip, X, at: [[0, top + f.crown - f.dip], [i * .5, top + f.crown * .8 - f.dip], [i * .97, top + f.crown * .2 - f.dip], [i, top], arc(0), arc(.5), arc(1.05), arc(1.5), at(.75), at(.5), at(.22), at(.06), [X(low) - .03, low], [pit, low], [pit, f.low], [0, f.low]] };
  };
  const zs = [...Array(23).keys()].map(i => mix(from, to, i / 22)).concat([.02, .1, .3, .6, 1].flatMap(k => [from + end * k, to - end * k]), arches.flatMap(([at, , R]) => [-1.02, -.999, -.96, -.85, -.65, -.35, 0, .35, .65, .85, .96, .999, 1.02].map(k => at + R * k)), cuts.flatMap(z => [z - .012, z + .012]));
  const line = [...new Set(zs.map(z => +z.toFixed(4)))].sort((a, b) => a - b), rows = line.map(ring), n = SIDE, pos = [], sets = [[], [], []];
  for (const [j, row] of rows.entries()) for (const [x, y] of row.at) pos.push(x, y, line[j]);
  const quad = (list, a, b, c, d) => list.push(a, b, c, c, b, d);
  for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < n - 1; k++) { const a = j * n + k, b = a + n; quad(sets[k < 3 && rows[j].dip + rows[j + 1].dip > 0 ? 1 : k > 11 ? 2 : 0], a, b, a + 1, b + 1); }
  for (const [j, flip] of [[0, 0], [rows.length - 1, 1]]) { const c = pos.length / 3; pos.push(0, mix(rows[j].at[0][1], rows[j].at[n - 1][1], .5), line[j]); for (let k = 0; k < n - 1; k++) { const a = j * n + k; sets[0].push(c, a + flip, a + 1 - flip); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(sets.flat()); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (!pos[i * 3]) { const l = Math.hypot(N.getY(i), N.getZ(i)) || 1; N.setXYZ(i, 0, N.getY(i) / l, N.getZ(i) / l); }
  // Нормали считаем по форме, а не по сетке: возле арок и ванны клетки неровные и дали бы пятна
  const unit = (a, b) => { const d = a.map((v, i) => b[i] - v), l = Math.hypot(...d) || 1; return d.map(v => v / l); };
  for (const [j, z] of line.entries()) { const e = .003, a = Math.max(from, z - e), b = Math.min(to, z + e), A = ring(a), B = ring(b), now = rows[j].at; for (let k = 0; k < 13; k++) {
    let n; if (k > 6) { const y = now[k][1], dy = (rows[j].X(y + e) - rows[j].X(y - e)) / e / 2, dz = (B.X(y) - A.X(y)) / (b - a); n = [1, -dy, -dz]; }
    else { const [p, q] = [unit(now[Math.max(0, k - 1)], now[k]), unit(now[k], now[k + 1])], x = p[0] + q[0], y = p[1] + q[1], u = (B.at[k][0] - A.at[k][0]) / (b - a), v = (B.at[k][1] - A.at[k][1]) / (b - a); n = [-y, x, u * y - v * x]; if (!k) n[0] = 0; }
    const l = Math.hypot(...n) || 1; N.setXYZ(j * SIDE + k, n[0] / l, n[1] / l, n[2] / l); } }
  const parts = sets.flatMap((index, i) => both(s => { // только нужные вершины, вторая половина отражена
    const map = new Map(), P = [], M = [], I = []; for (const v of index) { if (!map.has(v)) { map.set(v, map.size); P.push(pos[v * 3] * s, pos[v * 3 + 1], pos[v * 3 + 2]); M.push(N.getX(v) * s, N.getY(v), N.getZ(v)); } I.push(map.get(v)); }
    if (s < 0) for (let k = 0; k < I.length; k += 3) [I[k], I[k + 1]] = [I[k + 1], I[k]];
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(M, 3)); q.setIndex(I); return p(q, { paint: [paint, inside, DARK][i] });
  }));
  const seek = (list, key, v) => { for (let k = 1; k < list.length; k++) { const a = list[k - 1], b = list[k]; if ((a[key] - v) * (b[key] - v) <= 0 && a[key] !== b[key]) return mix(a[1 - key], b[1 - key], (v - a[key]) / (b[key] - a[key])); } return list.at(-1)[1 - key]; };
  // wall: где борт на высоте y, roof: где верх на расстоянии x от середины
  return { parts, wall: (z, y) => seek(ring(z).at.slice(4, 13), 1, y), roof: (z, x) => { const { at, dip } = ring(z); return seek(at.slice(0, 9).map(([a, b], i) => [a, i < 3 ? b + dip : b]), 0, Math.abs(x)); } };
}
// Лоскут по точкам point(u, v): u вправо, v вверх, если смотреть снаружи
function patch(n, m, point, paint) { const g = new T.PlaneGeometry(1, 1, n, m), { position, uv } = g.attributes; for (let i = 0; i < uv.count; i++) position.setXYZ(i, ...point(uv.getX(i), uv.getY(i))); g.computeVertexNormals(); return p(g, { paint }); }
const onSide = (body, s, z, y, w, h, out = .006) => (u, v) => { const Z = z - s * (u - .5) * w, Y = y + (v - .5) * h; return [s * (body.wall(Z, Y) + out), Y, Z]; };
const onTop = (body, x, z, w, l, out = .006) => (u, v) => { const X = x + (u - .5) * w, Z = z - (v - .5) * l; return [X, body.roof(Z, X) + out, Z]; };
const lip = (arches, body, paint, t = .028) => arches.flatMap(([z, y, R]) => both(s => p(donut(R + .005, t, 16, 6, PI), { at: [s * (body.wall(z, y + R + .03) - .012), y, z], turn: [0, PI / 2, 0], paint })));
// Труба с чёрным жерлом: конец всегда у EXHAUST, оттуда бьёт огонь
const pipes = (paint, r = .08, y = .34) => both(s => [p(hose([[s * .3, y, .8], [s * .32, y + .02, 1], [s * PIPE[0], PIPE[1], PIPE[2]]], r, 8, 12), { paint }), p(donut(r, .026, 16, 6), { at: [s * PIPE[0], PIPE[1], PIPE[2]], turn: [-.42, 0, 0], paint }), p(ball(12, 6), { at: [s * PIPE[0], PIPE[1], PIPE[2]], turn: [-.42, 0, 0], size: [r * .95, r * .95, .012], paint: BLACK })]);
// Лобовое: рамка и стекло. Стекло лежит на листе надписей, поэтому прозрачное
function screen({ low, high, z: [a, b], y: [c, d], paint, r = .032 }) {
  const root = group(), at = (u, v) => { const k = u * 2 - 1; return [k * mix(low, high, v), mix(c, d, v), mix(a, b, v) - (1 - k * k) * .07]; };
  label(root, 'glass', at, 8, 2); label(root, 'glass', (u, v) => at(1 - u, v), 8, 2);
  return { parts: [p(hose([[-low, c, a], at(.02, .5), at(.04, .9), at(.16, 1.03), at(.5, 1.04), at(.84, 1.03), at(.96, .9), at(.98, .5), [low, c, a]], r, 40, 7), { paint })], root };
}
const write = (root, kind, s, x, y, z, w, h) => { const m = label(root, kind, (u, v) => [(u - .5) * w, (v - .5) * h, 0], 1, 1); m.position.set(x, y, z); m.rotation.y = s * PI / 2; return m; }; // s: 0 сзади, ±1 на борту, 2 спереди
const done = root => bake(root, { look: 0 }).decals;

/* ---------- колёса: ось x, радиус 1 ---------- */
const flat = [0, 0, PI / 2], round = (count, make) => Array.from({ length: count }, (_, i) => make(i / count * PI * 2, i));
const tire = (inner, paint = '#25232f', tread = 11) => [p(lathe([[inner, -.4], [.88, -.44], [.98, -.32], [1, 0], [.98, .32], [.88, .44], [inner, .4]], 18), { turn: flat, paint }), round(tread, a => p(box(.7, .08, .13), { at: [0, Math.cos(a) * .97, Math.sin(a) * .97], turn: [a, 0, 0], paint: '#3b394a' }))];
const wheel = (list, face) => join([list, both(s => face(s))]);
const disk = (s, r, x, paint, h = .05, n = 16) => p(tube(r, h, n), { at: [s * x, 0, 0], turn: flat, paint });
const spokes = (s, n, r0, r1, w, x, paint, bend = 0) => round(n, a => p(box(.09, r1 - r0, w), { at: [s * x, Math.cos(a) * (r0 + r1) / 2, Math.sin(a) * (r0 + r1) / 2], turn: [a, 0, s * bend], paint }));
const rimRing = (s, r, t, x, paint) => p(donut(r, t, 20, 4), { at: [s * x, 0, 0], turn: [0, PI / 2, 0], paint });

/* ---------- надписи ---------- */
words({ sti: [776, 600, 248, 92], b22: [776, 694, 124, 62], glass: [902, 694, 122, 62], taz: [776, 758, 248, 64], rug: [640, 400, 232, 196], sale: [876, 400, 148, 92], fragile: [876, 494, 148, 50], strip: [876, 546, 148, 48] }, {
  sti(c, w, h) { c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = 'italic 1000 92px Arial'; c.strokeStyle = '#fff'; c.lineWidth = 12; c.strokeText('STI', w / 2 - 4, h / 2 + 5, w - 30); c.fillStyle = '#ff2f8e'; c.fillText('STI', w / 2 - 4, h / 2 + 5, w - 30); },
  b22(c, w, h) { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 1000 54px Arial'; c.fillStyle = '#f4f6ff'; c.fillText('22B', w / 2 - 2, h / 2 + 3, w - 12); },
  glass(c, w, h) { c.fillStyle = 'rgba(178,226,255,.26)'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.4)'; for (const [x, b] of [[22, 16], [46, 7]]) { c.beginPath(); c.moveTo(x + 24, 0); c.lineTo(x + 24 + b, 0); c.lineTo(x + b, h); c.lineTo(x, h); c.fill(); } },
  taz(c, w, h) { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 1000 50px Arial'; c.fillStyle = '#5b2f1c'; c.fillText('ТАЗ-2101', w / 2, h / 2 + 3, w - 14); },
  // Тот самый ковёр со стены
  rug(c, w, h) {
    const box = (d, color) => { c.fillStyle = color; c.fillRect(d, d, w - d * 2, h - d * 2); }, gem = (x, y, a, b, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(x, y - b); c.lineTo(x + a, y); c.lineTo(x, y + b); c.lineTo(x - a, y); c.fill(); };
    box(0, '#8f1322'); box(5, '#f0d9a0'); box(9, '#1f2350'); for (let x = 20; x < w - 12; x += 16) for (const y of [18, h - 18]) gem(x, y, 7, 7, x / 16 % 2 < 1 ? '#f0d9a0' : '#e0483c'); for (let y = 34; y < h - 26; y += 16) for (const x of [18, w - 18]) gem(x, y, 7, 7, '#f0d9a0');
    box(28, '#f0d9a0'); box(32, '#b3182b'); for (const [x, y] of [[32, 32], [w - 32, 32], [32, h - 32], [w - 32, h - 32]]) { c.save(); c.beginPath(); c.rect(32, 32, w - 64, h - 64); c.clip(); gem(x, y, 40, 34, '#1f2350'); gem(x, y, 28, 23, '#e8b84a'); c.restore(); }
    const X = w / 2, Y = h / 2; for (const [a, b, color] of [[76, 60, '#f0d9a0'], [70, 54, '#1f2350'], [54, 42, '#e8b84a'], [44, 34, '#b3182b'], [28, 22, '#f0d9a0'], [18, 14, '#1f2350']]) gem(X, Y, a, b, color); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; gem(X + Math.cos(a) * 52, Y + Math.sin(a) * 40, 6, 6, '#fff1c9'); }
  },
  sale(c, w, h) { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, w, h); c.fillStyle = '#e01228'; c.fillRect(0, 0, w, 32); c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '900 27px Arial'; c.fillText('АКЦИЯ!', w / 2, 26, w - 10); c.fillStyle = '#17141f'; c.font = '1000 50px Arial'; c.fillText('99,90', w / 2, 80, w - 14); },
  fragile(c, w, h) { c.fillStyle = '#e01228'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 32px Arial'; c.fillText('ХРУПКОЕ', w / 2, h / 2 + 2, w - 12); },
  strip(c, w, h) { c.fillStyle = '#17141f'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe14a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 900 34px Arial'; c.fillText('НА ДАЧУ', w / 2, h / 2 + 2, w - 12); },
});

/* ---------- 1. Синяя раллийная ---------- */
function impreza() {
  const BLUE = '#1c4fc4', GOLD = '#f0b429', arches = [[-.6, .27, .315], [.62, .31, .35]], root = group();
  const w = way([-1.2, .56], [-1.02, .69], [-.6, .765], [-.2, .665], [.2, .675], [.62, .81], [.98, .75], [1.16, .69]), top = way([-1.2, .49], [-.98, .6], [-.6, .67], [-.25, .655], [.25, .67], [.62, .755], [.95, .75], [1.16, .72]);
  const body = shell({ from: -1.2, to: 1.16, arches, cuts: [-.53, .64], paint: BLUE, inside: '#2b2a38', form: z => ({ w: w(z), top: top(z), low: .17, r: .08, crown: z < -.5 ? .055 : .015, dip: z > -.53 && z < .64 ? .15 : 0 }) });
  const glass = screen({ low: .52, high: .44, z: [-.68, -.6], y: [.68, .99], paint: BLUE });
  for (const s of [-1, 1]) { label(root, 'sti', onSide(body, s, .0, .47, .5, .19), 6, 3); }
  write(root, 'sti', 0, 0, 1.0, 1.217, .36, .13); write(root, 'b22', 0, 0, .3, 1.225, .2, .1);
  root.add(glass.root);
  return { decals: done(root), radius: [.27, .31], plate: { back: { at: [0, .545, 1.172], tilt: 0, size: [.45, .33] }, nose: { at: [0, .622, -1.085], tilt: 1.0, size: [.25, .2] } },
    wheel: wheel(tire(.72), s => [disk(s, .74, .3, '#3a2c14'), rimRing(s, .72, .07, .38, GOLD), spokes(s, 10, .14, .7, .1, .38, GOLD, .06), p(ball(10, 6), { at: [s * .4, 0, 0], size: [.1, .19, .19], paint: '#ffd766' }), p(ball(8, 5), { at: [s * .47, 0, 0], size: [.05, .08, .08], paint: '#ff2f8e' })]),
    parts: [body.parts, lip(arches, body, BLUE, .034), glass.parts,
      // Капот: ковш воздухозаборника и жабры
      p(hull([[.18, .71, -.95], [.2, .72, -.76]], .072, { detail: 3 }), { paint: BLUE }), p(hull([[.17, .718, -.99]], .046, { detail: 2 }), { paint: BLACK }), both(s => [0, 1, 2].map(i => p(box(.16, .02, .03), { at: [s * .4, body.roof(-.86 + i * .06, .4) + .004, -.86 + i * .06], turn: [.1, 0, 0], paint: BLACK }))),
      // Морда: фары, решётка, бампер с огромными противотуманками
      both(s => [p(hull([[s * .33, .52, -1.13], [s * .52, .54, -1.03]], .062, { mirror: false, detail: 2 }), { paint: DARK }), p(hull([[s * .34, .525, -1.16], [s * .51, .545, -1.065]], .05, { mirror: false, detail: 2 }), { paint: '#eaf6ff' }),
        p(tube(.145, .1, 22), { at: [s * .37, .3, -1.165], turn: [PI / 2, 0, 0], paint: '#f1f3fa' }), p(ball(16, 8), { at: [s * .37, .3, -1.195], size: [.125, .125, .055], paint: '#ffe23a' })]),
      p(hull([[.15, .5, -1.17]], .035, { detail: 2 }), { paint: BLACK }), p(hull([[.56, .27, -1.0], [.42, .27, -1.09]], .1, { detail: 3 }), { paint: BLUE }), p(hull([[.13, .27, -1.17]], .06, { detail: 2 }), { paint: BLACK }), p(hull([[.5, .17, -1.13], [.6, .17, -.98]], .028, { detail: 2 }), { paint: BLACK }),
      both(s => [[-.275, .265].map(z => patch(1, 12, onSide(body, s, z, .43, .013, .4, .007), '#0f2c78')), p(hull([[s * .672, .575, .14], [s * .674, .575, .21]], .016, { mirror: false, detail: 1 }), { paint: '#12368f' }), p(hull([[s * .67, .19, -.2], [s * .67, .19, .2]], .045, { mirror: false, detail: 2 }), { paint: BLUE }), p(hull([[s * .62, .78, -.55], [s * .69, .79, -.54]], .05, { mirror: false, detail: 2 }), { paint: coat() }), rod([s * .53, .68, -.56], [s * .62, .76, -.55], .02, DARK)]),
      // Дуга вместо крыши
      p(hose([[-.5, .66, .69], [-.47, .92, .7], [-.33, 1.05, .7], [.33, 1.05, .7], [.47, .92, .7], [.5, .66, .69]], .036, 26, 8), { paint: '#eef1f8' }),
      // Корма: фонари, бампер, трубы
      both(s => [p(hull([[s * .33, .655, 1.13], [s * .58, .655, 1.09]], .058, { mirror: false, detail: 3 }), { paint: RED }), p(ball(10, 6), { at: [s * .41, .655, 1.178], size: [.05, .035, .02], paint: '#fff2e2' }), p(box(.24, .2, .02), { at: [s * .64, .155, 1.0], paint: coat() })]),
      p(hull([[.56, .28, 1.09]], .1, { detail: 3 }), { paint: BLUE }), p(hull([[.42, .2, 1.15]], .045, { detail: 2 }), { paint: BLACK }), pipes(CHROME, .078),
      // Антикрыло
      p(hull([[.68, .965, .98], [.68, .975, 1.14]], .035, { detail: 2 }), { paint: coat() }), p(hull([[.68, .96, 1.18], [.68, 1.03, 1.18]], .03, { detail: 2 }), { paint: coat(1.08) }), both(s => [p(hull([[s * .71, .84, .95], [s * .71, 1.03, .97], [s * .71, 1.05, 1.2], [s * .71, .84, 1.12]], .03, { mirror: false, detail: 2 }), { paint: coat(.8) }), p(hull([[s * .4, .74, 1.02], [s * .4, .96, 1.08]], .03, { mirror: false, detail: 2 }), { size: [1, 1, 1], paint: BLUE })])] };
}

/* ---------- 2. Почтовый фургон ---------- */
function dhl() {
  const YELLOW = '#ffcc00', CARD = '#d29a5b', arches = [[-.6, .27, .315], [.62, .31, .328]], root = group(), inHold = z => z > .7 && z < 1.1;
  const w = way([-1.17, .56], [-.95, .7], [-.6, .75], [1.16, .76]), nose = way([-1.17, .66], [-1.03, .75], [-.74, .8], [-.5, .7]);
  const body = shell({ from: -1.17, to: 1.16, end: .1, arches, cuts: [-.53, .62, .7, 1.1], paint: YELLOW, inside: '#4a4038', form: z => ({ w: w(z), top: z > .62 ? .92 : z > -.5 ? .7 : nose(z), low: .17, r: z > -.5 && z < .62 ? .04 : .06, tuck: .025, crown: z < -.5 ? .05 : 0, dip: z > -.53 && z < .62 ? .16 : inHold(z) ? .2 : 0 }) });
  const glass = screen({ low: .58, high: .53, z: [-.72, -.62], y: [.79, 1.1], paint: '#fff6dc', r: .034 });
  for (const s of [-1, 1]) { label(root, 'dhl', onSide(body, s, -.01, .55, .62, .2), 6, 3); label(root, 'dhl', onSide(body, s, .85, .8, .42, .144), 4, 2); }
  write(root, 'dhl', 0, 0, .765, 1.166, .74, .25); label(root, 'dhl', (u, v) => { const x = (.5 - u) * .5, z = mix(-1.02, -.86, v); return [x, body.roof(z, x) + .006, z]; }, 6, 3);
  // Посылки: коробка со скотчем, наклейка на свой страх и риск
  const parcel = (x, y, z, W, H, D, yaw, roll, paint, tape) => { const o = { at: [x, y, z], turn: [0, yaw, roll] }; return [p(box(W, H, D), { ...o, paint }), p(box(W * .2, H + .008, D + .008), { ...o, paint: tape })]; };
  const tag = group(root, .3, .985, .9); tag.rotation.set(0, -.25, -.12, 'XYZ'); const t = label(tag, 'fragile', (u, v) => [(u - .5) * .26, (v - .5) * .09, .137], 1, 1); t.rotation.z = PI; // вверх ногами, как положено
  root.add(glass.root);
  const cat = [-.42, 1.1, .92], fur = '#6b6a78';
  return { decals: done(root), radius: [.27, .31], plate: { back: { at: [0, .475, 1.172], tilt: 0, size: [.45, .33] }, nose: { at: [0, .56, -1.182], tilt: .12, size: [.28, .22] } },
    wheel: wheel(tire(.66), s => [disk(s, .68, .36, '#f4f2ea'), rimRing(s, .64, .05, .39, '#cfd3de'), disk(s, .3, .41, RED), p(ball(10, 6), { at: [s * .43, 0, 0], size: [.09, .16, .16], paint: YELLOW }), round(5, a => p(tube(.07, .05, 6), { at: [s * .39, Math.cos(a) * .46, Math.sin(a) * .46], turn: flat, paint: '#6b6f88' }))]),
    parts: [body.parts, lip(arches, body, '#3a3844', .024), glass.parts,
      // Красный пояс, порог, зеркала-лопухи
      both(s => [patch(14, 1, onSide(body, s, 0, .4, .5, .05), '#cc0026'), p(hull([[s * .73, .2, -.2], [s * .73, .2, .2]], .04, { mirror: false, detail: 2 }), { paint: DARK }), rod([s * .6, .74, -.64], [s * .74, .86, -.6], .018, DARK), p(hull([[s * .77, .8, -.6], [s * .77, .96, -.6]], .055, { mirror: false, detail: 2 }), { size: [1, 1, 1], paint: DARK }),
        p(tube(.135, .16, 22), { at: [s * .4, .56, -1.1], turn: [PI / 2, 0, 0], paint: YELLOW }), p(donut(.125, .024, 22, 6), { at: [s * .4, .56, -1.18], paint: CHROME }), p(ball(16, 8), { at: [s * .4, .56, -1.175], size: [.118, .118, .045], paint: '#fff7cf' }), p(ball(10, 6), { at: [s * .63, .5, -1.02], size: [.05, .06, .06], paint: AMBER })]),
      p(hose([[-.27, .4, -1.15], [-.14, .365, -1.17], [.14, .365, -1.17], [.27, .4, -1.15]], .022, 12, 6), { paint: '#cc0026' }), p(hull([[.62, .25, -1.0], [.45, .25, -1.1]], .085, { detail: 3 }), { paint: coat() }),
      // Корма: створки, петли, фонари столбиком, бампер
      both(s => [p(hull([[s * .64, .52, 1.12], [s * .64, .68, 1.12]], .055, { mirror: false, detail: 2 }), { paint: RED }), p(ball(10, 6), { at: [s * .64, .6, 1.165], size: [.045, .04, .025], paint: AMBER }), [.74, .9].map(y => p(tube(.02, .07, 8), { at: [s * .7, y, 1.13], paint: STEEL }))]),
      p(hull([[.64, .25, 1.12]], .085, { detail: 3 }), { paint: coat() }), pipes(CHROME, .075, .38),
      // Мягкий обод короба цвета игрока
      p(hose([[0, .94, 1.12], [.6, .94, 1.12], [.7, .94, 1.05], [.7, .94, .74], [.62, .94, .665], [0, .94, .665], [-.62, .94, .665], [-.7, .94, .74], [-.7, .94, 1.05], [-.6, .94, 1.12], [0, .94, 1.12]], .038, 60, 7), { paint: coat() }),
      parcel(.3, .97, .9, .36, .26, .26, -.25, -.12, CARD, '#f1dfae'), parcel(-.06, .9, .88, .3, .24, .26, .2, .06, YELLOW, '#cc0026'), parcel(.57, .93, .82, .16, .4, .18, .3, .14, '#e9e2d2', '#4f9bd9'), parcel(-.42, .87, .9, .34, .24, .3, .08, 0, CARD, '#b9803f'),
      // Кот едет посылкой и смотрит на преследователей
      p(ball(16, 10), { at: cat, size: [.125, .11, .1], paint: fur }), both(s => [p(lathe([[.05, 0], [.002, .09]], 6), { at: [cat[0] + s * .075, cat[1] + .08, cat[2]], turn: [0, 0, -s * .3], paint: fur }), p(ball(10, 8), { at: [cat[0] + s * .05, cat[1] + .015, cat[2] + .088], size: [.036, .042, .018], paint: '#d9ff5a' }), p(ball(6, 5), { at: [cat[0] + s * .05, cat[1] + .015, cat[2] + .104], size: [.012, .034, .008], paint: BLACK }), p(ball(8, 6), { at: [cat[0] + s * .09, 1.0, 1.05], size: [.036, .03, .045], paint: '#f3f1ea' })]), p(ball(8, 5), { at: [cat[0], cat[1] - .03, cat[2] + .098], size: [.05, .032, .022], paint: '#f3f1ea' }), p(ball(6, 4), { at: [cat[0], cat[1] - .012, cat[2] + .12], size: .013, paint: '#ff8f8a' })] };
}

/* ---------- 3. «Копейка» без крыши ---------- */
function lada() {
  const BEIGE = '#efdcae', WOOD = '#c98d4c', arches = [[-.6, .26, .3], [.62, .29, .325]], root = group();
  const w = way([-1.13, .69], [-.6, .735], [-.1, .715], [.62, .735], [1.12, .69]), top = way([-1.13, .63], [-.6, .665], [.6, .68], [1.12, .68]);
  const body = shell({ from: -1.13, to: 1.12, end: .06, arches, cuts: [-.53, .64], paint: BEIGE, inside: '#5b2a26', form: z => ({ w: w(z), top: top(z), low: .19, r: .05, tuck: .03, crown: z < -.5 ? .02 : .01, dip: z > -.53 && z < .64 ? .15 : 0 }) });
  const glass = screen({ low: .57, high: .5, z: [-.68, -.61], y: [.68, 1.0], paint: CHROME, r: .026 });
  label(root, 'strip', (u, v) => { const k = 1 - u * 2; return [k * .47, mix(.9, .97, v), mix(-.635, -.62, v) - (1 - k * k) * .07 - .012]; }, 8, 1);
  // Ковёр лежит на багажнике и свисает на корму
  const fall = [[.7, .702], [.9, .702], [1.07, .702], [1.128, .68], [1.142, .62], [1.146, .42]], rug = out => (u, v) => { const k = (1 - v) * 5, i = Math.min(4, Math.floor(k)), [z, y] = [0, 1].map(j => mix(fall[i][j], fall[i + 1][j], k - i)); return [(u - .5) * .52, y + out, z + out + Math.sin(u * 9) * .004]; };
  label(root, 'rug', rug(.004), 6, 10); write(root, 'taz', 0, .545, .385, 1.128, .2, .056); root.add(glass.root);
  const speaker = s => { const o = { at: [s * .5, .86, .88], turn: [0, s * -.1, 0] }, on = (x, y) => [s * .5 + x + s * -.012, y, 1.008]; return [p(box(.32, .32, .25), { ...o, paint: '#33303d' }), [[.8, .105], [.95, .05]].map(([y, r]) => [p(donut(r, .016, 18, 5), { at: on(0, y), turn: o.turn, paint: STEEL }), p(ball(14, 6), { at: on(0, y), turn: o.turn, size: [r, r, .015], paint: '#f2c230' }), p(ball(8, 5), { at: on(0, y), turn: o.turn, size: [r * .4, r * .4, .035], paint: BLACK })])]; };
  return { decals: done(root), radius: [.26, .29], plate: { back: { at: [0, .868, 1.072], tilt: 0, size: [.46, .33] }, nose: { at: [0, .31, -1.232], tilt: .08, size: [.28, .2] } },
    wheel: wheel(tire(.6), s => [disk(s, .82, .4, '#f7f3e6', .06, 18), disk(s, .58, .41, '#4a4a58', .07), p(ball(14, 6), { at: [s * .43, 0, 0], size: [.13, .42, .42], paint: '#eef2fb' }), p(ball(8, 5), { at: [s * .54, 0, 0], size: [.05, .1, .1], paint: RED })]),
    parts: [body.parts, lip(arches, body, BEIGE, .02), glass.parts,
      // Двери из разных гаражей, молдинг, ручки
      patch(6, 4, onSide(body, -1, -.0, .435, .54, .39, .01), '#3f8f5b'), patch(6, 4, onSide(body, 1, -.0, .435, .54, .39, .01), '#c5562f'), both(s => [p(hull([[s * .735, .55, .12], [s * .735, .55, .22]], .016, { mirror: false, detail: 1 }), { paint: CHROME }), p(hull([[s * .722, .42, -.24], [s * .722, .42, .25]], .014, { mirror: false, detail: 1 }), { paint: CHROME }), p(hull([[s * .7, .2, -.22], [s * .7, .2, .22]], .035, { mirror: false, detail: 2 }), { paint: CHROME })]),
      p(ball(10, 6), { at: [.6, body.roof(-.92, .55) + .001, -.92], size: [.07, .012, .1], paint: '#a4562e' }),
      // Морда: решётка, фары с ресницами, бампер с клыками
      p(box(1.16, .25, .05), { at: [0, .5, -1.125], paint: '#2b2a35' }), [0, 1, 2, 3, 4, 5].map(i => p(box(.62, .014, .03), { at: [0, .405 + i * .037, -1.15], paint: CHROME })), p(hose([[-.6, .38, -1.14], [.6, .38, -1.14], [.6, .62, -1.14], [-.6, .62, -1.14], [-.6, .38, -1.14]].flatMap((q, i, a) => i < 4 ? [q, q.map((v, j) => mix(v, a[i + 1][j], .06)), q.map((v, j) => mix(v, a[i + 1][j], .94))] : [q]), .018, 40, 5), { paint: CHROME }), p(box(.05, .2, .035), { at: [0, .5, -1.152], paint: CHROME }), p(box(.12, .07, .04), { at: [0, .5, -1.156], paint: RED }),
      both(s => [p(donut(.115, .024, 20, 6), { at: [s * .46, .5, -1.155], paint: CHROME }), p(ball(16, 8), { at: [s * .46, .5, -1.15], size: [.108, .108, .055], paint: '#fff4c4' }), [-1, 0, 1].map(i => p(lathe([[.017, 0], [.002, .11]], 5), { at: [s * .46 + i * .07, .6 - Math.abs(i) * .015, -1.17], turn: [-.9, 0, -i * .5], paint: BLACK })),
        p(hull([[s * .24, .2, -1.19], [s * .24, .31, -1.19]], .035, { mirror: false, detail: 2 }), { paint: CHROME }), p(hull([[s * .47, .2, 1.2], [s * .47, .3, 1.2]], .03, { mirror: false, detail: 2 }), { paint: CHROME })]),
      p(hull([[.66, .26, -1.08], [.58, .26, -1.16]], .045, { detail: 2 }), { paint: CHROME }), p(hull([[.66, .25, 1.08], [.6, .25, 1.16]], .045, { detail: 2 }), { paint: CHROME }),
      // Корма: фонари, ковёр, трубы от трактора
      both(s => [p(box(.14, .1, .04), { at: [s * .57, .615, 1.115], paint: AMBER }), p(box(.14, .1, .04), { at: [s * .57, .515, 1.115], paint: RED }), p(box(.16, .22, .03), { at: [s * .57, .565, 1.108], paint: CHROME })]),
      patch(8, 10, rug(0), '#8f1322'), Array.from({ length: 13 }, (_, i) => p(box(.014, .05, .008), { at: [(i / 12 - .5) * .5, .4, 1.146], paint: '#f6e6bd' })), pipes(STEEL, .072, .36),
      // Колонки держат доску, доска держит дорогу
      both(speaker), p(box(1.42, .05, .24), { at: [0, 1.045, .93], turn: [.12, 0, .025], paint: coat() }), both(s => [p(box(.1, .054, .244), { at: [s * .755, 1.045 + s * .019, .93], turn: [.12, 0, .025], paint: WOOD }), p(box(.07, .062, .252), { at: [s * .5, 1.045 + s * .0125, .93], turn: [.12, 0, .025], paint: '#c9ccd6' }), ]), p(box(.5, .35, .02), { at: [0, .868, 1.058], paint: coat(.8) }),
      // Антенна из вешалки и ёлочка на зеркале
      p(hose([[-.62, .66, -.78], [-.63, .85, -.77], [-.58, .98, -.75], [-.66, 1.1, -.74], [-.6, 1.24, -.72], [-.66, 1.42, -.68]], .012, 24, 5), { paint: '#c4cad8' }), p(ball(10, 7), { at: [-.66, 1.44, -.68], size: .05, paint: '#ff7a2e' }),
      p(box(.2, .06, .03), { at: [0, .97, -.655], paint: DARK }), rod([.14, .96, -.65], [.14, .88, -.65], .005, BLACK, 4), [0, 1, 2].map(i => p(lathe([[.045 - i * .01, 0], [.004, .05]], 6), { at: [.14, .8 + i * .028, -.65], size: [1, 1, .4], paint: '#2fae5a' }))] };
}

/* ---------- 4. Магазинная тележка ---------- */
function cart() {
  const WIRE = '#c3cbdc', TANK = '#e0202c', root = group();
  // Корзина: h от дна до обода, t от носа до кормы
  const wide = (t, h) => mix(mix(.36, .45, t), mix(.6, .72, t), h), deep = (t, h) => mix(mix(-.98, .72, t), mix(-1.14, .86, t), h), high = (t, h) => mix(.5, mix(.76, .94, t ** 1.6), h), at = (s, t, h) => [s * wide(t, h), high(t, h), deep(t, h)];
  const bars = [], thin = .0125, line = (a, b, r = thin) => bars.push(rod(a, b, r, WIRE, 5));
  for (let i = 1; i < 15; i++) for (const s of [-1, 1]) line(at(s, i / 15, 0), at(s, i / 15, 1));
  for (const h of [.3, .62]) { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line(at(s, i / 3, h), at(s, (i + 1) / 3, h)); for (const t of [0, 1]) line(at(-1, t, h), at(1, t, h)); }
  for (const t of [0, 1]) for (let i = 1; i < 10; i++) line(at(i / 5 - 1, t, 0), at(i / 5 - 1, t, 1));
  for (let i = 0; i <= 8; i++) line(at(i / 4 - 1, 0, 0), at(i / 4 - 1, 1, 0)); for (let i = 1; i < 7; i++) line(at(-1, i / 7, 0), at(1, i / 7, 0));
  const hoopAt = (h, r) => { const side = [0, .04, .35, .7, .96, 1].map(t => at(1, t, h)), other = side.map(([x, y, z]) => [-x, y, z]).reverse(); return p(hose([[0, ...side[0].slice(1)], ...side, ...other, [0, ...side[0].slice(1)]], r, 72, 7), { paint: CHROME }); };
  for (const s of [-1, 1]) { const m = write(root, 'sale', s, s * .72, .74, .28, .4, .25); m.rotation.set(0, s * PI / 2, 0); }
  const yoke = (s, z, r, x = .6) => [p(donut(r + .05, .03, 14, 6, PI * .8), { at: [s * x, r, z], turn: [0, PI / 2, 0], size: [1, 1, 2.4], paint: coat(.95) }), rod([s * x, r * 2 + .05, z], [s * .4, .5, z], .03, STEEL, 8)];
  return { decals: done(root), radius: [.22, .27], plate: { back: { at: [0, .7, .876], tilt: .22, size: [.47, .345] }, nose: { at: [0, .64, -1.118], tilt: -.5, size: [.27, .2] } },
    wheel: wheel(tire(.6, '#4a4b58', 0), s => [disk(s, .64, .36, '#e9ecf4'), disk(s, .3, .4, RED), spokes(s, 6, .3, .6, .08, .37, STEEL), p(ball(8, 5), { at: [s * .44, 0, 0], size: [.07, .12, .12], paint: CHROME })]),
    parts: [bars, hoopAt(1, .026), hoopAt(0, .02),
      // Нижняя рама и вилки
      both(s => [yoke(s, -.6, .22), yoke(s, .62, .27), p(hose([[s * .36, .48, -.95], [s * .33, .26, -.8], [s * .36, .22, 0], [s * .4, .24, .7], [s * .44, .48, .72]], .022, 22, 6), { paint: CHROME })]), [-.6, -.2, .2].map(z => rod([-.35, .235, z], [.35, .235, z], .014, WIRE, 5)),
      // Сиденье: картонная коробка
      p(box(.94, .03, .84), { at: [0, .5, .16], paint: '#8f6434' }), p(hull([[.25, .35, .0], [.25, .35, .36], [.27, .43, 0], [.27, .43, .36]], .05, { detail: 2 }), { paint: '#b98045' }), both(s => [p(box(.03, .15, .84), { at: [s * .465, .57, .16], paint: '#c98f50' }), p(box(.94, .15, .03), { at: [0, .57, .16 + s * .42], paint: '#d29a5b' })]),
      // Ручка с накладкой, замок с монеткой
      both(s => p(hose([at(s, 1, 1), [s * .72, 1.0, .98], [s * .7, 1.045, 1.06], [s * .62, 1.05, 1.09]], .028, 10, 7), { paint: CHROME })), rod([-.64, 1.05, 1.09], [.64, 1.05, 1.09], .028, CHROME, 8, false), rod([-.56, 1.05, 1.09], [.56, 1.05, 1.09], .05, coat(), 12, false), p(box(.12, .1, .1), { at: [.42, 1.05, 1.09], paint: '#ffc93c' }), p(tube(.03, .02, 12), { at: [.42, 1.105, 1.09], paint: '#c98d2c' }),
      // Детское сиденье сложено, на нём номер
      p(hull([[.235, .57, .795], [.235, .84, .857]], .045, { detail: 3 }), { paint: coat(.85) }),
      // Два огнетушителя на скотче: сопла и есть двигатели
      both(s => [p(lathe([[0, -.13], [.07, -.13], [.105, -.09], [.11, .2], [.08, .28], [.035, .32], [.035, .38]], 16), { at: [s * .3, .37, .56], turn: [PI / 2, 0, 0], paint: TANK }), [.52, .7].map(z => p(donut(.112, .018, 16, 5), { at: [s * .3, .37, z], paint: '#c9ccd6' })), p(hull([[s * .3, .42, .9], [s * .3, .47, .8]], .022, { mirror: false, detail: 1 }), { paint: BLACK }),
        p(lathe([[.04, -.2], [.05, -.1], [.1, .03], [.11, .03], [.09, .02], [0, -.06]], 14), { at: [s * .33, .49, 1.12], turn: [PI / 2 - .35, 0, 0], paint: '#2f2e3a' }), p(donut(.102, .016, 16, 5), { at: [s * .33, .5, 1.148], turn: [-.35, 0, 0], paint: '#f4f4f8' })]),
      // Покупки
      p(ball(20, 12), { at: [-.2, .68, -.84], size: [.2, .19, .18], paint: (x, y, z) => Math.sin(Math.atan2(z + .84, x + .2) * 7) > 0 ? '#2f8f3e' : '#8fd45a' }), p(box(.2, .36, .16), { at: [.17, .72, -.9], turn: [0, .2, 0], paint: (x, y) => y > .75 ? '#3f8fe0' : '#ffffff' }), p(lathe([[.12, 0], [.012, .09]], 4), { at: [.17, .9, -.9], turn: [0, .2 + PI / 4, 0], size: [1.15, 1, .95], paint: '#3f8fe0' }),
      p(hose([[.4, .6, -.78], [.46, .9, -.8], [.5, 1.2, -.86]], .05, 8, 8), { paint: '#e0a052' }), p(ball(8, 6), { at: [.5, 1.21, -.862], size: [.05, .06, .05], paint: '#e0a052' }), p(hose([[.36, .6, -.7], [.36, .85, -.7], [.32, 1.08, -.74]], .045, 8, 8), { paint: '#c98238' }), p(ball(8, 6), { at: [.32, 1.085, -.742], size: [.045, .055, .045], paint: '#c98238' }),
      rod([-.42, .6, -.74], [-.48, .92, -.78], .035, '#f4f7e8', 8), [-.5, 0, .5].map(a => p(ball(8, 5), { at: [-.49 + a * .16, 1.06, -.8 - a * .08], turn: [0, 0, -a], size: [.03, .18, .05], paint: '#3fa34a' })), p(ball(14, 9), { at: [-.02, .84, -.74], size: .075, paint: '#ff7a2e' }), p(ball(14, 9), { at: [.02, .6, -.72], size: .08, paint: '#e2323c' }),
      // Сосиски висят за бортом
      [0, 1, 2, 3].map(i => p(hull([[-.06, 0, 0], [.06, 0, 0]], .038, { mirror: false, detail: 2 }), { at: [-.44 + i * .035, .75 - i * .115, -1.17 - (i % 2) * .02], turn: [0, 0, 1.2 - i % 2 * 2.2], paint: '#e8705e' }))] };
}

export const STREET = { impreza, dhl, lada, cart };

// Наряд тестовой карты: что из чего сделано. Сами материалы в materialy.js, свет в svet.js.
// Ящику хватает вида (look), вещи тоже. Своя запись mat и color у ящика или у вещи главнее
import * as T from './lib/three.js';
import { print, take } from './zapas.js';
import { block, cover, crate, hash, join, lathe, move, pack, sticker, surface, tintOf, turned, unit } from './materialy.js';

const { min, max, round, floor, PI, hypot } = Math;
// Цвета прежние: по ним узнают места, и пыль от удара вниз того же цвета
export const LOOKS = {
  floor: ['planks', '#bdab8a'], edge: ['wood', '#8c6a4c'], step: ['wood', '#ccb08a'], lane: ['lacquer', '#b58a64'], walls: ['wood', '#7f9c98'], roofs: ['lego', '#c4553a'], tower: ['enamel', '#8b6a80'], gaps: ['book', '#7f9a62'], poles: ['cheese', '#ecb94e'], beams: ['enamel', '#4f8389'],
  hill: ['carpet', '#8a9e5c'], tube: ['clay', '#bd6446'], tunnel: ['enamel', '#7f958d'], yard: ['stone', '#a89f8e'], chih: ['knit', '#c2707c'], rail: ['steel', '#8d979d'],
};
// Чужие ящики со своим цветом и без записи mat: дерево узнаём, остальное крашеный пластик
const BY = { '#b98a55': 'wood', '#8a6a48': 'wood' };
// Солнце тёплое, и рыжее дерево под ним горит. Чужим доскам убавляем рыжины
const calm = (c, wood) => wood ? c.lerp(new T.Color('#b3a78f'), .42) : c;
const COVERS = ['#3f726c', '#a2473a', '#3d5a78', '#c08d3a', '#7a4a5e', '#6d8450'], rgb = c => new T.Color(c);
// Стопка книг: у каждой переплёт, корешок и обрез, лежат чуть вразнобой. Снаружи не выходит за ящик
function books(out, lo, hi, seed, lm) {
  const [w, h, d] = [0, 1, 2].map(k => hi[k] - lo[k]), n = max(1, round(h / 1.05)), tall = h / n;
  for (let i = 0; i < n; i++) { const s = hash(seed, i), tint = rgb(COVERS[floor(hash(seed, i, 5) * COVERS.length)]), y = lo[1] + i * tall, last = i === n - 1, g = k => last ? 0 : hash(seed, i, k) * .10, a = [lo[0] + g(1), y, lo[2] + g(2)], b = [hi[0] - g(3), y + tall - (last ? 0 : .012), hi[2] - g(4)], t = min(.11, tall * .14), back = floor(hash(seed, i, 9) * 4), put = (p, q, mat, c, r) => crate(out, { arc: false, lo: p, hi: q, mat, tint: c, seed: s, round: r, lm });
    put([a[0], a[1], a[2]], [b[0], a[1] + t, b[2]], 'leather', tint, .035); put([a[0], b[1] - t, a[2]], [b[0], b[1], b[2]], 'leather', tint, .035); const e = [.10, .10, .10, .10]; e[back] = .02; put([a[0] + e[0], a[1] + t - .01, a[2] + e[1]], [b[0] - e[2], b[1] - t + .01, b[2] - e[3]], 'pages', rgb(tintOf('pages')), .01);
    const q = [a[0], a[1], a[2], b[0], b[1], b[2]]; if (back === 0) q[3] = a[0] + .09; if (back === 1) q[5] = a[2] + .09; if (back === 2) q[0] = b[0] - .09; if (back === 3) q[2] = b[2] - .09; put(q.slice(0, 3), q.slice(3), 'leather', tint, .05); }
}
// Стена из конструктора: ряды внахлёст, верхний ряд целый
function wall(out, lo, hi, tint, seed, lm) {
  const rows = max(1, round((hi[1] - lo[1]) / 1.0)), tall = (hi[1] - lo[1]) / rows, w = hi[0] - lo[0], n = max(1, round(w / 2.2));
  for (let r = 0; r < rows; r++) { const top = r === rows - 1, y = lo[1] + r * tall, cuts = top || n < 2 ? [0, 1] : [0, ...Array.from({ length: n - (r % 2 ? 0 : 1) }, (_, i) => (i + (r % 2 ? .5 : 1)) / n), 1]; for (let i = 1; i < cuts.length; i++) crate(out, { arc: false, lo: [lo[0] + w * cuts[i - 1], y, lo[2]], hi: [lo[0] + w * cuts[i], y + tall, hi[2]], mat: 'plastic', tint, open: !r && lo[1] <= 0, seed: seed + r * .31 + i * .17, round: .035, lm }); }
}
// Кружки конструктора: ровный верх, узкая фаска, прямой бок, у основания темнее, как в щели. Ниже кольца под ногами деда, чтобы его не закрыть
const STUD = .055, PEG = [[1, 0, 1, .72], [1, .66, 1, 1], [.89, 1, 0, 1.04]]; // радиус, высота, наклон нормали вбок, тон
function studs(out, lo, hi, tint, seed, hid) {
  const w = hi[0] - lo[0], d = hi[2] - lo[2], nx = max(1, round(w)), nz = max(1, round(d)), r = min(w / nx, d / nz) * .3, y = hi[1], K = 16, tones = PEG.map(p => tint.clone().multiplyScalar(p[3]));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = lo[0] + (i + .5) * w / nx, z = lo[2] + (j + .5) * d / nz; if (hid(x, y, z)) continue;
    const base = out.size, k0 = out.kind('plastic'), lm = out.light?.([0, 1, 0], [x, y, z]); PEG.forEach(([R, h, side], a) => { for (let k = 0; k < K; k++) { const q = k / K * PI * 2, c = Math.cos(q), s = Math.sin(q); out.add([x + c * R * r, y + h * STUD - .001, z + s * R * r], [c * side, 1 - side, s * side], [x + c * R * r, z + s * R * r], [0, 0, 0, 0], [1, 0, 0, -1], k0, seed, tones[a], lm); } });
    for (let a = 0; a < 2; a++) for (let k = 0; k < K; k++) { const p = base + a * K + k, q = base + a * K + (k + 1) % K; out.index.push(p, p + K, q, q, p + K, q + K); } for (let k = 1; k < K - 1; k++) out.index.push(base + 2 * K + k, base + 2 * K, base + 2 * K + k + 1); }
}
// Все неподвижные ящики места одной сеткой. lm(ящик, сторона, точка): место на карте света, если она есть
export function boxes(list, { lm = null } = {}) {
  const out = pack(), shown = list.filter(s => !s.hidden), inside = (x, y, z) => shown.some(s => x > s.x0 + .01 && x < s.x1 - .01 && -z > s.z0 + .01 && -z < s.z1 - .01 && y > s.y0 - .01 && y < s.y1 - .02);
  for (const s of shown) {
    const [m, c] = LOOKS[s.look] ?? [BY[s.color] ?? 'plastic', '#888888'], mat = s.mat ?? m, tint = calm(rgb(s.color ?? (s.mat ? tintOf(s.mat) : c)), !!s.color && mat === 'wood'), lo = [s.x0, s.y0, -s.z1], hi = [s.x1, s.y1, -s.z0], seed = hash(s.x0, s.y1, s.z0), light = lm && ((n, p) => lm(s, n, p));
    if (mat === 'book') { books(out, lo, hi, seed, light); continue; }
    if (mat === 'lego') { wall(out, lo, hi, tint, seed, light); out.light = light; studs(out, lo, hi, tint, seed, inside); continue; }
    const flat = s.look === 'floor'; crate(out, { lo, hi, mat, tint, open: s.y0 <= 0, round: flat ? .02 : s.round ?? .055, seed, world: flat, lm: light });
  }
  return out.done();
}

/* ---------- вещи ---------- */
const FONT = '"Golos Text", Arial, sans-serif';
// Наклейка: рисуем только краску, где холст прозрачный, там виден сам материал
function decal(w, h, fn) { const el = document.createElement('canvas'); el.width = w; el.height = h; fn(el.getContext('2d'), w, h); const t = new T.CanvasTexture(el); t.colorSpace = T.NoColorSpace; t.anisotropy = 8; t.premultiplyAlpha = true; return t; } // цвет раскрывает сам шейдер материала: сначала делит на прозрачность, потом в линейный, иначе у светлых букв горит край
const words = (c, text, x, y, size, color, edge = null) => { if (!text) return; c.font = `800 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (edge) { c.strokeStyle = edge; c.lineWidth = size * .2; c.strokeText(text, x, y); } c.fillStyle = color; c.fillText(text, x, y); };
// Краска по трафарету: чуть стёрлась
const worn = (c, w, h, k, seed) => { c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < k; i++) { c.globalAlpha = .25 + hash(seed, i, 1) * .6; c.beginPath(); c.ellipse(hash(seed, i, 2) * w, hash(seed, i, 3) * h, 1 + hash(seed, i, 4) * 5, .6 + hash(seed, i, 5) * 2, hash(seed, i, 6) * 3, 0, 7); c.fill(); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
const board = (at, size, mat, color, seed, r = .025) => move(block(size, mat, { color, seed, round: r, arc: false }), at);

const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
const G = (1 + Math.sqrt(5)) / 2, ICO = [-1, 1].flatMap(a => [-1, 1].flatMap(b => [[0, a, b * G], [a, b * G, 0], [b * G, 0, a]])).map(v => v.map(q => q / hypot(1, G)));
// Шар: цвет точки по направлению, рисунок не сплющен у полюсов. fn отдаёт [r, g, b, a] или null: там голый материал. Точки лежат в запасе (zapas.js) под текстом fn, поэтому от самой вещи (t) она зависеть не должна
function globe(fn, label, ink = '#fff', edge = '#222', size = 40) {
  return decal(1024, 512, (c, w, h) => { const img = c.createImageData(w, h); img.data.set(take(`шар ${print(String(fn))}`, 'naryad.js', () => { const all = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = (j + .5) / h * PI, u = (i + .5) / w * 2 * PI, q = fn(-Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v), u, v); if (q) all.set(q, (j * w + i) * 4); } return all; })); c.putImageData(img, 0, 0); for (const x of [w / 4, w * 3 / 4]) words(c, label, x, h / 2, size * 2, ink, edge); });
}
const near = (x, y, z) => { let a = -9, b = -9; for (const v of ICO) { const d = v[0] * x + v[1] * y + v[2] * z; if (d > a) { b = a; a = d; } else if (d > b) b = d; } return [a, b]; };
const soft = (d, w) => max(0, min(1, .5 - d / w)) * 255; // край линии без зубцов

// Заклёпка: низкий купол, смотрит наружу. points: [x, y, z, куда смотрит]
const rivets = (points, r, color) => points.map(([x, y, z, nx, ny, nz], i) => move(lathe([[r, 0], [r * .8, r * .42], [0, r * .58]], 'steel', { color, seed: i * .13, turns: 8 }), [x, y, z], ny ? [ny < 0 ? PI : 0, 0, 0] : nx ? [0, 0, -nx * PI / 2] : [nz * PI / 2, 0, 0]));
// Деревянный ящик: рамы и доски внутри рам
function crateOf([w, h, d], seed) {
  const parts = [], t = min(w, h, d) * .13, th = .05, tone = ['#cfa470', '#d6ae7c', '#c89c67', '#d1a873', '#cba06b'], frame = '#ad8252', put = (at, size, color, k) => parts.push(board(at, size, 'wood', color, seed + k * .37, .016)); let k = 0;
  parts.push(board([0, 0, 0], [w - th * 3, h - th * 3, d - th * 3], 'wood', '#6b4a2e', seed, .01));
  const cut = [[-.5, -.19], [-.19, .19], [.19, .5]]; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const [a, b] = cut[i], c = tone[(i + (s > 0 ? 2 : 0)) % 5]; put([0, (a + b) / 2 * h, s * (d / 2 - th * 1.25)], [w - th, (b - a) * h - .018, th], c, k++); put([s * (w / 2 - th * 1.25), (a + b) / 2 * h, 0], [th, (b - a) * h - .018, d - th], tone[(i + 1) % 5], k++); put([0, s * (h / 2 - th * 1.25), (a + b) / 2 * d], [w - th, th, (b - a) * d - .018], tone[(i + 3) % 5], k++); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { put([a * (w / 2 - t / 2), 0, b * (d / 2 - t / 2)], [t, h, t], frame, k++); put([0, a * (h / 2 - t / 2), b * (d / 2 - t / 2)], [w - t * 2, t, t], frame, k++); put([a * (w / 2 - t / 2), b * (h / 2 - t / 2), 0], [t, t, d - t * 2], frame, k++); }
  const nail = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { nail.push([sx * (w / 2 - t / 2), sy * (h / 2 - t / 2), sz * d / 2, 0, 0, sz], [sx * w / 2, sy * (h / 2 - t / 2), sz * (d / 2 - t / 2), sx, 0, 0], [sx * (w / 2 - t / 2), sy * h / 2, sz * (d / 2 - t / 2), 0, sy, 0]); } parts.push(...rivets(nail, t * .15, '#8d8070')); return join(parts);
}
// Железный ящик: листы, рама внахлёст, заклёпки
function safeOf([w, h, d], seed) {
  const parts = [board([0, 0, 0], [w - .06, h - .06, d - .06], 'paint', '#67818c', seed, .02)], t = min(w, h, d) * .12, put = (at, size, k) => parts.push(board(at, size, 'paint', '#516a75', seed + k, .03)), pins = []; let k = 1;
  for (const a of [-1, 1]) for (const b of [-1, 1]) { put([a * (w / 2 - t / 2), 0, b * (d / 2 - t / 2)], [t, h, t], k++); put([0, a * (h / 2 - t / 2), b * (d / 2 - t / 2)], [w - t * 2, t, t], k++); put([a * (w / 2 - t / 2), b * (h / 2 - t / 2), 0], [t, t, d - t * 2], k++); }
  const row = (L, n) => Array.from({ length: n }, (_, i) => -L / 2 + t / 2 + i * (L - t) / (n - 1)), n = L => max(2, round(L / 1.1) + 1);
  for (const s of [-1, 1]) for (const e of [-1, 1]) { for (const x of row(w, n(w))) pins.push([x, e * (h / 2 - t / 2), s * d / 2, 0, 0, s], [x, s * h / 2, e * (d / 2 - t / 2), 0, s, 0]); for (const y of row(h, n(h)).slice(1, -1)) pins.push([e * (w / 2 - t / 2), y, s * d / 2, 0, 0, s], [s * w / 2, y, e * (d / 2 - t / 2), s, 0, 0]); for (const z of row(d, n(d))) { pins.push([s * w / 2, e * (h / 2 - t / 2), z, s, 0, 0]); if (abs2(z) < d / 2 - t) pins.push([e * (w / 2 - t / 2), s * h / 2, z, 0, s, 0]); } }
  parts.push(...rivets(pins, t * .26, '#86a0a9')); return join(parts);
}
const abs2 = Math.abs;
const BOX = {
  card: (size, label, seed) => [block(size, 'card', { seed, round: .035 }), decal(512, 256, (c) => { // скотч и вес, напечатанный одной краской
    c.fillStyle = 'rgba(168,122,70,.30)'; c.fillRect(103, 0, 50, 50); c.fillRect(256, 103, 256, 50); words(c, label, 128, 158, 66, '#6b4526'); words(c, label, 384, 206, 46, '#6b4526');
  })],
  crate: (size, label, seed) => [crateOf(size, seed), decal(512, 256, c => { for (const x of [128, 384]) words(c, label, x, 130, 68, '#5c3819'); })],
  iron: (size, label, seed) => [safeOf(size, seed), decal(512, 256, c => { for (const x of [128, 384]) words(c, label, x, 130, 54, '#dfd3b8'); })],
  brick: (size, label, seed) => [block(size, 'clay', { seed, round: .035, color: '#b9573c' }), null],
  plank: (size, label, seed) => { const [w, h, d] = size, e = w * .075; return [join([board([0, 0, 0], [w - e * 2, h, d], 'wood', '#d3a05b', seed, .03), ...[-1, 1].map(s => board([s * (w / 2 - e / 2), 0, 0], [e, h + .01, d + .01], 'enamel', '#c9553a', seed + s, .035))]), null]; },
};
const BALL = {
  beach: () => [t => cover(new T.SphereGeometry(t.r, 48, 32), 'plastic', { color: '#ffffff' }), () => { const C = [[242, 80, 59, 255], [255, 255, 255, 255], [47, 143, 216, 255], [255, 255, 255, 255], [255, 201, 60, 255], [255, 255, 255, 255]]; return globe((x, y, z, u) => { const s = u / (2 * PI) * 6, seam = min(s % 1, 1 - s % 1) * Math.sqrt(1 - y * y); return Math.abs(y) > .955 ? [250, 250, 250, 255] : seam < .012 ? [150, 160, 170, 255] : C[floor(s)]; }); }],
  football: () => [t => cover(new T.SphereGeometry(t.r, 40, 26), 'leather', { color: '#f4f2ea' }), () => globe((x, y, z) => { const [a, b] = near(x, y, z); return a > .925 ? [30, 33, 42, 235] : a - b < .022 ? [60, 62, 70, 210] : null; })],
  wood: () => [t => turned(t.r, 'wood', { color: '#c08546' }), t => globe(() => null, t.label, '#5c3819', null)],
  iron: () => [t => cover(new T.SphereGeometry(t.r, 48, 32), 'steel', { color: '#77828f' }), t => globe((x, y) => Math.abs(y) < .27 ? [62, 72, 84, soft(Math.abs(y) - .255, .012)] : null, t.label, '#dfd3b8', null, 38)],
  giant: () => [t => cover(new T.SphereGeometry(t.r, 64, 40), 'rubber', { color: '#ee7f31' }), t => globe((x, y, z, u, v) => { const d = max(min(Math.abs(x), Math.abs(y), Math.abs(hypot(x * 1.0 - 1.24 * Math.sign(x), y) - .98)), (1 - hypot((u % PI - PI / 2) / .92, (v - PI / 2) / .27)) * .27 + .024); return d < .035 ? [38, 20, 12, soft(d - .024, .012)] : null; }, t.label, '#3a1c10', null, 34)], // швы обходят надпись
  bowl: () => [t => cover(new T.SphereGeometry(t.r, 48, 32), 'resin', { color: '#3a2578' }), () => globe((x, y, z) => { if ([[.18, .95], [-.18, .95], [0, .85]].some(([a, b], i) => hypot(x - a, y - b * .98, z - (i === 2 ? .42 : .1)) < .11)) return [8, 7, 14, 255]; const k = Math.sin(x * 5 + Math.sin(y * 4 + z * 2) * 2.2 + z * 3) * .5 + .5, m = Math.sin(y * 9 + Math.sin(x * 6) * 2) * .5 + .5; return [70 + k * 70, 30 + k * 40 + m * 20, 130 + k * 90, k ** 3 * 220]; })],
};
const PIN = [[0, -.7], [.12, -.7], [.135, -.68], [.2, -.5], [.225, -.3], [.21, -.15], [.18, 0], [.13, .15], [.1, .25], [.085, .34], [.1, .44], [.118, .53], [.115, .6], [.085, .67], [.04, .695], [0, .7]];
const can = (r, h) => { const e = h / 2, k = .035; return [[0, -e + .05], [r * .86, -e + .05], [r * .88, -e, .06], [r * .97, -e, .02], [r, -e + k, .03], [r * .975, -e + k * 2], [r * .975, -h * .20], [r * 1.0, -h * .175, .10], [r * 1.0, -h * .155, .10], [r * .975, -h * .13], [r * .975, h * .13], [r * 1.0, h * .155, .10], [r * 1.0, h * .175, .10], [r * .975, h * .20], [r * .975, e - k * 2], [r, e - k, .03], [r * .97, e, .02], [r * .88, e, .06], [r * .86, e - .05], [0, e - .05]]; };
const made = new Map(), once = (key, fn) => { if (!made.has(key)) made.set(key, fn()); return made.get(key); };
// Во что одета вещь: [сетка, материал]. Сетка размером в единицу, растягивает её пачка в props.js. Не знаем такой вещи: null, рисуем как раньше
export function outfit(t) {
  const seed = hash(t.look?.length ?? 1, t.label?.length ?? 0, t.size?.[0] ?? t.r ?? 1) + .1, skin = (g, map) => [g, surface({ map })];
  if (t.mat || t.look === 'plain') { const mat = t.mat ?? 'plastic', color = t.color ?? tintOf(mat); return skin(t.shape === 'box' ? unit(block(t.size, mat, { color, seed }), t.size) : t.shape === 'ball' ? unit(mat === 'wood' ? turned(t.r, mat, { color }) : cover(new T.SphereGeometry(t.r, 48, 32), mat, { color }), [t.r, t.r, t.r]) : unit(lathe(tidy(t.r, t.h), mat, { color }), [t.r, t.h, t.r]), null); }
  if (t.look === 'domino') { const [w, h, d] = t.size, g = block(t.size, 'bone', { seed, round: min(w, h, d) * .22 }); return skin(unit(sticker(g, t.size, w < d ? 0 : 2), t.size), once(`bone ${t.face}`, () => decal(1024, 512, c => { const n = t.face; c.fillStyle = '#c9b48a'; c.fillRect(50, 251, 412, 10); c.fillStyle = '#c99a4c'; c.beginPath(); c.arc(256, 256, 15, 0, 7); c.fill(); for (const [k, y] of [[n % 6 + 1, 133], [(n * 2 + 3) % 6 + 1, 379]]) for (const [px, py] of PIPS[k]) { const X = 256 + px * 118, Y = y + py * 66, g = c.createRadialGradient(X - 6, Y - 6, 2, X, Y, 44); g.addColorStop(0, '#352f2c'); g.addColorStop(1, '#453d38'); c.fillStyle = g; c.beginPath(); c.ellipse(X, Y, 44, 25, 0, 0, 7); c.fill(); } c.clearRect(512, 0, 512, 512); }))); }
  if (t.shape === 'box' && BOX[t.look]) { const [g, map] = once(`${t.look} ${t.label} ${t.size.map(v => v.toFixed(1))}`, () => BOX[t.look](t.size, t.label, seed)); return skin(unit(map ? sticker(g, t.size) : g, t.size), map); }
  if (t.shape === 'ball' && BALL[t.look]) { const [g, map] = BALL[t.look](); return skin(unit(g(t), [t.r, t.r, t.r]), map(t)); }
  if (t.shape === 'can') return skin(unit(lathe(can(t.r, t.h), 'paint', { color: '#4b8488', seed }), [t.r, t.h, t.r]), decal(512, 256, (c, w, h) => { c.fillStyle = '#f3e8d0'; c.fillRect(0, 108, w, 62); for (const x of [128, 384]) words(c, '40 кг', x, 141, 46, '#2f6266'); }));
  if (t.shape === 'pin') return skin(lathe(PIN, 'bone', { color: '#f6ecd6', turns: 28 }), decal(64, 512, (c, w, h) => { c.fillStyle = '#c9553a'; c.fillRect(0, h * .285, w, 16); c.fillRect(0, h * .335, w, 16); }));
  return null;
}
const tidy = (r, h) => { const k = min(.06, r * .2, h * .2), e = h / 2; return [[0, -e], [r - k, -e], [r - k * .3, -e + k * .3], [r, -e + k], [r, e - k], [r - k * .3, e - k * .3], [r - k, e], [0, e]]; };
// Какие вещи можно рисовать одной пачкой: одной формы и почти одного размера
export const sort = t => t.shape === 'box' && t.look !== 'domino' ? t.size.map(v => v.toFixed(1)).join() : '';
// Неподвижные: горка из досок и стойка качелей
export const fixture = (t, g) => new T.Mesh(cover(g, t.shape === 'wedge' ? 'planks' : 'paint', { color: t.shape === 'wedge' ? '#c2a47c' : '#dcab4c', along: 2, seed: .3 }), surface());

/* ---------- рельсы, дрезина, люлька ---------- */
// Тот же набор деталей, что в tochki-vid.js, только из настоящих материалов: материал узнаём по цвету
const OF = { '#9aa7b3': ['steel', '#b4c0ca'], '#3d454f': ['steel', '#6a7480'], '#d8483a': ['paint', '#d8483a'], '#f1c24b': ['steel', '#f2c04a'], '#ffffff': ['paint', '#f4f4f0'], '#d9c08c': ['cloth', '#d9c08c'], '#e2cf9f': ['cloth', '#e2cf9f'] };
export function realKit(box) {
  const parts = []; let k = 0;
  const add = (g, color, at, turn = [0, 0, 0], size = [1, 1, 1]) => { const [mat, tint] = OF[color] ?? ['wood', color], seed = hash(k++, 3); parts.push(move(g === box ? block(size, mat, { color: tint, seed, round: .022 }) : cover(g.clone().scale(...size), mat, { color: tint, seed, along: 1 }), at, turn)); };
  return { add, done: () => { const mesh = new T.Mesh(join(parts), surface()); mesh.castShadow = mesh.receiveShadow = true; return mesh; } };
}
// Готовая сетка со своими цветами вершин, например рельс
export const plated = (g, mat) => { const own = g.index ? g.toNonIndexed() : g, r = cover(own, mat); r.setAttribute('color', own.attributes.color); return new T.Mesh(r, surface()); };
export const realRope = g => new T.Mesh(cover(g, 'cloth', { color: '#e2cf9f' }), surface());

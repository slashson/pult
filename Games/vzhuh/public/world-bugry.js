// «Бугры»: земляной памп-трек у парка в жаркий полдень. Карты здесь размером с игрушку, а почтовые велосипеды рядом с ними великаны. Метр настоящего парка это пять с половиной метров макета.
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, picture, ball, cyl, cube, slab, block, ring, lathe, pipe, cut, steps } from './world-kit.js';
import { rod } from './world-parking.js';
import { random } from './track.js';
import { carModel } from './cars.js';
import { join, PEDAL } from './drivers.js';

const X0 = -150, X1 = 402, Z0 = -292, Z1 = 296, CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2;
const BLUE = '#1c49e6', YELLOW = '#ffd02e', DIRT = '#e8cda0', PALE = '#f5e3c0', EARTH = '#a97a4c', BARK = ['#4b3d35', '#7a6656'];
const SAND = { x: 216, z: 34, w: 13, l: 27, y: 4.6 }, COURT = { x: 95, z: 89, y: 2.6 }, PARK = { x0: 6, x1: 158, z0: 176, z1: 212, y: 1.4 };
// Бугры: место, радиус, высота, во сколько раз вытянут и куда повёрнут
const HILLS = [
  [41, -66, 13, 10, 1.5], [42, -18, 13, 7, 1.3], [40, 30, 12, 9, 1.4], [43, 74, 11, 5, 1.2], [132, -78, 34, 13, 1.3], [118, -34, 15, 6], [226, -96, 70, 11], [214, -34, 15, 4, 1.3],
  [23, -46, 4.6, 3.2, 1.6, PI / 2], [23, -14, 4.6, 3.4, 1.6, PI / 2], [23, 18, 4.6, 3, 1.6, PI / 2], [23, 50, 4.6, 3.2, 1.6, PI / 2], [59, -40, 4.6, 3.2, 1.6, PI / 2], [59, 2, 4.6, 3.6, 1.6, PI / 2], [59, 40, 4.6, 3, 1.6, PI / 2],
  [-36, -110, 10, 6, 2], [-38, -62, 9, 5, 1.7], [-35, -20, 10, 6.5, 1.6], [-38, 24, 9, 5, 1.8], [-35, 70, 10, 6.5, 1.7], [-44, 128, 14, 7, 1.3], [44, -206, 22, 9, 1.6, PI / 2], [150, -150, 24, 9, 1.2], [310, -70, 22, 6, 1.6], [316, 40, 20, 5, 1.8], [292, 150, 18, 6, 1.2],
].map(([x, z, r, high, long = 1, turn = 0]) => ({ x, z, high, u: 1 / r, v: 1 / (r * long), c: Math.cos(turn), s: Math.sin(turn), far: (r * long * 2.6) ** 2 }));
// Насколько точка внутри ровного прямоугольника: 1 внутри, 0 дальше fade метров
const flat = (x, z, cx, cz, w, l, fade) => 1 - smooth(Math.hypot(Math.max(0, Math.abs(x - cx) - w), Math.max(0, Math.abs(z - cz) - l)) / fade);
const sandy = (x, z, fade) => flat(x, z, SAND.x, SAND.z, SAND.w, SAND.l, fade), parked = (x, z, fade) => flat(x, z, (PARK.x0 + PARK.x1) / 2, (PARK.z0 + PARK.z1) / 2, (PARK.x1 - PARK.x0) / 2, (PARK.z1 - PARK.z0) / 2, fade);
function base(x, z) {
  let y = 1.2 + 3 * noise(x * .021 + 7, z * .021) + .9 * noise(x * .09, z * .09);
  for (const h of HILLS) { const a = x - h.x, b = z - h.z; if (a * a + b * b > h.far) continue; const u = (a * h.c - b * h.s) * h.u, v = (a * h.s + b * h.c) * h.v; y += h.high * Math.exp(-u * u - v * v); }
  y = mix(y, SAND.y, sandy(x, z, 9)); y = mix(y, COURT.y, flat(x, z, COURT.x, COURT.z, 11, 9, 8)); y = mix(y, PARK.y, parked(x, z, 12));
  return y + 15 * smooth(Math.max(Math.abs(x - CX) / (X1 - CX), Math.abs(z - CZ) / (Z1 - CZ)), .8, 1);
}

/* ---------- зелень ---------- */
// Лист ромбом, виден с двух сторон, а освещён как то, на чём сидит: n нормаль, d куда смотрит
function blade(o, x, y, z, n, d, long, wide, c, bend = 0, both = true) {
  const i = o.p.length / 3, a = n[1] * d[2] - n[2] * d[1], b = n[2] * d[0] - n[0] * d[2], e = n[0] * d[1] - n[1] * d[0], l = wide / (Math.hypot(a, b, e) || 1), m = long * .42, k = bend * long;
  o.p.push(x, y, z, x + d[0] * m + a * l, y + d[1] * m + b * l, z + d[2] * m + e * l, x + d[0] * m - a * l, y + d[1] * m - b * l, z + d[2] * m - e * l, x + d[0] * long - n[0] * k, y + d[1] * long - n[1] * k, z + d[2] * long - n[2] * k);
  for (let q = 0; q < 4; q++) { const s = q === 0 ? .72 : q === 3 ? 1.12 : 1; o.n.push(...n); o.c.push(c.r * s, c.g * s, c.b * s); } o.i.push(i, i + 1, i + 3, i, i + 3, i + 2); if (both) o.i.push(i, i + 3, i + 1, i, i + 2, i + 3);
}
const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
// Крона из комков [x, y, z, радиус, вытянут вверх]: в комке видны пряди, поверх сидят листья
function crown(o, lumps, { low, top, seed = 1, detail = 1, leaves = 26, leaf = 3, rough = .34, thin = false }) {
  const r = random(seed), y0 = Math.min(...lumps.map(l => l[1] - l[3])), y1 = Math.max(...lumps.map(l => l[1] + l[3])), a = C(low), b = C(top), c = new T.Color(), dark = C('#14301c');
  const tone = (x, y, z, up) => { const k = noise(x * .42 + seed, (y + z) * .42), t = clamp((y - y0) / (y1 - y0) * .6 + up * .3 + (k - .5) * .7); return c.copy(a).lerp(b, t).lerp(dark, .42 * smooth(-up, -.1, .9)); };
  for (const [x, y, z, R, tall = 1] of lumps) {
    const g = new T.IcosahedronGeometry(R, detail), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), q = p.getZ(i), k = 1 + (noise((u + x) * 3.2 / R + seed, (v + q + z) * 3.2 / R) - .5) * rough * 2; p.setXYZ(i, u * k, v * k * tall, q * k); }
    o.add(g, (u, v, q) => tone(x + u, y + v, z + q, v / R), { at: [x, y, z] });
    for (let i = 0; i < leaves; i++) { const w = r() * TAU, v = r() * 1.75 - .75, h = Math.sqrt(1 - v * v), n = [Math.cos(w) * h, v, Math.sin(w) * h], e = r() * TAU, d = norm(n[0] * .7 + Math.cos(e) * .7, n[1] * .5 - .25 + r() * .3, n[2] * .7 + Math.sin(e) * .7), k = R * (.86 + r() * .16);
      blade(o, x + n[0] * k, y + n[1] * k * tall, z + n[2] * k, norm(n[0], n[1] + .5, n[2]), d, leaf * (.7 + r() * .7), leaf * .3, tone(x + n[0] * k * 1.7, y + n[1] * k, z + n[2] * k * 1.7, n[1] + .25), 0, !thin); }
  } return o;
}
const stem = (o, points, r0, r1, n = 6) => { const g = pipe(points, 1, 8, n), p = g.attributes.position, uv = g.attributes.uv, line = new T.CatmullRomCurve3(points.map(q => new T.Vector3(...q))), c = new T.Vector3(); for (let i = 0; i < p.count; i++) { const t = uv.getX(i), k = mix(r0, r1, t); line.getPointAt(clamp(t), c); p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k); } return o.add(g, (x, y, z) => blend(...BARK, noise(x * 1.4 + z, y * .3))); };
// Липа: стволы пучком, крона шатром, понизу висят ветки (их вешает hang)
function linden(seed = 1, wide = 1) {
  const o = new Shape(), r = random(seed * 91), lumps = [[0, 40, 0, 15], [0, 54, 0, 11]]; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + seed, x = Math.cos(a), z = Math.sin(a); stem(o, [[x * 1.2, -2, z * 1.2], [x * 2.4, 9, z * 2.4], [x * 6, 22, z * 6], [x * 11 * wide, 34, z * 11 * wide]], 2.1 - i * .2, .7); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + seed * 1.7; lumps.push([Math.cos(a) * 15 * wide, 25 + r() * 6, Math.sin(a) * 15 * wide, 8.5 + r() * 2.5]); if (i % 2) lumps.push([Math.cos(a + .4) * 11 * wide, 41 + r() * 6, Math.sin(a + .4) * 11 * wide, 9 + r() * 2]); }
  return Object.assign(crown(o, lumps, { low: '#2f5f27', top: '#9dbb45', seed, leaves: 40, leaf: 3.9, detail: 2 }), { sway: .07 });
}
// Липа у самой дороги: крона вся наклонилась в сторону +x и накрывает полотно
function arbor(seed = 1) {
  const o = new Shape(), r = random(seed * 29), lumps = [[-6, 34, 0, 12], [4, 42, 2, 12], [15, 37, -2, 11], [26, 31, 1, 9.5], [35, 26, -1, 7.5], [-10, 25, 6, 9], [-8, 24, -9, 9]]; for (const [x, z, q] of [[0, 0, 1], [2, 2.4, -1], [1, -2.6, .4]]) stem(o, [[x, -2, z], [x + .6, 9, z * 1.4], [x + 5, 22, z * 2 + q * 2], [16, 31, z * 2 + q * 5], [31, 28, q * 6]], 1.9 - Math.abs(z) * .15, .45, 7);
  for (let i = 0; i < 7; i++) lumps.push([4 + i * 5, 32 - i * .7 + r() * 4, (i % 2 ? 1 : -1) * (7 + r() * 4), 6.6 + r() * 1.8]); return Object.assign(crown(o, lumps, { low: '#33662a', top: '#a6c44a', seed: seed + 60, leaves: 40, leaf: 3.5, detail: 2 }), { sway: .05 });
}
function maple(seed = 1) { // клён: ствол голый до самой кроны, листья с рыжиной
  const o = new Shape(), r = random(seed * 37), lumps = [[0, 38, 0, 13], [1, 52, 1, 9]]; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + seed, x = Math.cos(a), z = Math.sin(a); stem(o, [[x, -2, z], [x * 1.6, 10, z * 1.6], [x * 5, 24, z * 5], [x * 10, 38, z * 10]], 1.7, .5); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + seed; lumps.push([Math.cos(a) * 12, 27 + r() * 13, Math.sin(a) * 12, 7 + r() * 2.5]); } return Object.assign(crown(o, lumps, { low: '#476126', top: '#b9a94c', seed: seed + 5, leaves: 36, leaf: 4.3, detail: 2 }), { sway: .07 });
}
function thicket(seed = 1, low = '#1f4522', top = '#5f8a35', far = false) { // дерево до самой земли, из таких стоит зелёная стена
  const o = new Shape(), r = random(seed * 53), lumps = far ? [[0, 47, 0, 9.5]] : [[0, 6, 0, 13], [0, 47, 0, 9]]; for (let i = far ? 1 : 0; i < 6; i++) { const a = i * 2.4 + seed, d = 8 - i * .7; lumps.push([Math.cos(a) * d, 12 + i * 6, Math.sin(a) * d, 12.5 - i * .8 + r() * 2]); } return Object.assign(crown(o, lumps, { low, top, seed: seed + 9, leaves: far ? 12 : 26, leaf: 5, thin: true }), { sway: .06 }); // far: второй ряд, из-за первого видны одни верхушки
}
function cherry(seed = 1) { // ветки торчат вверх пиками
  const o = new Shape(), r = random(seed * 71), lumps = [[0, 14, 0, 11], [0, 26, 0, 10]]; stem(o, [[0, -2, 0], [.4, 12, 0], [0, 30, .3], [0, 46, 0]], 1.8, .3);
  for (let i = 0; i < 11; i++) { const a = i * 2.4 + seed, d = 5 + r() * 6, y = 20 + r() * 12; lumps.push([Math.cos(a) * d, y, Math.sin(a) * d, 4.2 + r() * 1.8, 1.9]); } lumps.push([0, 41, 0, 5, 2]); return Object.assign(crown(o, lumps, { low: '#2c5a30', top: '#86a849', seed: seed + 3, leaves: 24, leaf: 4 }), { sway: .08 });
}
function poplar(seed = 1) { const o = new Shape(), lumps = []; stem(o, [[0, -2, 0], [0, 6, 0], [0, 14, 0], [0, 20, 0]], 2.2, 1.4); for (let i = 0; i < 8; i++) { const a = i * 2.4 + seed, d = i > 6 ? 0 : 2.4; lumps.push([Math.cos(a) * d, 13 + i * 9.6, Math.sin(a) * d, [6.6, 8.6, 9.2, 9, 8.2, 7.2, 5.8, 4][i], 1.25]); } return Object.assign(crown(o, lumps, { low: '#22472a', top: '#6d9340', seed: seed + 31, leaves: 44, leaf: 4, thin: true }), { sway: .05 }); }
// Висячая ветка липы. Растёт вверх, а вешают её вниз головой: так ветер качает кончик, а не основание
function hang(seed, long = 12) {
  const o = new Shape(), r = random(seed * 17), bend = r() * TAU, at = t => [Math.cos(bend) * 2.6 * t * t, long * t, Math.sin(bend) * 2.6 * t * t]; o.add(pipe([at(0), at(.35), at(.7), at(1)], .13, 7, 4), '#5b4a3a');
  const n = Math.round(long * 2.4), tones = ['#3f7a2a', '#6fa238', '#93bd48', '#528c30'].map(C), seeds = C('#d3d68c');
  for (let i = 0; i < n; i++) { const t = .08 + .92 * i / n, p = at(t), a = i * 2.4 + r(), c = Math.cos(a), s = Math.sin(a), out = 1 - t * .45; if (i % 9 === 4) { blade(o, ...p, norm(c, -.5, s), norm(c * .3, 1, s * .3), 1.5, .16, seeds); o.add(ball(.2, 5, 3), seeds, { at: [p[0] + c * .5, p[1] + 1.5, p[2] + s * .5] }); continue; }
    blade(o, p[0] + c * .15, p[1], p[2] + s * .15, norm(c * .6 + .2, -.75, s * .6), norm(c, .75 + r() * .5, s), (1.7 + r() * .9) * out, .7 * out, tones[r() * 4 | 0], .18); } o.sway = 1.1; return o;
}
function tuft(tones, { n = 11, high = 1.7, wide = .05, spread = .5, lean = .5, sway = 1.4 } = {}) { const o = new Shape(), r = random(n * 7 + high * 100 | 0); for (let i = 0; i < n; i++) { const a = i / n * TAU + r(), c = Math.cos(a), s = Math.sin(a); blade(o, c * spread * r(), -.12, s * spread * r(), norm(c * .35, 1, s * .35), norm(c * lean, 1, s * lean), high * (.65 + r() * .5), wide, C(tones[i % tones.length]), .1); } o.sway = sway; return o; }
function rye() { const o = tuft(['#cdb468', '#b99a4e', '#e2cd86', '#a99a4a'], { n: 9, high: 7, wide: .17, spread: 1.6, lean: .2, sway: 1.1 }), r = random(5); for (let i = 0; i < 5; i++) { const a = i * 1.4, x = Math.cos(a) * 1.5 * r(), z = Math.sin(a) * 1.5 * r(), t = 6 + r() * 2.4; blade(o, x, 0, z, norm(x, 1, z), [0, 1, 0], t, .07, C('#c9b06a')); blade(o, x, t - .5, z, norm(x, 1, z), norm(x * .3, 1, z * .3), 2, .26, C('#ecd795')); } return o; }
function clover() { const o = new Shape(), r = random(8); for (let i = 0; i < 8; i++) { const a = i * 2.4, d = .3 + i * .13, x = Math.cos(a) * d, z = Math.sin(a) * d; for (let q = 0; q < 3; q++) blade(o, x, .16, z, [0, 1, 0], norm(Math.cos(q * 2.1 + a), .25, Math.sin(q * 2.1 + a)), .5, .2, C(i % 2 ? '#5f9238' : '#7dab46')); if (i % 2 === 0) o.add(ball(.13, 5, 3), ['#d9d0c0', '#ffffff'], { at: [x + .2, .5 + r() * .3, z] }); } return o; }

/* ---------- вещи ---------- */
function stone(seed = 1, a = '#5f5a55', b = '#a49c90') { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .74 + .5 * noise(x * 1.7 + seed * 9, (y + z) * 1.7 + seed); p.setXYZ(i, x * k, clamp(y * k, -.5, .62), z * k); } g.computeVertexNormals(); return new Shape().add(g, (x, y, z) => blend(a, b, clamp(y * .8 + .4 + (noise(x * 4 + seed, z * 4) - .5) * .6)), { at: [0, .38, 0] }).floor(.5, .6); }
function stump(seed = 1) { const o = new Shape(), n = 13; o.add(lathe([[1.5, -.6], [1.32, .3], [1.12, 1], [1.1, 2.1], [1.02, 2.16]], n), (x, y, z) => blend('#4a382c', '#806550', noise(Math.atan2(x, z) * 4 + seed, y * .7))); o.add(new T.CircleGeometry(1.03, n).rotateX(-PI / 2), (x, y, z) => blend('#a98a62', '#d8bb8a', .5 + .5 * Math.sin(Math.hypot(x, z) * 22)), { at: [0, 2.15, 0] }); for (let i = 0; i < 4; i++) o.add(ball(.5, 6, 4), '#54402f', { at: [Math.cos(i * 1.6 + seed) * 1.35, .1, Math.sin(i * 1.6 + seed) * 1.35], size: [1.5, .7, 1], turn: [0, -i * 1.6 - seed, 0] }); return o.floor(.8, .6); }
function log(long = 12) { return new Shape().add(new T.CylinderGeometry(1.25, 1.45, long, 11, 5), (x, y, z) => blend('#443429', '#7b624c', noise(Math.atan2(x, z) * 3, y * .5)), { at: [0, 1.1, 0], turn: [0, 0, PI / 2] }).add(cyl(.42, .3, 2.6, 6), BARK, { at: [long * .2, 1.6, .5], turn: [.6, 0, .4] }).add(new T.CircleGeometry(1.24, 11), (x, y) => blend('#a98a62', '#d8bb8a', .5 + .5 * Math.sin(Math.hypot(x, y) * 18)), { at: [-long / 2 - .02, 1.1, 0], turn: [0, -PI / 2, 0] }).floor(1, .6); }
// Почтовый ящик: лоток с тентом. Шириной один метр, ростом .62
function crate(k = 1) { const o = new Shape(); return o.add(block(1, .34, 1, .06), ['#0f2f9c', '#1a43cf'], { size: k }).add(block(1.05, .27, 1.05, .07), ['#1f4fec', '#3f6eff'], { at: [0, .33 * k, 0], size: k }).add(cube(1.08, .05, 1.08), '#f4f6ff', { at: [0, .35 * k, 0], size: k }); }
function hoop() { // щит с кольцом, лицом к +z
  const o = new Shape(), white = '#f4f2ea', y = 17; o.add(pipe([[0, -1, -7], [0, 8, -7], [0, 15, -6.4], [0, 18.4, -3], [0, 19, -.4]], .55, 16, 8), ['#d8a51c', '#ffd23f']).add(pipe([[0, 14.6, -6.3], [0, 16.4, -3], [0, 17, -.4]], .3, 6, 6), '#d8a51c').add(slab(3.4, 1, 3.4), '#8f8a82', { at: [0, -.6, -7] });
  o.add(cube(10.4, 6.4, .35), white, { at: [0, y + 2.4, 0] }); for (const [x, yy, w, h] of [[0, 5.35, 10.4, .34], [0, -.55, 10.4, .34], [-5.05, 2.4, .34, 6.2], [5.05, 2.4, .34, 6.2], [0, 3.6, 3.6, .26], [0, 1.1, 3.6, .26], [-1.7, 2.35, .26, 2.6], [1.7, 2.35, .26, 2.6]]) o.add(cube(w, h, .1), '#2a2c36', { at: [x, y + yy, .22] });
  o.add(ring(1.35, .13, 6, 20), '#ff6a1f', { at: [0, y + .9, 1.75], turn: [PI / 2, 0, 0] }).add(cube(.5, .3, .6), '#ff6a1f', { at: [0, y + .9, .3] }); for (let i = 0; i < 10; i++) for (const k of [-1, 1]) { const a = i / 10 * TAU, b = a + k * .62; rod(o, [Math.cos(a) * 1.35, y + .9, 1.75 + Math.sin(a) * 1.35], [Math.cos(b) * .85, y - 1.7, 1.75 + Math.sin(b) * .85], .07, '#ffffff'); } return o;
}
function bench() { const o = new Shape(), wood = ['#c79a4c', '#f0cf7e']; for (const k of [-1, 1]) o.add(slab(.5, 2.4, 2.6), '#4b5160', { at: [k * 3.8, 0, 0] }).add(cube(.42, 3.2, .42), '#4b5160', { at: [k * 3.8, 3.7, -1.35], turn: [-.2, 0, 0] }); for (let i = 0; i < 3; i++) o.add(block(10, .34, .8, .08), wood, { at: [0, 2.35, -.95 + i * .95] }); for (let i = 0; i < 2; i++) o.add(block(10, .8, .3, .08), wood, { at: [0, 3.4 + i * 1.15, -1.35 - i * .22], turn: [-.2, 0, 0] }); return o.floor(1, .7); }
function bin() { return new Shape().add(cyl(.18, .18, 5.4, 6), '#4b5160', { at: [0, -.4, -1] }).add(cyl(1, 1.15, 3, 12), ['#3a5f4a', '#5d8a6a'], { at: [0, 1.5, 0] }).add(cyl(1.25, 1.25, .3, 12), '#2f4a3c', { at: [0, 4.4, 0] }).add(cyl(.95, .95, .06, 12), '#1f2a26', { at: [0, 4.7, 0] }); }
function sapling() { const o = new Shape(); stem(o, [[0, -1, 0], [.2, 6, 0], [0, 12, .2], [.1, 17, 0]], .42, .2); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, x = Math.cos(a) * 3, z = Math.sin(a) * 3; o.add(cyl(.32, .3, 9.4, 7), ['#a5814f', '#dcb87c'], { at: [x, -.6, z] }); const b = a + TAU / 3; rod(o, [x, 8, z], [Math.cos(b) * 3, 8, Math.sin(b) * 3], .3, '#c9a268'); rod(o, [x, 6.6, z], [.1, 7, 0], .16, '#d9d0bc'); } return Object.assign(crown(o, [[0, 19, 0, 4.4, 1.3], [2.4, 15.5, 1, 2.8], [-2.2, 16, -1.2, 3]], { low: '#5b7f2c', top: '#c2cc62', seed: 4, leaves: 36, leaf: 2.2 }), { sway: .1 }); }
function plate() { const o = new Shape().add(new T.BoxGeometry(12, 1.1, 9, 8, 1, 6), (x, y, z, t) => t < .5 ? C('#77726a') : blend('#9b958a', '#c9c2b4', noise(x * .9 + 3, z * .9))); for (const [x, z, l, a] of [[-1, 0, 8, .3], [2.5, 1.6, 4, -.8], [-3.4, -2, 4, 1.1]]) o.add(cube(l, .04, .09), '#6d6860', { at: [x, .56, z], turn: [0, a, 0] }); return o; }
function auto(paint, { van = false } = {}) { // машина на стоянке, носом к +x
  const o = new Shape(), W = 10.4, dark = '#1d2530', glass = ['#2f4354', '#7fa6bd'], body = van ? [[-14.6, 1.6], [14.4, 1.6], [14.8, 5], [13.6, 7], [9.6, 12.6], [8.4, 13.4], [-14.4, 13.4], [-14.9, 12]] : [[-12.4, 1.7], [12.3, 1.7], [12.7, 3.6], [12, 5.2], [7.2, 6], [-11.6, 6.4], [-12.7, 5]];
  o.add(cut(body, W - .8, .4), [blend(paint, '#20242e', .35), paint]); if (!van) o.add(cut([[-10.4, 6.1], [6.4, 5.8], [2.6, 9.2], [1.4, 9.5], [-6.6, 9.5], [-8, 9.1]], W - 1.9, .3), [blend(paint, '#20242e', .1), paint]);
  for (const k of [-1, 1]) { o.add(cut(van ? [[4.6, 7.6], [11.6, 7.6], [8.8, 12], [4.6, 12]] : [[-8.6, 6.5], [5, 6.4], [2.1, 8.9], [-6.4, 8.9]], .1), glass, { at: [0, 0, k * (W / 2 - (van ? -.02 : .62))] }); for (const x of van ? [-9, 9.4] : [-7.6, 7.8]) o.add(new T.CylinderGeometry(1.95, 1.95, 1.5, 18).rotateX(PI / 2), dark, { at: [x, 1.9, k * (W / 2 - .7)] }).add(new T.CylinderGeometry(1.2, 1.2, 1.56, 12).rotateX(PI / 2), ['#8d95a3', '#dfe4ec'], { at: [x, 1.9, k * (W / 2 - .7)] });
    o.add(cube(.4, .9, 1.8), '#fff6d8', { at: [van ? 14.7 : 12.4, 4.4, k * 3.7] }).add(cube(.4, 1, 1.5), '#d8343a', { at: [van ? -14.8 : -12.6, van ? 6 : 5, k * 3.9] }); }
  o.add(cube(.3, van ? 4.6 : 2.6, W - 2.2), glass, { at: van ? [11.5, 10, 0] : [4.7, 7.7, 0], turn: [0, 0, van ? .62 : .84] }); if (!van) o.add(cube(.3, 2.8, W - 2.6), glass, { at: [-7.8, 7.7, 0], turn: [0, 0, -.78] }); return o.floor(1.6, .6);
}
function container() { const o = new Shape().add(slab(34, 14, 13.4), ['#1b4f92', '#2f74c8']); for (let i = 0; i < 26; i++) for (const k of [-1, 1]) o.add(slab(.62, 12.6, .5), ['#1f589f', '#3f86dc'], { at: [-15.9 + i * 1.27, .7, k * 6.75] }); for (const k of [-1, 1]) { for (const x of [-17, 17]) o.add(slab(.9, 14.3, .9), '#174078', { at: [x, 0, k * 6.6] }); o.add(cube(34.6, .8, .8), '#174078', { at: [0, 14, k * 6.6] }); } for (const z of [-4.5, -1.4, 1.4, 4.5]) o.add(cyl(.2, .2, 12.4, 5), '#cfd8e6', { at: [17.5, .8, z] }); return o.floor(1.4, .7); }

/* ---------- велосипед почты с курьером: педали крутятся, колёса катятся, на бугре задирает нос ---------- */
// Мерки велосипеда: метры, нос смотрит в −z. Гонщики ездят на таком же, только маленьком
const HIP = [.105, .9, .25], BONE = .4, TIP = .07;
function rider() { // всё, кроме ног: футболка, кепка, руки на руле
  const o = new Shape(), skin = ['#c98c66', '#eab48c'], shirt = ['#c9cede', '#ffffff'], black = ['#1b1c24', '#34363f'];
  o.add(cyl(.032, .032, .42, 8), '#c2c9d6', { at: [0, .46, .22] }).add(ball(.1, 12, 7), black, { at: [0, .87, .27], size: [1.15, .42, 1.6] }).add(ball(.19, 14, 9), black, { at: [0, .95, .24], size: [1.02, .72, .95] });
  o.add(lathe([[0, 0], [.16, .02], [.175, .12], [.165, .25], [.2, .42], [.17, .52], [.07, .58], [0, .58]], 18), shirt, { at: [0, .94, .24], turn: [-.3, 0, 0], size: [1.12, 1, .8] }).add(cyl(.06, .055, .12, 9), skin, { at: [0, 1.46, .07], turn: [-.2, 0, 0] });
  o.add(ball(.155, 16, 12), skin, { at: [0, 1.66, .02], size: [.92, 1.08, 1] }).add(lathe([[.158, 0], [.165, .05], [.14, .13], [.07, .18], [0, .185]], 18), black, { at: [0, 1.69, .025], turn: [-.06, 0, 0] }).add(cyl(.15, .155, .02, 16), '#1b1c24', { at: [0, 1.7, -.12], size: [.85, 1, 1] }).add(ball(.03, 7, 5), skin, { at: [0, 1.64, -.14] }).add(ball(.15, 12, 8), '#3a2a22', { at: [0, 1.65, .045], size: [.95, .7, .92] });
  for (const k of [-1, 1]) o.add(ball(.03, 6, 5), skin, { at: [k * .145, 1.64, .03] }).add(pipe([[k * .19, 1.42, .1], [k * .27, 1.3, .03], [k * .32, 1.19, -.04]], .072, 6, 8), shirt).add(pipe([[k * .3, 1.22, -.02], [k * .36, 1.06, -.12], [k * .4, .86, -.29]], .043, 8, 7), skin).add(ball(.052, 8, 6), skin, { at: [k * .39, .81, -.33] }).add(ball(.016, 6, 5), '#1b1c24', { at: [k * .055, 1.67, -.125] });
  o.add(pipe([[-.4, .775, -.32], [-.2, .78, -.42], [0, .78, -.47], [.2, .78, -.42], [.4, .775, -.32]], .026, 16, 7), '#1b1a24'); return o;
}
function couriers(w, paths) {
  const S = 5.5, car = carModel('bwpost'), jet = g => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new T.Vector3()); return Math.abs(Math.abs(c.x) - .33) < .1 && Math.abs(c.y - .52) < .2 && c.z > .55; }, parts = car.parts.flat(9).filter(g => g && !jet(g)), isCrank = g => g.attributes.rig.getX(0) === -5, solid = w.lam({ vertexColors: true }), n = paths.length, tint = C('#e8eeff');
  const take = (o, list) => { const g = join(list, list[0].attributes.coat ? ['position', 'normal', 'color', 'coat'] : undefined), { position: p, normal: q, color: c, coat } = g.attributes, b = o.p.length / 3; for (const v of p.array) o.p.push(v); for (const v of q.array) o.n.push(v); for (let i = 0; i < p.count; i++) o.c.push(...(coat?.getX(i) > 0 ? [tint.r, tint.g, tint.b] : [c.getX(i), c.getY(i), c.getZ(i)])); for (const i of g.index.array) o.i.push(b + i); return o; };
  const thigh = new Shape().add(lathe([[0, -.41], [.066, -.38], [.092, -.2], [.112, -.04], [0, .06]], 12), (x, y) => y < -.3 ? C('#dca37c') : blend('#1b1c24', '#34363f', y + .8)), shin = new Shape().add(lathe([[0, -.4], [.042, -.38], [.066, -.16], [.058, -.02], [0, .05]], 11), ['#c98c66', '#eab48c']).add(cyl(.052, .054, .1, 10), '#f4f4f0', { at: [0, -.4, 0] }).add(ball(.07, 10, 7), ['#b9ad98', '#efe6d4'], { at: [0, -.425, -.05], size: [.8, .62, 1.75] });
  const many = (geometry, count, m = solid, name = 'courier') => { const o = new T.InstancedMesh(geometry, m, count); o.name = name; o.frustumCulled = false; return w.own(o); };
  const body = many(take(rider(), parts.filter(g => !isCrank(g))).geometry(), n), crank = many(take(new Shape(), parts.filter(isCrank)).geometry(), n), wheels = many(take(new Shape(), [car.wheel]).geometry(), n * 2), thighs = many(thigh.geometry(), n * 2), shins = many(shin.geometry(), n * 2);
  // Сопла есть только у гоночного велосипеда, у настоящего их нет: jet их отсеял. Надпись на ящиках
  const words = picture(512, 160, c => { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#2350ee'; c.fillRect(0, 0, 512, 160); c.fillStyle = '#ffffff'; c.textBaseline = 'middle'; c.font = 'italic 900 112px Arial'; c.fillText('BW', 14, 86, 190); c.font = 'italic 500 108px Arial'; c.fillText('POST', 200, 86, 298); }), quads = { p: [], u: [], n: [], i: [] };
  for (const [x, y, z, long, turn] of [[.477, .975, .79, .52, PI / 2], [-.477, .975, .79, .52, -PI / 2], [0, .975, 1.108, .6, 0], [.407, .885, -.94, .4, PI / 2], [-.407, .885, -.94, .4, -PI / 2]]) { const b = quads.p.length / 3, c = Math.cos(turn), s = Math.sin(turn), a = long / 2, h = long * 160 / 512 / 2; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { quads.p.push(x + c * u * a, y + v * h, z - s * u * a); quads.u.push((u + 1) / 2, (v + 1) / 2); quads.n.push(s, 0, c); } quads.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(quads.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(quads.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(quads.u, 2)); g.setIndex(quads.i); const text = many(g, n, w.lam({ map: words }));
  // Тень: вытянутое пятно под колёсами
  const spotG = new T.CircleGeometry(1, 20).rotateX(-PI / 2), q = spotG.attributes.position, fade = []; for (let i = 0; i < q.count; i++) fade.push(0, 0, 0, i ? 0 : .5); spotG.setAttribute('color', new T.Float32BufferAttribute(fade, 4)); const dark = many(spotG, n, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); dark.renderOrder = 2;
  const E = new T.Euler(0, 0, 0, 'YXZ'), Q = new T.Quaternion(), V = new T.Vector3(), one = new T.Vector3(1, 1, 1), B = new T.Matrix4(), M = new T.Matrix4(), part = (o, i, x, y, z, turn, size = 1) => { M.compose(V.set(x, y, z), Q.setFromEuler(E.set(turn, 0, 0)), size === 1 ? one : new T.Vector3(size, size, size)); o.setMatrixAt(i, M.premultiply(B)); };
  const at = (path, s, out) => { const f = ((s / path.len % 1) + 1) % 1 * path.n, i = Math.floor(f) % path.n, j = (i + 1) % path.n, t = f - Math.floor(f); out.x = mix(path.x[i], path.x[j], t); out.y = mix(path.y[i], path.y[j], t); out.z = mix(path.z[i], path.z[j], t); return out; }, f = {}, b = {}, c = {}, e = {};
  const [pz, py, pr] = [PEDAL.z, PEDAL.y, PEDAL.r]; w.tick(t => {
    paths.forEach((path, i) => {
      const s = path.shift + t * path.speed * (w.calm ? .5 : 1); at(path, s + 4.1, f); at(path, s - 4.1, b); at(path, s + 11, c); at(path, s - 11, e); const a = Math.atan2(f.x - b.x, b.z - f.z), rise = Math.atan2(f.y - b.y, 8.2), bend = Math.atan2(Math.sin(Math.atan2(c.x - f.x, f.z - c.z) - Math.atan2(b.x - e.x, e.z - b.z)), Math.cos(Math.atan2(c.x - f.x, f.z - c.z) - Math.atan2(b.x - e.x, e.z - b.z)));
      B.compose(V.set((f.x + b.x) / 2, (f.y + b.y) / 2 + .1, (f.z + b.z) / 2), Q.setFromEuler(E.set(rise, -a, 0)), new T.Vector3(S, S, S)); part(dark, i, 0, .02, 0, 0, 1); dark.getMatrixAt(i, M); M.scale(V.set(.62, 1, 1.35)); dark.setMatrixAt(i, M);
      B.compose(V.set((f.x + b.x) / 2, (f.y + b.y) / 2 + .1, (f.z + b.z) / 2), Q.setFromEuler(E.set(rise, -a, -clamp(bend * .75, -.42, .42))), new T.Vector3(S, S, S)); body.setMatrixAt(i, B); text.setMatrixAt(i, B);
      const spin = -s / 5.2; part(crank, i, 0, py, pz, spin); crank.getMatrixAt(i, M); M.multiply(new T.Matrix4().makeTranslation(0, -py, -pz)); crank.setMatrixAt(i, M); car.axles.forEach(([x, z, r], k) => part(wheels, i * 2 + k, x, r, z, -s / (r * S), r));
      for (const k of [-1, 1]) { const j = i * 2 + (k > 0 ? 1 : 0), fy = py - k * pr * Math.cos(spin) + TIP, fz = pz - k * pr * Math.sin(spin) + .03, u = fy - HIP[1], v = fz - HIP[2], l = Math.min(BONE * 2 - .002, Math.hypot(u, v)), dir = Math.atan2(-v, -u), open = Math.acos(l / 2 / BONE); part(thighs, j, k * HIP[0], HIP[1], HIP[2], dir + open); part(shins, j, k * .155, HIP[1] - Math.cos(dir + open) * BONE, HIP[2] - Math.sin(dir + open) * BONE, dir - open); }
    }); for (const o of [body, crank, wheels, thighs, shins, text, dark]) o.instanceMatrix.needsUpdate = true;
  });
}

/* ---------- мячи скачут поперёк дороги ---------- */
let served = 0;
function bouncer() {
  const R = 1.4, o = new Shape(), basket = served++ % 2 === 0, g = new T.Group();
  if (basket) { o.add(ball(R, 26, 18), (x, y, z) => blend('#d9591a', '#ff9440', noise(x * 6 + 9, (y + z) * 6) * .5 + .35)); for (const t of [[0, 0, 0], [PI / 2, 0, 0], [0, PI / 2, 0]]) o.add(ring(R * 1.004, .05, 4, 34), '#2a1a16', { turn: t }); for (const k of [-1, 1]) o.add(ring(R * .74, .05, 4, 26), '#2a1a16', { at: [k * R * .69, 0, 0], turn: [0, PI / 2, 0] }); }
  else { o.add(ball(R, 30, 20), (x, y, z) => { const a = Math.atan2(x, z) + y * .5, k = Math.floor((a / TAU + 1) * 9) % 3; return C(['#ffffff', '#ffd23f', '#2f62ff'][k]); }); for (let i = 0; i < 3; i++) o.add(ring(R * 1.003, .03, 4, 30), '#c9cbd6', { turn: [0, i * PI / 3, .4] }); }
  const m = new T.Mesh(o.geometry(), new T.MeshLambertMaterial({ vertexColors: true })); m.rotation.order = 'ZYX'; g.add(m); return { group: g, pose(d, way, time) { const u = time * 1.35 % 1, up = 4 * u * (1 - u), low = 1 - smooth(up, 0, .16); m.position.y = R + up * 1.5 - low * .16; m.scale.set(1 + low * .1, 1 - low * .13, 1 + low * .1); m.rotation.z = -d / R; } };
}

// Бортик: неровная дернина, из неё торчит сухая трава
const hump = (a, b, k) => { const o = new Shape(), r = random(k * 13 + 1); for (let i = 0; i < 3; i++) o.add(new T.SphereGeometry(1, 6, 2, 0, TAU, 0, PI / 2), (x, y, z) => blend(blend('#8a6a42', a, smooth(y, -.1, .35)), b, clamp((noise(x * 3 + i + k, z * 3) - .4) * 2.2)), { at: [(r() - .5) * .12, .02, -.85 + i * .85], size: [.6, .62 + r() * .32, .66 + r() * .12], turn: [0, r() * 6, 0] });
  for (let i = 0; i < 8; i++) { const s = r() * TAU, c = Math.cos(s), q = Math.sin(s); blade(o, (r() - .5) * .6, .45, (r() - .5) * 2.3, norm(c * .3, 1, q * .3), norm(c * .6, 1, q * .6), .8 + r() * .7, .085, C(['#e2cc84', b, '#9aa04a'][i % 3]), .12); } return o; };
const theme = {
  quiet: .2,
  look: { shade: .34, rim: ['#ffe9b8', .26], haze: ['#ffe7b0', .55], wind: 1.1, glow: { cut: .93, power: .22 }, grade: { sat: 1.1, tone: [1.03, 1, .95], deep: .13, edge: .16 },
    // В зелени вблизи видны листья: пятна света и тени поверх комков кроны
    air: `c*=mix(.94,1.05,smoothstep(.3,.65,n2(at.xz*.017+3.)));float lf=smoothstep(1.04,1.25,c.g/max(c.r,.01))*smoothstep(.95,.7,c.b/max(c.g,.01))*smoothstep(210.,40.,length(cameraPosition-at));
      if(lf>.01){vec3 q=at*.62;float m=.55*n2(q.xy+q.z*.8)+.45*n2(q.zy*2.1+q.x*1.3+5.);c*=mix(1.,.5+1.05*smoothstep(.26,.72,m),lf);c+=vec3(.05,.06,.0)*smoothstep(.6,.8,m)*lf;}` },
  drift: [{ n: 110, box: 60, size: [.12, .24], colors: ['#c9b04a', '#a3b34a', '#e0c66a', '#8a6a3a'], speed: [.9, -.7, .5], sway: 1.6, shape: 'petal', power: .95 }, { n: 170, box: 48, size: [.04, .1], colors: ['#fff6dc', '#ffe9b4'], speed: [.6, .1, .3], sway: .9, shape: 'flake', power: .6 }],
  bowl: { low: DIRT, high: '#c9a06a', line: '#fff8ea', out: ['#8f7a45', '#8f7a45'], lip: '#b39a5a', lamp: YELLOW, leg: new Shape().add(slab(.2, 1, .2), EARTH),
    draw(c, { wide, half, tile, rnd }) { // вираж: накатанная земля, чем выше, тем темнее и рыхлее
      const g = c.createLinearGradient(-wide, 0, wide, 0); for (const [t, k] of [[0, '#a87c4c'], [.16, '#c29560'], [.34, DIRT], [.5, PALE], [.66, DIRT], [.84, '#c29560'], [1, '#a87c4c']]) g.addColorStop(t, k); c.fillStyle = g; c.fillRect(-wide, 0, wide * 2, tile);
      const blob = (x, y, r, k, f) => { c.fillStyle = f; for (const o of [-tile, 0, tile]) { c.beginPath(); c.ellipse(x, y + o, r, r * k, 0, 0, TAU); c.fill(); } };
      for (let i = 0; i < 260; i++) { const x = (rnd() * 2 - 1) * wide; blob(x, rnd() * tile, .06 + rnd() * .2, 3.4, rnd() < .5 ? 'rgba(255,238,204,.2)' : 'rgba(120,80,40,.1)'); } for (let i = 0; i < 160; i++) blob((rnd() * 2 - 1) * wide, rnd() * tile, .04 + rnd() * .09, 1, ['rgba(110,74,40,.5)', 'rgba(255,240,210,.7)'][i % 2]);
      for (const x of [-7.6, -5, -2.4, 2.4, 5, 7.6]) { c.fillStyle = 'rgba(140,96,54,.17)'; c.fillRect(x - .34, 0, .68, tile); }
      for (const k of [-1, 1]) { c.fillStyle = '#fff8ea'; c.globalAlpha = .75; c.fillRect(k * half - .12, 0, .24, tile); c.fillStyle = BLUE; c.globalAlpha = .62; for (const o of [0, tile / 2]) { c.beginPath(); for (const [x, y] of [[10.4, 1.2], [13.4, 3], [10.4, 4.8], [10.4, 3.7], [11.7, 3], [10.4, 2.3]]) c.lineTo(k * x, y + o); c.fill(); } c.globalAlpha = 1; } },
    gate: p => { const o = new Shape(); for (const k of [-1, 1]) o.add(cyl(.55, .45, 12.4, 8), ['#8a6a44', '#d9b67c'], { at: [k * p, -.5, 0] }).shape(crate(2.1), { at: [k * p, 11.6, 0], turn: [0, k * .3, 0] }); for (let i = 0; i <= 16; i++) { const t = i / 16 * 2 - 1, y = 11.2 - 1.5 * (1 - t * t); if (i < 16) { const q = (i + 1) / 16 * 2 - 1; rod(o, [t * p, y, 0], [q * p, 11.2 - 1.5 * (1 - q * q), 0], .1, '#f4f6ff'); } if (i && i < 16) o.add(cut([[-.8, 0], [.8, 0], [0, -1.9]], .08), [BLUE, '#ffffff', YELLOW][i % 3], { at: [t * p, y, 0] }); } return o; } },
  // Срезки: узкая тропинка с травой посередине, как те, что вьются между буграми
  cut: { low: '#c79f6b', high: '#d5b07c', side: '#99904a', edge: '#ff8a1f', light: '#ffffff', sign: { back: BLUE, ink: '#ffffff', rim: '#ffffff' },
    draw(c, { edge, half, tile, rnd }) {
      const blob = (x, y, r, k, f) => { c.fillStyle = f; for (const o of [-tile, 0, tile]) { c.beginPath(); c.ellipse(x, y + o, r, r * k, 0, 0, TAU); c.fill(); } }; c.fillStyle = '#a3964f'; c.fillRect(-edge, 0, edge * 2, tile);
      c.fillStyle = '#d2ad79'; c.beginPath(); for (let i = 0; i <= 60; i++) { const y = i / 60 * tile, q = y / tile * TAU; c.lineTo(half + .15 * Math.sin(q * 5) + .1 * Math.sin(q * 11), y); } for (let i = 60; i >= 0; i--) { const y = i / 60 * tile, q = y / tile * TAU; c.lineTo(-half - .15 * Math.sin(q * 6 + 1) - .1 * Math.sin(q * 9), y); } c.fill();
      for (const x of [-2.1, 2.1]) { const g = c.createLinearGradient(x - 1.5, 0, x + 1.5, 0); g.addColorStop(0, 'rgba(243,222,182,0)'); g.addColorStop(.5, 'rgba(243,222,182,.85)'); g.addColorStop(1, 'rgba(243,222,182,0)'); c.fillStyle = g; c.fillRect(x - 1.5, 0, 3, tile); }
      for (let i = 0; i < 150; i++) blob((rnd() - .5) * 1.1, rnd() * tile, .05 + rnd() * .1, 3, ['rgba(140,142,66,.75)', 'rgba(196,172,96,.8)', 'rgba(112,128,52,.7)'][i % 3]); for (let i = 0; i < 90; i++) blob((rnd() * 2 - 1) * half, rnd() * tile, .04 + rnd() * .1, 1, ['rgba(120,82,46,.5)', 'rgba(255,240,210,.7)'][i % 2]);
      for (const k of [-1, 1]) for (let i = 0; i < 70; i++) blob(k * mix(half - .2, edge, rnd()), rnd() * tile, .05 + rnd() * .09, 3.2, ['rgba(126,134,58,.8)', 'rgba(206,184,108,.8)'][i % 2]);
      c.globalAlpha = .7; c.fillStyle = '#ff8a1f'; c.beginPath(); for (const [x, y] of [[-1.5, 4], [0, 5.6], [1.5, 4], [1.5, 5.1], [0, 6.7], [-1.5, 5.1]]) c.lineTo(x, y); c.fill(); c.globalAlpha = 1; },
    get curb() { return { step: 2.1, wide: .8, pieces: [1, 2, 3, 4].map(k => new Shape().shape(stone(k, '#6b645c', '#b9b0a2'), { size: [.52, .95, 1.12], turn: [0, 0, 0] })) }; },
    get nose() { return new Shape().shape(crate(2), { at: [0, 0, 0] }).shape(crate(1.7), { at: [.1, 1.22, 0], turn: [0, .5, 0] }); },
    gate: p => { const o = new Shape(); for (const k of [-1, 1]) o.add(cyl(.7, .5, 11.4, 8), (x, y, z) => blend(...BARK, noise(y * .8 + k, Math.atan2(x, z) * 2)), { at: [k * p, -.4, 0] }).add(ball(.75, 8, 6), '#8a6a44', { at: [k * p, 11, 0], size: [1, .5, 1] }); return o.add(cube(p * 2, 3.4, .4), '#12309c', { at: [0, 8.3, 0] }).add(cyl(.34, .3, p * 2 + 3, 7).translate(0, -p - 1.5, 0), BARK, { at: [0, 10.4, 0], turn: [0, 0, PI / 2] }); } },
  gorge: { deep: 16, wall: ['#97703f', '#dcb988'], floor: null }, // лог, по дну идёт тропинка
  ring: { a: YELLOW, b: '#3a66ff', trail: '#fff2a8' }, landing: { low: '#c9a878', high: '#fff3cf' },
  sky: { top: '#2563bd', mid: '#5f9fe0', low: '#c3dcee', sun: [.66, .7, .3], glow: '#fff4d0' },
  fog: ['#c8dcea', 210, 700], light: { hemi: ['#dbe9ff', '#c2a86a', 1.75], sun: ['#fff0cc', 3.3, [.6, .74, .3]] }, shade: '#2a2a10',
  ground: { x0: X0, x1: X1, z0: Z0, z1: Z1, cell: 4, tile: 10, base, reach: 17, paint, map: () => turf() },
  road: { ink: '#2f59e0', dark: '#fff8ea', soft: .3, rhythm: false, draw: trail,
    skin: `float k=n2(way*vec2(.55,.12)),g=n2(way*vec2(5.,3.)),far=smoothstep(60.,14.,length(cameraPosition-at));c=mix(c,c*vec3(.90,.84,.76),smoothstep(.45,.8,k)*.5);c*=1.+(g-.5)*.16*far;
      float crack=abs(n2(way*vec2(.8,.5)+11.)-.5);c*=1.-.2*smoothstep(.022,.0,crack)*smoothstep(.45,.7,n2(way*.13))*far;
      float al=smoothstep(905.,935.,way.y)*smoothstep(1062.,1034.,way.y);if(al>0.){vec2 q=way*vec2(.42,.34)+.12*vec2(sin(time*.9+way.y*.2),cos(time*.7+way.x*.3));float m=.6*n2(q)+.4*n2(q*2.3+4.),z=smoothstep(.55,.66,m)*al;c=mix(c,diffuseColor.rgb*vec3(1.06,1.,.86)*1.02,z*.8);}` },
  curb: { step: 2.5, wide: .74, get pieces() { const p = [hump('#a89a4c', '#d2bd72', 1), hump('#b7a255', '#e0cc86', 2), hump('#94944a', '#c0b567', 3), hump('#b7a255', '#d8c47a', 4), hump('#a89a4c', '#e6d594', 5)]; p.push(new Shape().shape(stone(3, '#7a736a', '#c4bbac'), { size: [.5, 1.1, 1.3] })); return p; } },
  marks: { step: 9, shape: new Shape().add(slab(.24, 2.5, .24), ['#a5814f', '#e2c08a'], { at: [0, -.4, 0] }).add(cut([[0, 0], [1.05, .34], [0, .68]], .07), BLUE, { at: [.1, 1.36, 0] }).add(cube(.28, .22, .28), '#ffffff', { at: [0, 1.16, 0] }) },
  spring: { base: '#2b2b35', cap: '#2f62ff', ink: YELLOW, round: false }, pad: { low: BLUE, high: YELLOW, rim: '#ffffff' }, ramp: { low: '#cda16a', high: '#f6e6c2' },
  sign: { post: '#8a6a44', rim: '#ffffff', back: BLUE, ink: YELLOW },
  arch: { back: BLUE, edge: '#0d2a94', ink: '#ffffff', check: ['#ffffff', '#0d2a94'],
    post: k => { const o = new Shape(); for (let i = 0; i < 5; i++) o.shape(crate(i > 3 ? 2.9 : 3.5), { at: [Math.sin(i * 2.3) * .16, -.3 + i * 2.14, Math.cos(i * 1.7) * .16], turn: [0, (i % 3 - 1) * .13 * k, 0] }); return o.add(cyl(.4, .34, 4.4, 8), ['#a5814f', '#e2c08a'], { at: [0, 10, 0] }).add(ball(.62, 10, 7), YELLOW, { at: [0, 14.6, 0] }); },
    beam: p => new Shape().add(cyl(.42, .42, p * 2, 8).translate(0, -p, 0), ['#8a6a44', '#d9b67c'], { at: [0, 13.95, 0], turn: [0, 0, PI / 2] }).add(cyl(.34, .34, p * 2, 8).translate(0, -p, 0), ['#8a6a44', '#d9b67c'], { at: [0, 9.9, 0], turn: [0, 0, PI / 2] }).add(cube(p * 1.72, 3.6, .5), '#12309c', { at: [0, 11.9, 0] }) },
  mover: () => bouncer(), build,
};
export default theme;

/* ---------- земля и дорога ---------- */
const STRAW = C('#cfba76'), GOLD = C('#b89d58'), OLIVE = C('#98a04e'), GREEN = C('#74a03e'), BARE = C('#cdab79'), SHADY = C('#6f7a3c'), TAR = C('#8d8f94'), BEACH = C('#e3bfa2'), soil = new T.Color();
function paint(x, z, d, h, k) {
  const n = noise(x * .03 + 5, z * .03), m = noise(x * .11 + 9, z * .11), q = noise(x * .23 + 40, z * .23); soil.copy(STRAW).lerp(GOLD, smooth(m, .35, .8) * .7).lerp(OLIVE, smooth(n, .36, .66) * .8).lerp(GREEN, smooth(noise(x * .055 + 60, z * .055), .48, .74) * .85);
  soil.lerp(BARE, Math.max(smooth(q, .72, .86) * .75, smooth(k, .9, .72) * .45)); soil.lerp(SHADY, .55 * smooth(Math.hypot(x - 262, z - 160), 62, 26)); // под липами темнее
  soil.lerp(TAR, parked(x, z, 5)); return soil.lerp(BEACH, sandy(x, z, 3.4));
}
const turf = () => picture(512, 512, (c, W, H) => {
  c.fillStyle = '#e4e0d4'; c.fillRect(0, 0, W, H); let a = 7; const r = () => (a = a * 16807 % 2147483647) / 2147483647, wrap = (x, y, f) => { for (const u of [-W, 0, W]) for (const v of [-H, 0, H]) if (x + u > -40 && x + u < W + 40 && y + v > -40 && y + v < H + 40) f(x + u, y + v); };
  for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H, l = 20 + r() * 40, k = r(); wrap(x, y, (u, v) => { const g = c.createRadialGradient(u, v, 0, u, v, l); g.addColorStop(0, k > .5 ? 'rgba(150,140,100,.28)' : 'rgba(255,250,230,.4)'); g.addColorStop(1, 'rgba(200,190,160,0)'); c.fillStyle = g; c.fillRect(u - l, v - l, l * 2, l * 2); }); }
  for (let i = 0; i < 2300; i++) { const x = r() * W, y = r() * H, l = 8 + r() * 20, k = r(), t = (r() - .5) * 26; c.strokeStyle = k > .5 ? `rgba(255,250,225,${.3 + r() * .5})` : k > .18 ? `rgba(118,104,60,${.16 + r() * .3})` : `rgba(92,122,52,${.2 + r() * .3})`; c.lineWidth = 1.4 + r() * 1.8; wrap(x, y, (u, v) => { c.beginPath(); c.moveTo(u, v); c.quadraticCurveTo(u + t * .3, v - l * .5, u + t, v - l); c.stroke(); }); }
  for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H; wrap(x, y, (u, v) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(u, v, 2.6 + r() * 1.6, 0, TAU); c.fill(); }); }
}, true);
function trail(c, { edge, half, tile, rnd }) { // светлая накатанная земля, края неровные, трава наползает
  const blob = (x, y, r, k, f) => { c.fillStyle = f; for (const o of [-tile, 0, tile]) { c.beginPath(); c.ellipse(x, y + o, r, r * k, 0, 0, TAU); c.fill(); } };
  const shape = (w, a) => { c.beginPath(); for (let i = 0; i <= 90; i++) { const y = i / 90 * tile, q = y / tile * TAU; c.lineTo(w + a * (.5 * Math.sin(q * 5) + .35 * Math.sin(q * 11 + 1) + .2 * Math.sin(q * 23)), y); } for (let i = 90; i >= 0; i--) { const y = i / 90 * tile, q = y / tile * TAU; c.lineTo(-w - a * (.5 * Math.sin(q * 4 + 2) + .35 * Math.sin(q * 13) + .2 * Math.sin(q * 21 + 1)), y); } c.closePath(); };
  c.fillStyle = '#a79a50'; c.fillRect(-edge, 0, edge * 2, tile); for (let i = 0; i < 700; i++) { const k = rnd() < .5 ? -1 : 1; blob(k * mix(half, edge, rnd()), rnd() * tile, .06 + rnd() * .12, 3.4, ['rgba(214,192,116,.7)', 'rgba(132,134,58,.6)', 'rgba(108,128,48,.55)', 'rgba(236,220,160,.5)'][i % 4]); }
  for (let i = 0; i < 26; i++) blob((rnd() < .5 ? -1 : 1) * mix(half + .8, edge - .6, rnd()), rnd() * tile, .1, 1, '#ffffff');
  shape(half + .75, .75); c.fillStyle = '#b48a58'; c.fill(); shape(half + .1, .45); c.save(); c.fillStyle = DIRT; c.fill(); c.clip();
  for (const [x, w, k] of [[0, 5.2, .62], [-5.4, 2.6, .38], [5.4, 2.6, .38]]) { const g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, 'rgba(244,226,190,0)'); g.addColorStop(.5, `rgba(244,226,190,${k})`); g.addColorStop(1, 'rgba(244,226,190,0)'); c.fillStyle = g; c.fillRect(x - w, 0, w * 2, tile); }
  for (let i = 0; i < 240; i++) blob((rnd() * 2 - 1) * half, rnd() * tile, .15 + rnd() * .7, 2.6, rnd() < .5 ? 'rgba(255,240,208,.17)' : 'rgba(150,108,66,.12)');
  for (let i = 0; i < 4; i++) { const g = c.createLinearGradient(0, i * tile / 4, 0, (i + 1) * tile / 4); g.addColorStop(0, 'rgba(150,104,60,0)'); g.addColorStop(.42, 'rgba(150,104,60,.13)'); g.addColorStop(.5, 'rgba(255,244,216,.16)'); g.addColorStop(1, 'rgba(255,244,216,0)'); c.fillStyle = g; c.fillRect(-half, i * tile / 4, half * 2, tile / 4); } // накатанная рябь: по ней видна скорость
  for (const x of [-3.5, -2.6, 2.7, 3.6]) { c.strokeStyle = 'rgba(150,106,62,.26)'; c.lineWidth = .34; c.beginPath(); for (let i = 0; i <= 60; i++) { const y = i / 60 * tile; c.lineTo(x + .3 * Math.sin(y / tile * TAU * 2 + x), y); } c.stroke(); }
  for (let i = 0; i < 420; i++) { const x = (rnd() * 2 - 1) * half, y = rnd() * tile, r = .035 + rnd() ** 3 * .15; blob(x + .03, y - .04, r, 1, 'rgba(110,72,40,.42)'); blob(x, y, r, 1, ['#f6e4c0', '#c8a478', '#b8a794', '#ecd2a4'][i % 4]); }
  for (let i = 0; i < 170; i++) { const k = rnd() < .5 ? -1 : 1; blob(k * (half + .2 - rnd() ** 2 * 1.5), rnd() * tile, .05 + rnd() * .08, 3.6, ['rgba(150,142,70,.8)', 'rgba(204,184,108,.85)'][i % 2]); } c.restore();
}

/* ---------- округа ---------- */
function build(w) {
  const { track, land, ground, rnd } = w, { edge, length: L } = track, h = ground.height, r = random(404), OFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }; served = 0;
  const claim = (x, z, q) => w.taken.push({ x, z, r: q }), turfM = w.lam({ map: turf(), vertexColors: true }), course = Array.from({ length: 160 }, (_, i) => { const p = track.at(i / 160 * L); return [p.x, p.z]; });
  const infield = (x, z) => { let k = false; for (let i = 0, j = course.length - 1; i < course.length; j = i++) { const [a, b] = course[i], [c, d] = course[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) k = !k; } return k; };

  /* тропинки между буграми: лежат на земле */
  const way = (points, closed = true) => { const line = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), closed), len = line.getLength(), n = Math.round(len / 1.4), at = line.getSpacedPoints(n); return { n, len, x: at.map(p => p.x), z: at.map(p => p.z), y: at.map(p => h(p.x, p.z)), closed }; };
  const dust = picture(128, 512, (c, W, H) => { c.clearRect(0, 0, W, H); const q = random(3); for (let y = 0; y < H; y += 2) { const k = y / H * TAU, a = 13 + 4 * Math.sin(k * 5) + 3 * Math.sin(k * 11 + 1), b = 13 + 4 * Math.sin(k * 4 + 2) + 3 * Math.sin(k * 13); const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(190,150,100,0)'); g.addColorStop(a / W, 'rgba(198,160,110,0)'); g.addColorStop((a + 9) / W, 'rgba(212,178,130,.95)'); g.addColorStop(.5, '#efdab2'); g.addColorStop(1 - (b + 9) / W, 'rgba(212,178,130,.95)'); g.addColorStop(1 - b / W, 'rgba(198,160,110,0)'); g.addColorStop(1, 'rgba(190,150,100,0)'); c.fillStyle = g; c.fillRect(0, y, W, 2); } for (let i = 0; i < 260; i++) { c.fillStyle = q() < .5 ? 'rgba(130,90,52,.35)' : 'rgba(255,246,220,.6)'; c.beginPath(); c.arc(26 + q() * 76, q() * H, .8 + q() * 1.6, 0, TAU); c.fill(); } }, true), strips = { p: [], n: [], u: [], i: [] };
  const lay = (path, wide = 3, deep = false) => { let whole = false; const m = path.closed ? path.n : path.n - 1; for (let i = 0; i <= m; i++) { const a = i % path.n, b = (a + 1) % path.n, q = (a - 1 + path.n) % path.n, x = path.x[a], z = path.z[a], u = path.x[b] - path.x[q], v = path.z[b] - path.z[q], l = Math.hypot(u, v) || 1, base = strips.p.length / 3; if (!deep && w.near(x, z) < edge + 1.8) { whole = false; continue; }
      for (let j = 0; j < 7; j++) { const d = (j / 3 - 1) * wide, X = x - v / l * d, Z = z + u / l * d, e = 1.5; strips.p.push(X, h(X, Z) + .12, Z); const nx = h(X - e, Z) - h(X + e, Z), nz = h(X, Z - e) - h(X, Z + e), k = 1 / Math.hypot(nx, 2 * e, nz); strips.n.push(nx * k, 2 * e * k, nz * k); strips.u.push(j / 6, i * 1.4 / 13); }
      if (whole) for (let j = 1; j < 7; j++) { const o = base + j, t = o - 7; strips.i.push(t - 1, t, o - 1, t, o, o - 1); } whole = true; if (!deep && i % 3 === 0) claim(x, z, wide + .2); } return path; };
  const loop = lay(way([[24, -84], [32, -100], [46, -100], [58, -82], [60, -40], [57, 0], [60, 40], [56, 78], [44, 98], [29, 94], [22, 60], [24, 20], [22, -20], [24, -54]]), 3.4), gully = lay(way([[258, -44], [265, -56], [273, -46], [277, -8], [275, 40], [268, 54], [260, 48], [258, 4]]), 3.2, true);
  lay(way([[-24, 104], [-34, 74], [-29, 30], [-36, -12], [-30, -60], [-37, -108], [-20, -152], [20, -186], [70, -196], [120, -176], [138, -136], [124, -104]], false), 3); lay(way([[104, -104], [118, -92], [128, -70], [146, -58], [156, -30], [150, -8]], false), 2.8); lay(way([[110, -4], [104, -34], [116, -60], [108, -84]], false), 2.6);
  lay(way([[300, 118], [292, 70], [304, 20], [294, -36], [302, -84], [282, -128], [236, -138], [196, -134], [150, -120]], false), 3); lay(way([[198, 104], [214, 84], [234, 92], [240, 70]], false), 2.6);
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(strips.p, 3)); sg.setAttribute('normal', new T.Float32BufferAttribute(strips.n, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(strips.u, 2)); sg.setIndex(strips.i); w.own(new T.Mesh(sg, w.lam({ map: dust, transparent: true, depthWrite: false, ...OFF }))).name = 'trails';
  couriers(w, [{ ...loop, speed: 17, shift: 40 }, { ...loop, speed: 17, shift: 40 + loop.len / 2 }, { ...gully, speed: 13, shift: 0 }]);

  banks(); grove(); wall(); yard(); rocks(); court(); beach(); small(); air();

  /* земляной вал с травой снаружи виража */
  function banks() {
    const real = Object.getPrototypeOf(track), o = new Shape(), rim = [new Shape(), new Shape()].map((_, i) => tuft(i ? ['#c9b36a', '#a39a4c'] : ['#e0cc86', '#8f9446'], { n: 10, high: 1.6, spread: .8, sway: 0 })), flag = theme.marks.shape, P = [[.1, .1], [1.4, .42], [3.4, .2], [7, 0], [11.5, 0], [16, 0]], fall = [0, 0, .12, .45, .82, 1], geo = { p: [], c: [], u: [], i: [] };
    for (const q of track.tubes.filter(t => t.fold < 1)) for (const k of [-1, 1]) {
      const list = steps(q.s - 2, q.s + q.len + 2, 3); list.forEach((s, row) => {
        const s0 = clamp(s, q.s, q.s + q.len), lip = real.place(s0, k * track.lim(s0), .1), a = lip.a, X = Math.cos(a) * k, Z = Math.sin(a) * k, start = geo.p.length / 3, tall = lip.y - track.at(s0).y;
        P.forEach(([t, up], j) => { const x = lip.x + X * t, z = lip.z + Z * t, g = h(x, z), y = mix(lip.y + up * smooth(tall, 0, 3), g - (j === 5 ? .5 : 0), fall[j]); geo.p.push(x, y, z); const c = paint(x, z, 30, y, 1).clone().lerp(BARE, j < 1 ? .8 : j === 1 ? .3 : j === 3 ? .12 : 0); geo.c.push(c.r, c.g, c.b); geo.u.push((x * Math.cos(a) + z * Math.sin(a)) / 10, s / 10 + y * .04); });
        if (row) for (let j = 1; j < P.length; j++) { const b = start + j, c = b - P.length; if (k > 0) geo.i.push(c - 1, c, b - 1, c, b, b - 1); else geo.i.push(c - 1, b - 1, c, c, b - 1, b); }
        if (tall > 1) for (let n = 0; n < 3; n++) { const t = 1.1 + r() * 4, x = lip.x + X * t, z = lip.z + Z * t; o.shape(rim[n % 2], { at: [x, mix(lip.y + .3, h(x, z), smooth(t, 1.4, 11) * .9), z], turn: [0, r() * TAU, 0], size: .8 + r() * .7 }); } if (tall > 4 && row % 3 === 0) o.shape(flag, { at: [lip.x + X * .9, lip.y + .5, lip.z + Z * .9], turn: [0, -a, 0], size: 1.1 });
        if (row % 2 === 0) { claim(lip.x + X * 5, lip.z + Z * 5, 5.5); claim(lip.x + X * 12, lip.z + Z * 12, 3); }
      });
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(geo.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(geo.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(geo.u, 2)); g.setIndex(geo.i); g.computeVertexNormals(); w.own(new T.Mesh(g, turfM)).name = 'verge'; w.own(new T.Mesh(o.geometry(), w.solid)).name = 'thing';
  }

  /* липы у дороги, ветки висят над полотном, проезжаешь прямо под ними */
  function grove() {
    const limes = [linden(1), linden(2, 1.1), linden(3)], strands = [1, 2, 3, 4, 5, 6].map(i => hang(i, 9 + i * 1.3));
    const lime = (x, z, k, size = 1, turn = 0) => { const y = h(x, z); if (w.near(x, z) < edge + 4.5) return false; land.put(limes[k % 3], { x, y: y - .4, z, turn, size }); claim(x, z, 5); w.spot({ x, z, r: 15 * size, power: .3 });
      for (let i = 0; i < (w.near(x, z) < edge + 34 ? 20 : 6); i++) { const a = i * 2.4 + turn, d = (10 + (i % 4) * 3.6) * size, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, s = i % 6, len = 9 + (s + 1) * 1.3, over = w.near(X, Z) < edge + 1.5, low = over ? 7.4 + (i % 3) * 1.6 : 4 + (i % 3) * 2.4, top = h(X, Z) + low + len * .92; land.put(strands[s], { x: X, y: Math.min(top, y + 27 * size), z: Z, turn: [PI, a, 0], size: .92 }); } return true; };
    // Аллея по главной дороге, пока внизу идёт вторая срезка
    const lean = [arbor(1), arbor(2), arbor(3)]; [.712, .729, .746, .763, .78, .797].forEach((f, i) => {
      const p = track.place(f * L, -(edge + 6.5)), turn = -p.a, y = h(p.x, p.z), at = (x, z) => [p.x + Math.cos(turn) * x + Math.sin(turn) * z, p.z - Math.sin(turn) * x + Math.cos(turn) * z]; if (w.near(p.x, p.z) < edge + 4) return; land.put(lean[i % 3], { x: p.x, y: y - .3, z: p.z, turn }); claim(p.x, p.z, 5);
      for (let j = 0; j < 26; j++) { const [X, Z] = at(-8 + j * 1.75, ((j * 7) % 13 - 6) * 1.7), s = j % 6, long = 9 + (s + 1) * 1.3, over = w.near(X, Z) < edge + 1, low = over ? 7.2 + (j * 5 % 4) * 1.5 : 3.5 + (j % 3) * 2, road = over ? track.at(f * L).y : h(X, Z); land.put(strands[s], { x: X, y: road + low + long * .92, z: Z, turn: [PI, j * 1.7, 0], size: .92 }); }
    });
    for (const [x, z, s] of [[124, -58, 1.05], [146, -84, 1], [112, -96, .95], [40, -22, .72], [208, -64, .9], [-64, -34, .85], [-58, 78, .9], [104, -196, 1], [208, 82, .72]]) lime(x, z, Math.abs(x) | 0, s, x);
  }

  /* зелёная стена вокруг и тополя на востоке, за ними холмы */
  function wall() {
    const green = [thicket(1), thicket(2, '#25502a', '#7a9a3c'), thicket(3, '#1b3f26', '#4f7d3a')], back = [thicket(4, '#1f4522', '#5f8a35', true), thicket(5, '#25502a', '#7a9a3c', true), thicket(6, '#1b3f26', '#4f7d3a', true)], tall = [cherry(1), cherry(2), maple(1), maple(2)], poplars = [poplar(1), poplar(2)];
    for (let z = Z0 + 12; z < Z1 - 8; z += 25) for (let x = X0 + 12; x < X1 - 8; x += 25) {
      const X = x + (r() - .5) * 15, Z = z + (r() - .5) * 15, d = w.near(X, Z) - edge, meadow = X > 276 && Z < 128, car = X > PARK.x0 - 16 && X < PARK.x1 + 14 && Z > 160 && Z < PARK.z1 + 13; if (infield(X, Z) || d < 38 || car || meadow && (X < 356 || r() < .45)) continue; if (d > 66 && r() < .42 || d > 118) continue; if (w.taken.some(o => Math.hypot(o.x - X, o.z - Z) < o.r + 6)) continue;
      const kind = r(), s = d < 50 && kind > .6 ? tall[r() * 4 | 0] : (d > 66 ? back : green)[r() * 3 | 0]; land.put(s, { x: X, y: h(X, Z) - 1, z: Z, turn: r() * TAU, size: d < 58 ? .58 + r() * .3 : .84 + r() * .34 }); claim(X, Z, 8); if (d < 60) w.spot({ x: X, z: Z, r: 18, power: .5 });
    }
    for (const [x, z, s] of [[352, -128, 1.05], [360, -108, 1.15], [349, -88, 1], [364, -20, 1.1], [356, 2, .95], [352, 92, 1.1], [366, 108, 1], [170, -214, 1.1], [184, -222, 1], [150, 236, 1.15], [166, 244, 1]]) { land.put(poplars[(x + z) & 1 ? 1 : 0], { x, y: h(x, z) - 1, z, turn: x, size: s }); claim(x, z, 8); w.spot({ x, z, r: 12, power: .5 }); }
    for (const [x, z, k, s] of [[132, -108, 2, .9], [160, -66, 3, .85], [108, -24, 0, .62], [238, -52, 1, .62], [44, 52, 1, .6], [300, -112, 3, .9], [326, 84, 2, .95], [322, -8, 0, .8]]) if (w.near(x, z) > edge + 6 * s) { land.put(tall[k], { x, y: h(x, z) - .6, z, turn: x * z, size: s }); claim(x, z, 6 * s); w.spot({ x, z, r: 14 * s, power: .5 }); }
    const o = new Shape(), N = 96; for (const [R, high, a, b, seed] of [[352, 34, '#4f7446', '#7c9a5c', 3], [440, 62, '#5f8570', '#86a68a', 17]]) { const g = new T.PlaneGeometry(1, 1, N, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getX(i) + .5) * TAU, v = p.getY(i) + .5, k = noise(Math.cos(t) * 3 + seed, Math.sin(t) * 3 + seed) * .8 + noise(Math.cos(t) * 11 + seed, Math.sin(t) * 11) * .3; p.setXYZ(i, Math.cos(t) * (R + v * 40), -8 + v * high * (.35 + k), Math.sin(t) * (R + v * 40)); } g.computeVertexNormals(); o.add(g, (x, y, z, t) => blend(a, b, clamp(t + (noise(x * .06, z * .06 + y * .1) - .5) * .8))); }
    const far = w.own(new T.Mesh(o.geometry(), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))); far.position.set(CX, 0, CZ); far.name = 'hills';
  }

  /* стоянка, синий контейнер, машины */
  function yard() {
    const y = PARK.y + .2, put = (s, x, z, turn = 0, q = 12) => { land.put(s, { x, y: h(x, z) - .05, z, turn }); claim(x, z, q); w.spot({ x, z, r: q, long: q * .7, turn, power: .7 }); };
    put(container(), 34, 197, .05, 15); put(auto('#f2f4f7'), 78, 190, PI / 2 + .04); put(auto('#8f9aa8'), 95, 191, PI / 2 - .03); put(auto('#b3262c'), 112, 190, -PI / 2); put(auto('#f6f7f9', { van: true }), 132, 192, PI / 2); put(auto('#2b3a55'), 61, 190, PI / 2);
    const line = new Shape(); for (let i = 0; i < 7; i++) line.add(cube(.4, .05, 26), '#f1efe8', { at: [53 + i * 17, y, 190] }); land.put(line, {}); const post = new Shape().add(cyl(.55, .5, 4, 9), ['#7c5c3a', '#c39b63'], { at: [0, -.6, 0] }).add(cyl(.56, .56, .4, 9), '#ffffff', { at: [0, 2.4, 0] }); for (let x = 12; x < 156; x += 8) w.set(post, x, 171, { r: .8, shade: 1.6 });
  }

  /* гряда камней, пни, плита на бугре */
  function rocks() {
    const big = [1, 2, 3, 4, 5].map(i => stone(i, i % 2 ? '#55504c' : '#6a625a', i % 2 ? '#8f877c' : '#b3a898')), put = (x, z, s, q = 1) => { if (w.near(x, z) < edge + 1.4 + s) return; land.put(big[r() * 5 | 0], { x, y: h(x, z) - s * .22, z, turn: r() * TAU, size: [s * (1 + r() * .4), s * q, s] }); claim(x, z, s); w.spot({ x, z, r: s * 1.5 }); };
    for (let i = 0; i < 46; i++) { const t = i / 45, x = mix(101, 163, t), z = -14 + 8 * Math.sin(t * PI) - r() * 10 - (t > .8 ? (t - .8) * 60 : 0); put(x + r() * 3, z, 1.4 + r() ** 2 * 3.6, .75 + r() * .4); } // гряда над первой срезкой
    for (const [x, z, s] of [[30, 6, 2.6], [51, -38, 2.2], [49, 24, 1.8], [-24, -80, 2.8], [-26, 18, 2.2], [198, -24, 3], [240, 104, 2.4], [206, 116, 2.8], [284, -100, 3.4], [290, 100, 2.6], [96, -120, 2.6], [170, -128, 3]]) put(x, z, s, .8);
    const cap = plate(); for (const [x, z, a, tilt] of [[42, 34, .3, .1], [38, -62, -.5, -.08], [130, -40, .8, .12]]) { land.put(cap, { x, y: h(x, z) + .15, z, turn: [tilt, a, -tilt * .6] }); claim(x, z, 7); }
    const old = [stump(1), stump(4)], trunk = log(13); for (const [x, z, a] of [[118, -76, .4], [-30, 44, 1.3], [232, 122, -.4], [52, 60, 2.2], [286, 60, 1.1]]) w.set(trunk, x, z, { r: 6.5, turn: a, shade: 8, sink: .3 }); for (const [x, z] of [[112, -72], [104, -60], [-28, 52], [222, 122], [30, -34], [54, 6], [242, -30], [288, 128], [240, 118], [210, -48]]) w.set(old[x & 1], x, z, { r: 2, turn: x, size: 1.2 + (z & 1) * .5, shade: 3 });
  }

  /* кольцо прямо по курсу после прыжка */
  function court() { const { x, z } = COURT, y = h(x, z); land.put(new Shape().add(slab(23, 1.6, 17), ['#7f7a74', '#b4938a']).add(cube(22, .04, .24), '#ffffff', { at: [0, 1.62, -7.6] }).add(cube(.24, .04, 15.4), '#ffffff', { at: [-11, 1.62, 0] }).add(cube(.24, .04, 15.4), '#ffffff', { at: [11, 1.62, 0] }), { x, y: y - 1.2, z, turn: PI + .06 }); land.put(hoop(), { x: x + .3, y: y + .4, z: z + 3, turn: PI + .06 }); claim(x, z, 12); }

  /* волейбол на песке, лавка с урной, молодое деревце */
  function beach() {
    const { x, z, w: W, l: D } = SAND, beam = new Shape().add(block(1, 1.2, 8.4, .2), ['#8a6844', '#cfa873']), pole = new Shape().add(cyl(.5, .42, 14.6, 10), ['#e2a90f', '#ffd940'], { at: [0, -.6, 0] }).add(ball(.62, 9, 6), '#ffe778', { at: [0, 14.1, 0] }).add(cyl(.8, .8, 2.6, 10), '#2f62ff', { at: [0, 0, 0] });
    for (const k of [-1, 1]) { for (let i = 0; i < 7; i++) { const Z = z - D + (i + .5) * D * 2 / 7, X = x + k * (W + 1.6); land.put(beam, { x: X, y: h(X, Z) - .3, z: Z }); } for (let i = 0; i < 4; i++) { const X = x - W + (i + .5) * W / 2, Z = z + k * (D + 1.4); land.put(beam, { x: X, y: h(X, Z) - .3, z: Z, turn: PI / 2, size: [1, 1, .86] }); } const X = x + k * (W - 1.4); land.put(pole, { x: X, y: h(X, z), z }); w.spot({ x: X, z, r: 1.6 }); }
    claim(x, z, 14); claim(x, z - 18, 14); claim(x, z + 18, 14); const mesh = picture(512, 128, (c, A, B) => { c.clearRect(0, 0, A, B); c.strokeStyle = 'rgba(30,34,48,.85)'; c.lineWidth = 2.4; for (let i = 0; i <= 32; i++) { c.beginPath(); c.moveTo(i * A / 32, 0); c.lineTo(i * A / 32, B); c.stroke(); } for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(0, i * B / 8); c.lineTo(A, i * B / 8); c.stroke(); } c.fillStyle = '#ffffff'; c.fillRect(0, 0, A, 15); c.fillStyle = YELLOW; c.fillRect(0, B - 9, A, 9); });
    const g = new T.PlaneGeometry(W * 2 - 3.4, 5.6, 14, 2), p = g.attributes.position, home = p.array.slice(), net = w.own(new T.Mesh(g, new T.MeshBasicMaterial({ map: mesh, transparent: true, alphaTest: .3, side: T.DoubleSide })), t => { for (let i = 0; i < p.count; i++) { const u = home[i * 3] / (W - 1.7); p.setZ(i, (1 - u * u) * (.45 * Math.sin((w.calm ? t * .3 : t) * 1.7 + u * 3) + .2)); p.setY(i, home[i * 3 + 1] - (1 - u * u) * .4); } p.needsUpdate = true; }); net.position.set(x, SAND.y + 10.4, z); net.name = 'net';
    w.set(bench(), 203, -8, { r: 5.4, turn: -.5, shade: 6, force: true }); w.set(bin(), 211, -12, { r: 1.6, shade: 2.2, force: true }); const young = sapling(); for (const [a, b] of [[228, -10], [230, 88], [84, 158], [290, 24]]) w.set(young, a, b, { r: 3.6, turn: a, shade: 5, force: true });
    const toy = new Shape().add(ball(1.6, 14, 10), (a, b) => Math.floor((Math.atan2(a, b) / TAU + 1) * 6) % 2 ? C('#ffffff') : C(YELLOW)), at = h(x - 6, z + 12); land.put(toy, { x: x - 6, y: at + 1.4, z: z + 12 });
  }

  /* трава, клевер, высокий сухостой на лугу */
  function small() {
    const dry = [tuft(['#d6c078', '#b89c50', '#e8d69a']), tuft(['#a89a4c', '#cdb868', '#8a9444'], { n: 12, high: 2 }), tuft(['#7c9a3c', '#a3ae4e', '#c6b663'], { n: 11, high: 1.4, wide: .065 })], spike = rye(), patch = clover(), pebble = stone(2, '#8a7a66', '#d2c2a8');
    w.scatter(1100, { r: .7, from: .1, to: 40, tries: 3 }, (x, z) => land.put(dry[r() * 3 | 0], { x, y: h(x, z), z, turn: r() * TAU, size: .6 + r() * .7 }));
    w.scatter(180, { r: .9, from: .2, to: 30, tries: 3 }, (x, z) => land.put(patch, { x, y: h(x, z), z, turn: r() * TAU, size: 1 + r() * .8 })); w.scatter(120, { r: .8, from: .2, to: 24 }, (x, z) => land.put(pebble, { x, y: h(x, z) - .1, z, turn: r() * TAU, size: .4 + r() * .6 }));
    for (let i = 0; i < 1000; i++) { const x = mix(284, 372, r() ** 1.25), z = mix(-150, 128, r()); if (w.near(x, z) < edge + 6 || w.taken.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + .6) ** 2) || noise(x * .05, z * .05) < .34) continue; land.put(spike, { x, y: h(x, z) - .2, z, turn: r() * TAU, size: .7 + r() * .6 }); }
  }

  /* бабочки, стрижи, одно облачко */
  function air() {
    const wing = new Shape().add(cut([[0, -.2], [.5, -.9], [1.25, -.8], [1.1, -.1], [1.6, .55], [1.3, 1.25], [.5, 1], [0, .25]], .02), x => x > 1.15 ? C('#5a5a62') : C('#ffffff')), g = wing.geometry().rotateX(-PI / 2), n = 22, o = new T.Object3D(), homes = Array.from({ length: n }, (_, i) => { const p = track.place(L * ((i + .5) / n), (i % 2 ? 1 : -1) * (edge + 3 + i % 4 * 1.8)); return [p.x, h(p.x, p.z) + 3 + i % 3, p.z]; });
    const all = w.own(new T.InstancedMesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), n * 2), t => { const q = w.calm ? t * .3 : t; homes.forEach(([x, y, z], i) => { const a = q * (.5 + i % 3 * .12) + i * 2, flap = .25 + Math.abs(Math.sin(q * 9 + i)) * 1.05; o.position.set(x + Math.sin(a) * 2.2, y + Math.sin(a * 2.3) * .8, z + Math.cos(a * .8) * 2.2); for (const k of [0, 1]) { o.rotation.set(0, a + PI / 2, k ? -flap : flap, 'YXZ'); o.scale.set(k ? -.6 : .6, .6, .6); o.updateMatrix(); all.setMatrixAt(i * 2 + k, o.matrix); } }); all.instanceMatrix.needsUpdate = true; }); for (let i = 0; i < n * 2; i++) all.setColorAt(i, C(['#ffffff', '#fff4b0', '#8fb8ff'][(i >> 1) % 3])); all.name = 'butterflies'; all.frustumCulled = false;
    const bird = new Shape().add(cut([[-3.4, -.9], [-1.4, .5], [0, .1], [1.4, .5], [3.4, -.9], [1.1, -.3], [0, -1.7], [-1.1, -.3]], .06), '#2b3140').geometry().rotateX(-PI / 2), m = 9, flock = w.own(new T.InstancedMesh(bird, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), m), t => { const q = (w.calm ? .3 : 1) * t; for (let i = 0; i < m; i++) { const a = q * (.22 + i % 3 * .03) + i * .7, R = 60 + i % 4 * 26; o.position.set(130 + Math.cos(a) * R, 62 + i % 5 * 7 + Math.sin(a * 3) * 4, -20 + Math.sin(a) * R * 1.3); o.rotation.set(0, -a - PI, Math.sin(a * 4) * .35, 'YXZ'); o.scale.setScalar(1); o.updateMatrix(); flock.setMatrixAt(i, o.matrix); } flock.instanceMatrix.needsUpdate = true; }); flock.name = 'birds'; flock.frustumCulled = false;
    const sky = new Shape(); for (const [q, R, y, k] of [[-1.2, 470, 210, 1.1], [2.5, 460, 170, .7]]) for (let j = 0; j < 6; j++) sky.add(new T.IcosahedronGeometry(1, 2), (x, yy, z, t) => blend('#cfe0f2', '#ffffff', smooth(t, .05, .6)), { at: [Math.cos(q) * R - Math.sin(q) * (j - 2.5) * 13 * k, y + [0, 4, 7, 6, 3, 0][j] * k, Math.sin(q) * R + Math.cos(q) * (j - 2.5) * 13 * k], size: [[9, 13, 17, 14, 11, 7][j] * k, [4, 7, 10, 8, 6, 4][j] * k, [9, 13, 17, 14, 11, 7][j] * k] }); const cloud = w.own(new T.Mesh(sky.geometry(), new T.MeshBasicMaterial({ vertexColors: true, fog: false })), t => { cloud.rotation.y = w.calm ? 0 : t * .002; }); cloud.position.set(CX, 0, CZ); cloud.name = 'cloud';
  }
}

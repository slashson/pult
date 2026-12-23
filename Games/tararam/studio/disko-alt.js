// Рукотворное в «Диско-глубине»: корпуса колонок и пульта с ручками, лампочками и решётками
import { SEA, LIBD } from './disko-lib.js';
const EDGE = (o) => ({ w: 1024, h: 330, at: [0, -90], tileX: true, pitch: .28, deep: 300, fade: 70, ink: .8, k: 1.25, light: SEA, ...o });
const BOX = /* glsl */`
vec3 lamp(float h) { return h < .28 ? hex(0x45fff0) : h < .52 ? hex(0xff5ac8) : h < .76 ? hex(0xffc64a) : hex(0xb8ff4a); }
vec3 skin(float k) { return k < .5 ? hex(0x5a3aa8) : k < 1.5 ? hex(0x1f6f9c) : k < 2.5 ? hex(0x9a2a86) : hex(0x3a3aa6); }
// Ручка: стоит на +z
vec2 knob(vec3 p, float r) { float a = atan(p.y, p.x), d = max(length(p.xy) - r * (1. - .06 * pow(abs(sin(a * 7.)), 3.)) + max(p.z - r * .6, 0.) * .4, abs(p.z - r * .5) - r * .5); return vec2(d * .8, abs(p.x) < r * .12 && p.y > 0. && p.z > r * .8 ? 1. : 0.); }`;
export const ALT = [
  // Верх: крышка пульта с ручками, на переднем углу металлический уголок с бегущими огоньками, ниже динамики и столбики громкости
  ...[{ name: 'altTop', h: 128, at: [0, 112], fade: 16 }, { name: 'altFace', part: 1, h: 250, at: [0, -10], fade: 24, k: 1 }].map(o => EDGE({ ...o, glsl: LIBD + BOX + /* glsl */`
vec2 map(vec3 p) {
  float cell = floor(p.x / 256.), u = p.x - (cell + .5) * 256., k = X(cell, 4.), F = 40.; vec2 r = vec2(1e3, 0.);
  float body = box(vec3(u, p.y + 200., p.z), vec3(125, 340, F), 7.); body = max(body, -max(abs(p.y - 128.) - 2., p.z - F - 9.) ); r = vec2(body, 1. + k * .1);
  // крышка
  float lid = box(vec3(u, p.y - 137., p.z), vec3(131, 7, F + 6.), 4.); r = U(r, vec2(lid, 2.)); float rail = length(p.yz - vec2(138., F + 5.)) - 8.; r = U(r, vec2(rail, 3.)); float bx = rep(p.x, 32.); r = U(r, vec2(length(vec3(bx, p.y - 139., p.z - F - 11.)) - 4.6, 4.));
  // железо на крышке: низкое, под ногами не мешает
  vec3 q = vec3(rep(p.x, 64.), p.z + 8., p.y - 144.); vec2 kn = knob(vec3(q.x, -q.y, q.z), 11.); r = U(r, vec2(kn.x, 5. + kn.y * .5)); r = U(r, vec2(box(vec3(rep(p.x - 32., 64.), p.y - 145., p.z - 16.), vec3(9, 4, 5), 2.), 6.));
  // лицо
  vec3 f = vec3(u, p.y - 66., p.z - F);
  if (k < .5) { r.x = max(r.x, -max(length(f.xy) - 52., abs(f.z) - 30.)); vec2 s = spk(f - vec3(0, 0, 3), 52.); r = U(r, vec2(s.x, 10. + s.y)); vec2 g = vec2(abs(f.x) - 72., abs(f.y) - 42.); r = U(r, vec2(length(vec3(g, f.z)) - 6., 4.)); vec3 e = vec3(abs(f.x) - 100., f.y, f.z - 2.); r.x = max(r.x, -max(length(e.xy) - 19., abs(e.z) - 13.)); vec2 s2 = spk(e, 19.); r = U(r, vec2(s2.x, 15. + s2.y)); }
  else if (k < 1.5) { float pn = box(f, vec3(106, 54, 5), 5.); r = U(r, vec2(pn, 7.)); vec2 c = vec2(f.x / 24., (f.y + 45.5) / 13.), ci = floor(c), cf = fract(c) - .5; if (abs(ci.x + .5) < 4. && ci.y >= 0. && ci.y < 6.5) r = U(r, vec2(box(vec3(cf * vec2(24., 13.), f.z - 6.), vec3(9.6, 4.6, 3.5), 2.), 20. + ci.y + (ci.x + 4.) * 12.)); }
  else if (k < 2.5) { for (int i = 0; i < 2; i++) { vec3 e = f - vec3(i == 0 ? -66. : 66., 0., 0.); r.x = max(r.x, -max(length(e.xy) - 46., abs(e.z) - 26.)); vec2 s = spk(e - vec3(0, 0, 3), 46.); r = U(r, vec2(s.x, 10. + s.y)); } vec2 kn2 = knob(vec3(f.x, rep(f.y, 34.), f.z), 11.); if (abs(f.y) < 50.) r = U(r, vec2(kn2.x, 5. + kn2.y * .5)); }
  else { float pn = box(f, vec3(106, 54, 5), 5.); r = U(r, vec2(pn, 7.)); float cx = floor(f.x / 34.) , sx = f.x - (cx + .5) * 34., hh = h11(cx + 11.) * 50. - 38.; if (abs(cx + .5) < 3.) { r.x = max(r.x, -box(vec3(sx, f.y + 12., f.z - 4.), vec3(3, 36, 8), 1.)); r = U(r, vec2(box(vec3(sx, f.y - hh, f.z - 9.), vec3(11, 8, 9), 3.), 6.)); r = U(r, vec2(length(vec3(sx, f.y - 40., f.z - 5.)) - 5.6, 4.)); } }
  return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float cell = floor(p.x / 256.), k = X(cell, 4.), u = p.x - (cell + .5) * 256.; vec3 f = vec3(u, p.y - 66., p.z - 40.);
  if (id < 2.) { float t = worley(p * .22); m.c = skin(k) * (.75 + .5 * t); m.spec = .4; m.gloss = 14.; m.rim = 1.; }
  else if (id < 3.) { m.c = mix(hex(0xc53a9c), hex(0x7a2a9a), fbmT(p, .02)); m.spec = .5; m.rim = 1.2; }
  else if (id < 4.) { m.c = hex(0xe8d8ff); m.metal = .8; m.spec = 1.; m.gloss = 40.; }
  else if (id < 5.) { float i = floor(p.x / 32. + .5); m.c = p.y > 120. ? (mod(i, 2.) < .5 ? hex(0x5ffff0) : hex(0xff7ad8)) : lamp(h11(floor(p.x / 34.) + 3.)); m.glow = 1.; }
  else if (id < 6.) { m.c = id > 5.2 ? hex(0xffffff) : hex(0x2a1f52); m.spec = .8; m.gloss = 26.; m.rim = 1.5; m.glow = id > 5.2 ? .8 : 0.; }
  else if (id < 7.) { m.c = mix(hex(0xfff0d8), hex(0xffc04a), step(.5, h11(floor(p.x / 34.)))); m.spec = .6; }
  else if (id < 8.) { m.c = hex(0x1c1444); m.spec = .6; m.gloss = 20.; m.rim = 1.; }
  else if (id < 14.) { float R = k < 1. ? 52. : 46.; vec3 e = k < 1. ? f : f - vec3(f.x < 0. ? -66. : 66., 0., 0.); spkMat(id - 10., e, R, k < 1. ? hex(0x3f2f8a) : hex(0x1f5f86), k < 1. ? hex(0xffb03a) : hex(0xff5ab4), m); } else if (id < 19.) spkMat(id - 15., vec3(abs(f.x) - 100., f.yz), 19., hex(0x3f2f8a), hex(0x4ae8e0), m);
  else { float e = id - 20. + .01, col = floor(e / 12.), row = floor(e - col * 12.), lev = 1. + floor(h11(col + 5.) * 5.6); vec3 c = row < 3. ? hex(0x4affd8) : row < 5. ? hex(0xffc83a) : hex(0xff3fa0); bool on = row <= lev; m.c = on ? c : c * .12; m.glow = on ? .95 : .3; }
}` })),
  EDGE({ name: 'altSide', h: 120, at: [0, 50], fade: 36, light: { ...SEA, dir: [0, .74, .67] }, glsl: LIBD + BOX + /* glsl */`
vec2 map(vec3 p) {
  float cell = floor(p.x / 256.), u = p.x - (cell + .5) * 256.; vec2 r = vec2(box(vec3(u, p.y + 60., p.z), vec3(126, 172, 42), 8.), 1. + X(cell, 4.) * .1); float g = rep(p.x, 32.); r.x = max(r.x, -(length(vec2(g, p.y - 114.)) - 5.));
  r = U(r, vec2(length(p.yz - vec2(110., 42.)) - 8., 3.)); r = U(r, vec2(length(vec3(rep(p.x - 16., 32.), p.y - 114., p.z - 48.)) - 4.4, 4.));
  vec3 f = vec3(u, p.y - 40., p.z - 42.); vec3 s = f - vec3(0, 40., 0.); s.x = rep(s.x - 32., 64.); r = U(r, vec2(length(s * vec3(1, 1, 1.8)) - 7., 3.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { float k = X(floor(p.x / 256.), 4.); if (id < 2.) { m.c = skin(k) * (.7 + .5 * worley(p * .22)); m.spec = .4; m.gloss = 14.; } else if (id < 4.) { m.c = hex(0xe8d8ff); m.metal = .8; m.spec = 1.; m.gloss = 40.; } else { m.c = mod(floor(p.x / 32.), 2.) < .5 ? hex(0x5ffff0) : hex(0xff7ad8); m.glow = 1.; } }` }),
  // Низ: резиновые ножки, провода с горящими штекерами
  EDGE({ name: 'altUnder', h: 170, at: [0, 20], fade: 36, pitch: .15, light: { ...SEA, dir: [.3, -.1, .95], key: [.3, .36, .6], sky: [.1, .12, .34], rim: [1.1, .4, 1.2] }, glsl: LIBD + BOX + /* glsl */`
vec2 map(vec3 p) {
  float cell = floor(p.x / 256.), u = p.x - (cell + .5) * 256.; vec2 r = vec2(box(vec3(u, p.y + 60., p.z), vec3(126, 164, 40), 8.), 1. + X(cell, 4.) * .1); r = U(r, vec2(length(p.yz - vec2(102., 38.)) - 7., 3.)); vec3 q = vec3(rep(p.x - 64., 128.), p.y - 108., p.z - 8.); r = U(r, vec2(cyl(q, 15., 20. - q.y * .25, 4.) * .9, 7.));
  float c = floor(p.x / 128.), v = p.x - (c + .5) * 128., s = 26. + 34. * h11(X(c, 8.) + 4.); vec2 b = bez(vec3(v, p.y, p.z), vec3(-60, 104, 24), vec3(-6, 104. + s * 2., 34), vec3(60, 104, 20)); r = U(r, vec2(b.x - 4.2, 8.)); float hh = h11(X(c, 8.) + 9.); vec3 e = vec3(v - (hh - .5) * 40., p.y - 110., p.z - 12.); r = U(r, vec2(cap(e, vec3(0), vec3(0, 34. + hh * 26., 0), 3.4), 8.5)); r = U(r, vec2(cap(e, vec3(0, 36. + hh * 26., 0), vec3(0, 50. + hh * 26., 0), 7.), 3.)); r = U(r, vec2(cap(e, vec3(0, 58. + hh * 26., 0), vec3(0, 64. + hh * 26., 0), 4.4), 4.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { float k = X(floor(p.x / 256.), 4.); if (id < 2.) { m.c = skin(k) * .4; m.spec = .2; m.rim = .5; } else if (id < 4.) { m.c = hex(0xe8d8ff); m.metal = .8; m.spec = 1.; } else if (id < 5.) { m.c = lamp(h11(X(floor(p.x / 128.), 8.) + 1.)); m.glow = 1.; } else if (id < 8.) { m.c = hex(0x1c1440); m.rim = 1.3; m.spec = .5; } else { m.c = id > 8.2 ? hex(0x2f2468) : hex(0xb02a90); m.spec = .7; m.rim = 1.2; } }` }),
  // Уголок из металла, какими берегут колонки. Угол в нуле, обрыв слева
  { name: 'altCorner', w: 160, h: 170, at: [-46, -122], pitch: .28, deep: 300, ink: .8, light: SEA, glsl: LIBD + /* glsl */`
vec2 map(vec3 p) { vec3 c = vec3(6, -17, 28); float b = sph(p - c, 33.); float a1 = cap(p, c, c + vec3(82, 0, 0), 19.), a2 = cap(p, c, c + vec3(6, -76, 0), 19.); float d = smin(b, min(a1, a2), 10.); vec2 r = vec2(d, 1.); r = U(r, vec2(sph(p - vec3(64, -11, 46), 5.), 2.)); r = U(r, vec2(sph(p - vec3(10, -66, 46), 5.), 2.)); r = U(r, vec2(sph(p - c - vec3(0, 0, 30), 9.), 3.)); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { m.c = hex(0xf0e0ff); m.metal = .88; m.spec = 1.; m.gloss = 44.; } else if (id < 2.5) { m.c = hex(0xff9a3a); m.metal = .7; m.spec = 1.; } else { m.c = hex(0x5ffff0); m.glow = 1.; } }` },
  { name: 'altCornerU', w: 160, h: 170, at: [-46, -48], from: ['altCorner'], paint: 0, puff: 14, draw({ x, stamp }) { x.scale(1, -1); stamp('altCorner', 0, 0); } },
  // Мостик из клавиатуры
  { name: 'altLedge', w: 512, h: 130, at: [0, -86], k: 1.25, tileX: true, pitch: .42, deep: 300, ink: .9, light: SEA, glsl: LIBD + /* glsl */`
vec2 map(vec3 p) {
  float W = 512. / 14., i = floor(p.x / W), u = p.x - (i + .5) * W, k = X(i, 7.); vec2 r = vec2(1e3, 0.); r = U(r, vec2(box(vec3(u, p.y + 8., p.z - 6.), vec3(W * .5 - 1.1, 8, 34), 3.), 1.)); float j = floor(p.x / W + .5), v = p.x - j * W, kk = X(j, 7.); if (kk != 0. && kk != 3.) r = U(r, vec2(box(vec3(v, p.y + .5, p.z + 10.), vec3(9.5, 9, 20), 3.), 2.));
  float body = max(abs(p.y + 34.) - 20., abs(p.z) - 36.) ; body = length(max(vec2(abs(p.y + 34.) - 14., abs(p.z) - 32.), 0.)) - 8.; r = U(r, vec2(body, 3.)); r = U(r, vec2(length(p.yz - vec2(-17., 39.)) - 5., 4.)); r = U(r, vec2(length(vec3(rep(p.x, 32.), p.y + 38., p.z - 40.)) - 5., 5.)); r = U(r, vec2(length(vec2(p.y + 4., p.z + 34.)) - 9., 4.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { m.c = hex(0xfff4ff); m.spec = .7; m.gloss = 30.; m.sss = .2; m.rim = .5; } else if (id < 2.5) { m.c = hex(0x2a1a56); m.spec = 1.; m.gloss = 30.; m.rim = 1.6; } else if (id < 3.5) { m.c = mix(hex(0xd8349c), hex(0x6a249a), sat(-(p.y + 24.) / 24.)); m.spec = .6; m.rim = 1.; } else if (id < 4.5) { m.c = hex(0xffd070); m.metal = .8; m.spec = 1.; } else { float i = X(floor(p.x / 32. + .5), 16.); m.c = mod(i, 3.) < .5 ? hex(0x5ffff0) : mod(i, 3.) < 1.5 ? hex(0xffe070) : hex(0xc8ff5a); m.glow = 1.; } }` },
  { name: 'altLedgeEnd', w: 90, h: 130, at: [-30, -86], k: 1.25, pitch: .42, deep: 300, ink: .9, light: SEA, glsl: LIBD + /* glsl */`
vec2 map(vec3 p) { vec3 q = p - vec3(8, -28, 0); vec2 r = vec2(box(q, vec3(20, 30, 46), 14.), 1.); r = U(r, vec2(box(q, vec3(22, 5, 48), 4.), 2.)); r = U(r, vec2(sph(p - vec3(8, 4, 26), 7.), 3.)); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { m.c = mix(hex(0xe03aa4), hex(0x5a2494), sat(-(p.y + 6.) / 46.)); m.spec = .8; m.gloss = 24.; } else if (id < 2.5) { m.c = hex(0xffd070); m.metal = .8; m.spec = 1.; } else { m.c = hex(0x5ffff0); m.glow = 1.; } }` },
  // Толща: стойка с аппаратурой, ряд над рядом
  { name: 'fillAlt', w: 1024, h: 1024, at: [0, 0], k: 1, tile: true, from: ['altFace'], paint: .5, grain: .4, puff: 12, draw({ x, stamp }) { x.fillStyle = '#0e0830'; x.fillRect(0, 0, 1024, 1024); const off = [0, 2, 1, 3, 2, 0, 3, 1], sh = [.3, .42, .26, .46, .34, .4, .28, .44], tint = [null, '#ffc8f0', '#b8e8ff', null, '#d8c8ff', null, '#ffd0e8', '#c0f0ff']; for (let j = 8; j >= -1; j--) { const i = (j + 8) % 8; for (const ox of [-1024, 0]) stamp('altFace', off[i] * 256 + ox, j * 128, { shade: sh[i], tint: tint[i] }); } } },
];

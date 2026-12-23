// Земля «Тихого часа»: лоскутное одеяло поверх перин (main) и резные комоды с латунью (alt)
import { W, LIGHT } from './chas-lib.js';
const EDGE = o => W({ w: 1024, h: 240, at: [0, -52], tileX: true, pitch: .3, deep: 300, fade: 84, ink: .8, k: 1.25, ...o });
const LAND = /* glsl */`
float X(float n, float a) { return sin(gp.x / PER * TAU * n + a); }`;
const lib = per => `vec3 gp; const float PER = ${per}.;` + LAND;
const DOWN = { ...LIGHT, dir: [.3, -.6, .62] };                                     // потолок в игре перевёрнут: свет снизу листа
import { ALT } from './chas-alt.js';
export const LAND_ASSETS = [
  EDGE({ name: 'top', glsl: lib(1024) + /* glsl */`
const float C = 14., R = 66.;
float TY() { return 140. + X(2., 0.) * 3. + X(5., 2.) * 2.; }
float HANG() { return 86. + X(3., 1.) * 9. + 13. * abs(sin(gp.x / PER * TAU * 7.)); }
float FACE(float dn) { return 50. + dn * (8. * X(15., 1.4 * X(4., 0.)) + 7.); }
vec2 map(vec3 p) {
  gp = p; float ty = TY(), dn = sat((ty - 16. - p.y) / 70.), face = FACE(dn), s = (ty - p.y) - (face - p.z); vec2 f = fract(vec2(p.x / PER * C, (s - 8.) / R));
  float q = smax(p.y - ty, p.z - face, 30.) - puff(f) * 8.5; q = smax(q, (ty - HANG()) - p.y, 9.); q = max(q, -p.z - 62.); vec2 r = vec2(q * .6, 1.);
  // светлый кант: по нему видно, где пол
  float pip = length(vec2(p.y - ty + 9.5, p.z - face + 3.)) - 6.4; r = U(r, vec2(pip * .8, 2.));
  // помпоны по краю
  float u = p.x / PER * 28., i = floor(u) + .5; vec3 b = vec3((i) / 28. * PER, 0., 0.); vec3 k = gp; gp.x = b.x; float hy = TY() - HANG(), fz = FACE(1.); gp = k; r = U(r, vec2(length(p - vec3(b.x, hy - 5., fz + 3.)) - 7.5 - noise(p * .7) * 2., 3.));
  // перины под одеялом
  float dent = 0.; for (float j = 0.; j < 3.; j++) { float cy = 30. - j * 50., v = (p.y - cy) / 25.; float w = p.x / PER * 8. + j * .5, dx = (fract(w) - .5) * PER / 8.; float pinch = exp(-(dx * dx + (p.y - cy) * (p.y - cy)) / 130.) * 15.; float z = 26. + 19. * sqrt(max(0., 1. - v * v)) - pinch + X(23., j * 2.) * 1.6; float d = max(max(p.z - z, abs(p.y - cy) - 26.), -p.z - 40.); r = U(r, vec2(d * .55, 4. + j * .1)); float bt = ell(p - vec3(p.x - dx, cy, 33.), vec3(7, 7, 4)); r = U(r, vec2(bt * .8, 5.)); }
  return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  gp = p; float ty = TY(), dn = sat((ty - 16. - p.y) / 70.), face = FACE(dn), s = (ty - p.y) - (face - p.z), a = fbmX(p, PER, .05);
  if (id < 1.5) { vec2 u = vec2(p.x / PER * C, (s - 8.) / R), c = vec2(mod(floor(u.x), C), floor(u.y)), f = fract(u); float h = h21(c + vec2(3., 17.)); m.c = cloth(f, h); vec2 e = min(f, 1. - f); float st = max(thread(e.x, f.y * 7., .09, .03), thread(e.y, f.x * 7., .09, .03)); m.c = mix(m.c, hex(0xfff4dc), st * .85); m.c *= mix(.62, 1., smoothstep(.0, .06, min(e.x, e.y)));
    if (c.y < 0.) m.c = mix(m.c, hex(0xffcf9c), .3) * .9; m.c *= mix(1., .74, smoothstep(30., 90., s)); m.sss = .15; m.rim = .8; m.spec = .06; }
  else if (id < 2.5) { m.c = mix(hex(0xfff3da), hex(0xf0c98e), .5 + .5 * sin((p.x / PER * 170. + atan(p.y - ty + 9., p.z - face) * .32) * TAU)); m.rim = 1.; m.spec = .2; }
  else if (id < 3.5) { m.c = mix(hex(0xffd98a), hex(0xfff2d2), a); m.sss = .5; }
  else if (id < 4.5) { float j = floor((id - 4.) * 10. + .5); vec3 b = j < .5 ? hex(0xe9d6cf) : j < 1.5 ? hex(0xd9a9b4) : hex(0xb9a7cf); m.c = tick(p.x / PER * 40., b, j < .5 ? hex(0x5b5fae) : j < 1.5 ? hex(0xa8415f) : hex(0x5b4a94)); m.c *= .7 + a * .5; m.rim = .5; }
  else { m.c = hex(0xe0a23c); m.spec = .6; }
}` }),
  // Стена: торцы перин стопкой, между ними кант
  EDGE({ name: 'side', h: 200, at: [0, -36], glsl: lib(1024) + /* glsl */`
const float N = 9.;
vec2 map(vec3 p) {
  gp = p; float u = p.x / PER * N, i = floor(u), v = (fract(u) - .5) * 2., w = PER / N * .5, b = sqrt(max(0., 1. - pow(abs(v), 2.6))); float wr = X(41., 3. * sin(p.y * .03)) * 1.4 * smoothstep(.4, 1., abs(v));
  float dy = p.y - 74., pinch = exp(-(v * v * w * w + dy * dy) / 170.) * 14. + exp(-(v * v * w * w + (p.y + 10.) * (p.y + 10.)) / 170.) * 14.; float q = smax(p.y - 118. - b * 19., p.z - 30. - b * 22. + pinch - wr, 30.); q = max(q, -p.z - 60.); vec2 r = vec2(q * .55, 1.);
  float e = abs(v) - 1.; float yy = max(p.y - 121., 0.), rim = length(vec2(e * w, max(p.z - 33., p.y - 122.))) - 5.; float c1 = length(vec2((1. - abs(v)) * w, smax(p.y - 120., p.z - 34., 26.))) - 5.; r = U(r, vec2(max(c1, -p.z - 50.) * .8, 2.));
  r = U(r, vec2(ell(p - vec3((i + .5) / N * PER, 74., 41.), vec3(9, 9, 5)) * .8, 3.)); r = U(r, vec2(ell(p - vec3((i + .5) / N * PER, -10., 41.), vec3(9, 9, 5)) * .8, 3.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float a = fbmX(p, PER, .05), i = mod(floor(p.x / PER * N), N), h = h11(i + 5.);
  if (id < 1.5) { vec3 b = h < .3 ? hex(0xead7cc) : h < .55 ? hex(0xd793a0) : h < .8 ? hex(0x9fb4d6) : hex(0xe8bd7c), l = h < .3 ? hex(0x4d57a8) : h < .55 ? hex(0x9c3557) : h < .8 ? hex(0x41589c) : hex(0xb2512e); m.c = tick((p.y + p.z * .4) / 26., b, l) * (.72 + a * .5); m.rim = .7; m.sss = .1; }
  else if (id < 2.5) { m.c = mix(hex(0xfff0d4), hex(0xe2a95c), .5 + .5 * sin(p.y * .55 + p.z * .5)); m.rim = 1.; } else { m.c = hex(0xf0b040); m.spec = .7; m.gloss = 20.; }
}` }),
  // Низ: перина провисает, по краю кружево и кисти
  EDGE({ name: 'under', h: 240, at: [0, -36], light: DOWN, glsl: lib(1024) + /* glsl */`
const float N = 8.;
vec2 map(vec3 p) {
  gp = p; float u = p.x / PER * N, v = (fract(u) - .5) * 2., w = PER / N * .5, b = sqrt(max(0., 1. - v * v)), top = 96. + b * 30.; float fold = X(48., 0.) * 2.4 * smoothstep(.2, 1., abs(v));
  float q = smax(p.y - top, p.z - 34. - b * 16. - fold, 34.); q = max(q, -p.z - 60.); vec2 r = vec2(q * .55, 1.);
  // кружевная оборка
  float lace = abs(p.z - 40. - b * 8. - 3.5 * X(64., 0.)) - 1.6, edge = top + 17. + 5. * abs(sin(u * PI * 4.)); vec2 g = vec2((fract(u * 4.) - .5) * 32., p.y - top - 9.); float hole = 5. - length(g); lace = max(max(lace, p.y - edge), max(top - 24. - p.y, hole)); r = U(r, vec2(lace * .5, 2.));
  // кисть в каждой ложбине
  vec3 t = vec3((fract(u + .5) - .5) * PER / N, p.y - 94., p.z - 40.); float ts = min(sph(t - vec3(0, 6, 0), 10.), cone(t, vec3(0, 14, 0), vec3(0, 62, 0), 7., 13.) + sin(atan(t.z, t.x) * 9.) * 1.1); ts = max(ts, t.y - 60. - noise(p * .4) * 5.); r = U(r, vec2(ts * .75, 3.)); r = U(r, vec2(tor(t - vec3(0, 17, 0), 8., 3.), 4.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float a = fbmX(p, PER, .05), i = mod(floor(p.x / PER * N), N), h = h11(i + 2.);
  if (id < 1.5) { vec3 b = h < .4 ? hex(0xe3c7c9) : h < .7 ? hex(0xb9a2d2) : hex(0xe0a878), l = h < .4 ? hex(0x7a4a8e) : h < .7 ? hex(0x4c3f8c) : hex(0xa04838); m.c = tick(p.x / PER * 44., b, l) * (.7 + a * .5); m.rim = .6; }
  else if (id < 2.5) { m.c = hex(0xfff0dc); m.sss = .6; m.rim = .8; } else if (id < 3.5) { m.c = mix(hex(0xe8952e), hex(0xffd070), a); m.sss = .3; m.rim = .8; } else { m.c = hex(0xd8443c); m.spec = .3; }
}` }),
  // Угол обрыва: край одеяла завернулся, на нём кисть. Угол в нуле, обрыв слева
  W({ name: 'corner', w: 200, h: 220, at: [-86, -164], k: 1.25, pitch: .3, deep: 300, ink: .8, glsl: /* glsl */`
vec3 Q(vec3 p) { vec3 q = p - vec3(26, -34, -4); return rz(q, .34); }
vec2 map(vec3 p) {
  vec3 q = Q(p); float d = box(q, vec3(60, 40, 52), 32.) - puff(fract(vec2(q.x / 60. + .5, (q.y * .7 - q.z * .7) / 60. + .5))) * 9.; d = smin(d, ell(p - vec3(-14, -58, 8), vec3(30, 44, 42)) - 3. * sin(p.x * .3 + p.z * .2), 24.); vec2 r = vec2(d * .6, 1.);
  vec3 t = p - vec3(-36, -76, 46); r = U(r, vec2(sph(t, 13.), 3.)); r = U(r, vec2(tor(t + vec3(0, 12, 0), 9., 3.4), 2.)); float ts = cone(t, vec3(0, -14, 0), vec3(-5, -62, 0), 8., 16.) + sin(atan(t.z, t.x + 2.) * 9.) * 1.4; ts = max(ts, -t.y - 62. - noise(p * .4) * 6.); return U(r, vec2(ts * .75, 3.));
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float a = fbm(p * .05); if (id < 1.5) { vec3 q = Q(p); vec2 u = vec2(q.x / 60. + .5, (q.y * .7 - q.z * .7) / 60. + .5), f = fract(u), e = min(f, 1. - f); m.c = cloth(f, h21(floor(u) + vec2(9., 4.))); m.c = mix(m.c, hex(0xfff4dc), max(thread(e.x, f.y * 6., .1, .03), thread(e.y, f.x * 6., .1, .03)) * .85); m.c *= mix(.6, 1., smoothstep(0., .07, min(e.x, e.y))); m.sss = .15; m.rim = .8; }
  else if (id < 2.5) { m.c = hex(0xfff0d4); m.rim = 1.; } else { m.c = mix(hex(0xe8952e), hex(0xffd070), a); m.sss = .3; m.rim = 1.; }
}` }),
  // Нижний угол: подушка-уголок с бантом. Угол в нуле, обрыв слева, потолок уходит вправо
  W({ name: 'cornerU', w: 210, h: 210, at: [-84, -104], k: 1.25, pitch: .1, deep: 300, ink: .8, glsl: /* glsl */`
vec2 map(vec3 p) {
  vec3 q = rz(p - vec3(24, 26, 0), -.62); float d = pil(q, vec3(74, 52, 44)) ; d = smin(d, ell(q, vec3(58, 38, 40)), 14.) - 1.5 * sin(q.x * .13) * sin(q.y * .15); vec2 r = vec2(d * .85, 1.);
  vec3 b = rz(p - vec3(-4, 2, 44), .5); float lp = min(length(vec2(length((b - vec3(22, 5, 0)).xy * vec2(.75, 1.)) - 13., b.z)) - 5., length(vec2(length((b + vec3(22, -5, 0)).xy * vec2(.75, 1.)) - 13., b.z)) - 5.); r = U(r, vec2(lp * .7, 2.)); r = U(r, vec2(ell(b, vec3(9, 8, 8)), 2.));
  float tl = min(cone(b, vec3(3, -4, 0), vec3(20, -50, 4), 4., 8.), cone(b, vec3(-3, -4, 0), vec3(-14, -58, 2), 4., 8.)); return U(r, vec2(max(tl, abs(b.z) - 3.) * .8, 2.));
}
void mat(float id, vec3 p, vec3 n, inout M m) { float a = fbm(p * .05); if (id < 1.5) { vec3 q = rz(p - vec3(24, 26, 0), -.62); m.c = tick(q.x / 24., hex(0xeed9cf), hex(0x5a62b0)) * (.75 + a * .45); m.rim = .8; m.sss = .1; } else { m.c = mix(hex(0xd23a4a), hex(0xff7a6a), a); m.spec = .4; m.gloss = 18.; m.rim = 1.; } }` }),
  // Мостик: валик в полоску, перехваченный лентами
  W({ name: 'roll', w: 512, h: 124, at: [0, -76], k: 1.25, tileX: true, pitch: .3, deep: 300, ink: .9, glsl: lib(512) + /* glsl */`
float RAD(vec3 p) { float u = fract(p.x / PER * 2.); float b = min(u, 1. - u) * PER / 2.; return 29. - 8. * exp(-b * b / 420.) + sin(atan(p.z, p.y + 27.) * 14.) * 1.2 * exp(-b * b / 1400.); }
vec2 map(vec3 p) { gp = p; float d = length(vec2(p.y + 27., p.z)) - RAD(p); vec2 r = vec2(d * .75, 1.); float u = fract(p.x / PER * 2.), b = min(u, 1. - u) * PER / 2.; r = U(r, vec2(max(length(vec2(p.y + 27., p.z)) - 25.5, b - 9.) * .7, 2.));
  float s = (u < .5 ? 1. : -1.) * b; vec3 k = vec3(s, p.y + 22., p.z - 27.); float lp = length(vec2(length((vec3(abs(k.x), k.yz) - vec3(15, 3, 0)).xy * vec2(.7, 1.)) - 9., k.z)) - 4.2; r = U(r, vec2(lp * .7, 2.)); r = U(r, vec2(ell(k, vec3(7, 7, 6)), 2.)); float tl = cone(vec3(abs(k.x), k.yz), vec3(2, -3, 0), vec3(12, -30, -3), 3., 6.); return U(r, vec2(max(tl, abs(k.z + 1.) - 3.) * .8, 2.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { float b = fbmX(p, PER, .05); if (id < 1.5) { float a = atan(p.z, p.y + 27.), g = fract(p.x / PER * 14. + a * .28); m.c = mix(hex(0xfbe9cc), hex(0x2f9a9c), smoothstep(.06, .0, abs(g - .5) - .2)); m.c = mix(m.c, hex(0xf0ae38), smoothstep(.05, .02, abs(g - .5) - .02)); m.c *= .8 + .4 * b; m.c = mix(m.c, hex(0xfff2d8), .25 * smoothstep(-10., 2., p.y)); m.sss = .2; m.rim = .9; } else { m.c = mix(hex(0xc8323e), hex(0xff7464), b); m.spec = .4; m.gloss = 18.; m.rim = 1.; } }` }),
  W({ name: 'rollCap', w: 130, h: 130, at: [-60, -82], k: 1.25, pitch: .3, deep: 300, ink: .9, glsl: /* glsl */`
vec2 map(vec3 p) { vec3 q = p - vec3(0, -27, 0); float l = length(q.yz), a = atan(q.z, q.y); float d = ell(q - vec3(-4, 0, 0), vec3(34, 34, 34)); d = max(d, -q.x - 14.); d += sin(a * 14.) * 1.4 * smoothstep(4., 22., q.x); vec2 r = vec2(d * .75, 1.); r = U(r, vec2(max(abs(l - 29.) - 3., abs(q.x + 10.) - 8.) * .7, 2.)); r = U(r, vec2(ell(q - vec3(29, 0, 0), vec3(6, 9, 9)), 2.)); vec3 t = q - vec3(34, -8, 6); float ts = cone(t, vec3(0, 4, 0), vec3(5, -34, 0), 3., 10.) + sin(atan(t.z, t.x) * 7.); return U(r, vec2(ts * .8, 3.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { float b = fbm(p * .05); if (id < 1.5) { float g = fract(atan(p.z, p.y + 27.) / TAU * 14.); m.c = mix(hex(0xfbe9cc), hex(0x2f9a9c), smoothstep(.06, 0., abs(g - .5) - .22)); m.c *= .8 + .4 * b; m.sss = .2; m.rim = .9; } else if (id < 2.5) { m.c = mix(hex(0xc8323e), hex(0xff7464), b); m.spec = .4; m.rim = 1.; } else { m.c = mix(hex(0xe8952e), hex(0xffd070), b); m.rim = 1.; } }` }),
  ...ALT,
  // Плитка: перины одна на другой, всё сходится по кругу
  W({ name: 'fill', w: 1024, h: 1024, at: [0, 0], k: 1, tile: true, tileX: true, pitch: 0, deep: 200, grain: .4, glsl: lib(1024) + /* glsl */`
vec4 row(float y) { y = mod(y, 1024.); float e[9] = float[9](0., 150., 252., 372., 520., 616., 760., 868., 1024.); for (int i = 0; i < 8; i++) if (y < e[i + 1]) return vec4(float(i), (y - e[i]) / (e[i + 1] - e[i]) * 2. - 1., (e[i + 1] - e[i]) * .5, y - e[i]); return vec4(0.); }
vec2 map(vec3 p) { gp = p; vec4 r = row(p.y); float n = 5. + mod(r.x * 3., 4.), w = p.x / PER * n + r.x * .37, dx = (fract(w) - .5) * PER / n, dy = r.y * r.z, sg = 4. * X(3., r.x * 2.) ; float b = sqrt(max(0., 1. - pow(abs(r.y), 2.6))); float cr = X(37., r.x + 2. * sin(p.y * .02)) * 1.8 * smoothstep(.3, 1., abs(r.y)) + X(61., r.x * 2.) * 1.2 * smoothstep(.6, 1., abs(r.y));
  float z = r.z * .62 * b - exp(-(dx * dx + dy * dy) / 260.) * 20. + cr - abs(dx) * abs(dx) * .0; vec2 o = vec2((p.z - z) * .5, 1.); o = U(o, vec2(ell(vec3(dx, dy, p.z - r.z * .62 + 15.), vec3(10, 10, 5)) * .8, 2.)); float s = length(vec2((1. - abs(r.y)) * r.z, p.z - 3.)) - 5.; return U(o, vec2(s * .8, 3.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { vec4 r = row(p.y); float h = h11(r.x * 3.7 + 1.3), a = fbmX(p, PER, .03); vec3 b = h < .25 ? hex(0x7c5a86) : h < .5 ? hex(0x8a4a66) : h < .75 ? hex(0x5c5a94) : hex(0x96645e), l = h < .25 ? hex(0x4a3470) : h < .5 ? hex(0x5a2a56) : h < .75 ? hex(0x3a3570) : hex(0x6a3650);
  if (id < 1.5) { m.c = tick(p.x / PER * (24. + mod(r.x, 3.) * 6.), b, l) * (.6 + a * .5); if (mod(r.x, 4.) > 2.5) { vec2 u = vec2(p.x / PER * 12., r.w / 74.); m.c = mix(b, cloth(fract(u), h21(floor(vec2(mod(u.x, 12.), u.y)))), .34) * (.6 + a * .5); } m.rim = .3; } else if (id < 2.5) { m.c = hex(0xb07a48); m.spec = .3; m.rim = .3; } else { m.c = mix(hex(0xc79a8c), hex(0x8a5a72), .5 + .5 * sin(p.x / PER * TAU * 90.)); m.rim = .3; } }` }),
];

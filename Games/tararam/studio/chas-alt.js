// Рукотворное «Тихого часа»: комоды. Полированное дерево, резьба, латунь, выдвижные ящики
import { W, LIGHT } from './chas-lib.js';
const EDGE = o => W({ w: 512, h: 220, at: [0, -52], tileX: true, pitch: .3, deep: 300, fade: 70, ink: .8, k: 1.25, ...o });
const LIB = /* glsl */`
const float PER = 512.;
float X(vec3 p, float n, float a) { return sin(p.x / PER * TAU * n + a); }
vec3 dub(vec3 p, float dark) { float r = fbmX(vec3(p.x, p.y * 5., p.z * 5.), PER, .012), g = fbmX(vec3(p.x, p.y * 18., p.z * 18.), PER, .03); vec3 c = mix(hex(0x6e2b22), hex(0xc4672f), smoothstep(.28, .72, r)); c = mix(c, hex(0xe8964a), smoothstep(.55, .8, g) * .45); return c * mix(1., .5, dark); }
void lak(inout M m) { m.spec = .55; m.gloss = 40.; m.rim = .9; }`;
export const ALT = [
  EDGE({ name: 'atop', glsl: LIB + /* glsl */`
vec2 map(vec3 p) {
  float slab = box(vec3(0., p.y - 126., p.z + 2.), vec3(1., 15., 66.), 12.); vec2 r = vec2(slab, 1.);
  float ogee = max(p.y - 112., p.z - 38. - 20. * smoothstep(84., 110., p.y) + 3. * cos((p.y - 84.) * .24)); ogee = max(ogee, -p.z - 60.); r = U(r, vec2(ogee * .7, 1.2));
  float br = length(vec2(p.y - 82., p.z - 43.)) - 5.5 - .9 * abs(X(p, 32., 0.)); r = U(r, vec2(br * .8, 2.));
  // резной фриз: веера в арках
  float u = fract(p.x / PER * 4.) - .5; vec2 q = vec2(u * PER / 4., p.y - 10.); float a = atan(q.x, q.y), l = length(q); float fan = 5. * smoothstep(56., 50., l) * smoothstep(12., 20., l) * (.45 + .55 * abs(cos(a * 5.5))); float ar = smoothstep(4., 0., abs(l - 60.)) * 6.;
  float body = max(p.z - 32. - fan - ar, p.y - 84.); r = U(r, vec2(body * .55, 1.4)); r = U(r, vec2(ell(vec3(q, p.z - 33.), vec3(13, 13, 9)) * .8, 2.));
  float dt = fract(p.x / PER * 4. + .5) - .5; r = U(r, vec2(ell(vec3(dt * PER / 4., p.y - 62., p.z - 33.), vec3(7, 7, 6)) * .8, 2.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  if (id < 1.9) { m.c = dub(p, id > 1.3 ? .45 : id > 1.1 ? .3 : 0.); lak(m); if (id < 1.05) { m.c = mix(m.c, hex(0xffb56a), n.y > .6 ? .5 : 0.); float e = p.z; if (n.y > .7 && abs(e - 30.) < 3.) brass(m, .7); } } else brass(m, .6 + .4 * X(p, 9., 0.));
}` }),
  // Боковина: витая колонна с латунными кольцами
  EDGE({ name: 'aside', h: 200, at: [0, -36], glsl: LIB + /* glsl */`
vec2 map(vec3 p) {
  vec3 q = p - vec3(0, 92, 14); float a = atan(q.z, q.y), l = length(q.yz); float u = p.x / PER * 2., ring = min(fract(u), 1. - fract(u)) * PER / 2.; float d = l - 33. - 5.5 * sin(a * 3. + p.x / PER * TAU * 12.) * smoothstep(14., 34., ring) - 4. * smoothstep(30., 20., ring); vec2 r = vec2(d * .6, 1.);
  float t = length(vec2(l - 38., ring - 17.)) - 4.5; r = U(r, vec2(t * .9, 2.)); r = U(r, vec2(max(l - 39., ring - 6.) * .9, 2.));
  float body = max(p.z - 20., p.y - 104.); body = max(body, -p.z - 60.); r = U(r, vec2(body, 1.5)); float bead = length(vec2(p.y - 46., p.z - 21.)) - 4.; return U(r, vec2(bead, 2.));
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.9) { vec3 q = p - vec3(0, 92, 14); m.c = dub(p, id > 1.3 ? .5 : 0.) * (id < 1.3 ? .72 + .42 * smoothstep(-1., 1., sin(atan(q.z, q.y) * 3. + p.x / PER * TAU * 12.)) : 1.); lak(m); } else brass(m, .7); }` }),
  // Низ: фестоны, шишечки и латунный кант. Лист перевёрнут
  EDGE({ name: 'aunder', h: 220, at: [0, -36], light: { ...LIGHT, dir: [.3, -.6, .62] }, glsl: LIB + /* glsl */`
vec2 map(vec3 p) {
  float u = fract(p.x / PER * 3.) - .5, x = u * PER / 3., top = 98. + 24. * cos(u * TAU) + 7. * cos(u * TAU * 3.); float body = smax(p.y - top, p.z - 34., 10.); body = max(body, -p.z - 60.); vec2 r = vec2(body * .7, 1.);
  float br = length(vec2(p.y - top + 9., p.z - 34.)) - 4.; r = U(r, vec2(br * .55, 2.)); vec2 q = vec2(x, p.y - 74.); float a = atan(q.x, q.y), l = length(q); float fan = p.z - 32. - 7. * smoothstep(34., 28., l) * (.4 + .6 * abs(cos(a * 4.))); r = U(r, vec2(max(max(fan, l - 36.), 10. - p.z) * .5, 1.3)); r = U(r, vec2(ell(vec3(q, p.z - 36.), vec3(8, 8, 7)) * .8, 2.));
  float s = (fract(p.x / PER * 3. + .5) - .5) * PER / 3.; vec3 k = vec3(s, p.y - 86., p.z - 14.); r = U(r, vec2(sph(k, 15.), 1.1)); r = U(r, vec2(ell(k - vec3(0, 24, 0), vec3(9, 15, 9)) * .8, 1.1)); r = U(r, vec2(tor(k - vec3(0, 11, 0), 9., 3.5), 2.)); return U(r, vec2(sph(k - vec3(0, 42, 0), 5.5), 2.));
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.9) { m.c = dub(p, id > 1.2 ? .15 : id > 1.05 ? 0. : .4); lak(m); } else brass(m, .6); }` }),
  // Угол: резной завиток с латунной накладкой. Угол в нуле, обрыв слева
  W({ name: 'acorner', w: 150, h: 190, at: [-60, -146], k: 1.25, pitch: .3, deep: 300, ink: .8, glsl: LIB + /* glsl */`
vec2 map(vec3 p) {
  vec2 r = vec2(box(p - vec3(4, -13, -2), vec3(56, 19, 72), 14.), 1.); r = U(r, vec2(box(p - vec3(4, -34, -2), vec3(47, 7, 62), 5.), 1.2)); r = U(r, vec2(box(p - vec3(4, -13, -2), vec3(58, 4, 74), 3.), 2.)); vec3 q = p - vec3(6, -66, 20); float l = length(q.xy), a = atan(q.y, q.x); float vol = smax(l - 34., abs(q.z) - 26., 6.); vol = smax(vol, -(length(vec2(rep(l - a * 11. / TAU * 1. , 11.) , q.z - 26.)) - 3.), 3.); r = U(r, vec2(vol * .6, 1.2)); r = U(r, vec2(ell(q - vec3(0, 0, 26), vec3(9, 9, 8)), 2.));
  float dn = cone(p, vec3(4, -88, 18), vec3(12, -132, 8), 21., 9.); r = SU(r, vec2(dn, 1.2), 12.); r = U(r, vec2(sph(p - vec3(13, -138, 8), 9.), 2.)); r = U(r, vec2(length(vec2(length((p - vec3(8, -106, 14)).xz) - 17., p.y + 106.)) - 4., 2.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.9) { m.c = dub(p + 40., id > 1.1 ? .12 : 0.); if (id < 1.05 && n.y > .6) m.c = mix(m.c, hex(0xffb56a), .5); lak(m); } else brass(m, .7); }` }),
  W({ name: 'acornerU', w: 130, h: 170, at: [-52, -112], k: 1.25, pitch: .1, deep: 300, ink: .8, glsl: LIB + /* glsl */`
vec2 map(vec3 p) { vec2 r = vec2(box(p - vec3(16, 14, -2), vec3(36, 26, 44), 10.), 1.); vec3 q = p - vec3(12, -30, 8); r = U(r, vec2(ell(q, vec3(33, 28, 33)) - 2. * abs(sin(atan(q.z, q.x) * 4.)), 1.)); r = U(r, vec2(length(vec2(length(q.xz) - 25., p.y + 8.)) - 5., 2.)); r = U(r, vec2(ell(q - vec3(0, -38, 0), vec3(16, 18, 16)), 1.)); r = U(r, vec2(length(vec2(length(q.xz) - 14., p.y + 56.)) - 4.5, 2.)); return U(r, vec2(sph(q - vec3(0, -62, 0), 9.), 2.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.9) { m.c = dub(p + 90., .1); lak(m); } else brass(m, .7); }` }),
  // Полка-мостик
  W({ name: 'shelf', w: 512, h: 110, at: [0, -70], k: 1.25, tileX: true, pitch: .3, deep: 300, ink: .9, glsl: LIB + /* glsl */`
vec2 map(vec3 p) { vec2 r = vec2(box(vec3(0., p.y + 13., p.z), vec3(1., 13., 46.), 9.), 1.); float u = fract(p.x / PER * 6.) - .5, low = -34. - 10. * cos(u * TAU); float sk = max(abs(p.z - 28.) - 7., max(low - p.y, p.y + 18.)); r = U(r, vec2(sk * .7, 1.2)); r = U(r, vec2(length(vec2(p.y + 13., p.z - 47.)) - 4., 2.)); vec3 q = vec3(u * PER / 6., p.y + 33., p.z - 36.); return U(r, vec2(ell(q, vec3(7, 7, 4)) * .8, 2.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.9) { m.c = dub(p, id > 1.1 ? .25 : 0.); if (id < 1.05 && n.y > .6) m.c = mix(m.c, hex(0xffb56a), .55); lak(m); } else brass(m, .7); }` }),
  W({ name: 'shelfEnd', w: 100, h: 150, at: [-40, -110], k: 1.25, pitch: .3, deep: 300, ink: .9, glsl: LIB + /* glsl */`
vec2 map(vec3 p) { vec2 r = vec2(box(p - vec3(-10, -13, 0), vec3(28, 15, 49), 11.), 1.); vec3 q = p - vec3(-4, -48, 22); float l = length(q.xy); float vol = smax(l - 22., abs(q.z) - 14., 5.); r = U(r, vec2(vol, 1.2)); r = U(r, vec2(ell(q - vec3(0, 0, 14), vec3(8, 8, 7)), 2.)); r = SU(r, vec2(cone(p, vec3(-6, -64, 22), vec3(-16, -92, 14), 13., 5.), 1.2), 8.); r = U(r, vec2(sph(p - vec3(-17, -98, 14), 6.5), 2.)); return U(r, vec2(sph(p - vec3(24, -12, 14), 10.), 2.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.9) { m.c = dub(p + 60., id > 1.1 ? .15 : 0.); if (id < 1.05 && n.y > .6) m.c = mix(m.c, hex(0xffb56a), .55); lak(m); } else brass(m, .7); }` }),
  // Плитка: ящики комода. Один приоткрыт, один с циферблатом
  W({ name: 'afill', w: 1024, h: 1024, at: [0, 0], k: 1, tile: true, tileX: true, pitch: 0, deep: 200, grain: .4, glsl: LIB.replace('PER = 512.', 'PER = 1024.') + /* glsl */`
vec2 C(vec3 p, out vec2 id) { vec2 s = vec2(341.3333, 256.); float r = floor(p.y / 256.); p.x += mod(r, 2.) * 170.6667; id = vec2(mod(floor(p.x / s.x), 3.), mod(r, 4.)); return vec2((fract(p.x / s.x) - .5) * s.x, (fract(p.y / s.y) - .5) * s.y); }
vec2 map(vec3 p) { vec2 id, q = C(p, id); vec2 h = vec2(156., 112.); float bx = length(max(abs(q) - h + 14., 0.)) - 14.; float z = 26. * smoothstep(3., -4., bx) - 12. * smoothstep(-20., -26., bx) + 13. * smoothstep(-40., -58., bx); vec2 r = vec2((p.z - z) * .45, 1.);
  if (id.x == 1. && id.y == 2.) { float l = length(q); r = U(r, vec2(max(l - 76., abs(p.z - 28.) - 8.) * .7, 3.)); r = U(r, vec2(length(vec2(l - 78., p.z - 34.)) - 7., 2.)); r = U(r, vec2(cap(vec3(q, p.z - 40.), vec3(0), vec3(-30, 26, 0), 3.5), 4.)); r = U(r, vec2(cap(vec3(q, p.z - 40.), vec3(0), vec3(8, 56, 0), 3.), 4.)); return U(r, vec2(ell(vec3(q, p.z - 40.), vec3(7, 7, 6)), 2.)); }
  vec2 g = vec2(abs(q.x) - 62., q.y); r = U(r, vec2(ell(vec3(g.x, q.y - 2., p.z - 28.), vec3(13, 13, 5)) * .8, 2.)); r = U(r, vec2(length(vec2(length(vec2(g.x, q.y + 20.) * vec2(1., 1.1)) - 20., p.z - 35.)) - 4., 2.)); r = U(r, vec2(ell(vec3(q.x, q.y + 6., p.z - 27.), vec3(11, 16, 4)) * .8, 2.)); return U(r, vec2(length(vec2(max(abs(q.y + 9.) - 4., 0.), q.x)) - 2.6 + max(0., abs(p.z - 30.) - 3.), 4.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { vec2 c, q = C(p, c); if (id < 1.5) { m.c = dub(p + vec3(0, h21(c) * 200., 0), .35 + .25 * h21(c + 3.)); lak(m); m.rim = .4; m.spec = .3; } else if (id < 2.5) { brass(m, .4); m.c *= .8; } else if (id < 3.5) { float a = atan(q.x, q.y), l = length(q); m.c = hex(0xf0dcb8); float t = abs(fract(a / TAU * 12.) - .5); m.c = mix(m.c, hex(0x5a2a3a), step(.42, t) * step(56., l) * step(l, 68.)); } else m.c = hex(0x3a1a2a); }` }),
];

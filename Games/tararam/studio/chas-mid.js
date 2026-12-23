// Приметные вещи «Тихого часа»: будильник-великан, лестница из комодов, кровать-замок, балдахин, лоскутный холм, колыбель-мост
import { W, LIT, HANG, HANGLIT } from './chas-lib.js';
const both = (o, k) => [W(o), LIT(o, k)];
// Будильник: звонки заткнуты подушкой и перевязаны
const BUDIL = { name: 'budil', w: 460, h: 520, at: [-230, -16], k: 1.15, deep: 500, pitch: .1, ink: 1, glsl: /* glsl */`
vec3 Q(vec3 p) { return p - vec3(0, 196, 0); }
vec2 map(vec3 p) {
  vec3 q = Q(p), s = vec3(abs(q.x), q.yz); float l = length(q.xy); vec2 d = vec2(l - 150., abs(q.z) - 54.) + 22.; vec2 r = vec2(min(max(d.x, d.y), 0.) + length(max(d, 0.)) - 22., 1.);
  r = U(r, vec2(length(vec2(l - 140., q.z - 50.)) - 14., 2.)); r = U(r, vec2(max(l - 132., abs(q.z - 46.) - 8.), 3.)); r = U(r, vec2(cap(q, vec3(0, 0, 60), vec3(-60, -30, 60), 6.), 4.)); r = U(r, vec2(cap(q, vec3(0, 0, 64), vec3(84, -38, 64), 4.8), 4.)); r = U(r, vec2(ell(q - vec3(0, 0, 64), vec3(12, 12, 9)), 2.));
  // ножки
  r = U(r, vec2(cone(s, vec3(84, -120, 6), vec3(124, -186, 14), 15., 11.), 2.)); r = U(r, vec2(sph(s - vec3(126, -190, 14), 17.), 2.));
  // звонки, вата из-под них, молоток, подушка между
  vec3 b = rz(s - vec3(94, 142, 0), .62); r = U(r, vec2(cone(b, vec3(0), vec3(0, 26, 0), 9., 9.), 2.)); float be = max(abs(length((b - vec3(0, 26, 0)) * vec3(1., .92, 1.)) - 60.) - 5., 24. - b.y); r = U(r, vec2(be, 2.)); r = U(r, vec2(sph(b - vec3(0, 92, 0), 11.), 2.));
  float ct = ell(b - vec3(0, 22, 0), vec3(58, 24, 58)) - (fbm(p * .045) - .3) * 22.; r = U(r, vec2(ct * .7, 6.));
  vec3 k = q - vec3(4, 196, 4); r = U(r, vec2(pil(rz(k, .12), vec3(74, 46, 44)), 7.)); float st = abs(rz(k, .12).x) - 8.; r = U(r, vec2(max(pil(rz(k, .12), vec3(74, 46, 44)) - 2.4, st), 8.)); vec3 w = k - vec3(0, 4, 42); w.x = abs(w.x); r = U(r, vec2((length(vec2(length((w - vec3(19, 6, 0)).xy * vec2(.72, 1.)) - 12., w.z)) - 5.) * .7, 8.)); r = U(r, vec2(ell(w, vec3(9, 9, 8)), 8.));
  return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { vec3 q = Q(p); float l = length(q.xy), a = atan(q.x, q.y), f = fbm(p * .03);
#ifdef LIT
  lit(m, id > 2.5 && id < 3.5 ? hex(0xffb050) * .4 : vec3(0.)); return;
#endif
  if (id < 1.5) { m.c = mix(hex(0xc83a48), hex(0xf06a58), f); m.spec = .7; m.gloss = 40.; m.rim = 1.; } else if (id < 2.5) brass(m, .6); else if (id < 3.5) { m.c = hex(0xf6e6c6); float t = abs(fract(a / TAU * 12.) - .5), t2 = abs(fract(a / TAU * 60.) - .5); m.c = mix(m.c, hex(0x4a2038), max(step(.43, t) * step(92., l) * step(l, 114.), step(.34, t2) * step(118., l) * step(l, 123.))); vec2 e = vec2(abs(q.x) - 46., q.y - 36.); float ey = abs(length(e * vec2(1., 1.2)) - 24.) - 4.; m.c = mix(m.c, hex(0x4a2038), step(ey, 0.) * step(e.y, -4.)); m.c = mix(m.c, hex(0xf59a88), smoothstep(26., 8., length(vec2(abs(q.x) - 72., q.y + 4.))) * .8); m.sss = .1; }
  else if (id < 4.5) { m.c = hex(0x3a1c34); m.spec = .4; } else if (id < 6.5) { m.c = hex(0xfff2e4); m.sss = .5; } else if (id < 7.5) { m.c = tick(rz(q - vec3(4, 196, 4), .12).x / 22., hex(0xe8f0ea), hex(0x3f8f98)); m.rim = 1.; } else { m.c = hex(0xf0ae38); m.rim = 1.; } }` };
// Лестница из комодов
const STAIRS = { name: 'stairs', w: 900, h: 900, at: [-450, -10], k: .8, deep: 600, pitch: .16, ink: .8, fade: 60, glsl: /* glsl */`
const float HH[4] = float[4](210., 380., 560., 730.);
vec2 map(vec3 p) { vec2 r = vec2(1e3, 0.); for (int i = 0; i < 4; i++) { float x = -318. + float(i) * 212., H = HH[i], c = float(i) * .1; vec3 q = p - vec3(x, 0., h11(float(i)) * 20.); float d = box(q - vec3(0, H * .5, 0), vec3(98, H * .5, 96), 8.);
    float n = floor(H / 170. + .5), s = (H - 24.) / n; float j = clamp(floor((q.y - 12.) / s), 0., n - 1.), yy = q.y - 12. - (j + .5) * s; float hh = h21(vec2(float(i) + 2., j + 3.)), out_ = hh > .62 ? 46. : 0.; float dr = box(vec3(q.x, yy, q.z - 86. - out_ * .5), vec3(82, s * .5 - 10., 20. + out_ * .5), 7.); if (out_ > 0.) dr = max(dr, -box(vec3(q.x, yy - 14., q.z - 98. - out_ * .5), vec3(72, s * .5 - 14., 6. + out_ * .5), 3.));
    r = U(r, vec2(d, 1. + c)); r = U(r, vec2(dr, 2. + c)); r = U(r, vec2(box(q - vec3(0, H + 4., 4), vec3(110, 13, 112), 9.), 3. + c)); r = U(r, vec2(length(vec2(q.y - H + 14., max(abs(q.x) - 98., 0.)) + vec2(0., abs(q.z - 100.))) - 4., 4.));
    r = U(r, vec2(ell(vec3(abs(q.x) - 42., yy, q.z - 112. - out_), vec3(10, 10, 9)), 4.)); if (out_ > 0.) { float cl = ell(vec3(q.x, yy - s * .5 + 20., q.z - 106. - out_ * .5), vec3(64, 24, 26 )) - (noise(p * .06) - .3) * 14.; r = U(r, vec2(cl * .7, 5. + hh)); float hang = max(abs(q.z - 118. - out_ - 3. * sin(q.x * .16)) - 2.5, max(abs(q.x - 14.) - 26., abs(yy - s * .2) - 34.)); r = U(r, vec2(hang * .6, 5. + hh)); }
    // дорожка стекает со ступени на ступень
    float run = max(abs(q.x + 6.) - 0. , 0.); }
  float u = p.x + 318.; for (int i = 0; i < 4; i++) { float x = -318. + float(i) * 212., H = HH[i]; for (float k = 0.; k < 5.; k++) { vec3 b = p - vec3(x - 84. + k * 42., H - 20. - 12. * sin((k + .5) / 5. * PI), 128. + h11(float(i)) * 20.); r = U(r, vec2(sph(b, 8.), 30. + mod(k + float(i) * 2., 5.) * .19)); } }
  // наверху подушка, ваза с ватой
  r = U(r, vec2(pil(rz(p - vec3(318, 776, 20), -.1), vec3(78, 40, 46)), 6.)); r = U(r, vec2(pil(rz(p - vec3(-104, 424, 20), .14), vec3(70, 40, 44)), 6.1)); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) { float a = fbm(p * .02), k = floor(fract(id) * 10. + .5); vec3 b = k < .5 ? hex(0x2f9490) : k < 1.5 ? hex(0xe0a03c) : k < 2.5 ? hex(0xc84a5e) : hex(0x7a5ab4);
#ifdef LIT
  if (id > 29.) lit(m, bulb((id - 30.) * 1.05 + .02)); else if (id > 5. && id < 6.) lit(m, hex(0xff9a4a) * .35); else lit(m, vec3(0.)); return;
#endif
  if (id < 4.) { vec3 w = wood(p.yxz * .012, vec3(.55), vec3(1.1)); m.c = b * w * (id < 2. ? .72 : id < 3. ? 1.05 : 1.2); m.spec = .35; m.gloss = 26.; m.rim = .9; if (id > 2. && id < 3.) { vec2 g = fract(p.xy / 30.) - .5; m.c = mix(m.c, hex(0xffecc8), smoothstep(.1, .06, length(g)) * .0); } } else if (id < 5.) brass(m, .6); else if (id < 6.) { m.c = pal(fract(id) * 7.); m.sss = .3; m.rim = 1.; } else if (id < 7.) { m.c = tick(p.x / 26., hex(0xfff0da), id > 6.05 ? hex(0xc63f78) : hex(0x3a4c9c)); m.rim = 1.; } else { m.c = hex(0xe8d8c8); m.spec = .6; } }` };
// Кровать-замок
const CASTLE = { name: 'castle', w: 980, h: 1080, at: [-490, -20], k: .74, deep: 700, pitch: .1, ink: .8, fade: 70, glsl: /* glsl */`
float drape(vec3 p, float w0, float w1, float y0, float y1) { float t = sat((p.y - y0) / (y1 - y0)); float kn = .32; float w = t < kn ? mix(w1 * .8, w1 * .42, smoothstep(0., kn, t)) : mix(w1 * .42, w0, pow((t - kn) / (1. - kn), .6)); float a = p.x / w; return max(max(abs(p.x) - w, abs(p.z - 9. * sin(a * 8.)) - 6.), max(y0 - p.y, p.y - y1)) * .55; }
vec2 map(vec3 p) {
  vec3 q = vec3(abs(p.x), p.yz); vec2 r = vec2(box(p - vec3(0, 150, -20), vec3(380, 60, 140), 20.), 1.);
  r = U(r, vec2((box(p - vec3(0, 236, -20), vec3(374, 46, 134), 34.) - 3. * sin(p.x * .06)) * .8, 2.)); vec3 k = q - vec3(330, 0, 130); float a = atan(k.z, k.x); r = U(r, vec2(max(length(k.xz) - 21. - 4. * sin(a * 3. + p.y * .05), abs(p.y - 400.) - 400.) * .7, 3.)); for (float i = 0.; i < 4.; i++) r = U(r, vec2(length(vec2(length(k.xz) - 24., p.y - 60. - i * 230.)) - 9., 4.));
  vec3 k2 = q - vec3(330, 0, -150); r = U(r, vec2(max(length(k2.xz) - 18., abs(p.y - 400.) - 400.), 3.));
  r = U(r, vec2(box(p - vec3(0, 470, -160), vec3(330, 240, 8), 8.), 9.));
  // задник, подушки
  r = U(r, vec2(pil(rz(p - vec3(-190, 326, 40), .22), vec3(112, 70, 62)), 5.)); r = U(r, vec2(pil(rz(p - vec3(176, 316, 60), -.2), vec3(120, 66, 60)), 5.4)); r = U(r, vec2(pil(rz(p - vec3(-10, 352, 0), .06), vec3(124, 78, 66)), 5.7));
  // полог по бокам, ламбрекен, купол
  r = U(r, vec2(drape(q - vec3(318, 0, 158), 74., 78., 110., 800.), 6.)); float u = fract(p.x / 132. + .5) - .5; float low = 742. - 42. * (1. - 4. * u * u); float val = max(box(p - vec3(0, 790, 0), vec3(400, 64, 176), 10.), low - p.y + 0.) - 0.; r = U(r, vec2(val * .7, 7.)); r = U(r, vec2(max(sph(vec3((u > 0. ? u - .5 : u + .5) * 132., p.y - 738., p.z - 176.), 11.), abs(p.x) - 402.), 4.)); r = U(r, vec2(box(p - vec3(0, 856, 0), vec3(412, 14, 188), 10.), 4.));
  float t = sat((p.y - 860.) / 170.); vec3 dm = p - vec3(0, 860, 0); float R = mix(1., .06, pow(t, .55)); float e = length(vec2(dm.x / 392., dm.z / 172.)); float ds = (e - R) * 172. * .6; ds += sin(atan(dm.z / 172., dm.x / 392.) * 18.) * 2.; r = U(r, vec2(max(ds, max(-dm.y, dm.y - 172.)) * .55, 8.)); r = U(r, vec2(sph(p - vec3(0, 1036, 0), 22.), 4.));
  vec3 fl = q - vec3(330, 866, 130); r = U(r, vec2(cone(fl, vec3(0), vec3(0, 66, 0), 26., 3.), 3.)); r = U(r, vec2(sph(fl - vec3(0, 74, 0), 13.), 4.));
  for (float i = 0.; i < 13.; i++) { float x = -384. + i * 64.; vec3 b = p - vec3(x, 838. - 16. * abs(sin(i * 1.571)), 196.); r = U(r, vec2(sph(b, 9.5), 30. + mod(i, 5.) * .19)); }
  return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { float a = fbm(p * .02);
#ifdef LIT
  float g = exp(-length((p.xy - vec2(0, 520)) / vec2(260, 210))); if (id > 29.) lit(m, bulb((id - 30.) * 1.05 + .02)); else if (id > 8.5 && id < 9.5) lit(m, hex(0xffa040) * (.25 + g)); else if (p.z < 150. && p.y > 240. && p.y < 760. && id < 8.) lit(m, hex(0xff8a3a) * g * .5); else lit(m, vec3(0.)); return;
#endif
  if (id < 1.5) { m.c = wood(p * .012, hex(0x5a2a48), hex(0xa8583c)); m.spec = .4; } else if (id < 2.5) { vec2 u = vec2(p.x / 62., (p.y - p.z) / 62.), f = fract(u), e = min(f, 1. - f); m.c = cloth(f, h21(floor(u) + 51.)); m.c *= mix(.6, 1., smoothstep(0., .07, min(e.x, e.y))); m.rim = .8; } else if (id < 3.5) { m.c = wood(p.yxz * .012, hex(0x6a2a4a), hex(0xc0683c)); m.spec = .5; m.rim = .9; } else if (id < 4.5) { gold(m); } else if (id < 5.95) { m.c = id < 5.2 ? tick(p.x / 28., hex(0xfff0da), hex(0xc8443c)) : id < 5.5 ? hex(0xf2b84a) : tick(p.y / 24., hex(0xe6f0ea), hex(0x2f9490)); m.rim = 1.; m.sss = .15; }
  else if (id < 6.5) { m.c = mix(hex(0x7a2a7a), hex(0xd85a9a), a); m.sss = .3; m.rim = 1.; } else if (id < 7.5) { float st = step(.5, fract(p.x / 66.)); m.c = mix(hex(0xe8568a), hex(0xffe6c0), st); m.rim = .9; } else if (id < 8.5) { vec2 g = fract(vec2(atan(p.z / 172., p.x / 392.) * 5., p.y / 46.)) - .5; float w = atan(g.y, g.x); m.c = mix(hex(0x3a3f96), hex(0x6a4ab0), a); m.c = mix(m.c, hex(0xffe08a), smoothstep(.03, -.03, length(g) - .13 - .07 * cos(w * 5.))); m.rim = 1.; } else if (id < 9.5) { m.c = mix(hex(0x4a2a5e), hex(0x7a3a6a), a); } else { m.c = hex(0xe8d8c8); m.spec = .6; } }` };
export const MID = [
  ...both(BUDIL, .5), ...both(STAIRS, .7), ...both(CASTLE, .7),
  // Балдахин сверху: фестоны бархата, кружево, кисти
  W({ name: 'drape', w: 1180, h: 520, at: [-590, -480], k: .85, deep: 400, pitch: 0, ink: .8, glsl: /* glsl */`
vec2 map(vec3 p) {
  float N = 380., u = p.x / N + .5, i = floor(u), v = (fract(u) - .5) * 2., sg = 1. - v * v, low = -120. - 150. * sg; float ph = (p.y + 185. * sg) / 32.; float zf = 34. * sg + 13. * sin(ph * 2.2 + .6 * sin(v * 3.)) * smoothstep(1., .55, abs(v));
  float d = max(max(abs(p.z - zf) - 5., low - p.y), abs(p.x) - 575.); vec2 r = vec2(d * .5, 1.);
  float lc = low - 30. - 6. * abs(sin(p.x * .11)); vec2 g = vec2((fract(p.x / 28.5) - .5) * 28.5, p.y - low + 16.); float ln = max(max(abs(p.z - zf + 2. - 2. * sin(p.x * .4)) - 2., lc - p.y), max(p.y - low - 6., 5.5 - length(g))); r = U(r, vec2(max(ln, abs(p.x) - 575.) * .5, 2.));
  // сборка между фестонами
  float x = (fract(u + .5) - .5) * N, wd = 30. + 24. * smoothstep(0., -330., p.y); float jb = max(max(abs(x) - wd, abs(p.z - 46. - 11. * sin(x / wd * 8.)) - 6.), max(-330. - 40. * cos(x / wd * 2.4) * .8 - p.y, 0.)); r = U(r, vec2(max(jb, abs(p.x) - 575.) * .5, 3.));
  vec3 t = vec3(x, p.y + 96., p.z - 66.); r = U(r, vec2(sph(t, 20.), 4.)); r = U(r, vec2(length(vec2(length(t.xz) - 13., t.y + 20.)) - 5., 5.)); float ts = cone(t, vec3(0, -22, 0), vec3(0, -104, 0), 13., 24.) + sin(atan(t.z, t.x) * 11.) * 2.; r = U(r, vec2(max(ts, -t.y - 104.) * .7, 4.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { float a = fbm(p * .015); if (id < 1.5) { vec2 g = fract(p.xy / 74. + vec2(0., .5 * step(.5, fract(p.x / 148.)))) - .5; float w = atan(g.y, g.x); m.c = mix(hex(0x6a2470), hex(0xc23c78), a); m.c = mix(m.c, hex(0xffcf6a), smoothstep(.03, -.02, length(g) - .1 - .05 * cos(w * 5.))); m.sss = .25; m.rim = 1.; } else if (id < 2.5) { m.c = hex(0xfff0dc); m.sss = .6; m.rim = 1.; } else if (id < 3.5) { m.c = mix(hex(0x34408e), hex(0x6a5cc0), a); m.sss = .25; m.rim = 1.; } else if (id < 4.5) { m.c = mix(hex(0xe8952e), hex(0xffd070), a); m.sss = .3; m.rim = 1.; } else m.c = hex(0xd8443c); }` }),
  // Лоскутный холм
  W({ name: 'hill', w: 1240, h: 470, at: [-620, -40], k: .75, deep: 500, pitch: .12, ink: .8, fade: 110, glsl: /* glsl */`
vec2 UV(vec3 p) { float a = atan(p.x * .72, p.y + 210.); return vec2(a * 7.4, (length(vec2(p.x * .62, p.y + 210.)) - p.z * .55) / 74.); }
vec2 map(vec3 p) { float d = ell(p - vec3(0, -40, 0), vec3(590, 420, 260)); d = smin(d, ell(p - vec3(-330, -30, 60), vec3(260, 250, 200)), 90.); d = smin(d, ell(p - vec3(360, -40, 70), vec3(230, 220, 190)), 90.); vec2 u = UV(p); return vec2((d - puff(fract(u)) * 13. - 7. * sin(p.x * .02 + p.y * .03)) * .7, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { vec2 u = UV(p), f = fract(u), e = min(f, 1. - f); m.c = cloth(f, h21(floor(u) + vec2(31., 7.))); m.c = mix(m.c, hex(0xfff4dc), max(thread(e.x, f.y * 6., .1, .035), thread(e.y, f.x * 6., .1, .035)) * .8); m.c *= mix(.55, 1., smoothstep(0., .08, min(e.x, e.y))); m.sss = .12; m.rim = .9; }` }),
  // Колыбель-мост на верёвках. Висит, точка подвеса вверху
  HANG({ name: 'cradle', w: 640, h: 620, at: [-320, -610], k: .95, deep: 500, pitch: .14, ink: .9, glsl: /* glsl */`
vec2 map(vec3 p) {
  vec3 q = vec3(abs(p.x), p.yz); vec3 b = p - vec3(0, -430, 0); float w = 236. + b.y * .28 + 16. * cos(b.x * .013), zz = 86. + b.y * .2; float hull = max(max(abs(b.x) - w, abs(b.z) - zz), abs(b.y - 4. - 24. * b.x * b.x / 55000.) - 66.); float in_ = max(max(abs(b.x) - w + 14., abs(b.z) - zz + 14.), -b.y - 50.); hull = max(hull, -in_) - 3.; vec2 r = vec2(hull * .75, 1.);
  // рейки бортика
  float s = (fract(b.x / 46.) - .5) * 46.; r = U(r, vec2(max(max(abs(s) - 15., abs(b.z - zz - 2.) - 5.), max(abs(b.y - 2.) - 48., abs(b.x) - w + 20.)) * .7, 2.)); float rail = length(vec2(b.y - 72. - 24. * b.x * b.x / 55000., abs(b.z) - zz)) - 11.; r = U(r, vec2(max(rail, abs(b.x) - w - 4.) * .8, 3.));
  // полозья
  float ar = length(b.xy - vec2(0, 296)) - 432.; for (float k = -1.; k <= 1.; k += 2.) r = U(r, vec2(max(max(abs(ar) - 11., abs(b.z - k * 60.) - 11.), max(b.y + 24., abs(b.x) - 286.)) * .8, 3.)); vec3 kn = vec3(abs(b.x) - 284., b.y + 28., abs(b.z) - 60.); r = U(r, vec2(sph(kn, 15.), 4.));
  // перина и подушка
  float qu = ell(b - vec3(30, 66, 0), vec3(214, 52, 88)) - puff(fract(b.xz / 58.)) * 7.; r = U(r, vec2(qu * .7, 5.)); r = U(r, vec2(pil(rz(rx(b - vec3(-150, 106, 0), -.35), .3), vec3(74, 52, 40)), 6.)); float sk = max(max(abs(b.z - zz - 12. - 4. * sin(b.x * .1)) - 4., abs(b.x - 60.) - 66.), abs(b.y - 34. + 8. * abs(sin(b.x * .05))) - 54.); r = U(r, vec2(sk * .6, 5.));
  // верёвки к кольцу
  float rp = min(cap(q, vec3(8, -12, 0), vec3(232, -350, 78), 5.5), cap(q, vec3(8, -12, 0), vec3(232, -350, -78), 5.5)); r = U(r, vec2(rp + .8 * sin(p.y * .5 + p.x * .3), 7.)); r = U(r, vec2(length(vec2(length(p.xy - vec2(0, 0)) - 14., p.z)) - 5., 4.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { float a = fbm(p * .03); vec3 b = p - vec3(0, -430, 0); if (id < 1.5) { m.c = wood(p * .014, hex(0x6a2f3c), hex(0xb8643c)); m.spec = .4; } else if (id < 2.5) { m.c = wood(p.yxz * .014, hex(0xb06a40), hex(0xf0b070)); m.spec = .4; m.rim = .9; vec2 g = vec2((fract(b.x / 46.) - .5) * 46., b.y - 14.); m.c = mix(m.c, hex(0xd8443c), smoothstep(9., 7., length(g * vec2(1., .8)) )); } else if (id < 3.5) { m.c = wood(p * .014, hex(0x9a4a36), hex(0xe89058)); m.spec = .5; m.rim = 1.; } else if (id < 4.5) brass(m, .6); else if (id < 5.5) { vec2 u = vec2(b.x, b.z - b.y) / 58., f = fract(u), e = min(f, 1. - f); m.c = cloth(f, h21(floor(u) + 77.)); m.c = mix(m.c, hex(0xfff4dc), max(thread(e.x, f.y * 6., .1, .035), thread(e.y, f.x * 6., .1, .035)) * .8); m.c *= mix(.6, 1., smoothstep(0., .07, min(e.x, e.y))); m.rim = .9; } else if (id < 6.5) { m.c = hex(0xfff0de); m.sss = .3; m.rim = 1.; } else { m.c = mix(hex(0xc88a4a), hex(0xffdf9a), .5 + .5 * sin(p.y * .5 + p.x * .3)); m.rim = 1.; } }` }),
];

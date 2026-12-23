// Тара: малиновая, ушастая, на длинных ногах. Золотистые изнанки ушей, полосатый хвост.
import { HERO, SOFT, EAR, FUR, turned } from './heroes-kit.js';

const RASP = '0xf23d6d', PLUM = '0x6b2460', CREAM = '0xffe6bf', GOLD = '0xffb53c';
// Голова. mouth: чем лепить рот, lid: чем закрыты глаза, only: какие материалы оставить на картинке
const HEAD = ({ mouth = 'M_SMILE', lid = 0, only = '' } = {}) => FUR + /* glsl */`
#define ${mouth}
#define LID ${lid}
const vec3 EYE = vec3(8.4, 6.6, 15.2), SN = vec3(0., -8.6, 17.);
vec3 eyeP(vec3 s) { return rz(ry(s - EYE, -.2), .1); }
float jaw() {
#ifdef M_OPEN
  return 7.5;
#elif defined(M_O)
  return 3.;
#elif defined(M_GRIT)
  return 2.;
#elif defined(M_GRIN)
  return 3.;
#else
  return 0.;
#endif
}
vec2 model(vec3 p) {
  vec3 s = vec3(abs(p.x), p.yz);
  float sk = ell(p - vec3(0, 1., -2), vec3(23.5, 23., 21)); sk = smin(sk, ell(s - vec3(11., -7, 3), vec3(11.5, 10., 12)), 8.); sk = smin(sk, ell(p - vec3(0, -14, 3), vec3(13., 10., 12.)), 8.);
  float side = sign(p.x + .001);
  vec2 t1 = bez(s, vec3(14, -5, 1), vec3(27, -11, -3), vec3(36, -3, -9)), t2 = bez(s, vec3(11, -9, 1), vec3(21, -17, -3), vec3(29.5, -14.5, -8));
  sk = smin(sk, min(t1.x - 8.4 * pow(1. - t1.y, .8), t2.x - 6.4 * pow(1. - t2.y, .8)), 7.);
  sk -= fur(p, normalize(vec3(p.x * .8, -10., -5.)), .62) * 1.7;
  vec2 r = vec2(sk, 1.);
  // чёлка: три вихра
  vec2 h1 = bez(p, vec3(0, 17, 9), vec3(1, 36, 10), vec3(13, 37, 3)), h2 = bez(p, vec3(-3, 18, 6), vec3(-6, 34, 6), vec3(3, 45, -4)), h3 = bez(p, vec3(3, 18, 10), vec3(10, 27, 15), vec3(17, 24, 12));
  float hr = min(h1.x - mix(5.4, .4, pow(h1.y, 1.4)), min(h2.x - mix(5.2, .4, pow(h2.y, 1.4)), h3.x - mix(4.2, .4, pow(h3.y, 1.4)))); r = SU(r, vec2((hr - fur(p, vec3(0, 1, 0), .5) * 1.) * .85, 5.), 2.);
  // мордочка
  float j = jaw(); float sn = ell(p - SN, vec3(13., 8.6, 13.)); sn = smin(sn, ell(p - SN - vec3(0, -4.2 - j, -1.5), vec3(9.5, 5.5 + j * .35, 9.5)), 5.);
  r = SU(r, vec2(sn, 2.), 5.);
  vec3 m = p - SN;                                                    // рот
#ifdef M_SMILE
  float my = m.y + 4.4 - m.x * m.x * .035 + .3; float line = max(length(vec2(my, m.z - sqrt(max(0., 1. - m.x * m.x / 169.)) * 11.4)) - (.95 - m.x * m.x * .006), abs(m.x) - 9.4); r.x = max(r.x, -line * .8); if (line < .7 && r.y > 1.5) r.y = 6.; r.x = max(r.x, -(length(vec3(abs(m.x) - 9.2, m.y + 1.2, m.z - 8.)) - 1.5) * .7);
#endif
#ifdef M_OPEN
  float cav = ell(m - vec3(0, -7.6 - max(0., 0.), 9.), vec3(8.4, 7.4 - m.x * m.x * .02, 9.)); cav = max(cav, m.y + 3.6 - m.x * m.x * .05); if (-cav > r.x) r = vec2(-cav, 6.); float in_ = ell(m - vec3(0, -14.2, 7.), vec3(6.4, 5., 7.)); r = U(r, vec2(max(in_, cav - .4), 7.)); float tt = box(m - vec3(0, -4.2, 9.6), vec3(4.6, 1.9, 2.), 1.); r = U(r, vec2(max(tt, cav - .2), 8.));
#endif
#ifdef M_O
  float cav = ell(m - vec3(0, -6.8, 10.), vec3(4.2, 5., 7.)); if (-cav > r.x) r = vec2(-cav, 6.); r = U(r, vec2(max(ell(m - vec3(0, -10.4, 7.), vec3(3.4, 2.6, 6.)), cav - .3), 7.));
#endif
#ifdef M_GRIT
  vec3 g = m; g.y += 5.6 + sin(m.x * .7) * .5; float cav = box(g - vec3(0, 0, 9.), vec3(8.6, 3.3, 8.), 3.); if (-cav > r.x) { r = vec2(-cav, 8.); }
  r = U(r, vec2(max(ell(g - vec3(0, 0, 1.), vec3(9.4, 5., 10.)), cav), 8.));
#endif
#ifdef M_GRIN
  float k = m.x * m.x * .045; float cav = max(ell(m - vec3(0, -4.6, 9.), vec3(10.5, 6.4, 9.)), m.y + 3.4 - k); if (-cav > r.x) r = vec2(-cav, 6.); r = U(r, vec2(max(ell(m - vec3(0, -2.2 + k, 2.), vec3(10.5, 4.4, 9.6)), cav), 8.)); r = U(r, vec2(max(ell(m - vec3(0, -10.4, 6.), vec3(6., 4., 6.)), cav), 7.));
#endif
  r = U(r, vec2(ell(rx(p - vec3(0, -3.2, 29.6), -.3), vec3(4.9, 3.6, 3.8)), 3.));   // нос
  vec3 e = eyeP(s); if (LID == 5) e /= 1.24; float ey = ell(e, vec3(8., 10.4, 7.2)) * (LID == 5 ? 1.2 : 1.); r = U(r, vec2(ey, 4.));
  float lidY = LID == 5 ? 30. : LID == 4 ? .6 - e.x * .06 : LID > 0 ? -20. : 6.2 - e.x * .12;                                                           // веко
  float up = max(ell(e, vec3(8.9, 11.3, 8.2)), lidY - e.y); r = U(r, vec2(smax(up, -ey - .2, .8), LID > 0 ? 9. : 1.5));
  float la = min(cone(e, vec3(6.8, 5.4, 4.2), vec3(12.6, 9.4, 3.), 1.1, .3), cone(e, vec3(5., 7.4, 4.8), vec3(9.6, 13.2, 4.), 1.1, .3)); if (LID == 0) r = U(r, vec2(la, 5.));
  return r;
}
vec2 map(vec3 p) { vec2 r = model(ry(p, YAW)); r.x *= .9; return r; }
void mat(float id, vec3 v, vec3 n, inout M m) {
  ${only}
  vec3 p = ry(v, YAW), s = vec3(abs(p.x), p.yz), e = eyeP(s); float b = fbm(p * .16);
  if (id < 1.4) { m.c = mix(hex(${RASP}), hex(0xff7d6a), sat(.25 - p.y * .03 + (b - .5))); m.c = mix(m.c, hex(${PLUM}), sat((p.y - 15.) * .05 - s.x * .01) * .55); float mask = smoothstep(16.5, 10.5, length((s - vec3(7.5, -1., p.z)) * vec3(1., .8, 1.)) + (b - .5) * 5.) * smoothstep(2., 9., p.z); m.c = mix(m.c, hex(${CREAM}), mask * .95); m.sss = .25; m.rim = 1.; m.spec = .12; }
  else if (id < 1.8) { m.c = mix(hex(0xd12a68), hex(${RASP}), .4); m.spec = .4; m.gloss = 20.; m.rim = .8; }
  else if (id < 2.5) { m.c = mix(hex(${CREAM}), hex(0xffc79a), sat(-(p.y + 10.) * .06)); vec2 ch = s.xy - vec2(8.6, -8.4); m.c = mix(m.c, hex(0xff8f86), smoothstep(5.5, 1., length(ch)) * .55); m.sss = .35; m.rim = .7; m.spec = .15; }
  else if (id < 3.5) { m.c = hex(0x54174f); m.spec = 1.6; m.gloss = 46.; m.rim = 1.2; }
  else if (id < 4.5) { m.c = mix(hex(0xffffff), hex(0xbfd0f2), smoothstep(3., -11., e.y)); m.spec = .5; m.gloss = 60.; m.rim = .15; m.glow = .32; }
  else if (id < 5.5) { m.c = mix(hex(${PLUM}), hex(0xc8357f), sat((p.y - 26.) * .06 + (b - .5) * .8)); m.spec = .5; m.gloss = 18.; m.rim = 1.3; }
  else if (id < 6.5) { m.c = hex(0x5c1038); m.rim = 0.; m.glow = .35; }
  else if (id < 7.5) { m.c = hex(0xff6f7d); m.spec = .6; m.gloss = 30.; m.rim = .2; m.glow = .3; }
  else if (id < 8.5) { m.c = hex(0xfffaf0); m.spec = .5; m.gloss = 40.; m.glow = .35; m.rim = 0.; ${mouth === 'M_GRIT' ? 'vec3 g = p - SN; g.y += 5.6 + sin(g.x * .7) * .5; m.c = mix(m.c, hex(0x8a3560), max(smoothstep(.55, .15, abs(g.y)), smoothstep(.5, .15, abs(rep(g.x, 4.2))) * .8));' : ''} }
  else { m.c = mix(hex(0xe03a72), hex(0xff7a74), sat(.5 - e.y * .06)); m.spec = .3; m.gloss = 20.; m.rim = .5; float a = LID == 1 ? e.y + 4.5 - e.x * e.x * .05 : LID == 2 ? e.y - 2.2 + e.x * e.x * .1 : abs(e.y + .4) - (LID == 3 ? (e.x + 6.) * .42 : 0.); if (LID == 4) a = e.y - .6 + e.x * .06; float w = LID == 3 ? smoothstep(1.5, .8, abs(a)) * step(abs(e.x), 6.) : smoothstep(1.5, .7, abs(a)) * step(abs(e.x), 7.4); m.c = mix(m.c, hex(0x4a1244), w); }
}`;
const headBox = { w: 92, h: 92, at: [-46, -36] };
const mouthOnly = `{ vec3 q = ry(v, YAW) - SN; if (length((q - vec3(0., -5., 0.)) * vec3(.8, .9, .6)) > 13.5 || q.z < -8. || (id > 3.6 && id < 5.6) || id > 1.45 && id < 1.8) discard; }`;
const lidOnly = `if (id < 8.8) discard;`;
const mouth = (n, m) => turned(`h.tM${n}`, { w: 60, h: 46, at: [-30, -36], ink: 0, glsl: HEAD({ mouth: m, only: mouthOnly }) });
const lids = (n, l) =>  turned(`h.tL${n}`, { w: 64, h: 36, at: [-32, -10], ink: l === 5 ? 1.1 : .5, glsl: HEAD({ lid: l, only: l === 5 ? 'if (id < 3.6 || id > 4.4) discard;' : lidOnly }) });


/* ---------- тело и конечности ---------- */
const BODY = FUR + /* glsl */`
vec2 map(vec3 v) { vec3 p = ry(v, YAW); float d = ell(p - vec3(0, 3, 0), vec3(18.5, 17, 16.5)); d = smin(d, ell(p - vec3(0, 20, 1), vec3(11.5, 16, 10.5)), 10.);
  vec3 s = vec3(abs(p.x), p.yz); vec2 a = bez(p, vec3(0, 25, 8), vec3(1, 21, 16), vec3(2, 13, 18)), b = bez(s, vec3(4, 26, 8), vec3(6, 20, 14), vec3(7, 15, 15)); d = smin(d, min(a.x - mix(4.5, .5, a.y), b.x - mix(4., .5, b.y)), 2.5);
  d -= fur(p, vec3(0, 1, 0), .6) * 1.8; return vec2(d * .85, 1.); }
void mat(float id, vec3 v, vec3 n, inout M m) { vec3 p = ry(v, YAW); float b = fbm(p * .2); m.c = mix(hex(${RASP}), hex(${PLUM}), sat(-(p.y + 2.) * .045 + (b - .5) * .5)); float q = length((p - vec3(0, 7., 17.)) * vec3(1.15, .62, .55)) + (b - .5) * 6.; m.c = mix(m.c, hex(${CREAM}), smoothstep(12.5, 9., q)); m.sss = .25; m.rim = 1.; m.spec = .1; }`;
export const TUBE = (r0, r1, len, c0, c1, extra = '') => FUR + /* glsl */`
vec2 map(vec3 p) { float t = sat(-p.y / ${len}.); float d = length(vec2(p.x, p.z)) - mix(${r0}, ${r1}, t); d = max(d, abs(p.y + ${len / 2}.) - ${len / 2 - 1}.); d = min(length(p - vec3(0, -min(${r0} + 1., 9.), 0)) - ${r0}, max(d, p.y + ${r0} + 1.)); return vec2(d - fur(p, vec3(0, 1, 0), .6) * .8, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { float t = sat(-p.y / ${len}.), b = fbm(p * .2); m.c = mix(hex(${c0}), hex(${c1}), smoothstep(.25, .8, t + (b - .5) * .4)); m.rim = 1.; m.sss = .15; ${extra} }`;
// Ухо: корень сверху, кончик снизу; внутри золото
const EARS = FUR + /* glsl */`
float wide(float t) { return mix(5.5, .8, t) + 15. * pow(sin(pow(t, .66) * PI), .9) * (1. - t * .15); }
vec2 map(vec3 p) { float t = sat(-p.y / 104.), W = wide(t); p.x -= sin(t * PI) * 3.; float x = p.x / W; vec3 q = p; q.z += 5.5 * (1. - x * x) - 3.; float d = max(abs(p.x) - W, abs(q.z) - 2.6 * sqrt(max(.04, 1. - x * x * .8))); d = max(d, max(p.y, -104. - p.y)); d = smax(abs(p.x) - W, abs(q.z) - 2.4, 3.); d = smax(d, max(p.y + 1., -103. - p.y), 3.);
  return vec2(d * .6 - fur(p, vec3(0, 1, 0), .6) * .5, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { float t = sat(-p.y / 104.), W = wide(t), b = fbm(p * .16); float x = (p.x - sin(t * PI) * 3.) / W; float in_ = smoothstep(.74, .58, abs(x) + (b - .5) * .3 + smoothstep(.72, .95, t) * .8); m.c = mix(hex(${RASP}), hex(${PLUM}), smoothstep(.6, .95, t + (b - .5) * .3)); vec3 g = mix(hex(${GOLD}), hex(0xff6a4a), sat(abs(x) * 1.1 + t * .5 - .1)); g = mix(g, hex(${CREAM}), smoothstep(.22, .0, t + abs(x) * .1) * .8); g *= 1. - .22 * smoothstep(.3, .0, abs(x)); m.c = mix(m.c, g, in_ * step(0., n.z)); m.sss = .7; m.rim = 1.; m.spec = .15; }`;
// Хвост: корень сверху, дальше толще, на конце пушистая кисть. Полосы сливочные и сливовые
const TAIL = FUR + /* glsl */`
float R(float t) { return mix(6.5, 14.5, smoothstep(0., .3, t)) + 3.5 * smoothstep(.55, .85, t); }
vec2 map(vec3 p) { float t = sat(-p.y / 270.), r = R(t); r *= pow(1. - sat((t - .72) / .275), .66); float d = length(p.xz) - r; d = max(d, max(p.y, -270. - p.y)); float an = atan(p.z, p.x); d -= fur(p, vec3(0, 1, 0), .5) * 3.4 + (abs(fract(an * 1.9 + p.y * .02) - .5) - .25) * 2.2 * smoothstep(.1, .5, t); return vec2(d * .7, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { float t = -p.y / 270., b = fbm(p * vec3(.4, .1, .4)); float s = sin((t * 8.5 + .1) * TAU + (b - .5) * 2.6); m.c = mix(hex(${CREAM}), hex(${PLUM}), smoothstep(-.12, .12, s + .1)); m.c = mix(m.c, hex(${RASP}), smoothstep(.09, .03, t)); m.c = mix(m.c, hex(${PLUM}), smoothstep(.83, .87, t + (b - .5) * .1)); float g = abs(p.x + 2.) / (R(t) * pow(1. - sat((t - .72) / .275), .66) + 1.); m.c *= mix(vec3(.86), vec3(.13, .05, .22), smoothstep(.3, 1.05, g)); m.sss = .3; m.rim = 1.1; m.spec = .12; }`;
// Кроссовок: носок смотрит на зрителя, лодыжка в нуле, подошва на y = -13
const BOOT = /* glsl */`
vec2 map(vec3 v) { vec3 p = ry(v, YAW); float d = ell(p - vec3(0, -6.5, 9.), vec3(8.6, 7., 15.)); d = smin(d, cyl(p - vec3(0, -3, 0), 6., 7., 2.), 5.); d = smax(d, -p.y - 9.6, 1.5); vec2 r = vec2(d, 1.);
  vec3 q = p - vec3(0, -10.8, 7.8); float o = length(q.xz / vec2(9.8, 17.6)); float so = max((o - 1.) * 9.6, abs(q.y) - 2.2); so = smax((o - 1.) * 9.6, abs(q.y) - 2.3, 1.4); r = U(r, vec2(so * .8, 2.));
  r = U(r, vec2(tor(p - vec3(0, 3., 0), 6.6, 2.7), 3.)); for (float i = 0.; i < 3.; i++) { vec3 l = p - vec3(0, .6 - i * 1.7, 9.5 + i * 3.6); r = U(r, vec2(box(rx(l, .5), vec3(4.6 - i * .5, .9, 1.1), .8), 4.)); }
  float toe = ell(p - vec3(0, -7.4, 15.5), vec3(8.2, 6., 9.4)); r = U(r, vec2(smax(toe, -p.y - 9.6, 1.), 5.)); return r; }
void mat(float id, vec3 v, vec3 n, inout M m) { m.rim = 1.1; if (id < 1.5) { m.c = hex(0xffb636); m.spec = .5; m.gloss = 22.; } else if (id < 2.5) { m.c = hex(0xfff3da); m.spec = .2; } else if (id < 3.5) { m.c = hex(${PLUM}); m.spec = .3; } else if (id < 4.5) { m.c = hex(0xfffaf0); m.spec = .3; } else { m.c = hex(0xfff0cc); m.spec = .7; m.gloss = 30.; } }`;
// Клубок: хвост свёрнут улиткой
const BALL = FUR + /* glsl */`
float L_, T_;
vec2 map(vec3 p) { float a = atan(p.y, p.x), l = length(p.xy); float best = 1e3; L_ = 0.; for (float k = 0.; k < 4.; k++) { float th = a + TAU * k; if (th < -.6 || th > 15.5) continue; float R = 3.4 + th * 2.02, tr = mix(5., 8.6, sat(th / 10.)); if (th > 14.) tr *= sqrt(sat((15.5 - th) / 1.5)); float d = length(vec2(l - R, p.z * .62)) - tr; if (d < best) { best = d; L_ = th; } }
  float d = smin(best, ell(p, vec3(29., 29., 9.)), 3.); vec3 dir = normalize(vec3(-p.y, p.x, 0.) + 1e-4); d -= fur(p, dir, .5) * 2.6; return vec2(d * .62, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { map(p); float b = fbm(p * .2), len = L_ * (3.4 + L_ * 1.01); float s = sin(len * .19 + (b - .5) * 2.); m.c = mix(hex(${CREAM}), hex(${PLUM}), smoothstep(-.12, .12, s)); m.c = mix(m.c, hex(${RASP}), smoothstep(2.4, 1.4, L_)); m.sss = .3; m.rim = 1.; m.spec = .12; }`;
// Ладони: запястье в нуле, пальцы вниз. Светлые, красятся в цвет игрока
export const HAND_MAT = /* glsl */`void mat(float id, vec3 p, vec3 n, inout M m) { float k = fbm(p * .3); m.c = mix(hex(0xffffff), hex(0xd8d2ea), sat(-n.y * .4 + (k - .5) * .5)); m.spec = .25; m.gloss = 14.; m.rim = 1.; m.sss = .15; if (id > 1.5) m.c = hex(0xb9b0d8); }`;
const FIST = /* glsl */`vec2 map(vec3 p) { float d = ell(p - vec3(0, -9, 0), vec3(9.5, 8.6, 8.5)); d = smin(d, cap(p, vec3(0, 1, 0), vec3(0, -4, 0), 5.), 4.); for (float i = 0.; i < 3.; i++) { float x = -5.2 + i * 5.; d = smin(d, cap(p, vec3(x, -8. - abs(i - 1.) * -.4, 6.4), vec3(x, -14.2 + abs(i - 1.) * .9, 4.4), 3.1), 1.1); } d = smin(d, cap(p, vec3(8.4, -5, 2.5), vec3(5., -8.6, 9.), 2.9), 1.4); return vec2(d, 1.); }` + HAND_MAT;
const PALM = /* glsl */`vec2 map(vec3 p) { float d = ell(p - vec3(0, -8.6, 0), vec3(8.4, 8., 5.)); d = smin(d, cap(p, vec3(0, 1, 0), vec3(0, -4, 0), 4.8), 4.); for (float i = 0.; i < 3.; i++) { float a = (i - 1.) * .36; vec3 e = vec3(sin(a) * 23., -4. - cos(a) * 20.5, 1.); d = smin(d, cap(p, vec3((i - 1.) * 4.6, -11., 0.), e, 3.3), 1.6); } d = smin(d, cap(p, vec3(5., -6, 1.), vec3(14.2, -9.4, 2.), 3.1), 2.2); return vec2(d, 1.); }` + HAND_MAT;
const FLAT = /* glsl */`vec2 map(vec3 p) { float d = ell(p - vec3(0, -8.6, 0), vec3(7.2, 8., 5.6)); d = smin(d, cap(p, vec3(0, 1, 0), vec3(0, -4, 0), 4.8), 4.); for (float i = 0.; i < 3.; i++) { vec3 e = vec3((i - 1.) * 4.4 + 2., -19.6 + abs(i - .8) * 1.6, 2.); d = smin(d, cap(p, vec3((i - 1.) * 4.2, -11., 0.), e, 3.1), 1.2); } d = smin(d, cap(p, vec3(4., -6, 2.), vec3(9.8, -12.4, 5.), 3.), 2.); return vec2(d, 1.); }` + HAND_MAT;

export const TARA = [
  ...turned('h.tHead', { ...headBox, glsl: HEAD() }),
  ...mouth('Open', 'M_OPEN'), ...mouth('O', 'M_O'), ...mouth('Grit', 'M_GRIT'), ...mouth('Grin', 'M_GRIN'),
  ...lids('Shut', 1), ...lids('Joy', 2), ...lids('Ouch', 3), ...lids('Half', 4), ...lids('Wide', 5),
  ...turned('h.tBody', { w: 52, h: 62, at: [-26, -20], glsl: BODY }, [-42, -20, 0, 20, 42]),
  ...turned('h.tBoot', { w: 58, h: 28, at: [-29, -16], glsl: BOOT }, [-62, 0, 62]),
  HERO({ name: 'h.tArm', w: 14, h: 54, at: [-7, -53], light: SOFT, glsl: TUBE('4.6', '4.', 52, RASP, '0xff7d6a') }),
  HERO({ name: 'h.tLeg', w: 18, h: 64, at: [-9, -63], light: SOFT, glsl: TUBE('6.4', '4.2', 62, RASP, PLUM) }),
  HERO({ name: 'h.tEar', w: 50, h: 110, at: [-23, -107], light: EAR, glsl: EARS }),
  HERO({ name: 'h.tTail', k: 2, w: 48, h: 280, at: [-24, -276], light: SOFT, glsl: TAIL }),
  HERO({ name: 'h.tBall', w: 96, h: 96, at: [-48, -48], light: SOFT, glsl: BALL }),
  HERO({ name: 'h.tFist', w: 32, h: 26, at: [-15, -21], glsl: FIST }), HERO({ name: 'h.tPalm', w: 42, h: 36, at: [-19, -30], glsl: PALM }), HERO({ name: 'h.tFlat', w: 32, h: 32, at: [-14, -26], glsl: FLAT }),
];

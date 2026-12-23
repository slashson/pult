// Рам: облако шерсти на толстых ножках, рога закручены валторнами, упрямая довольная морда.
import { HERO, SOFT, FUR, turned } from './heroes-kit.js';
import { TUBE, HAND_MAT } from './heroes-tara.js';

const SKIN = '0xb8505a', DEEP = '0x7a2f58', PALE = '0xffbd98', WOOL = '0xfff0d2', SHADE = '0xd3a6cf', BRASS = '0xffb937';
const HORNS = /* glsl */`
// Валторна: три витка трубки и раструб наружу. s: правая половина головы
vec2 horns(vec3 s) {
  vec3 h = s - vec3(20.5, 8., -5.); h = ry(h, -.35); vec3 c = vec3(h.y, h.x, h.z);          // ось витков вбок
  float d = tor(c - vec3(0, 1.5, 0), 12.4, 3.5); d = min(d, tor(c - vec3(1.4, 5., .6), 8.6, 3.)); d = min(d, tor(c - vec3(2.2, 7.6, 1.), 5., 2.6));
  vec2 b = bez(h, vec3(3, -11.5, 4), vec3(6, -13, -14), vec3(8, 2, -9)); d = min(d, b.x - mix(3.4, 4., b.y));
  vec3 q = h - vec3(7., -1., -9.); vec3 ax = normalize(vec3(.66, .74, .12)), X = normalize(cross(ax, vec3(0, 0, 1))), Z = cross(X, ax); q = vec3(dot(q, X), dot(q, ax), dot(q, Z));
  float bell = horn(q, 27., 3.8, 15.5, 1.1); float ring = min(length(vec2(length(q.xz) - 4.8, q.y - 4.)) - 1.7, length(vec2(length(q.xz) - 5.2, q.y - 8.)) - 1.2);
  vec2 r = vec2(min(d, bell), 5.); return U(r, vec2(ring, 5.4)); }
void brass(vec3 p, vec3 n, inout M m) { m.c = hex(${BRASS}); m.metal = .8; m.spec = 1.2; m.gloss = 44.; m.rim = 1.; }`;
const HEAD = ({ mouth = 'M_SMUG', lid = 0, only = '' } = {}) => FUR + HORNS + /* glsl */`
#define ${mouth}
#define LID ${lid}
const vec3 EYE = vec3(8.2, 6.4, 15.6), SN = vec3(0., -8.4, 17.);
vec3 eyeP(vec3 s) { return rz(ry(s - EYE, -.22), -.06); }
vec2 model(vec3 p) {
  vec3 s = vec3(abs(p.x), p.yz);
  float sk = ell(p - vec3(0, 1, -2), vec3(21., 20, 20)); sk = smin(sk, ell(s - vec3(9.5, -9, 6), vec3(11., 9., 12)), 8.); vec2 r = vec2(sk, 1.);
  float j = 0.;
#ifdef M_OPEN
  j = 8.;
#elif defined(M_O) || defined(M_GRIN)
  j = 3.;
#elif defined(M_GRIT)
  j = 1.5;
#endif
  float puffK = 1.;
#ifdef M_PUFF
  puffK = 1.35;
#endif
  float sn = ell(p - SN, vec3(16.5 * puffK, 10.2, 13.5)); sn = smin(sn, ell(p - SN - vec3(0, -5. - j, -1.), vec3(12.5, 6.5 + j * .3, 10.)), 6.); r = SU(r, vec2(sn, 2.), 6.);
  vec3 m = p - SN;
#ifdef M_SMUG
  float my = m.y + 4.6 - (m.x + 2.) * (m.x + 2.) * .02 - m.x * .16; float line = max(length(vec2(my, m.z - sqrt(max(0., 1. - m.x * m.x / 260.)) * 12.)) - 1., abs(m.x) - 11.5); r.x = max(r.x, -line * .8); if (line < .95 && r.y > 1.5) r.y = 6.;
#endif
#ifdef M_PUFF
  float cav = ell(m - vec3(0, -5.4, 12.), vec3(2.6, 2.2, 4.)); if (-cav > r.x) r = vec2(-cav, 6.);
#endif
#ifdef M_OPEN
  float cav = max(ell(m - vec3(0, -8.4, 9.), vec3(11.4, 8.6, 9.)), m.y + 3.8 - m.x * m.x * .03); if (-cav > r.x) r = vec2(-cav, 6.); r = U(r, vec2(max(ell(m - vec3(0, -16., 6.5), vec3(8.4, 5.6, 7.)), cav - .4), 7.)); r = U(r, vec2(max(box(m - vec3(0, -4.4, 9.8), vec3(6., 2.3, 2.2), 1.), cav - .2), 8.));
#endif
#ifdef M_O
  float cav = ell(m - vec3(0, -7., 10.), vec3(5., 5.6, 7.)); if (-cav > r.x) r = vec2(-cav, 6.); r = U(r, vec2(max(ell(m - vec3(0, -11., 7.), vec3(4., 2.8, 6.)), cav - .3), 7.));
#endif
#ifdef M_GRIT
  vec3 g = m; g.y += 6. + sin(m.x * .6) * .5; float cav = box(g - vec3(0, 0, 9.), vec3(11.4, 3.9, 8.), 3.4); if (-cav > r.x) r = vec2(-cav, 8.); r = U(r, vec2(max(ell(g - vec3(0, 0, 1.), vec3(12.4, 6., 10.6)), cav), 8.));
#endif
#ifdef M_GRIN
  float k = m.x * m.x * .03 + m.x * .1; float cav = max(ell(m - vec3(0, -4.8, 9.), vec3(13.6, 7.2, 9.)), m.y + 3.4 - k); if (-cav > r.x) r = vec2(-cav, 6.); r = U(r, vec2(max(ell(m - vec3(0, -2.4 + k, 2.), vec3(13.4, 5.4, 10.)), cav), 8.)); r = U(r, vec2(max(ell(m - vec3(0, -11.4, 6.), vec3(8., 4.4, 6.)), cav), 7.));
#endif
  float nose = ell(p - vec3(0, -2.6, 29.4), vec3(7.2, 4.4, 4.)); nose = smin(nose, ell(p - vec3(0, -6., 29.4), vec3(3., 3.4, 3.)), 3.); nose = smax(nose, -(length((s - vec3(3.6, -3.4, 33.)) / vec3(1.7, 1.1, 2.)) - 1.) * 1.1, 1.); r = U(r, vec2(nose, 3.));
  vec3 e = eyeP(s); if (LID == 5) e /= 1.3; float ey = ell(e, vec3(7.8, 8.6, 7.)) * (LID == 5 ? 1.25 : 1.); r = U(r, vec2(ey, 4.));
  float lidY = LID == 5 ? 30. : LID == 4 ? -.8 + e.x * .06 : LID > 0 ? -20. : 3.2 + e.x * .06; float up = max(ell(e, vec3(9., 9.8, 8.2)), lidY - e.y); r = U(r, vec2(smax(up, -ey - .2, .9), LID > 0 ? 9. : 1.5));
  // шапка шерсти
  float w = 1e3; for (float i = 0.; i < 9.; i++) { float a = (i - 4.) * .62; vec3 c = i < 6.5 ? vec3(sin((i - 3.) * .72) * 19., 15. + cos((i - 3.) * .72) * 6.5, 4. - abs(i - 3.) * 2.2) : vec3((i - 7.5) * 15., 20., -10.); float R = 9.6 - abs(i < 6.5 ? i - 3. : 1.) * .7; vec3 q = p - c; q = ry(q, c.x * .035); q = rx(q, -.5); w = smin(w, curl(q, R, i * 2.1, .75), 1.6); }
  w = smin(w, curl(ry(s - vec3(19.5, -3., 1.), .9), 8., 1., .7), 1.6); w = smin(w, curl(ry(s - vec3(18., -13., -1.), .9), 7.4, 3., .7), 1.6); w = smin(w, ell(p - vec3(0, 2., -10.), vec3(23., 21., 17.)), 5.); r = U(r, vec2(w, 10.));
  vec2 er = bez(s, vec3(20, 0, 4), vec3(31, -1, 7), vec3(36, -11, 6)); r = U(r, vec2((er.x - 5.6 * sqrt(sat(sin(er.y * 2.7 + .35)))) * .7, 1.));                  // уши торчат из-под рогов
  return U(r, horns(s));
}
vec2 map(vec3 p) { vec2 r = model(ry(p, YAW)); r.x *= .88; return r; }
void mat(float id, vec3 v, vec3 n, inout M m) {
  ${only}
  vec3 p = ry(v, YAW), s = vec3(abs(p.x), p.yz), e = eyeP(s); float b = fbm(p * .16);
  if (id < 1.4) { m.c = mix(hex(${SKIN}), hex(${DEEP}), sat((p.y - 6.) * .05 + (b - .5) * .6)); m.sss = .2; m.rim = .9; m.spec = .15; }
  else if (id < 1.8) { m.c = mix(hex(${SKIN}), hex(${DEEP}), .45); m.spec = .35; m.gloss = 20.; m.rim = .7; }
  else if (id < 2.5) { m.c = mix(hex(${PALE}), hex(0xf08a78), sat(-(p.y + 9.) * .06)); vec2 ch = s.xy - vec2(12.4, -9.); m.c = mix(m.c, hex(0xff6f6a), smoothstep(6.5, 1., length(ch)) * .5); m.sss = .3; m.rim = .7; m.spec = .18; m.gloss = 18.; }
  else if (id < 3.5) { m.c = hex(0x5e1f45); m.spec = 1.4; m.gloss = 40.; m.rim = 1.2; }
  else if (id < 4.5) { m.c = mix(hex(0xffffff), hex(0xc4cdf0), smoothstep(3., -9., e.y)); m.spec = .5; m.gloss = 60.; m.rim = .15; m.glow = .32; }
  else if (id < 5.2) brass(p, n, m); else if (id < 5.6) { brass(p, n, m); m.c = hex(0xffd98a); }
  else if (id < 6.5) { m.c = hex(0x4f1236); m.rim = 0.; m.glow = .35; }
  else if (id < 7.5) { m.c = hex(0xff7480); m.spec = .6; m.gloss = 30.; m.rim = .2; m.glow = .3; }
  else if (id < 8.5) { m.c = hex(0xfffaf0); m.spec = .5; m.gloss = 40.; m.glow = .35; m.rim = 0.; ${mouth === 'M_GRIT' ? 'vec3 g = p - SN; g.y += 6. + sin(g.x * .6) * .5; m.c = mix(m.c, hex(0x8a3560), max(smoothstep(.6, .15, abs(g.y)), smoothstep(.55, .15, abs(rep(g.x, 5.2))) * .8));' : 'm.c = mix(m.c, hex(0xb58aa0), smoothstep(.5, .1, abs(rep(p.x, 6.))) * .5);'} }
  else if (id < 9.5) { m.c = mix(hex(${SKIN}), hex(0xd9686a), sat(.4 - e.y * .07)); m.spec = .3; m.gloss = 20.; m.rim = .5; float a = LID == 1 ? e.y + 3.4 - e.x * e.x * .05 : LID == 2 ? e.y - 2. + e.x * e.x * .1 : abs(e.y + .2) - (e.x + 6.) * .4; if (LID == 4) a = e.y + .8 - e.x * .06; float w = LID == 3 ? smoothstep(1.6, .8, abs(a)) * step(abs(e.x), 6.) : smoothstep(1.6, .7, abs(a)) * step(abs(e.x), 7.2); m.c = mix(m.c, hex(0x3f1034), w); }
  else { m.c = mix(hex(${WOOL}), hex(${SHADE}), sat(.12 - p.y * .012 + (b - .5) * .5)); m.sss = .45; m.rim = .9; m.spec = .05; }
}`;
const mouthOnly = `{ vec3 q = ry(v, YAW) - SN; if (length((q - vec3(0., -5., 0.)) * vec3(.66, .84, .6)) > 13.8 || q.z < -6. || (id > 3.6 && id < 5.6) || id > 1.45 && id < 1.8 || id > 9.5) discard; }`;
const mouth = (n, m) => turned(`h.rM${n}`, { w: 66, h: 52, at: [-33, -40], ink: 0, glsl: HEAD({ mouth: m, only: mouthOnly }) });
const lids = (n, l) => turned(`h.rL${n}`, { w: 64, h: 34, at: [-32, -10], ink: l === 5 ? 1.1 : .5, glsl: HEAD({ lid: l, only: l === 5 ? 'if (id < 3.6 || id > 4.4) discard;' : 'if (id < 8.8 || id > 9.5) discard;' }) });

// Облако: завитки по эллипсоиду
const WOOLS = (n, rx, ry_, rz, r0, r1) => FUR + /* glsl */`
vec2 map(vec3 p) { float w = ell(p, vec3(${rx - 4}., ${ry_ - 4}., ${rz - 4}.));
  for (float i = 0.; i < ${n}.; i++) { float y = 1. - (i + .5) / ${n}. * 2., a = i * 2.39996 + .4, k = sqrt(1. - y * y); vec3 c = vec3(cos(a) * k, y, sin(a) * k); if (c.z < -.45) continue; float R = mix(${r0}., ${r1}., h11(i + 2.)); vec3 q = p - c * vec3(${rx - 7}., ${ry_ - 7}., ${rz - 7}.); if (length(q) > R + 9.) { w = min(w, length(q) - R); continue; } vec3 N = normalize(c * vec3(1., 1., 1.) + vec3(0, .15, .5)), X = normalize(cross(vec3(0, 1, 0), N) + vec3(1e-3, 0, 0)), Y = cross(N, X); w = smin(w, curl(vec3(dot(q, X), dot(q, Y), dot(q, N)), R, h11(i + 9.) * 6.3, .95), 1.8); }
  return vec2((w - (fbm(p * .3) - .5) * 1.2) * .82, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { float b = fbm(p * .09); m.c = mix(hex(${WOOL}), hex(${SHADE}), sat(.3 - p.y / ${(ry_ * 1.5).toFixed(1)} + (b - .5) * .8)); m.c = mix(m.c, hex(0xb98ac8), smoothstep(.0, -1.1, p.y / ${ry_}.) * .6); m.sss = .45; m.rim = .95; m.spec = .05; }`;
const BOOT = /* glsl */`
vec2 map(vec3 v) { vec3 p = ry(v, YAW); float d = ell(p - vec3(0, -6., 8.), vec3(12.4, 10., 16.)); d = smin(d, cyl(p - vec3(0, -1, -1), 8., 9.4, 2.), 5.); d = smax(d, -p.y - 11.6, 1.5); vec2 r = vec2(d, 1.);
  vec3 q = p - vec3(0, -13.4, 7.); float o = length(q.xz / vec2(14.2, 19.4)); float cut = max(0., 1.2 * step(.5, fract(atan(q.x, q.z) * 3.6))); r = U(r, vec2(smax((o - 1.) * 13.5, abs(q.y) - 3.1, 1.4) * .75, 2.));
  r = U(r, vec2(smax(ell(p - vec3(0, -6.8, 16.), vec3(11.8, 9.4, 10.)), 11. - p.z + p.y * .2, 1.), 3.)); r = U(r, vec2(tor(p - vec3(0, 7.4, -1), 9.2, 3.), 4.));
  r = U(r, vec2(smax(abs(length((p - vec3(0, -6., 8.)) / vec3(12.4, 10., 16.)) - 1.04) * 11. - .9, abs(p.z - 5. + p.y * .3) - 2.6, .6) * .7, 5.)); r = U(r, vec2(length(vec2(abs(max(abs(p.x), abs(p.y - 3.) * 1.) - 3.6) , p.z - 10.6 - p.y * -.4)) - 1.3, 3.)); return r; }
void mat(float id, vec3 v, vec3 n, inout M m) { m.rim = 1.; float b = fbm(v * .15); if (id < 1.5) { m.c = mix(hex(0xc2502f), hex(0x8a2f3a), b); m.spec = .6; m.gloss = 20.; } else if (id < 2.5) { m.c = hex(0xffe9c4); m.spec = .2; } else if (id < 3.5) { m.c = hex(${BRASS}); m.metal = .85; m.spec = 1.; m.gloss = 40.; } else if (id < 4.5) { m.c = hex(${WOOL}); m.sss = .4; } else { m.c = hex(0x6b2440); m.spec = .4; } }`;
const FIST = /* glsl */`vec2 map(vec3 p) { float d = ell(p - vec3(0, -11, 0), vec3(12., 11., 10.5)); d = smin(d, cap(p, vec3(0, 2, 0), vec3(0, -4, 0), 6.6), 4.); d = smin(d, cap(p, vec3(8.8, -6, 5.), vec3(3., -11., 10.4), 4.4), 1.6); d -= sin(p.y * 1.5 + sin(p.x * 1.5) * .8) * .22; return vec2(d * .9, 1.); }` + HAND_MAT;
const PALM = /* glsl */`vec2 map(vec3 p) { float d = ell(p - vec3(-1., -14.6, 0), vec3(11.6, 13.4, 5.8)); d = smin(d, cap(p, vec3(0, 2, 0), vec3(0, -4, 0), 6.4), 4.); d = smin(d, cap(p, vec3(7., -8, 1.), vec3(17., -13.6, 2.), 4.6), 2.6); d -= sin(p.y * 1.5 + sin(p.x * 1.5) * .8) * .22; return vec2(d * .9, 1.); }` + HAND_MAT;
const FLAT = /* glsl */`vec2 map(vec3 p) { float d = ell(p - vec3(-.5, -13., 0), vec3(9.6, 12.4, 7.4)); d = smin(d, cap(p, vec3(0, 2, 0), vec3(0, -4, 0), 6.4), 4.); d = smin(d, cap(p, vec3(6., -7, 3.), vec3(11.6, -14.6, 6.), 4.2), 2.2); d -= sin(p.y * 1.5 + sin(p.x * 1.5) * .8) * .22; return vec2(d * .9, 1.); }` + HAND_MAT;
// Клубок: шар шерсти, рог улиткой сбоку
const BALL = FUR + /* glsl */`
vec2 map(vec3 p) { float w = ell(p, vec3(33., 33., 24.)); for (float i = 0.; i < 20.; i++) { float ring = i < 12. ? 0. : 1., n = ring < .5 ? 12. : 8., a = (i - ring * 12.) / n * TAU + ring * .3; float l = ring < .5 ? 29. : 21.; vec3 c = vec3(cos(a) * l, sin(a) * l, ring < .5 ? 3. : 15.); float R = ring < .5 ? 10.4 : 10.; vec3 q = p - c; vec3 N = normalize(c * vec3(.6, .6, 1.) + vec3(0, 0, 14.)), X = normalize(cross(vec3(0, 1, 0), N)), Y = cross(N, X); w = smin(w, curl(vec3(dot(q, X), dot(q, Y), dot(q, N)), R, a * 2.3, .95), 1.8); } vec2 r = vec2(w * .82, 1.);
  float a = atan(p.y, p.x), l = length(p.xy), d = 1e3; for (float k = 0.; k < 3.; k++) { float th = a + TAU * k; if (th < 0. || th > 12.) continue; float R = 1.4 + th * 1.62, tr = mix(3., 4.6, th / 12.); d = min(d, length(vec2(l - R, p.z - 27.)) - tr); }
  float ea = 12. - TAU * 2.; vec3 e = vec3(cos(ea), sin(ea), 0.) * 20.8, ax = normalize(vec3(-sin(ea), cos(ea), 0.) + vec3(cos(ea), sin(ea), 0.) * .4 + vec3(0, 0, .25)); vec3 q = p - vec3(e.xy, 27.); vec3 X = normalize(cross(ax, vec3(0, 0, 1))), Z = cross(X, ax); q = vec3(dot(q, X), dot(q, ax), dot(q, Z)); d = min(d, horn(q, 21., 4.2, 12.5, 1.)); return U(r, vec2(d * .85, 2.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { float b = fbm(p * .09); if (id < 1.5) { m.c = mix(hex(${WOOL}), hex(${SHADE}), sat(length(p.xy) / 90. + (b - .5) * .7)); m.sss = .45; m.rim = .95; } else { m.c = hex(${BRASS}); m.metal = .8; m.spec = 1.2; m.gloss = 44.; } }`;

export const RAM = [
  ...turned('h.rHead', { w: 134, h: 90, at: [-67, -32], glsl: HEAD() }),
  ...mouth('Open', 'M_OPEN'), ...mouth('O', 'M_O'), ...mouth('Grit', 'M_GRIT'), ...mouth('Grin', 'M_GRIN'), ...mouth('Puff', 'M_PUFF'),
  ...lids('Shut', 1), ...lids('Joy', 2), ...lids('Ouch', 3), ...lids('Half', 4), ...lids('Wide', 5),
  HERO({ name: 'h.rBody', w: 108, h: 92, at: [-54, -46], glsl: WOOLS(30, 41, 33, 33, 11, 15) }),
  HERO({ name: 'h.rPuff', w: 40, h: 40, at: [-20, -20], glsl: WOOLS(9, 13, 13, 12, 8, 9) }),
  ...turned('h.rBoot', { w: 66, h: 38, at: [-33, -18], glsl: BOOT }, [-62, 0, 62]),
  HERO({ name: 'h.rArm', w: 22, h: 48, at: [-11, -47], light: SOFT, glsl: TUBE('6.6', '6.2', 46, SKIN, '0xd9686a') }),
  HERO({ name: 'h.rLeg', w: 26, h: 44, at: [-13, -43], light: SOFT, glsl: TUBE('9.', '8.', 42, DEEP, SKIN) }),
  HERO({ name: 'h.rBall', w: 100, h: 100, at: [-50, -50], light: SOFT, glsl: BALL }),
  HERO({ name: 'h.rFist', w: 36, h: 32, at: [-16, -26], glsl: FIST }), HERO({ name: 'h.rPalm', w: 48, h: 38, at: [-18, -32], glsl: PALM }), HERO({ name: 'h.rFlat', w: 38, h: 36, at: [-16, -30], glsl: FLAT }),
];

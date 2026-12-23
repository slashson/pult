// Дальние планы «Тихого часа»: луна в колпаке, город-спальня, башни из перин, часы-великаны, балдахины, облака
import { W, LIT } from './chas-lib.js';
const both = (o, k) => [W(o), LIT(o, k)];
// Башня из перин. Слой: супер-круглая подушка, повёрнутая как попало
const STACK = /* glsl */`
vec4 lay(float i, float H, float R0, float R1, float n) { float k = i / n, h = h11(i * 3.7 + R0); return vec4((h - .5) * R0 * .16, mix(R0, R1, k) * (.92 + .16 * h11(i + 9.)), h * 3., h); }
float stack(vec3 p, float H, float R0, float R1, float n) {
  float c = clamp(floor(p.y / H), 0., n - 1.), d = 1e3; for (float k = -1.; k <= 1.; k++) { float i = c + k; if (i < 0. || i >= n) continue; vec4 L = lay(i, H, R0, R1, n); vec3 q = p - vec3(L.x, (i + .5) * H, 0.); q = ry(q, L.z); vec2 a = abs(q.xz); float s = pow(pow(a.x, 3.2) + pow(a.y, 3.2) + .01, 1. / 3.2); float e = length(vec2(max(s - L.y + H * .5, 0.), q.y)) - H * .56; e += sin(atan(q.z, q.x) * (14. + 6. * L.w)) * 2.4 * smoothstep(.12, .5, abs(q.y) / H); d = smin(d, e, 5.); } return d; }
vec3 bed(vec3 p, float H, float R0, float R1, float n) { float i = clamp(floor(p.y / H), 0., n - 1.); vec4 L = lay(i, H, R0, R1, n); vec3 q = ry(p - vec3(L.x, 0., 0.), L.z); float a = atan(q.z, q.x), v = fract(p.y / H), h = h11(i * 5.1 + R1); float w = h11(i * 2.3 + 4.);
  vec3 b = pal(h * 3.3 + .1), c; if (w < .35) c = tick(a * 5.5, mix(b, hex(0xfff0d8), .55), b * .55); else if (w < .7) { vec2 u = vec2(a * 3.2, v * 2.); vec2 f = fract(u); c = cloth(f, h21(floor(u) + i * 7. + 40.)); vec2 e = min(f, 1. - f); c *= mix(.62, 1., smoothstep(.0, .07, min(e.x, e.y))); } else { vec2 g = fract(vec2(a * 5., v * 2.5)) - .5; c = mix(b, hex(0xffe6a8), smoothstep(.2, .12, length(g)) * .8); }
  return c * mix(.62, 1., smoothstep(0., .22, min(v, 1. - v))); }
// Ночной колпак крышей: A основание, B изгиб, C кончик
vec2 kolpak(vec3 p, vec3 A, vec3 B, vec3 C, float R, float id) { vec2 b = bez(p, A, B, C); float d = (b.x - mix(R, R * .07, pow(b.y, .8))) * .75; vec2 r = vec2(d, id + sat(b.y) * .9); vec3 q = p - A; r = U(r, vec2(length(vec2(length(q.xz) - R * .95, q.y)) - R * .2 - noise(p * 14. / R) * R * .06, id + 1.)); return U(r, vec2(sph(p - C + vec3(0, R * .14, 0), R * .26) - noise(p * 16. / R) * R * .06, id + 1.)); }`;
const TOWER = { name: 'tower', w: 760, h: 1300, at: [-330, -30], k: .9, deep: 700, pitch: .1, ink: .8, fade: 90, glsl: STACK + /* glsl */`
const vec3 WN[5] = vec3[5](vec3(-24, 318, 44), vec3(66, 548, 34), vec3(-66, 662, 30), vec3(16, 846, 32), vec3(238, 640, 24));
vec2 wins(vec3 p) { vec2 r = vec2(1e3, 0.); for (int i = 0; i < 5; i++) { vec3 w = WN[i]; float z = i == 4 ? 92. : mix(226., 158., w.y / 1000.); vec3 q = p - vec3(w.xy, z); q = ry(q, -(i == 4 ? 0. : w.x / 260.)); float l = length(q.xy); r = U(r, vec2(length(vec2(l - w.z, q.z)) - 7., 20.)); r = U(r, vec2(max(l - w.z, abs(q.z) - 3.), 21.)); r = U(r, vec2(max(abs(l - w.z) - 5., abs(q.z + 40.) - 40.), 25.)); r = U(r, vec2(max(max(min(abs(q.x), abs(q.y)) - 2.4, l - w.z), abs(q.z) - 5.), 20.)); } return r; }
vec2 map(vec3 p) {
  vec2 r = vec2(stack(p, 112., 208., 128., 9.) * .8, 1.);
  // лента крест-накрест и бант
  vec4 L = lay(clamp(floor(p.y / 112.), 0., 8.), 112., 208., 128., 9.); float band = abs(p.x - 128. + p.y * .06) - 13.; r = U(r, vec2(max(max(r.x / .8 - 5., band), max(-p.z, p.y - 1000.)) * .6, 22.));
  vec3 b = p - vec3(98, 474, 172); vec3 bb = vec3(abs(b.x), b.yz); r = U(r, vec2((length(vec2(length((bb - vec3(38, 12, 0)).xy * vec2(.72, 1.)) - 22., b.z)) - 9.) * .7, 22.)); r = U(r, vec2(ell(b, vec3(17, 15, 14)), 22.)); r = U(r, vec2(max(cone(bb, vec3(4, -6, 0), vec3(36, -96, -4), 8., 16.), abs(b.z) - 6.) * .8, 22.));
  // боковая башенка на валике
  r = U(r, vec2(cone(p, vec3(100, 500, 20), vec3(250, 520, 20), 46., 54.) - 2. * sin(p.x * .3), 23.)); r = U(r, vec2(stack(p - vec3(238, 548, 14), 64., 78., 60., 3.) * .8, 2.));
  r = U(r, kolpak(p, vec3(236, 744, 14), vec3(250, 860, 14), vec3(340, 800, 30), 58., 12.));
  r = U(r, kolpak(p, vec3(4, 1010, 0), vec3(20, 1250, 0), vec3(-190, 1130, 50), 128., 10.));
  r = U(r, wins(p));
  // дверь
  vec3 dq = p - vec3(40, 78, 212); float dr = max(length(vec2(dq.x, max(dq.y - 20., 0.))) - 44., abs(dq.z) - 10.); dr = max(dr, -dq.y - 80.); r = U(r, vec2(dr, 24.)); r = U(r, vec2(max(abs(length(vec2(dq.x, max(dq.y - 20., 0.))) - 48.) - 6., max(abs(dq.z) - 14., -dq.y - 80.)), 25.)); r = U(r, vec2(sph(dq - vec3(26, -6, 12), 5.), 20.));
  // лампочки по швам
  for (float i = 2.; i < 9.; i += 2.) { vec4 A = lay(i, 112., 208., 128., 9.); vec3 q = p - vec3(A.x, i * 112., 0.); float a = atan(q.z, q.x), n = 22.; float s = (fract(a / TAU * n) - .5) * TAU / n, R = A.y + 14.; r = U(r, vec2((length(vec3(length(q.xz) - R, q.y + 8. + 16. * cos(a * 5.5), s * R)) - 8.5) * .75, 30. + mod(floor(a / TAU * n) + i, 5.) * .19)); }
  return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float a = fbm(p * .02);
#ifdef LIT
  float g = 1e3; for (int i = 0; i < 5; i++) g = min(g, length(p.xy - WN[i].xy) - WN[i].z); vec3 warm = hex(0xff8a34) * .3 * exp(-max(g, 0.) / 26.) * step(0., p.z);
  if (id > 29.) lit(m, bulb((id - 30.) * 1.05 + .02)); else if (id > 20.5 && id < 21.5) lit(m, mix(hex(0xffe08a), hex(0xff9a3a), sat(length(p.xy - WN[0].xy) * 0. + a))); else lit(m, warm); return;
#endif
  if (id < 1.5) { m.c = bed(p, 112., 208., 128., 9.) * (.8 + a * .4); m.rim = .9; m.sss = .1; } else if (id < 2.5) { m.c = bed(p - vec3(238, 548, 14), 64., 78., 60., 3.); m.rim = .9; }
  else if (id < 11. || (id >= 12. && id < 13.)) { float u = fract(id); vec3 A = id < 11.5 ? hex(0x3a4c9c) : hex(0xc63f58), B = hex(0xf6e2bc); m.c = mix(A, B, smoothstep(.06, .0, abs(fract(u * 7.) - .5) - .22)); m.rim = 1.; }
  else if (id < 15.) { m.c = hex(0xfff0dc); m.sss = .4; m.rim = 1.; } else if (id < 20.5) brass(m, .6); else if (id < 21.5) { m.c = hex(0x2a3a6e); m.spec = .8; m.gloss = 50.; } else if (id < 22.5) { m.c = mix(hex(0xc8323e), hex(0xff7464), a); m.spec = .4; m.rim = 1.; } else if (id < 23.5) { m.c = mix(hex(0xf6e2c4), hex(0x2f9a9c), step(.5, fract(p.x / 24.))); } else if (id < 24.5) { m.c = wood(p * .03, hex(0x7a3a2a), hex(0xc8743a)); } else if (id < 25.5) { m.c = hex(0xf6e2c4); } else { m.c = hex(0xe8d8c8); m.spec = .6; }
}` };
// Город вдали
const CITY = { name: 'city', w: 1640, h: 900, at: [-820, 0], k: .62, deep: 900, pitch: .04, paint: 1.2, fade: 120, glsl: STACK + /* glsl */`
vec2 one(vec3 p, float x, float z, float H, float R, float n, float lean) { p -= vec3(x, 0., z); float T = H * n; vec2 r = vec2(stack(p, H, R, R * .66, n) * .8, 1. + fract(x * .013) * .9); return U(r, kolpak(p, vec3(0, T + 4., 0), vec3(lean * .1, T + R * 1.7, 0), vec3(lean, T + R * .9, 10), R * .66, 3.)); }
vec2 clk(vec3 p, float x, float H) { p -= vec3(x, 0., -20.); vec2 r = vec2(box(p - vec3(0, H * .5, 0), vec3(46, H * .5, 40), 6.), 6.); r = U(r, vec2(box(p - vec3(0, H + 40., 0), vec3(62, 56, 46), 10.), 6.)); vec3 q = p - vec3(0, H + 42., 46); r = U(r, vec2(max(length(q.xy) - 44., abs(q.z) - 5.), 7.)); r = U(r, vec2(length(vec2(length(q.xy) - 44., q.z)) - 5., 8.)); r = U(r, vec2(cone(p, vec3(0, H + 96., 0), vec3(0, H + 190., 0), 60., 4.), 6.)); return r; }
vec2 map(vec3 p) { vec2 r = one(p, -600., -60., 74., 86., 6., 110.); r = U(r, one(p, -330., 40., 62., 74., 5., -90.)); r = U(r, one(p, -60., -80., 84., 100., 7., -130.)); r = U(r, clk(p, 180., 430.)); r = U(r, one(p, 390., 30., 70., 84., 5., 100.)); r = U(r, one(p, 640., -40., 78., 88., 6., -100.));
  // верёвки с бельём между башнями
  float y = 330. + 40. * cos((p.x + 200.) / 270. * PI); float ln = length(vec2(p.y - y + (abs(p.x + 195.) < 140. ? 0. : 1e3), p.z)) - 2.; r = U(r, vec2(ln * .5, 6.)); return r; }
float win(vec3 p, out float h) { vec2 u = vec2(p.x / 46., p.y / 62.), c = floor(u), f = (fract(u) - .5) * vec2(46, 62); h = h21(c + 3.); return h < .6 ? 1e3 : length(vec2(f.x, max(abs(f.y) - 5., 0.))) - 8.; }
void mat(float id, vec3 p, vec3 n, inout M m) { float h, w = win(p, h); bool body = id < 2. || (id > 5.5 && id < 6.5);
#ifdef LIT
  if (id > 6.5 && id < 7.5) lit(m, hex(0xffd888)); else if (body && w < 0. && n.z > .3) lit(m, mix(hex(0xffc860), hex(0xff8a4a), fract(h * 9.))); else lit(m, body ? hex(0xff8a3a) * .25 * exp(-max(w, 0.) / 9.) * step(.3, n.z) : vec3(0.)); return;
#endif
  if (id < 2.) { float T[5] = float[5](74., 62., 84., 70., 78.); int k = p.x < -460. ? 0 : p.x < -200. ? 1 : p.x < 100. ? 2 : p.x < 520. ? 3 : 4; float i = floor(p.y / T[k]); m.c = mix(pal(fract(id) * 5. + i * .21), hex(0xe0b8c8), .35); } else if (id < 3.95) { m.c = mix(hex(0x5a54a8), hex(0xf0d8c0), step(.5, fract((id - 3.) * 6.))); } else if (id < 5.5) m.c = hex(0xfff0dc); else if (id < 6.5) m.c = hex(0x8a5268); else if (id < 7.5) m.c = hex(0xf4e0c0); else m.c = hex(0xd89a4a); if (body && w < 0.) m.c = hex(0x3a3c70); }` };
// Напольные часы-великан: вместо стволов у края. Маятник отдельно
const TALL = { name: 'tall', w: 460, h: 1560, at: [-230, 0], k: .82, deep: 700, pitch: 0, ink: .8, fade: 60, glsl: /* glsl */`
vec2 map(vec3 p) {
  vec3 q = vec3(abs(p.x), p.yz); vec2 r = vec2(box(p - vec3(0, 90, 0), vec3(196, 120, 100), 12.), 1.); r = U(r, vec2(box(p - vec3(0, 214, 0), vec3(208, 16, 112), 10.), 1.2)); r = U(r, vec2(box(q - vec3(0, 92, 98), vec3(150, 78, 10), 10.), 1.4));
  float cs = box(p - vec3(0, 620, -10), vec3(150, 400, 84), 8.); cs = max(cs, -box(p - vec3(0, 620, 80), vec3(104, 356, 70), 20.)); r = U(r, vec2(cs, 1.)); r = U(r, vec2(box(p - vec3(0, 620, -26), vec3(120, 380, 10), 2.), 3.));
  float a = atan(p.z - 66., q.x - 168.); r = U(r, vec2((length(q.xz - vec2(168, 60)) - 20. - 3.5 * sin(a * 3. + p.y * .07)) * .7 + max(0., abs(p.y - 620.) - 350.), 1.)); for (float s = -1.; s <= 1.; s += 2.) r = U(r, vec2(length(vec2(length(q.xz - vec2(168, 60)) - 24., p.y - 620. - s * 356.)) - 7., 2.));
  r = U(r, vec2(box(p - vec3(0, 1032, 0), vec3(212, 18, 116), 10.), 1.2)); r = U(r, vec2(box(p - vec3(0, 1220, 0), vec3(186, 176, 96), 14.), 1.));
  vec3 f = p - vec3(0, 1222, 96); float l = length(f.xy); r = U(r, vec2(max(l - 146., abs(f.z) - 8.), 4.)); r = U(r, vec2(length(vec2(l - 150., f.z)) - 13., 2.)); r = U(r, vec2(cap(f, vec3(0, 0, 14), vec3(-58, -34, 14), 6.), 5.)); r = U(r, vec2(cap(f, vec3(0, 0, 18), vec3(94, -40, 18), 4.5), 5.)); r = U(r, vec2(ell(f - vec3(0, 0, 18), vec3(12, 12, 10)), 2.));
  r = U(r, vec2(box(p - vec3(0, 1410, 0), vec3(214, 18, 118), 10.), 1.2)); float sc = length(vec2(length(q.xy - vec2(118, 1470)) - 44., p.z - 30.)) - 24.; r = U(r, vec2(sc, 1.)); r = U(r, vec2(ell(q - vec3(118, 1470, 50), vec3(18, 18, 14)), 2.)); r = U(r, vec2(cone(p, vec3(0, 1420, 20), vec3(0, 1500, 20), 40., 14.), 1.)); r = U(r, vec2(sph(p - vec3(0, 1522, 20), 24.), 2.));
  // заткнутый ключом-подушкой бой: повязка на циферблате
  return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  vec3 f = p - vec3(0, 1222, 96); float l = length(f.xy), a = atan(f.x, f.y);
#ifdef LIT
  if (id > 3.5 && id < 4.5) lit(m, hex(0xffa040) * .2); else if (id > 2.5 && id < 3.5) lit(m, hex(0xff9a3a) * mix(.25, 1., exp(-pow((p.y - 470.) / 190., 2.)))); else if (id < 1.05 && abs(p.y - 620.) < 380. && abs(p.x) < 150.) lit(m, hex(0xff8a3a) * .2); else lit(m, vec3(0.)); return;
#endif
  if (id < 1.9) { m.c = wood(vec3(p.y * .012, p.x * .02, p.z * .02), hex(0x5a2434), hex(0xb8623c)); if (id > 1.3) m.c *= 1.15; m.spec = .5; m.gloss = 34.; m.rim = .9; } else if (id < 2.5) brass(m, .6); else if (id < 3.5) { m.c = mix(hex(0x3a2450), hex(0x5a3468), fbm(p * .02)); vec2 g = fract(p.xy / 58.) - .5; m.c = mix(m.c, hex(0xd8a04a), smoothstep(.1, .05, length(g))); }
  else if (id < 4.5) { m.c = hex(0xf4e2bf); float t = abs(fract(a / TAU * 12.) - .5), t2 = abs(fract(a / TAU * 60.) - .5); m.c = mix(m.c, hex(0x4a2038), max(step(.44, t) * step(104., l) * step(l, 128.), step(.36, t2) * step(132., l) * step(l, 137.))); vec2 e = vec2(abs(f.x) - 48., f.y - 40.); float ey = abs(length(e * vec2(1., 1.2)) - 24.) - 3.6; m.c = mix(m.c, hex(0x4a2038), step(ey, 0.) * step(e.y, -4.)); m.c = mix(m.c, hex(0xf09a8a), smoothstep(26., 8., length(vec2(abs(f.x) - 78., f.y + 2.))) * .7); m.sss = .1; } else m.c = hex(0x3a1c34); }` };
export const FAR = [
  // Луна спит в колпаке. Глаза отдельно: во сне их нет (см. world-chas.js)
  W({ name: 'moon', w: 640, h: 620, at: [-240, -240], k: .9, deep: 500, pitch: 0, ink: 0, glsl: STACK + /* glsl */`
vec2 map(vec3 p) { const vec3 KR[6] = vec3[6](vec3(-162, 34, 17), vec3(-128, -112, 24), vec3(-74, -152, 13), vec3(118, -124, 28), vec3(168, 22, 20), vec3(60, -164, 15)); float cr = 0.; for (int i = 0; i < 6; i++) { float R = KR[i].z, l = length(p.xy - KR[i].xy); cr += 6. * smoothstep(R, R * .7, l) - 3. * smoothstep(6., 0., abs(l - R)); }
  float d = sph(p, 196.) + cr * step(0., p.z); d = smin(d, ell(p - vec3(4, -34, 188), vec3(30, 24, 28)), 14.); d = smin(d, ell(p - vec3(-86, -64, 138), vec3(52, 40, 44)), 30.); d = smin(d, ell(p - vec3(92, -64, 134), vec3(52, 40, 44)), 30.); vec2 r = vec2(d * .85, 1.);
  vec2 k = kolpak(p, vec3(10, 128, 6), vec3(40, 470, 0), vec3(318, 96, 40), 150., 10.); return U(r, k); }
void mat(float id, vec3 p, vec3 n, inout M m) { float a = fbm(p * .014); if (id < 1.5) { m.c = mix(hex(0xffd98c), hex(0xfff3cc), a + .2); vec2 q = vec2(abs(p.x - 4.) - 72., p.y - 26.); float ey = abs(length(q * vec2(1., 1.25)) - 34.) - 4.6; m.c = mix(m.c, hex(0x6a3a58), step(ey, 0.) * step(q.y, -6.) * step(0., p.z)); m.c = mix(m.c, hex(0xff9a7a), smoothstep(46., 10., length(vec2(abs(p.x - 4.) - 92., p.y + 54.))) * .7 * step(0., p.z)); { vec2 g = p.xy - vec2(6, -88); float sm = abs(length(g * vec2(1., 1.25)) - 40.) - 4.4; m.c = mix(m.c, hex(0x8a3a4a), step(sm, 0.) * step(g.y, -12.) * step(0., p.z)); } m.sss = .3; m.rim = .6; } else if (id < 11.) { m.c = mix(hex(0xb83a6a), hex(0xffe0b0), smoothstep(.06, .0, abs(fract(fract(id) * 8.) - .5) - .22)); m.rim = 1.; } else { m.c = hex(0xfff2e0); m.sss = .4; m.rim = 1.; } }` }),
  { name: 'moonEyes', w: 260, h: 110, at: [-126, -30], k: .9, paint: 0, draw({ x }) { for (const s of [-1, 1]) { x.save(); x.translate(4 + s * 72, 24); x.fillStyle = '#fffdf4'; x.beginPath(); x.ellipse(0, 3, 31, 24, 0, Math.PI, 0); x.ellipse(0, 3, 31, 34, 0, 0, Math.PI); x.fill(); x.fillStyle = '#3a2050'; x.beginPath(); x.ellipse(-7, 4, 15, 19, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(-12, 12, 5.5, 6.5, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(-2, -4, 3, 3.4, 0, 0, 7); x.fill(); x.strokeStyle = '#6a3a58'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.ellipse(0, 3, 33, 36, 0, .3, Math.PI - .3); x.stroke(); x.restore(); } } },
  ...both(CITY, .8), ...both(TOWER, .6), ...both(TALL, .5),
  // Маятник: висит, точка подвеса в нуле, печётся вверх ногами
  // Облако-вата
  W({ name: 'cloud', w: 1240, h: 430, at: [-620, -60], k: .5, deep: 500, pitch: .05, paint: 1.3, fade: 150, glsl: /* glsl */`
vec2 map(vec3 p) { float d = 1e3; for (float i = 0.; i < 15.; i++) { float h = h11(i + 2.), h2 = h11(i * 1.7 + 5.), u = i / 14. * 2. - 1.; float R = mix(54., 128., (1. - u * u)) * (.7 + .5 * h); d = smin(d, sph(p - vec3(u * 480., 40. + (1. - u * u) * 120. * h2, (h - .5) * 120.), R), 26.); } d = smin(d, box(p - vec3(0, -10, 0), vec3(560, 40, 60), 40.), 40.); d -= (fbm(p * .018) - .5) * 40. + (fbm(p * .05) - .5) * 14.; return vec2(d * .62, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { m.c = mix(hex(0xf2c4cc), hex(0xfff0e2), sat(p.y / 220. + n.y * .3)); m.sss = .6; m.rim = 1.2; m.spec = 0.; }` }),
];

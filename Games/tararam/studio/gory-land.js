// «Струнные горы»: земля. main: пласты лакированного дерева под ковром рыжей травы, alt: настил с ладами и медью
import { SUN, TOP, GORY, EDGE, LAND } from './gory-lib.js';
const L = GORY + LAND, EBONY = /* glsl */`vec3 ebony(vec3 p) { return mix(hex(0x3c2440), hex(0x6a3c4e), fbm(vec3(p.x * .012, p.y * .2, p.z * .2))); }`;
// Брус моста: сверху гриф с ладами и струнами, снизу лакированная шейка. x вдоль, верх в нуле
const NECK = per => EBONY + /* glsl */`
vec2 neck(vec3 p) {
  float r = length(vec2(p.z / 1.15, (p.y + 24.) * 1.)) - 27.; float bod = max(r, p.y + 13.); vec2 o = vec2(bod * .85, 1.);
  float top = max(abs(p.y + 9. + p.z * p.z * .0035) - 6.5, abs(p.z) - 37.) - 1.5; o = U(o, vec2(top * .9, 2.)); o = U(o, vec2(max(abs(p.y + 15.5) - 2.4, abs(p.z) - 39.), 3.));
  float x = rep(p.x - 32., 64.); o = U(o, vec2(length(vec2(x, p.y + 1.2 + p.z * p.z * .0035)) - 2.6 + max(abs(p.z) - 37.5, 0.), 3.));
  float z = abs(abs(p.z) - 14.) - 8.; o = U(o, vec2(length(vec2(z, p.y - 1.6 + p.z * p.z * .0035)) - 1.35, 4.)); return o;
}
void neckMat(float id, vec3 p, vec3 n, inout M m) {
  if (id < 1.5) { float g = fbm${per ? 'X' : ''}(${per ? `vec3(p.x * 1., p.y, p.z), ${per}.` + ', .05' : 'p * .05'}), f = sat(sin(p.x / 512. * TAU * 26. + g * 7.) * .5 + .5); m.c = mix(hex(0x8e3a24), hex(0xd8803a), sat(g * 1.1 + (p.y + 44.) / 90.)); m.c = mix(m.c, hex(0xf2a850), f * .3); lacquer(m, 1.); }
  else if (id < 2.5) { m.c = ebony(p); m.spec = .7; m.gloss = 30.; m.metal = .12; m.rim = 1.2; } else if (id < 3.5) { m.c = hex(0xffc04a); m.metal = .8; m.spec = 1.; m.gloss = 34.; } else { m.c = hex(0xffe9cf); m.metal = .6; m.spec = 1.; m.glow = .12; }
}`;
const GRASS = /* glsl */`
void grassMat(float y, float b, inout M m) { m.c = mix(hex(0x7a3020), hex(0xe48a34), sat(y + (b - .5) * .5)); m.c = mix(m.c, hex(0xffd898), smoothstep(.8, 1.2, y + (b - .5) * .6)); m.sss = .55; m.spec = .2; m.rim = 1.1; }
void mossMat(float y, float a, float b, inout M m) { m.c = mix(hex(0x5a2a38), hex(0xc06c34), sat(y + (b - .5) * 1.3)); m.c = mix(m.c, hex(0x76803c), smoothstep(.47, .62, a) * .8 * sat(y + .4)); m.c = mix(m.c, hex(0x8a3a50), smoothstep(.44, .34, a) * .5); m.sss = .3; m.rim = .9; }`;

// Доски, тигровый клён, медь
const WOOD = /* glsl */`
vec3 plank(vec3 p, float h) { float g = fbm(vec3(p.x * .012, p.y * .22, p.z * .22)); return mix(hex(0x6a3428), hex(0xc07c3e), smoothstep(.22, .72, g)) * (.7 + .4 * h); }
vec3 tiger(float x, float g) { float f = sat(sin(x / 512. * TAU * 24. + g * 9.) * .5 + .5); return mix(mix(hex(0x8a3c26), hex(0xc8742e), g * 1.2), hex(0xf0a850), f * .4); }
void brass(inout M m, float b) { m.c = mix(hex(0xe0923a), hex(0xffd070), b); m.metal = .85; m.spec = 1.; m.gloss = 34.; }`;
const PLANK = i => /* glsl */`
vec2 deck(vec3 p) { float i = ${i}, h = h11(i + 2.), h2 = h11(i * 2.3 + 5.), x = rep(p.x - 32., 64.); vec2 r = vec2(box(p - vec3(p.x - x, -8. + (h - .5) * 3., 0.), vec3(30.6, 7.5, 46. + h2 * 7.), 3.5), 1.); r = U(r, vec2(max(abs(p.y + 27.) - 9., abs(p.z - 22.) - 8.) - 2., 2.)); r = U(r, vec2(length(vec2(p.y + 40., p.z - 24.)) - 3.6, 3.)); return U(r, vec2(ell(vec3(x, p.y + 8., p.z - 46. - h2 * 7.), vec3(5, 5, 3)), 5.)); }
void deckMat(float id, vec3 p, inout M m) { float i = ${i}, h = h11(i * 1.7 + 2.); if (id < 1.5) { m.c = plank(vec3(p.z, p.x, p.y) + i * 37., h);  m.spec = .5; m.gloss = 30.; m.rim = 1.2; } else if (id < 2.5) { m.c = tiger(p.x, .5); lacquer(m, 1.); } else brass(m, .6); }`;

export const TERRAIN = [
  /* ---------- скала ---------- */
  EDGE({ name: 'top', glsl: L + GRASS + /* glsl */`
float hang(vec3 p) { return 26. + 40. * fbmX(vec3(p.x, 3., 0.), 1024., .016) + 34. * pow(abs(sin(p.x / 1024. * TAU * 7.5 + 1.)), 2.) * fbmX(vec3(p.x, 9., 0.), 1024., .03); }
float lay(vec3 p) { return (p.y + 9. * sin(p.x / 1024. * TAU * 2.) + 3. * sin(p.x / 1024. * TAU * 5. + 2.)) / 27.; }
vec2 map(vec3 p) {
  float n1 = smX(p, 1024., .014), n2 = fbmX(p + 40., 1024., .045), topY = 146. + (n1 - .5) * 8., face = 44. + (n1 - .5) * 34. + strat(lay(p), p.x, 3.) * 30.;
  float soil = max(smax(p.y - topY, p.z - face, 10.), -p.z - 60.); vec2 r = vec2(soil * .5, 1.);
  float H = hang(p), moss = smax(p.y - topY - 7., p.z - face - 12. + (n2 - .5) * 10., 30.); moss = smax(moss, (topY - H) - p.y, 12.); moss = smax(moss, -p.z - 64. - n2 * 20., 16.); moss -= (fbmX(p + 9., 1024., .09) - .4) * 11.; r = SU(r, vec2(moss * .62, 2.), 5.);
  float g1 = blades(p, 8., 128., 60., 34., 1., topY - 8., .35), g2 = blades(p + vec3(3, 0, 0), 11.13, 92., 8., 46., 7., topY - 2., .3), g3 = blades(p, 9.31, 110., -50., 58., 17., topY - 2., .4);
  vec3 h = vec3(p.x, topY - H * .8 - (p.y - (topY - H * .8)), p.z); float g4 = blades(h, 10.24, 100., face + 12., 30., 31., topY - H * .8 - 6., .15);
  return U(r, vec2(min(min(g1, g4), min(g2, g3)), 3.));
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float a = fbmX(p + 70., 1024., .014), b = fbmX(p, 1024., .07), g = fbmX(vec3(p.x, p.y * 16., p.z), 1024., .03), u = lay(p);
  if (id < 1.5) { m.c = stratC(u, p.x, g, 3.); lacquer(m, .7); if (amberAt(u, 3.) > .5) amber(g, m); m.c = mix(m.c, hex(0x2c1236), smoothstep(112., 46., p.y) * .92); m.glow *= smoothstep(60., 110., p.y); m.spec *= smoothstep(40., 110., p.y); }
  else if (id < 2.5) mossMat((p.y - 88.) / 62., a, b, m); else grassMat((p.y - 134.) / 46., b, m);
}` }),
  EDGE({ name: 'side', h: 210, glsl: L + GRASS + /* glsl */`
// Стена: пласты идут поперёк полосы, в мире они лежат
float lay(vec3 p) { return p.x / 1024. * 44. + 1.1 * sin(p.x / 1024. * TAU * 3.) + .2 * sin(p.x / 1024. * TAU * 8. + 1.) + (smX(p, 1024., .008) - .5) * .5; }
float layS(vec3 p) { float u = lay(p); return mod(floor(u), 44.) + fract(u); }
vec2 map(vec3 p) {
  float n1 = smX(p, 1024., .016), n2 = fbmX(p + 40., 1024., .05), s = strat(layS(p), 0., 9.), topY = 108. + (n1 - .5) * 24. + s * 44., face = 36. + (n1 - .5) * 30. + s * 32.;
  float soil = max(smax(p.y - topY, p.z - face, 18.), -p.z - 60.); vec2 r = vec2(soil * .45, 1.);
  float moss = soil - 4. - 7. * n2 + smoothstep(.62, .5, fbmX(p + 200., 1024., .012)) * 26.; return U(r, vec2(moss * .45, 2.));
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float a = fbmX(p + 70., 1024., .014), b = fbmX(p, 1024., .07), u = layS(p), g = fbm(vec3(fract(u) * 5. + floor(u) * 9., p.y * .012, p.z * .012));
  if (id < 1.5) { m.c = stratC(u, 0., g, 9.); lacquer(m, .9); if (amberAt(u, 9.) > .5) amber(g, m); m.c = mix(m.c, hex(0x4a2048), smoothstep(100., 40., p.y) * .6); }
  else mossMat((p.y - 80.) / 66., a, b, m);
}` }),
  EDGE({ name: 'under', h: 250, at: [0, -20], glsl: L + GRASS + /* glsl */`
float lay(vec3 p) { return (p.y + 9. * sin(p.x / 1024. * TAU * 3.) + 4. * sin(p.x / 1024. * TAU * 7. + 2.)) / 19.; }
// Порванные струны и колки: свисают (в полосе это вверх)
vec2 bits(vec3 p) {
  vec2 r = vec2(1e3, 0.); float c = floor(p.x / 64.); for (float k = -1.; k <= 1.; k++) { float i = X(c + k, 16.), h = h11(i + 3.), h2 = h11(i * 1.9 + 7.); vec3 b = vec3((c + k + .3 + h * .4) * 64., 108., 20. - h2 * 40.); float H = 46. + h2 * 40.;
    if (h2 > .42) { vec2 q = bez(p, b, b + vec3((h - .5) * 60., H * .8, 10.), b + vec3((h - .5) * 90., H, 0.)); r = U(r, vec2((q.x - mix(2.6, 1.6, q.y)) * .8, 4.)); vec3 e = p - b - vec3((h - .5) * 90. , H + 9., 0.); r = U(r, vec2((length(vec2(length(e.xy) - 9., e.z)) - 1.8) * .8, 4.)); }
    else if (h2 > .16) { vec3 e = rz(p - b, (h - .5) * .7); r = U(r, vec2(cone(e, vec3(0, -10, 0), vec3(0, 44, 0), 9., 6.), 5.)); r = U(r, vec2(ell(e - vec3(0, 58, 0), vec3(15, 17, 7)) * .8, 5.)); r = U(r, vec2(sph(e - vec3(0, 77, 0), 4.6), 6.)); } }
  return r;
}
vec2 map(vec3 p) {
  float n1 = smX(p, 1024., .014), s = strat(lay(p), p.x, 5.), topY = 122. + (n1 - .5) * 34., face = 34. + (n1 - .5) * 34. + s * 28.;
  float soil = max(smax(p.y - topY - strat(p.x / 1024. * 14., 0., 2.) * 22., p.z - face, 16.), -p.z - 60.); vec2 r = vec2(soil * .55, 1.);
  float g = min(blades(p, 12.8, 80., 26., 54., 5., topY - 16., .0), blades(p, 17.07, 60., -16., 44., 15., topY - 16., .0)); r = U(r, vec2(g, 2.)); return U(r, bits(p));
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float a = fbmX(p + 70., 1024., .02), b = fbmX(p, 1024., .07), g = fbmX(vec3(p.x, p.y * 16., p.z), 1024., .03), u = lay(p);
  if (id < 1.5) { m.c = stratC(u, p.x, g, 5.); lacquer(m, .7); m.c = mix(m.c, hex(0x432048), smoothstep(110., 50., p.y) * .6); }
  else if (id < 3.5) { m.c = mix(hex(0x5e2c3a), hex(0xc8803e), sat((p.y - 118.) / 60.)); m.sss = .4; } else if (id < 4.5) { m.c = hex(0xf0dfe8); m.metal = .8; m.spec = 1.; } else if (id < 5.5) { m.c = mix(hex(0x3a2038), hex(0x7a3a3c), b); lacquer(m, 1.); } else { m.c = hex(0xffd070); m.metal = .8; m.spec = 1.; }
}` }),
  // Клок травы на краю обрыва: угол в нуле, обрыв слева
  { name: 'corner', w: 240, h: 280, at: [-104, -196], pitch: .3, deep: 300, ink: .8, light: TOP, glsl: L + GRASS + /* glsl */`
vec2 map(vec3 p) {
  float n = fbm(p * .045), n2 = fbm(p * .02 + 9.); vec3 q = p - vec3(18, -26, 0); float d = ell(rz(q, .5), vec3(64, 38, 60)); d = smin(d, ell(p - vec3(-14, -52, 6), vec3(22, 44, 44)), 26.); d = smin(d, ell(p - vec3(74, -22, 0), vec3(46, 26, 56)), 20.); vec2 r = vec2((d - (n - .45) * 26. - (n2 - .5) * 14.) * .62, 2.);
  float g = 1e3; for (float i = 0.; i < 18.; i++) { float h = h11(i + 3.), h2 = h11(i * 1.7 + 11.), u = i / 17.; vec3 b = vec3(mix(-30., 104., u), mix(-28., 2., sat(u * 3.)), 34. - h2 * 64.); float a = mix(1.6, -.4, sat(u * 1.6)) + (h - .5) * .7, H = 38. + h2 * 32.; vec3 e = vec3(-sin(a), cos(a), 0.) * H; vec2 c = bez(p, b, b + e * .6, b + e + vec3(-8. * a, -20. * abs(a), 6.)); g = min(g, (c.x - mix(4.6, .5, c.y)) * .8); }
  for (float i = 0.; i < 8.; i++) { float h = h11(i + 41.), h2 = h11(i * 1.3 + 17.); vec3 b = vec3(-34. + i * 8., -20. + i * 2., 24. - h2 * 60.); vec2 c = bez(p, b, b + vec3(-4. + h * 6., 40. + h * 14., 4.), b + vec3(-22. + h * 26., 62. + h2 * 26., 6.)); g = min(g, (c.x - mix(4.8, .5, c.y)) * .8); }
  for (float i = 0.; i < 9.; i++) { float h = h11(i + 23.); vec3 b = vec3(-36. + i * 8., -64. - h * 26., 34.); vec2 c = bez(p, b + vec3(0, 16, -8), b + vec3(-4, -14, 6), b + vec3((h - .6) * 16., -46. - h * 24., 2.)); g = min(g, (c.x - mix(4.2, .5, c.y)) * .8); }
  return U(r, vec2(g, 3.));
}
void mat(float id, vec3 p, vec3 n, inout M m) { float a = fbm(p * .014 + 5.), b = fbm(p * .07); if (id < 2.5) mossMat((p.y + 74.) / 74., a, b, m); else grassMat((p.y + 70.) / 110., b, m); }` },
  // Нижний угол: клок сухой травы и мха, колок
  { name: 'cornerU', w: 210, h: 210, at: [-80, -110], pitch: .1, deep: 300, ink: .8, light: TOP, glsl: L + GRASS + /* glsl */`
vec2 map(vec3 p) {
  float n = fbm(p * .045), n2 = fbm(p * .02 + 5.); float d = ell(rz(p - vec3(34, 16, 0), -.12), vec3(66, 24, 46)); d = smin(d, ell(rz(p - vec3(-6, 44, 0), .1), vec3(24, 42, 40)), 26.); vec2 r = vec2((d - (n - .45) * 28. - (n2 - .5) * 16.) * .6, 2.);
  float g = 1e3; for (float i = 0.; i < 17.; i++) { float h = h11(i + 5.), h2 = h11(i * 1.9 + 2.), u = i / 16.; vec3 b = vec3(mix(-22., 96., u), mix(22., 8., sat(u * 3.)), 34. - h2 * 56.), e = vec3((h - .5) * 26. - 8. * (1. - u), -34. - h2 * 44. * (1. - .5 * u), 4.); vec2 c = bez(p, b, b + vec3(-e.x * .5, e.y * .6, 8.), b + e); g = min(g, (c.x - mix(4.8, .6, c.y)) * .8); } r = U(r, vec2(g, 3.));
  vec3 e = rz(p - vec3(16, 2, 32), PI + .16); r = U(r, vec2(cone(e, vec3(0, -20, 0), vec3(0, 40, 0), 8., 5.5), 5.)); r = U(r, vec2(ell(e - vec3(0, 53, 0), vec3(14, 16, 7)) * .8, 5.)); return U(r, vec2(sph(e - vec3(0, 71, 0), 4.4), 6.));
}
void mat(float id, vec3 p, vec3 n, inout M m) { float a = fbm(p * .014 + 5.), b = fbm(p * .07); if (id < 2.5) { mossMat((p.y - 4.) / 90., a, b, m); } else if (id < 4.) { m.c = mix(hex(0x5e2c3a), hex(0xc8803e), sat((p.y + 70.) / 100. + (b - .5) * .4)); m.sss = .4; } else if (id < 5.5) { m.c = mix(hex(0x4a2038), hex(0x9a4a40), b); lacquer(m, 1.); } else { m.c = hex(0xffd070); m.metal = .8; m.spec = 1.; } }` },
  // Мостик: гриф, по которому бегут. Конец: колки и завиток вниз
  { name: 'neck', w: 512, h: 120, at: [0, -72], k: 1.5, tileX: true, pitch: .3, deep: 300, ink: .9, light: SUN, glsl: L + GRASS + NECK(512) + /* glsl */`
vec2 map(vec3 p) {
  vec2 r = neck(p); float n = fbmX(p, 512., .03), n2 = fbmX(p + 30., 512., .08), spot = smoothstep(.5, .6, fbmX(vec3(p.x, 40., 0.), 512., .02)); float moss = max(length(vec2(p.z - 30., p.y + 8.)) - 9. - n2 * 10. + (1. - spot) * 30., -p.y - 40.); r = U(r, vec2(moss * .6, 5.));
  if (spot > .05) r = U(r, vec2(blades(p, 8., 64., 30., 27. * spot, 1., -7., .3), 6.)); return U(r, vec2(blades(p, 10.66, 48., -34., 24. * smoothstep(.42, .55, n), 9., -6., .3), 6.));
}
void mat(float id, vec3 p, vec3 n, inout M m) { float b = fbmX(p, 512., .07); if (id < 4.5) neckMat(id, p, n, m); else if (id < 5.5) mossMat((p.y + 26.) / 30., .5, b, m); else grassMat((p.y + 8.) / 28., b, m); }` },
  { name: 'neckEnd', part: 1, w: 210, h: 190, at: [-90, -130], k: 1.5, pitch: .3, deep: 300, ink: .9, light: TOP, glsl: L + NECK(0) + /* glsl */`
vec3 S(vec3 p) { p -= vec3(66, -62, 0); return vec3(-p.y, p.x, p.z); }
vec2 map(vec3 p) {
  vec2 r = p.x < 20. ? neck(p) : vec2(1e3, 0.); if (p.x >= 20.) r = vec2(max(p.x - 20., .5) + 0., 0.); r.x = max(r.x, p.x - 20.);
  vec3 q = p - vec3(66, -62, 0); q = vec3(q.y, q.x, q.z); // шейка завитка приходит слева
  q = p - vec3(58, -58, 0); q.xy = vec2(q.y, -q.x); q.x = -q.x; q.y = q.y; vec3 v = vec3(-q.x, q.y, q.z); v = p - vec3(56, -50, 0); v = vec3(-v.y, v.x, v.z);
  float s = scroll(v, 44., 17., 46.); r = U(r, vec2(s * .8, 7.));
  for (float i = 0.; i < 2.; i++) { vec3 e = p - vec3(16. + i * 24., -14. - i * 1., 0.); vec3 g = rx(e, -1.25); r = U(r, vec2(cyl(g - vec3(0, 26, 0), 16., 4.4, 2.), 8.)); r = U(r, vec2(ell(g - vec3(0, 50, 0), vec3(13, 13, 6)) * .8, 8.)); r = U(r, vec2(sph(g - vec3(0, 65, 0), 4.), 3.)); }
  return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 4.5) neckMat(max(id, 1.), p, n, m); else if (id < 7.5) { map(p); vec3 v = p - vec3(56, -50, 0); v = vec3(-v.y, v.x, v.z); scroll(v, 44., 17., 46.); float g = fbm(p * .05); m.c = mix(hex(0x8e3a24), hex(0xd8803a), sat(g + .1)); m.c = mix(m.c, hex(0xffc070), smoothstep(.8, 1., abs(gS.x * 2. - 1.)) * .6); lacquer(m, 1.); } else { m.c = hex(0x5a2c44); lacquer(m, 1.); } }` },
  { name: 'neckCap', w: 210, h: 190, at: [-90, -130], k: 1.5, from: ['neckEnd'], paint: 0, puff: 14, draw({ x, stamp }) { stamp('neckEnd', 0, 0); x.globalCompositeOperation = 'destination-out'; const g = x.createLinearGradient(-88, 0, -44, 0); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(-90, -130, 60, 190); x.globalCompositeOperation = 'source-over'; } },
  // Толща: складки пластов, эфы, заросшие завитки. Лепка сходится по обеим осям через 1024, лишнее сверху и снизу срезаем
  { name: 'slab', part: 1, w: 1024, h: 1200, at: [0, -88], k: 1, tileX: true, pitch: 0, deep: 200, light: SUN, glsl: L + /* glsl */`
float lay(vec3 p) { float y = p.y / 1024. * TAU, x = p.x / 1024. * TAU; return p.y / 1024. * 22. + .55 * sin(y * 3. + 1.) + .85 * sin(x + y) + .42 * sin(x * 3. - y * 2. + 2.) + .1 * sin(x * 7. + y * 3.); }
vec3 cell(vec3 p, vec2 c) { vec2 d = p.xy - c; d -= 1024. * floor(d / 1024. + .5); return vec3(d, p.z); }
float carve(vec3 p) { float d = fh2(rz(cell(p, vec2(250, 300)), .5).xy, 70.); d = min(d, fh2(rz(cell(p, vec2(760, 700)), -.35).xy * vec2(-1, 1), 84.)); return min(d, fh2(rz(cell(p, vec2(600, 130)), 1.2).xy, 52.)); }
float snail(vec3 p) { vec3 a = rz(cell(p, vec2(850, 260)), .8), b = rz(cell(p, vec2(180, 780)), -2.2); b.x = -b.x; vec3 c = rz(cell(p, vec2(520, 480)), 2.6); return min(min(volute(a - vec3(0, 0, 6), 66., 18.), volute(b - vec3(0, 0, 4), 84., 20.)), volute(c - vec3(0, 0, 2), 46., 16.)); }
vec2 map(vec3 p) { float u = lay(p), iu = mod(floor(u), 22.) + fract(u); float d = p.z - strat(iu, p.x, 4.) * 20.; float c = carve(p); d = smax(d, -max(c, -p.z - 24.), 5.); vec2 r = vec2(d * .55, 1.); r = SU(r, vec2(snail(p) * .8, 3.), 4.); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) {
  float u = lay(p), iu = mod(floor(u), 22.) + fract(u), g = fbmX(vec3(p.x, fract(u) * 260. + floor(iu) * 90., 0.), 1024., .035), b = fbmX(p, 1024., .02); m.c = stratC(iu, p.x, g, 4.); if (amberAt(iu, 4.) > .5) amber(g, m); else lacquer(m, .6);
  float c = carve(p); if (id < 2.) { m.c = mix(m.c, hex(0x2a1226), smoothstep(10., 1., c) * .8); if (p.z < -6. && c < 3.) { m.c = mix(hex(0x1c0a18), hex(0xb8541c), smoothstep(.35, .8, b) * .7); m.glow = .55; } } else { snail(p); m.c = mix(hex(0x6e3c34), hex(0xb0743e), b); m.c *= mix(.6, 1.2, smoothstep(.6, 1., abs(gS.x * 2. - 1.))); lacquer(m, .8); }
  m.c = mix(m.c, m.c.brg * vec3(.7, .55, .9) + hex(0x2a1430) * .4, .22);
}` },
  { name: 'fill', w: 1024, h: 1024, at: [0, 0], k: 1, tile: true, from: ['slab'], paint: 0, puff: 10, draw({ x, stamp }) { stamp('slab', 0, 0, { shade: .25, dark: '#2a1238' }); } },
  /* ---------- рукотворное ---------- */
  EDGE({ name: 'atop', w: 512, h: 200, at: [0, 0], fade: 56, k: 1.5, glsl: L + GRASS + WOOD + /* glsl */`
vec2 map(vec3 p) {
  float i = mod(floor(p.x / 64.), 8.), h = h11(i + 2.), h2 = h11(i * 2.3 + 5.), x = rep(p.x - 32., 64.); vec2 r = vec2(box(p - vec3(p.x - x, 131. + (h - .5) * 3., -4.), vec3(30.6, 9., 62. + h2 * 9.), 4.), 1.);
  r = U(r, vec2(max(abs(p.y - 92.) - 26., abs(p.z - 18.) - 26.) - 3., 2.)); r = U(r, vec2(length(vec2(p.y - 112., p.z - 50.)) - 6., 3.)); r = U(r, vec2(length(vec2(p.y - 71., p.z - 46.)) - 4., 3.));
  float bx = rep(p.x - 128., 256.); r = U(r, vec2(box(vec3(bx, p.y - 90., p.z - 48.), vec3(20., 27., 5.), 3.), 3.)); r = U(r, vec2(ell(vec3(abs(bx) - 11., abs(p.y - 90.) - 17., p.z - 54.), vec3(5., 5., 4.)), 5.)); r = U(r, vec2(ell(vec3(x, p.y - 131., p.z - 62. - h2 * 9.), vec3(5., 5., 3.)), 5.));
  r = U(r, vec2(max(abs(p.z + 10.) - 14., p.y - 100.), 6.)); float spot = smoothstep(.56, .64, fbmX(vec3(p.x, 40., 0.), 512., .02)); if (spot > .02) r = U(r, vec2(blades(p, 8., 64., 40., 26. * spot, 4., 134., .3), 7.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { float i = mod(floor(p.x / 64.), 8.), h = h11(i * 1.7 + 2.); if (id < 1.5) { m.c = plank(vec3(p.z, p.x, p.y) + i * 37., h);  m.spec = .5; m.gloss = 30.; m.metal = .08; m.rim = 1.2; } else if (id < 2.5) { m.c = tiger(p.x, fbmX(p, 512., .05)); lacquer(m, 1.); } else if (id < 5.5) brass(m, fbmX(p, 512., .05)); else if (id < 6.5) { m.c = hex(0x4a2438); } else grassMat((p.y - 134.) / 28., .5, m); }` }),
  EDGE({ name: 'aside', w: 512, h: 170, at: [0, 0], fade: 56, k: 1.5, glsl: L + WOOD + /* glsl */`
vec2 map(vec3 p) { vec2 r = vec2(max(abs(p.y - 98.) - 21., abs(p.z - 10.) - 34.) - 4., 2.); float bx = rep(p.x - 64., 128.); r = U(r, vec2(box(vec3(bx, p.y - 98., p.z - 12.), vec3(13., 27., 38.), 3.), 3.)); r = U(r, vec2(ell(vec3(bx, abs(p.y - 98.) - 14., p.z - 51.), vec3(5., 5., 4.)), 5.)); r = U(r, vec2(length(vec2(p.y - 70., p.z - 42.)) - 4., 3.)); return U(r, vec2(max(abs(p.z + 10.) - 14., p.y - 90.), 6.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 2.5) { m.c = tiger(p.x, fbmX(p, 512., .05)); lacquer(m, 1.); } else if (id < 5.5) brass(m, fbmX(p, 512., .05)); else m.c = hex(0x4a2438); }` }),
  EDGE({ name: 'aunder', w: 512, h: 200, at: [0, 0], fade: 56, k: 1.5, glsl: L + WOOD + /* glsl */`
vec2 map(vec3 p) { vec2 r = vec2(max(abs(p.y - 98.) - 20., abs(p.z - 8.) - 32.) - 4., 2.); float i = mod(floor(p.x / 128.), 4.), bx = rep(p.x - 64., 128.); r = U(r, vec2(box(vec3(bx, p.y - 98., p.z - 12.), vec3(15., 26., 34.), 3.), 3.));
  vec3 e = vec3(bx, p.y - 122., p.z - 14.); r = U(r, vec2(cone(e, vec3(0, -6, 0), vec3(0, 22, 0), 7., 5.), 4.)); r = U(r, vec2(ell(e - vec3(0, 36, 0), vec3(15, 16, 7)) * .8, 4.)); r = U(r, vec2(sph(e - vec3(0, 55, 0), 4.4), 5.));
  float sx = p.x / 128. * PI; float sag = 126. + 34. * pow(abs(sin(sx + PI * .5)), .8); r = U(r, vec2((length(vec2(p.y - 126. - 26. * pow(abs(cos(sx)), 1.), p.z + 6.)) - 2.2) * .6, 7.)); return U(r, vec2(max(abs(p.z + 10.) - 14., p.y - 90.), 6.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 2.5) { m.c = tiger(p.x, fbmX(p, 512., .05)) * .85; lacquer(m, 1.); } else if (id < 3.5) brass(m, .5); else if (id < 4.5) { m.c = hex(0x4e2640); lacquer(m, 1.); } else if (id < 5.5) brass(m, .8); else if (id < 6.5) m.c = hex(0x4a2438); else { m.c = hex(0xf2e2e6); m.metal = .8; m.spec = 1.; } }` }),
  { name: 'acorner', w: 150, h: 140, at: [-44, -104], k: 1.5, pitch: .3, deep: 300, ink: .8, light: TOP, glsl: L + WOOD + /* glsl */`
vec2 map(vec3 p) { vec2 r = vec2(box(p - vec3(20, -40, 12), vec3(48, 46, 46), 8.), 3.); r.x = max(r.x, -(length(vec2(p.x - 98., p.y + 108.)) - 66.)); r = U(r, vec2(ell(p - vec3(-10, -14, 59), vec3(7, 7, 5)), 5.)); r = U(r, vec2(ell(p - vec3(50, -14, 59), vec3(7, 7, 5)), 5.)); r = U(r, vec2(ell(p - vec3(-10, -66, 59), vec3(7, 7, 5)), 5.)); return U(r, vec2(abs(volute(p - vec3(20, -38, 58), 17., 3.)), 3.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { brass(m, id < 4. ? fbm(p * .05) : .9); }` },
  { name: 'slabAlt', part: 1, w: 512, h: 640, at: [0, -64], k: 1, tileX: true, pitch: 0, deep: 200, light: SUN, glsl: L + WOOD + /* glsl */`
vec3 cell(vec3 p, vec2 c) { vec2 d = p.xy - c; d -= 512. * floor(d / 512. + .5); return vec3(d, p.z); }
float carve(vec3 p) { return min(fh2(cell(p, vec2(160, 150)).xy, 74.), fh2(cell(p, vec2(416, 406)).xy * vec2(-1, 1), 74.)); }
vec2 map(vec3 p) { float x = rep(p.x - 32., 64.), i = mod(floor(p.x / 64.), 8.); float d = p.z - 6. * h11(i + 4.) - 7. * pow(sat(1. - pow(abs(x) / 32., 9.)), .5); d = smax(d, -max(carve(p), -p.z - 26.), 4.); vec2 r = vec2(d * .6, 1.); float y = p.y - 280. - 512. * floor((p.y - 280.) / 512. + .5); r = U(r, vec2(max(abs(y) - 13., p.z - 20.), 3.)); return U(r, vec2(ell(vec3(x, y, p.z - 20.), vec3(5, 5, 4)), 4.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { float i = mod(floor(p.x / 64.), 8.); if (id < 1.5) { float yy = p.y / 512. * TAU; m.c = mix(hex(0x5a2a2c), hex(0xa05a34), noise(vec3(p.x * .25, cos(yy) * 2. + i * 7., sin(yy) * 2.))) * (.7 + .5 * h11(i + 9.)); lacquer(m, .6); float c = carve(p); if (p.z < -4. && c < 3.) { m.c = mix(hex(0x2a0f1c), hex(0xf09a38), smoothstep(.3, .75, noise(p * .03))); m.glow = .7; } } else brass(m, .4); }` },
  { name: 'fillAlt', w: 512, h: 512, at: [0, 0], k: 1, tile: true, from: ['slabAlt'], paint: 0, puff: 10, draw({ stamp }) { stamp('slabAlt', 0, 0, { shade: .3, dark: '#2a1238' }); } },
  // Мостик из досок на медных скобах
  { name: 'plank', w: 512, h: 110, at: [0, -70], k: 1.5, tileX: true, pitch: .3, deep: 300, ink: .9, light: SUN, glsl: L + GRASS + WOOD + PLANK('mod(floor(p.x / 64.), 8.)') + `vec2 map(vec3 p) { return deck(p); } void mat(float id, vec3 p, vec3 n, inout M m) { deckMat(id, p, m); }` },
  { name: 'plankEnd', part: 1, w: 150, h: 130, at: [-90, -90], k: 1.5, pitch: .3, deep: 300, ink: .9, light: TOP, glsl: L + GRASS + WOOD + PLANK('mod(floor(p.x / 64.) + 8., 8.)') + /* glsl */`
vec2 map(vec3 p) { vec2 r = deck(p); r.x = max(r.x, p.x - 6.); r = U(r, vec2(box(p - vec3(2, -20, 0), vec3(13, 21, 54), 5.), 3.)); r = U(r, vec2(ell(p - vec3(2, -20, 55), vec3(7, 7, 5)), 5.)); return U(r, vec2(volute(vec3(-(p.y + 48.), p.x - 16., p.z).yxz * vec3(1, 1, 1) + 0., 19., 7.), 3.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { deckMat(id, p, m); }` },
  { name: 'plankCap', w: 150, h: 130, at: [-90, -90], k: 1.5, from: ['plankEnd'], paint: 0, puff: 12, draw({ x, stamp }) { stamp('plankEnd', 0, 0); x.clearRect(-90, -90, 64, 130); } },
];
export { L, NECK, GRASS, WOOD };

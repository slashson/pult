// «Дудкин бор»: вещи мира. Единицы игры, y вверх. k: пикселей на единицу
const LEAF = (c0, c1, vein) => /* glsl */`
void leafMat(float t, float s, inout M m) { float v = abs(fract(t * 8. - abs(s) * 1.3) - .5) * 2., mid = smoothstep(.1, .03, abs(s)); m.c = mix(hex(${c0}), hex(${c1}), sat(t * .75 + .15 + abs(s) * .2)); m.c = mix(m.c, hex(${vein}), max(mid * .75, smoothstep(.22, .0, v) * .35)); m.sss = .5; m.spec = .3; m.gloss = 16.; m.rim = 1.; }`;
// Полоса земли: 1024 в ширину, сходится сама с собой, линия пола на y = 150, снаружи вверх
const EDGE = (o) => ({ w: 1024, h: 240, at: [0, 0], tileX: true, pitch: .3, deep: 300, fade: 70, ink: .8, k: 1.25, ...o });
const EDGE_LIB = /* glsl */`
float X(float i, float n) { return mod(i, n); }
float blades(vec3 p, float step_, float n, float z, float hi, float seed, float y0) {
  float d = 1e3, c = floor(p.x / step_); for (float k = -2.; k <= 2.; k++) { float i = X(c + k, n), r = h11(i + seed), r2 = h11(i * 1.7 + seed + 3.); if (r2 < .12) continue; vec3 b = vec3((c + k + .2 + r * .6) * step_, y0, z + (r2 - .5) * 16.); float H = hi * (.45 + r * .75), l = (r2 - .5) * H * 1.3; vec2 q = bez(p, b, b + vec3(l * .15, H * .7, 0), b + vec3(l, H, 6. * (r - .3))); d = min(d, (q.x - mix(4.6, .5, q.y)) * .8); } return d; }`;
import { GREEN } from './bor-green.js';
import { FAR } from './bor-far.js';
import { ALT } from './bor-alt.js';
import { MORE } from './bor-more.js';
export const ASSETS = [
  /* ---------- земля ---------- */
  EDGE({ name: 'top', glsl: EDGE_LIB + /* glsl */`
float hang(vec3 p) { return 34. + 46. * fbmX(vec3(p.x, 3., 0.), 1024., .016) + 26. * abs(sin(p.x / 1024. * TAU * 9.)) * fbmX(vec3(p.x, 9., 0.), 1024., .03); }
vec2 map(vec3 p) {
  float n1 = fbmX(p, 1024., .012), n2 = fbmX(p + 40., 1024., .045);
  float topY = 146. + (n1 - .5) * 8.; float face = 52. + (n1 - .5) * 46. + (n2 - .5) * 26. - smoothstep(60., 150., p.y) * 14.;
  float soil = smax(p.y - topY, p.z - face, 34.); soil = max(soil, -p.z - 60.) - (worley(vec3(cos(p.x / 1024. * TAU) * 163., p.y, sin(p.x / 1024. * TAU) * 163. + p.z) * .03) - .5) * 9.;
  vec2 r = vec2(soil * .7, 1.);
  float H = hang(p); float moss = smax(p.y - topY - 7., p.z - face - 13. + (n2 - .5) * 10., 30.); moss = smax(moss, (topY - H) - p.y, 12.); moss = smax(moss, -p.z - 64. - n2 * 20., 16.); moss -= (fbmX(p + 9., 1024., .09) - .4) * 9.; r = SU(r, vec2(moss * .62, 2.), 7.);
  float g1 = blades(p, 10., 1024. / 10. - .4, 58., 30., 1., topY - 6.), g2 = blades(p + vec3(3, 0, 0), 13., 1024. / 13. + .23, 6., 44., 7., topY - 2.), g3 = blades(p, 9., 1024. / 9. + .222, -50., 50., 17., topY - 2.);
  r = U(r, vec2(min(g1, min(g2, g3)), 3.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float a = fbmX(p + 70., 1024., .02), b = fbmX(p, 1024., .07);
  if (id < 1.5) { m.c = mix(hex(0x7d4a44), hex(0x47294a), sat(1.2 - p.y / 120.) ); m.c = mix(m.c, hex(0xc08a62), smoothstep(.55, .75, b) * .6); m.c = mix(m.c, hex(0x5a4a7a), smoothstep(.55, .7, a) * .6); m.rim = .5; }
  else if (id < 2.5) { m.c = mix(hex(0x14664a), hex(0x7fb83a), sat((p.y - 95.) / 55. + (b - .5) * 1.4)); m.sss = .25; m.c = mix(m.c, hex(0x0f5a55), smoothstep(120., 70., p.y) * .7); }
  else { m.c = mix(hex(0x1f7f45), hex(0xb9dc4c), sat((p.y - 140.) / 48.)); m.sss = .5; m.spec = .2; }
}` }),
  EDGE({ name: 'side', h: 210, glsl: EDGE_LIB + /* glsl */`
vec2 map(vec3 p) {
  float n1 = fbmX(p, 1024., .014), n2 = fbmX(p + 40., 1024., .05); float topY = 146. + (n1 - .5) * 20.; float face = 46. + (n1 - .5) * 50. + (n2 - .5) * 30.;
  vec3 q = vec3(cos(p.x / 1024. * TAU) * 163., p.y, sin(p.x / 1024. * TAU) * 163. + p.z);
  float soil = smax(p.y - topY, p.z - face, 40.); soil = max(soil, -p.z - 60.) - (.75 - worley(q * .021)) * 22. - (worley(q * .06) - .5) * 5.; vec2 r = vec2(soil * .6, 1.);
  // корни
  float x1 = p.y - (112. + 22. * sin(p.x / 1024. * TAU * 3.) + 12. * sin(p.x / 1024. * TAU * 8. + 1.)); float root = length(vec2(x1, p.z - face - 4.)) - 7. - 3. * sin(p.x / 1024. * TAU * 11.); r = SU(r, vec2(root * .6, 2.), 5.);
  float x2 = p.y - (78. + 26. * sin(p.x / 1024. * TAU * 5. + 2.)); float root2 = length(vec2(x2, p.z - face - 2.)) - 4.5; r = SU(r, vec2(root2 * .55, 2.), 4.);
  float moss = soil - 6. - 5. * n2 + smoothstep(.52, .4, fbmX(p + 200., 1024., .011)) * 22.; r = U(r, vec2(moss * .55, 3.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float a = fbmX(p + 70., 1024., .02), b = fbmX(p, 1024., .07);
  if (id < 1.5) { m.c = mix(hex(0x85524a), hex(0x452a50), sat(1.25 - p.y / 125.)); m.c = mix(m.c, hex(0x6a5a8c), smoothstep(.5, .62, a) * .7); m.c = mix(m.c, hex(0xc99a70), smoothstep(.6, .75, b) * .5); m.rim = .6; }
  else if (id < 2.5) { m.c = mix(hex(0x6e4038), hex(0xb67a4c), b); m.rim = .8; }
  else { m.c = mix(hex(0x1c6e52), hex(0x86bf4c), sat((p.y - 90.) / 60. + (b - .5))); m.sss = .3; }
}` }),
  EDGE({ name: 'under', h: 230, glsl: EDGE_LIB + /* glsl */`
vec2 map(vec3 p) {
  float n1 = fbmX(p, 1024., .014), n2 = fbmX(p + 40., 1024., .05); float topY = 128. + (n1 - .5) * 30.; float face = 40. + (n1 - .5) * 50. + (n2 - .5) * 26.;
  vec3 q = vec3(cos(p.x / 1024. * TAU) * 163., p.y, sin(p.x / 1024. * TAU) * 163. + p.z);
  float soil = smax(p.y - topY, p.z - face, 44.); soil = max(soil, -p.z - 60.) - (.75 - worley(q * .024)) * 20.; vec2 r = vec2(soil * .6, 1.);
  r = U(r, vec2(blades(p, 22., 1024. / 22. + .4545, 24., 88., 5., topY - 14.), 2.)); r = U(r, vec2(blades(p, 31., 1024. / 31. - .032, -20., 66., 15., topY - 14.), 2.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float a = fbmX(p + 70., 1024., .02), b = fbmX(p, 1024., .07);
  if (id < 1.5) { m.c = mix(hex(0x6a4048), hex(0x38264a), sat(1.1 - p.y / 125.)); m.c = mix(m.c, hex(0x4a6a6a), smoothstep(.5, .65, a) * .7); m.rim = .3; } else { m.c = mix(hex(0x7a4a3c), hex(0xc9925c), sat((p.y - 130.) / 70.)); m.sss = .3; }
}` }),
  // Клок мха на углу обрыва: угол в нуле, обрыв слева
  { name: 'corner', w: 210, h: 210, at: [-80, -140], pitch: .3, deep: 300, ink: .8, glsl: EDGE_LIB + /* glsl */`
vec2 map(vec3 p) {
  float n = fbm(p * .045), n2 = fbm(p * .02 + 9.); vec3 q = p - vec3(18, -26, 0); float d = ell(rz(q, .5), vec3(64, 40, 60)); d = smin(d, ell(p - vec3(-14, -58, 6), vec3(24, 52, 44)), 26.); d = smin(d, ell(p - vec3(74, -22, 0), vec3(46, 28, 56)), 20.); vec2 r = vec2((d - (n - .45) * 26. - (n2 - .5) * 14.) * .62, 2.);
  float g = 1e3; for (float i = 0.; i < 15.; i++) { float h = h11(i + 3.), h2 = h11(i * 1.7 + 11.), u = i / 14.; vec3 b = vec3(mix(-30., 100., u), mix(-26., 2., sat(u * 3.)), 30. - h2 * 60.); float a = mix(1.5, -.35, sat(u * 1.6)) + (h - .5) * .7, H = 34. + h2 * 26.; vec3 e = vec3(-sin(a), cos(a), 0.) * H; vec2 c = bez(p, b, b + e * .6, b + e + vec3(-6. * a, -16. * abs(a), 6.)); g = min(g, (c.x - mix(4.8, .5, c.y)) * .8); }
  for (float i = 0.; i < 7.; i++) { float h = h11(i + 23.); vec3 b = vec3(-34. + i * 9., -70. - h * 26., 34.); vec2 c = bez(p, b + vec3(0, 16, -8), b + vec3(-4, -14, 6), b + vec3((h - .5) * 14., -44. - h * 16., 2.)); g = min(g, (c.x - mix(4.2, .5, c.y)) * .8); }
  return U(r, vec2(g, 3.));
}
void mat(float id, vec3 p, vec3 n, inout M m) { float b = fbm(p * .07); if (id < 2.5) { m.c = mix(hex(0x14664a), hex(0x7fb83a), sat((p.y + 50.) / 55. + (b - .5) * 1.4)); m.sss = .25; } else { m.c = mix(hex(0x1f7f45), hex(0xb9dc4c), sat((p.y + 60.) / 90.)); m.sss = .5; m.spec = .2; } }` },
  // Клок корней на нижнем углу: угол в нуле, обрыв слева, потолок уходит вправо
  { name: 'cornerU', w: 200, h: 200, at: [-70, -90], pitch: .1, deep: 300, ink: .8, glsl: EDGE_LIB + /* glsl */`
vec2 map(vec3 p) {
  float n = fbm(p * .045); float d = ell(rz(p - vec3(22, 26, 0), -.6), vec3(66, 40, 56)); d -= (.75 - worley(p * .03)) * 16. + (n - .5) * 14.; vec2 r = vec2(d * .6, 1.);
  float g = 1e3; for (float i = 0.; i < 13.; i++) { float h = h11(i + 5.), h2 = h11(i * 1.9 + 2.); vec3 b = vec3(-26. + i * 9., 26. - i * 1.6, 26. - h2 * 40.), e = vec3((h - .5) * 40. - 8., -46. - h2 * 34., 6.); vec2 c = bez(p, b, b + vec3(-e.x * .5, e.y * .6, 8.), b + e); g = min(g, (c.x - mix(5.4, .7, c.y)) * .8); }
  float ms = d - 5. + smoothstep(.55, .42, fbm(p * .03 + 40.)) * 18.; r = U(r, vec2(ms * .55, 3.)); return U(r, vec2(g, 2.));
}
void mat(float id, vec3 p, vec3 n, inout M m) { float b = fbm(p * .07); if (id < 1.5) { m.c = mix(hex(0x7a4a48), hex(0x432a50), b); m.rim = .5; } else if (id < 2.5) { m.c = mix(hex(0x7a4a3c), hex(0xc9925c), sat((p.y + 60.) / 90.)); m.sss = .3; } else { m.c = mix(hex(0x1c6e52), hex(0x86bf4c), sat((p.y + 10.) / 70. + b - .5)); m.sss = .3; } }` },
  // Мостик: поваленный ствол, на который запрыгивают снизу
  { name: 'log', w: 512, h: 130, at: [0, -78], k: 1.25, tileX: true, pitch: .3, deep: 300, ink: .9, glsl: EDGE_LIB + /* glsl */`
vec2 map(vec3 p) {
  float n = fbmX(p, 512., .02), n2 = fbmX(p + 30., 512., .08); float a = atan(p.z, p.y + 28.); float d = length(vec2(p.y + 28., p.z)) - 27. - (n - .5) * 9. - .9 * sin(a * 11. + n * 14.) - (n2 - .5) * 4.; vec2 r = vec2(d * .7, 1.);
  float moss = d - 6. - n2 * 5. + smoothstep(8., -22., p.y + (n - .5) * 46.) * 20.; r = SU(r, vec2(moss * .6, 2.), 5.);
  float g = min(blades(p, 12.8, 40., 12., 26., 1., -6.), blades(p + vec3(5, 0, 0), 16., 32., -8., 32., 9., -5.)); return U(r, vec2(g, 3.));
}
void mat(float id, vec3 p, vec3 n, inout M m) { float b = fbmX(p, 512., .07), a = atan(p.z, p.y + 28.); if (id < 1.5) { m.c = mix(hex(0x9a6248), hex(0x4f2f4c), sat(.5 - (p.y + 28.) / 60. + (b - .5))); m.c *= .8 + .3 * sin(a * 11. + b * 14.); m.rim = .7; } else if (id < 2.5) { m.c = mix(hex(0x1b7048), hex(0x93c640), sat((p.y + 26.) / 30. + b - .5)); m.sss = .3; } else { m.c = mix(hex(0x2f8f48), hex(0xc6e458), sat((p.y + 6.) / 30.)); m.sss = .5; } }` },
  { name: 'logEnd', part: 1, w: 150, h: 130, at: [-90, -78], k: 1.25, pitch: .3, deep: 300, ink: .9, glsl: EDGE_LIB + /* glsl */`
vec3 R(vec3 p) { return p - vec3(0, -28, 0); }
vec2 map(vec3 p) {
  float n = fbm(p * .03), n2 = fbm(p * .08 + 5.); vec3 q = R(p); float a = atan(q.z, q.y), l = length(q.yz); float d = max(l - 28. - (n - .5) * 8. - .9 * sin(a * 11.), q.x - 30. - (n2 - .5) * 26. - q.z * .25); d = max(d, -(max(l - 21.5, 21. - q.x) )); vec2 r = vec2(d * .7, l < 23. && q.x > 12. ? 4. : 1.);
  float moss = max(l - 34. - n2 * 6., q.x - 24. - n * 10.) + smoothstep(8., -20., p.y + (n - .5) * 40.) * 22.; r = SU(r, vec2(moss * .6, 2.), 5.); float g = 1e3; for (float i = 0.; i < 8.; i++) { float h = h11(i + 3.); vec3 b = vec3(-66. + i * 11., -6., 8. - h * 24.); vec2 c = bez(p, b, b + vec3(0, 18, 0), b + vec3((h - .5) * 24. + 4., 24. + h * 14., 0)); g = min(g, (c.x - mix(4.4, .5, c.y)) * .8); } return U(r, vec2(g, 3.));
}
void mat(float id, vec3 p, vec3 n, inout M m) { float b = fbm(p * .07); vec3 q = R(p); if (id < 1.5) { m.c = mix(hex(0x9a6248), hex(0x4f2f4c), sat(.5 - (p.y + 28.) / 60. + (b - .5))); m.rim = .7; } else if (id < 2.5) { m.c = mix(hex(0x1b7048), hex(0x93c640), sat((p.y + 26.) / 30. + b - .5)); m.sss = .3; } else if (id < 3.5) { m.c = mix(hex(0x2f8f48), hex(0xc6e458), sat((p.y + 6.) / 30.)); m.sss = .5; } else { float l = length(q.yz) + b * 5.; m.c = mix(hex(0xf0c288), hex(0xb9754c), smoothstep(.3, .7, abs(fract(l / 6.) - .5) * 2.)); m.rim = .4; } }` },
  { name: 'logCap', w: 150, h: 130, at: [-90, -78], k: 1.25, from: ['logEnd'], paint: 0, puff: 14, draw({ x, stamp }) { stamp('logEnd', 0, 0); x.globalCompositeOperation = 'destination-out'; const g = x.createLinearGradient(-84, 0, -30, 0); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(-90, -78, 80, 130); x.globalCompositeOperation = 'source-over'; } },
  { name: 'stoneA', part: 1, w: 200, h: 170, pitch: .2, k: 1, at: [-100, -85], glsl: /* glsl */`vec2 map(vec3 p) { return vec2((ell(p, vec3(78, 62, 40)) - (fbm(p * .025) - .5) * 34. - (worley(p * .02) - .5) * 14.) * .7, 1.); } void mat(float id, vec3 p, vec3 n, inout M m) { m.c = mix(hex(0x6f5f8f), hex(0x9a7f94), fbm(p * .03)); m.rim = .5; }` },
  { name: 'stoneB', part: 1, w: 150, h: 120, pitch: .2, k: 1, at: [-75, -60], glsl: /* glsl */`vec2 map(vec3 p) { return vec2((ell(p, vec3(56, 42, 34)) - (fbm(p * .04 + 5.) - .5) * 30.) * .7, 1.); } void mat(float id, vec3 p, vec3 n, inout M m) { m.c = mix(hex(0x83555a), hex(0xb08070), fbm(p * .03)); m.rim = .5; }` },
  { name: 'fossil', part: 1, w: 300, h: 200, pitch: .1, k: 1, at: [-150, -100], glsl: /* glsl */`vec2 map(vec3 p) { vec3 q = rz(p, 1.75); q.y += 90.; float d = horn(q, 170., 10., 62., 4.) ; vec3 l = p - vec3(-62, -8, 0); d = min(d, length(vec2(length(l.xy * vec2(1., 1.25)) - 46., l.z)) - 9.); return vec2((d - (fbm(p * .06) - .5) * 5.) * .8, 1.); } void mat(float id, vec3 p, vec3 n, inout M m) { m.c = mix(hex(0xc7a27c), hex(0x8f6a72), fbm(p * .04)); m.rim = .4; }` },
  { name: 'fill', w: 1024, h: 1024, at: [0, 0], k: 1, tile: true, from: ['stoneA', 'stoneB', 'fossil'], paint: 1, grain: .5, draw({ x, rnd, stamp, span }) {
    x.fillStyle = '#4a2c48'; x.fillRect(0, 0, 1024, 1024); const wrap = (px, py, r, f) => { for (const ox of [0, 1024, -1024]) for (const oy of [0, 1024, -1024]) if (px + ox > -r && px + ox < 1024 + r && py + oy > -r && py + oy < 1024 + r) f(px + ox, py + oy); };
    for (let i = 0; i < 900; i++) { const px = span(0, 1024), py = span(0, 1024), r = span(20, 120), c = ['#5e3850', '#3c2446', '#6a3f4a', '#33203f', '#543a5c'][Math.floor(rnd() * 5)], a = rnd() * .5 - .2, al = span(.12, .4); wrap(px, py, 130, (u, v) => { x.save(); x.translate(u, v); x.rotate(a); x.globalAlpha = al; x.fillStyle = c; x.beginPath(); x.ellipse(0, 0, r, r * .22, 0, 0, 7); x.fill(); x.restore(); }); }
    const put = (n, k, sc, sh) => { for (let i = 0; i < k; i++) { const px = span(0, 1024), py = span(0, 1024), rot = span(-.6, .6), scale = span(...sc), flip = rnd() < .5 ? 1 : -1, shade = span(...sh); wrap(px, py, 170, (u, v) => { x.save(); x.globalAlpha = .5; x.fillStyle = '#241433'; x.beginPath(); x.ellipse(u + 6, v - 14 * scale, 92 * scale, 62 * scale, rot, 0, 7); x.fill(); x.restore(); stamp(n, u, v, { rot, scale, flip, shade }); }); } };
    put('stoneB', 26, [.25, .6], [.5, .75]); put('stoneA', 13, [.45, 1], [.45, .7]); put('fossil', 3, [.7, .95], [.35, .5]); put('stoneB', 16, [.2, .4], [.3, .5]); } },
  /* ---------- зелень: простые листья ---------- */
  { name: 'leafA', part: 1, w: 120, h: 200, pitch: .1, deep: 200, ss: 3, glsl: LEAF('0x0f6a42', '0x7fc043', '0xc9e27a') + /* glsl */`vec3 L; vec2 map(vec3 p) { L = leaf(p, vec3(0, 4, 0), vec3(-10, 90, 20), vec3(8, 190, -4), 40., 2.4, vec3(0, 0, 1)); return vec2(min(L.x, cone(p, vec3(0, -6, 0), vec3(-2, 40, 6), 4., 1.5)), 1.); } void mat(float id, vec3 p, vec3 n, inout M m) { map(p); leafMat(L.y, L.z, m); }` },
  { name: 'leafB', part: 1, w: 110, h: 330, pitch: .1, deep: 200, ss: 3, glsl: LEAF('0x0b5c4c', '0x5fb04c', '0xb8dc86') + /* glsl */`vec3 L; vec2 map(vec3 p) { L = leaf(p, vec3(0, 4, 0), vec3(-16, 170, 26), vec3(26, 318, -10), 30., 2.4, vec3(0, 0, 1)); return vec2(L.x, 1.); } void mat(float id, vec3 p, vec3 n, inout M m) { map(p); leafMat(L.y, L.z, m); }` },
  { name: 'blade', part: 1, w: 60, h: 190, pitch: .1, deep: 200, ss: 3, glsl: LEAF('0x14693c', '0x9fcf45', '0xcfe880') + /* glsl */`vec3 L; vec2 map(vec3 p) { L = leaf(p, vec3(0, -10, 0), vec3(-4, 100, 8), vec3(18, 184, 0), 8., 2., vec3(0, 0, 1)); return vec2(L.x, 1.); } void mat(float id, vec3 p, vec3 n, inout M m) { map(p); leafMat(L.y, L.z, m); }` },
  // Большой лист-пальма с прорезями
  { name: 'palm', w: 460, h: 420, pitch: .15, deep: 400, at: [-200, -10], glsl: LEAF('0x0a5a4c', '0x6cbc4a', '0xc4e27c') + /* glsl */`float T_, S_; vec2 map(vec3 p) { vec3 A = vec3(-150, 0, 0), B = vec3(-60, 330, 60), C = vec3(220, 250, 40); vec2 b = bez(p, A, B, C); float t = b.y; vec3 q = bezAt(A, B, C, t), T = normalize(mix(B - A, C - B, t)), S = normalize(cross(T, vec3(0, 0, 1))); vec3 d = p - q; float s = dot(d, S), n = dot(d, cross(S, T)); float u = t + abs(s) * -.0009, W = 118. * pow(sat(sin(pow(sat((t - .16) / .84), .7) * PI)), .7) + .5; float cut = abs(fract(u * 15.) - .5) * 2.; W *= mix(.42, 1., smoothstep(.0, .5, cut)) ; n += s * s * .0032 ; T_ = t; S_ = s / 118.; float e = length(vec2(max(abs(s) - W, 0.), max(abs(n) - 2., 0.))) - .6; float r = min(e * .5, (b.x - mix(8., 2., t)) * .8); return vec2(r, b.x < mix(9., 3., t) ? 2. : 1.); } void mat(float id, vec3 p, vec3 n, inout M m) { map(p); leafMat(T_, S_, m); if (id > 1.5) { m.c = hex(0xd9e98a); } }` },
  /* ---------- цветы и грибы ---------- */
  { name: 'horn', w: 190, h: 250, ink: 1, pitch: .1, deep: 300, glsl: /* glsl */`
vec3 T(vec3 p) { p -= vec3(6, 118, 0); p = rz(p, -.35); return rx(p, -.5); }
vec2 map(vec3 p) { vec2 b = bez(p, vec3(-6, -10, 0), vec3(-46, 70, 0), vec3(6, 124, 0)); vec2 r = vec2(b.x - mix(8., 6., b.y), 1.); vec3 q = T(p); r = U(r, vec2(horn(q, 78., 6., 60., 1.6), 2.)); r = U(r, vec2(length(vec2(length(q.xz) - 8., q.y - 6.)) - 3.4, 2.)); vec2 pp = polar(q.xz, 6., .3); vec3 lf = leaf(vec3(pp.x, q.y, pp.y), vec3(34, 60, 0), vec3(66, 78, 0), vec3(92, 62, 0), 26., 2., vec3(0, 1, 0)); r = U(r, vec2(lf.x, 3. + sat(lf.y) * .9)); r = U(r, vec2(sph(q - vec3(0, 78, 0), 9.), 5.)); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { m.c = mix(hex(0x2f8a4a), hex(0x9fd052), sat(p.y / 130.)); m.sss = .4; } else if (id < 2.5) { m.c = hex(0xffbf45); m.metal = .85; m.spec = 1.; m.gloss = 40.; vec3 q = T(p); m.c = mix(m.c, hex(0xe0603a), smoothstep(50., 12., length(q.xz)) * step(.0, n.z) * .5); } else if (id < 4.) { m.c = mix(hex(0xff4f87), hex(0xffc27a), fract(id)); m.sss = .8; } else { m.c = hex(0xfff0a8); m.glow = .6; } }` },
  { name: 'capsA', w: 230, h: 200, ink: 1, pitch: .25, deep: 300, glsl: /* glsl */`
vec2 one(vec3 p, float h, float r, float id) { p.x += sin(p.y * .03) * 4.; vec2 o = vec2(cone(p, vec3(0, -8, 0), vec3(0, h, 0), r * .3, r * .2), 1.); vec3 c = p - vec3(0, h, 0); float cp = ell(c, vec3(r, r * .62, r)); cp = smax(cp, -c.y - 1., 5.); o = U(o, vec2(cp, id)); return o; }
vec2 map(vec3 p) { vec2 r = one(rz(p - vec3(-10, 0, 0), .05), 112., 58., 2.); r = U(r, one(rz(p - vec3(58, 0, 24), -.22), 62., 38., 3.)); r = U(r, one(rz(p - vec3(-68, 0, 18), .3), 48., 32., 4.)); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { m.c = mix(hex(0xf6e6c0), hex(0xc99a78), smoothstep(60., 0., p.y)); m.sss = .5; } else { float s = worley(p * .05 + id); m.c = id < 2.5 ? hex(0xf0503e) : id < 3.5 ? hex(0xf79a3a) : hex(0xb64ac0); m.c = mix(m.c * vec3(.8, .6, .9), m.c, sat(n.y + .5)); m.c = mix(m.c, hex(0xfff2d0), smoothstep(.36, .3, s)); m.spec = .6; m.gloss = 26.; m.sss = .3; } }` },
  ...GREEN, ...FAR, ...ALT, ...MORE,
];

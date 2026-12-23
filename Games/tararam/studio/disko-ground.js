// Земля «Диско-глубины»: камень с прослойками винила, сверху бархатный коралловый ковёр со светящимися кончиками
import { SEA, LIBD } from './disko-lib.js';
const EDGE = (o) => ({ w: 1024, h: 240, at: [0, 0], tileX: true, pitch: .3, deep: 300, fade: 70, ink: .8, k: 1.25, light: SEA, ...o });
const TIP = /* glsl */`
void tipMat(float f, vec3 p, inout M m) { float h = h11(floor(p.x / 47.) + 3.); vec3 c = h < .62 ? hex(0x5ffff0) : h < .85 ? hex(0xffd23e) : hex(0xc0ff48); m.c = mix(mix(hex(0xb01f86), hex(0xff6fc0), sat(f * 1.6)), c, smoothstep(.55, .95, f)); m.sss = .5; m.spec = .5; m.gloss = 20.; m.glow = smoothstep(.6, 1., f) * 1.3; m.rim = 1.; }
vec3 carpet(vec3 p, float t) { return velvet(p, hex(0x7a1272), hex(0xff4fa8), t, .13); }`;
export const GROUND = [
  EDGE({ name: 'top', glsl: LIBD + TIP + /* glsl */`
float face(vec3 p) { return 44. + (fbmT(p, .012) - .5) * 40. - smoothstep(60., 150., p.y) * 10.; }
float hang(vec3 p) { float a = p.x / 1024. * TAU; return 18. + 30. * fbmT(vec3(p.x, 3., 0.), .016) + 24. * pow(abs(sin(a * 7. + 1.2 * sin(a * 3.))), 1.6); }
vec2 map(vec3 p) {
  float n1 = fbmT(p, .012), n2 = fbmT(p + 40., .045), topY = 144. + (n1 - .5) * 8., F = face(p);
  vec3 s = strata(p, F, 15., 24., 1.); float soil = max(max(s.x, (p.y - topY) * .8), -p.z - 60.); vec2 r = vec2(soil, 1.);
  float H = hang(p), m = smax(p.y - topY - 6., p.z - F - 22. - n2 * 8., 34.); m = smax(m, (topY - H) - p.y, 16.); m = smax(m, -p.z - 64. - n2 * 20., 16.); m -= (.55 - worley(vec3(cos(p.x / 1024. * TAU) * 163., p.y, sin(p.x / 1024. * TAU) * 163. + p.z) * .085)) * 7.; r = U(r, vec2(m * .6, 2.));
  vec2 g = polyps(p, 21., 1024. / 21. + .2381, 50., 22., 1., topY - 5., 3.7), g2 = polyps(p + vec3(3, 0, 0), 15., 1024. / 15. - .2667, 6., 36., 7., topY - 3., 3.3), g3 = polyps(p, 12., 1024. / 12. - .3333, -46., 44., 17., topY - 3., 3.);
  if (g2.x < g.x) g = g2; if (g3.x < g.x) g = g3; r = U(r, vec2(g.x, 3. + g.y * .9));
  // бахрома снизу ковра: капли со светом
  vec3 q = p; q.y = topY - H - (p.y - (topY - H)) ; vec2 b = polyps(vec3(p.x, -p.y + 2. * (topY - H), p.z), 27., 1024. / 27. + .0741, F + 14., 26., 31., topY - H - 9., 3.4); r = U(r, vec2(b.x * .7, 3. + b.y * .9)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  if (id < 1.5) strataMat(strata(p, face(p), 15., 24., 1.), p, n, 1., m);
  else if (id < 2.5) { float b = fbmT(p, .05); m.c = carpet(vec3(cos(p.x / 1024. * TAU) * 163., p.y, sin(p.x / 1024. * TAU) * 163. + p.z), (p.y - 92.) / 56. + (b - .5) * .8); m.sss = .35; m.rim = 1.4; m.spec = .12; }
  else tipMat((id - 3.) / .9, p, m);
}` }),
  // Обрыв: пласты лежат поперёк полосы, пластинки торчат из стены рёбрами
  EDGE({ name: 'side', h: 210, light: { ...SEA, dir: [0, .74, .67] }, glsl: LIBD + TIP + /* glsl */`
vec3 plates(vec3 p) { float a = p.x / 1024. * TAU, u = p.x / 16. + .5 * sin(a * 3. + p.z * .02) + (fbmT(vec3(p.x, p.y * .6, 3.), .012) - .5) * 1.6, i = floor(u), f = fract(u) * 2. - 1.; i = X(i, 64.); float h = h11(i * 1.7 + 2.); return vec3(104. + h * h * 34. + 30. * (fbmT(vec3(p.x, i * 13., 0.), .01) - .5) + 7. * sqrt(max(0., 1. - f * f)), i, f); }
vec2 map(vec3 p) {
  vec3 s = plates(p); float F = 46. + (fbmT(p, .014) - .5) * 44., d = smax((p.y - s.x) * .6, (p.z - F - 6. * sqrt(max(0., 1. - s.z * s.z)) - 12. * h11(s.y + 9.)) * .6, 16.); d = max(d, -p.z - 60.); vec2 r = vec2(d * .8, 1.);
  float n2 = fbmT(p + 30., .05), c = d - 7. - 8. * n2 + smoothstep(.56, .42, fbmT(p + 200., .011)) * 26.; c = max(c, p.y - 142. - 16. * n2); r = U(r, vec2(c * .55, 2.));
  return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  if (id < 1.5) { vec3 s = plates(p); strataMat(s, p.zyx, n, 7., m); } else { float b = fbmT(p, .05); m.c = carpet(vec3(cos(p.x / 1024. * TAU) * 163., p.y, sin(p.x / 1024. * TAU) * 163. + p.z), (p.y - 90.) / 60. + b - .6); m.sss = .3; m.rim = 1.4; }
}` }),
  // Потолок: полоса висит вверх ногами. Обломки пластинок, шторы из плёнки, капли света
  EDGE({ name: 'under', h: 230, light: { ...SEA, dir: [.3, -.12, .95], key: [.6, .7, 1.1], rim: [1.1, .35, 1.2] }, glsl: LIBD + TIP + /* glsl */`
float F(vec3 p) { return 40. + (fbmT(p, .014) - .5) * 46.; }
vec3 st(vec3 p) { return strata(p, F(p), 17., 26., 4.); }
vec2 map(vec3 p) {
  float n1 = fbmT(p, .014), topY = 118. + (n1 - .5) * 34. + 10. * sin(p.x / 1024. * TAU * 6.); vec3 s = st(p); float d = max(max(s.x, (p.y - topY - 9. * h11(s.y + 2.)) * .7), -p.z - 60.); vec2 r = vec2(d, 1.);
  vec2 g = polyps(p, 30., 1024. / 30. - .1333, 20., 74., 5., topY - 12., 4.), g2 = polyps(p, 19., 1024. / 19. + .1053, -10., 50., 15., topY - 10., 3.2); if (g2.x < g.x) g = g2; r = U(r, vec2(g.x, 3. + g.y * .9)); float c = d - 5. - 8. * fbmT(p + 30., .05) + smoothstep(.55, .42, fbmT(p + 300., .012)) * 24.; return U(r, vec2(c * .55, 2.));
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  if (id < 1.5) { strataMat(st(p), p, n, 4., m); m.c *= .85; } else if (id < 2.5) { m.c = carpet(vec3(cos(p.x / 1024. * TAU) * 163., p.y, sin(p.x / 1024. * TAU) * 163. + p.z), .35); m.rim = 1.3; } else tipMat((id - 3.) / .9, p, m);
}` }),
  // Клок ковра на углу обрыва: угол в нуле, обрыв слева
  { name: 'corner', w: 220, h: 240, at: [-90, -172], pitch: .3, deep: 300, ink: .8, light: SEA, glsl: LIBD + TIP + /* glsl */`
vec2 one(vec3 p, vec3 b, vec3 e, float fat) { vec2 q = bez(p, b, mix(b, e, .55) + vec3(0, length(e - b) * .16, 4.), e); float s = length(p - e) - fat * 1.15; return vec2(smin(q.x - mix(fat, fat * .55, q.y), s, 3.) * .8, s < q.x - fat * .4 ? 1. : smoothstep(.55, 1., q.y) * .8); }
vec2 map(vec3 p) {
  float n = fbm(p * .045); float d = ell(rz(p - vec3(18, -26, 0), .5), vec3(66, 38, 60)); d = smin(d, ell(p - vec3(-14, -56, 8), vec3(26, 50, 46)), 24.); d = smin(d, ell(p - vec3(76, -20, 0), vec3(46, 26, 56)), 20.); d = smin(d, ell(p - vec3(-8, -104, 16), vec3(16, 26, 28)), 16.); d -= (.55 - worley(p * .085)) * 8. + (n - .45) * 16.; vec2 r = vec2(d * .6, 2.);
  vec2 g = vec2(1e3, 0.); for (float i = 0.; i < 15.; i++) { float h = h11(i + 3.), h2 = h11(i * 1.7 + 11.), u = i / 14.; vec3 b = vec3(mix(-32., 104., u), mix(-30., -2., sat(u * 3.)), 36. - h2 * 70.); float a = mix(1.5, -.3, sat(u * 1.6)) + (h - .5) * .7, H = 28. + h2 * 24.; vec2 c = one(p, b, b + vec3(-sin(a), cos(a), .1) * H, 3.8); if (c.x < g.x) g = c; }
  for (float i = 0.; i < 6.; i++) { float h = h11(i + 23.); vec3 b = vec3(-36. + i * 9., -74. - h * 34., 40.); vec2 c = one(p, b, b + vec3((h - .5) * 16. - 3., -34. - h * 18., 4.), 3.6); if (c.x < g.x) g = c; }
  return U(r, vec2(g.x, 3. + g.y * .9));
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 2.5) { m.c = carpet(p, (p.y + 58.) / 60. + (fbm(p * .05) - .5) * .8); m.sss = .35; m.rim = 1.4; m.spec = .12; } else tipMat((id - 3.) / .9, p, m); }` },
  // Нижний угол: угол в нуле, обрыв слева, потолок уходит вправо. Ком пластинок с каплями
  { name: 'cornerU', w: 210, h: 210, at: [-76, -100], pitch: .1, deep: 300, ink: .8, light: { ...SEA, rim: [1., .5, 1.3] }, glsl: LIBD + TIP + /* glsl */`
vec3 st(vec3 p) { vec3 q = rz(p - vec3(22, 24, 0), -.35); float y = q.y / 13. + (fbm(p * .02) - .5) * 1.4, i = floor(y), f = fract(y) * 2. - 1.; return vec3(i, f, h11(i * 1.9 + 4.)); }
vec2 map(vec3 p) {
  vec3 s = st(p); float d = ell(rz(p - vec3(22, 26, 0), -.6), vec3(62, 40, 52)); d -= 5. * sqrt(max(0., 1. - s.y * s.y)) + s.z * s.z * 15. - 6. + (fbm(p * .045) - .5) * 14.; vec2 r = vec2(d * .55, 1.);
  vec2 g = vec2(1e3, 0.); for (float i = 0.; i < 10.; i++) { float h = h11(i + 5.), h2 = h11(i * 1.9 + 2.); vec3 b = vec3(-28. + i * 11.5, 20. - i * 1.2, 30. - h2 * 44.), e = b + vec3((h - .5) * 34. - 6., -44. - h2 * 38., 6.); vec2 q = bez(p, b, b + vec3(-(e.x - b.x) * .5, (e.y - b.y) * .6, 8.), e); float sp = length(p - e) - 4.4, c = smin(q.x - mix(4., 1.9, q.y), sp, 3.) * .8; if (c < g.x) g = vec2(c, sp < q.x - 1.4 ? 1. : smoothstep(.55, 1., q.y) * .8); }
  float ms = d - 5. + smoothstep(.56, .42, fbm(p * .03 + 40.)) * 20.; r = U(r, vec2(ms * .55, 2.)); return U(r, vec2(g.x, 3. + g.y * .9));
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { vec3 s = st(p); strataMat(vec3(0., s.x, s.y), p, n, 4., m); } else if (id < 2.5) { m.c = carpet(p, (p.y + 20.) / 80. + fbm(p * .05) - .5); m.rim = 1.4; m.sss = .3; } else tipMat((id - 3.) / .9, p, m); }` },
  // Мостик: стопка пластинок под ковром, снизу висят капли-лампочки
  { name: 'ledge', w: 512, h: 150, at: [0, -92], k: 1.25, tileX: true, pitch: .3, deep: 300, ink: .9, light: SEA, glsl: LIBD + TIP + /* glsl */`
float N(vec3 p, float k) { return fbmX(p, 512., k); }
vec3 pl(vec3 p) { float y = (p.y + 3. * sin(p.x / 512. * TAU * 2.) + 6.) / 11.5, i = floor(y), f = fract(y) * 2. - 1.; return vec3(i, f, h11(i * 2.3 + 9.)); }
vec2 map(vec3 p) {
  vec3 s = pl(p); float R = 31. - 7. * smoothstep(-20., -52., p.y) + (s.z - .5) * 11. + 5. * sqrt(max(0., 1. - s.y * s.y)) + (N(vec3(p.x, s.x * 31., 0.), .02) - .5) * 10., d = max((abs(p.z) - R) * .6, max(p.y + 6., -48. - p.y)); vec2 r = vec2(d, 1.);
  float n = N(p, .02), n2 = N(p + 30., .06), H = 14. + 16. * N(vec3(p.x, 7., 0.), .03) + 9. * pow(abs(sin(p.x / 512. * TAU * 4.5)), 2.), m = smax(p.y + 6. - n * 4., abs(p.z) - 37. - n2 * 7., 22.); m = smax(m, -H - 6. - p.y, 10.); m -= (.55 - worley(vec3(cos(p.x / 512. * TAU) * 81.5, p.y, sin(p.x / 512. * TAU) * 81.5 + p.z) * .09)) * 6.; r = U(r, vec2(m * .6, 2.));
  vec2 g = polyps(p, 16., 32., 20., 24., 1., -9., 3.5), g2 = polyps(p + vec3(5, 0, 0), 12.8, 40., -12., 32., 9., -8., 3.1); if (g2.x < g.x) g = g2; vec2 b = polyps(vec3(p.x, -p.y, p.z), 32., 16., 6., 36., 41., 44., 3.8); if (b.x < g.x) g = b; return U(r, vec2(g.x, 3. + g.y * .9));
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { vec3 s = pl(p); strataMat(vec3(0., s.x, s.y), vec3(p.x * 2., p.yz), n, 9., m); } else if (id < 2.5) { m.c = carpet(vec3(cos(p.x / 512. * TAU) * 81.5, p.y, sin(p.x / 512. * TAU) * 81.5 + p.z), (p.y + 34.) / 34. + N(p, .06) - .5); m.sss = .35; m.rim = 1.4; } else tipMat((id - 3.) / .9, p, m); }` },
  { name: 'ledgeEnd', part: 1, w: 170, h: 150, at: [-100, -92], k: 1.25, pitch: .3, deep: 300, ink: .9, light: SEA, glsl: LIBD + TIP + /* glsl */`
vec3 pl(vec3 p) { float y = (p.y + 6.) / 11.5, i = floor(y), f = fract(y) * 2. - 1.; return vec3(i, f, h11(i * 2.3 + 9.)); }
float hull(vec3 p, float R) { vec2 q = vec2(max(p.x + R - 38., 0.), p.z); return length(q) - R; }
vec2 map(vec3 p) {
  vec3 s = pl(p); float R = 31. - 7. * smoothstep(-20., -52., p.y) + (s.z - .5) * 11. + 5. * sqrt(max(0., 1. - s.y * s.y)), d = max(hull(p, R) * .6, max(p.y + 6., -48. - p.y)); vec2 r = vec2(d, 1.);
  float n2 = fbm(p * .06), H = 16. + 18. * fbm(vec3(p.x * .04, 7., 0.)), m = smax(p.y + 4., hull(p - vec3(5, 0, 0), 37.) - n2 * 7., 22.); m = smax(m, -H - 6. - p.y, 10.); m -= (.55 - worley(p * .09)) * 6.; r = U(r, vec2(m * .6, 2.));
  vec2 g = vec2(1e3, 0.); for (float i = 0.; i < 12.; i++) { float h = h11(i + 3.), h2 = h11(i * 1.7 + 6.); bool dn = i > 8.; vec3 b = dn ? vec3(-60. + (i - 9.) * 34., -44., 6.) : vec3(-74. + i * 12.6, -9., 22. - h * 36.), e = b + (dn ? vec3(4., -20. - h * 14., 2.) : vec3((h2 - .5) * 18. + i * 1.2, 16. + h * 14., 2.)); vec2 q = bez(p, b, mix(b, e, .6), e); float sp = length(p - e) - 3.9, c = smin(q.x - mix(3.4, 1.7, q.y), sp, 3.) * .8; if (c < g.x) g = vec2(c, sp < q.x - 1.4 ? 1. : smoothstep(.55, 1., q.y) * .8); } return U(r, vec2(g.x, 3. + g.y * .9));
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { vec3 s = pl(p); strataMat(vec3(0., s.x, s.y), p, n, 9., m); } else if (id < 2.5) { m.c = carpet(p, (p.y + 34.) / 34. + fbm(p * .06) - .5); m.sss = .35; m.rim = 1.4; } else tipMat((id - 3.) / .9, p, m); }` },
  { name: 'ledgeCap', w: 170, h: 150, at: [-100, -92], k: 1.25, from: ['ledgeEnd'], paint: 0, puff: 14, draw({ x, stamp }) { stamp('ledgeEnd', 0, 0); x.globalCompositeOperation = 'destination-out'; const g = x.createLinearGradient(-92, 0, -40, 0); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(-100, -92, 80, 150); x.globalCompositeOperation = 'source-over'; } },
  // Толща: пласты камня и винила, между ними пластинки и кассеты
  { name: 'band', part: 1, w: 1024, h: 330, at: [0, 0], k: 1, tileX: true, pitch: .12, deep: 300, fade: 110, light: { ...SEA, key: [.7, .8, 1.15] }, glsl: LIBD + /* glsl */`
vec3 st(vec3 p) { return strata(p, 30. + (fbmT(p, .012) - .5) * 60., 23., 30., 2.); }
vec2 map(vec3 p) { float top = 268. + 40. * (fbmT(vec3(p.x, 5., 0.), .012) - .5) + 16. * sin(p.x / 1024. * TAU * 3.); vec3 s = st(p); return vec2(max(max(s.x, (p.y - top - 12. * h11(s.y)) * .7), -p.z - 60.), 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { vec3 s = st(p); strataMat(s, p, n, 2., m); m.glow *= .5; m.c *= .9; }` },
  { name: 'disc', part: 1, w: 300, h: 300, at: [-150, -150], k: 1, pitch: .5, light: SEA, glsl: LIBD + /* glsl */`vec2 map(vec3 p) { return vec2(max(length(p.xy) - 138., abs(p.z) - 6. + .8 * sin(length(p.xy) * .9)) * .8, 1.); } void mat(float id, vec3 p, vec3 n, inout M m) { discMat(length(p.xy) / 138., atan(p.y, p.x), hex(0xff4f9f), m); }` },
  { name: 'boulder', part: 1, w: 220, h: 180, pitch: .2, k: 1, at: [-110, -90], light: SEA, glsl: LIBD + /* glsl */`vec2 map(vec3 p) { return vec2((ell(p, vec3(84, 64, 44)) - (fbm(p * .025) - .5) * 36. - (worley(p * .025) - .5) * 14.) * .7, 1.); } void mat(float id, vec3 p, vec3 n, inout M m) { m.c = mix(hex(0x4a3a96), hex(0x8a62b8), fbm(p * .03)); m.rim = .8; }` },
  { name: 'fill', w: 1024, h: 1024, at: [0, 0], k: 1, tile: true, from: ['band', 'disc', 'boulder'], paint: .8, grain: .4, puff: 20, draw({ x, rnd, stamp, span }) {
    x.fillStyle = '#1c1244'; x.fillRect(0, 0, 1024, 1024); const H = 1024 / 5, off = [0, 390, 700, 160, 860], sh = [.25, .45, .3, .5, .35];
    const row = (i, y) => { for (const ox of [-1024, 0]) stamp('band', off[i] + ox, y, { shade: sh[i] }); }; const wrap = (px, py, r, f) => { for (const ox of [0, 1024, -1024]) for (const oy of [0, 1024, -1024]) if (px + ox > -r && px + ox < 1024 + r && py + oy > -r && py + oy < 1024 + r) f(px + ox, py + oy); };
    row(3, 3 * H - 1024 - 90); row(4, 4 * H - 1024 - 90); for (let i = 0; i < 5; i++) row(i, i * H - 90); row(0, 1024 - 90); row(1, 1024 + H - 90);
    const put = (n, k, sc, sh, sq) => { for (let i = 0; i < k; i++) { const px = span(0, 1024), py = span(0, 1024), rot = span(-.7, .7), scale = span(...sc), shade = span(...sh); wrap(px, py, 170, (u, v) => { x.save(); x.globalAlpha = .55; x.fillStyle = '#0d0728'; x.beginPath(); x.ellipse(u + 5, v - 12 * scale, 150 * scale, 150 * sq * scale, rot, 0, 7); x.fill(); x.restore(); x.save(); x.translate(u, v); x.rotate(rot); x.scale(1, sq); stamp(n, 0, 0, { scale, shade }); x.restore(); }); } };
    put('disc', 5, [.35, .62], [.2, .45], .62); put('boulder', 7, [.3, .7], [.3, .55], .8); put('disc', 4, [.2, .32], [.1, .3], .7);
  } },
];

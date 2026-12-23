// Дальний план «Дудкина бора»: деревья-трубы
const BARK = /* glsl */`
vec3 bark(vec3 p, float a) { float r = fbm(vec3(a * 5., p.y * .012, 2.)), k = fbm(p * .03); vec3 c = mix(hex(0x4a2f48), hex(0x9a6a58), r); c = mix(c, hex(0xc79a70), smoothstep(.55, .8, k) * .6); return c; }
float ridges(vec3 p, float a) { return (sin(a * 7. + fbm(vec3(p.y * .008, a, 1.)) * 7.) * .5 + .5) * 9. + fbm(p * .04) * 9.; }`;
export const FAR = [
  // Дерево-туба: ствол закручен, наверху раструб, по стволу бежит медная трубка
  { name: 'tuba', part: 1, w: 860, h: 1240, k: 1, deep: 700, pitch: .12, ink: .8, glsl: BARK + /* glsl */`
vec3 H1(vec3 p) { p -= vec3(60, 830, 0); p = rz(p, -.5); return rx(p, .45); }
vec3 H2(vec3 p) { p -= vec3(-120, 560, 20); p = rz(p, .95); return rx(p, .3); }
vec3 H3(vec3 p) { p -= vec3(118, 520, 30); p = rz(p, -1.15); return rx(p, .35); }
vec2 map(vec3 p) {
  vec2 b = bez(p, vec3(0, -40, 0), vec3(-130, 440, -20), vec3(62, 860, 0)); vec3 q = bezAt(vec3(0, -40, 0), vec3(-130, 440, -20), vec3(62, 860, 0), b.y); float a = atan(p.z - q.z, p.x - q.x), R = mix(118., 44., pow(b.y, .7)); float t = b.x - R - ridges(p, a) * mix(1., .3, b.y); t = smin(t, ell(p - vec3(0, -10, 0), vec3(210, 70, 150)) - ridges(p, a) * .8, 60.); vec2 r = vec2(t * .75, 1.);
  float br1 = cone(p, vec3(-60, 470, 10), vec3(-122, 566, 20), 40., 24.) - 4.; r = SU(r, vec2(br1, 1.), 26.); float br2 = cone(p, vec3(-38, 440, 10), vec3(118, 524, 30), 40., 22.) - 4.; r = SU(r, vec2(br2, 1.), 26.);
  r = U(r, vec2(horn(H1(p), 250., 44., 190., 5.), 2.)); r = U(r, vec2(horn(H2(p), 170., 22., 104., 4.), 2.)); r = U(r, vec2(horn(H3(p), 150., 20., 92., 4.), 2.));
  // трубка винтом
  float w = b.y * 15. - a; float s = (fract(w / TAU) - .5) * TAU; if (b.y > .06 && b.y < .9) r = U(r, vec2((length(vec2(b.x - R - 14. * mix(1., .4, b.y), s * R * .5)) - 9.) * .5, 3.));
  for (int i = 0; i < 3; i++) { vec3 v = p - vec3(-40. - float(i) * 6., 330. - float(i) * 46., 88. + float(i) * 6.); v = rx(v, 1.3); r = U(r, vec2(cyl(v, 26., 14., 3.), 3.)); r = U(r, vec2(cyl(v - vec3(0, 32, 0), 5., 18., 3.), 4.)); }
  return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  if (id < 1.5) { m.c = bark(p, atan(p.z, p.x)); m.c = mix(m.c, hex(0x3f8a4a), smoothstep(.45, .7, fbm(p * .012) + n.y * .3) * .85); m.rim = .8; }
  else if (id < 2.5) { m.c = mix(hex(0xe59a2e), hex(0xffce62), fbm(p * .015)); m.metal = .85; m.spec = .9; m.gloss = 30.; }
  else if (id < 3.5) { m.c = hex(0xf0ab3c); m.metal = .85; m.spec = 1.; } else { m.c = hex(0xfff0d0); }
}` },
  { name: 'tubatree', w: 960, h: 1240, k: 1, foot: 60, from: ['tuba', 'tuft', 'vineB'], ink: 0, paint: .4, draw({ stamp, span, rnd }) {
    stamp('tuba', 0, 0); const clump = (cx, cy, r, n) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r, px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * .62, sun = -(px - cx) / r * .4 + (py - cy) / r * 1.1, k = i / n - .35 + sun * .5; stamp('tuft', px, py, { rot: -(px - cx) / r * .9 + span(-.4, .4), scale: span(.55, .95), flip: rnd() < .5 ? 1 : -1, shade: Math.max(0, Math.min(.85, .55 - k)), lit: Math.max(0, k) }); } };
    clump(-60, 800, 150, 46); clump(-190, 520, 100, 28); clump(170, 470, 90, 24); clump(20, 660, 80, 16); clump(0, 40, 190, 34); stamp('vineB', -150, 560, { scale: 1.1 }); stamp('vineB', 150, 520, { scale: .9, flip: -1 }); stamp('vineB', 40, 760, { scale: 1 }); } },
  // Великан, у которого верха не видно
  { name: 'trunk', w: 420, h: 1500, k: .9, deep: 600, pitch: 0, ink: .8, glsl: BARK + /* glsl */`
vec2 map(vec3 p) {
  vec3 q = p; q.x += sin(p.y * .0032 + .6) * 34.; float a = atan(q.z, q.x), R = 118. + 46. * exp(-p.y * .006); float t = length(q.xz) - R - ridges(p, a) * 1.5; vec2 r = vec2(t * .7, 1.);
  for (int i = 0; i < 3; i++) { float w = p.y * .0052 + float(i) * .5; vec3 c = vec3(sin(w * 1.3 + float(i) * 2.) * 96., p.y, 96. + 26. * cos(w * 2. + float(i))); r = U(r, vec2((length(q.xz - c.xz) - 11. + float(i) * 2.5) * .8, 2.)); float y = rep(p.y - float(i) * 70., 230.); r = U(r, vec2((length(vec2(length(q.xz - c.xz) - 11., y)) - 6.) * .8, 2.)); }
  vec3 h = p - vec3(-40, 860, 150); h = rx(rz(h, .7), 1.0); r = U(r, vec2(horn(h, 130., 13., 84., 3.), 2.)); vec3 h2 = p - vec3(60, 420, 150); h2 = rx(rz(h2, -.8), 1.0); r = U(r, vec2(horn(h2, 110., 12., 70., 3.), 2.));
  float sh = 1e3; for (int i = 0; i < 4; i++) { float y = 250. + float(i) * 300., an = float(i) * 1.7; vec3 e = q - vec3(sin(an) * 132., y, 90. * cos(an) + 60.); sh = min(sh, smax(ell(e, vec3(64, 26, 60)), -e.y - 4., 8.)); } r = U(r, vec2(sh, 3.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  if (id < 1.5) { m.c = bark(p, atan(p.z, p.x)); m.c = mix(m.c, hex(0x3f8f52), smoothstep(.48, .72, fbm(p * .01) + n.y * .3) * .85); } else if (id < 2.5) { m.c = mix(hex(0xe59a2e), hex(0xffce62), fbm(p * .02)); m.metal = .85; m.spec = .9; m.gloss = 30.; } else { m.c = n.y > .2 ? hex(0xf07a4a) : hex(0xf5d9b0); m.sss = .4; }
}` },
  // Лес вдали: силуэты в дымке
  { name: 'farA', w: 1640, h: 940, k: .75, deep: 900, pitch: .05, paint: 1.4, glsl: /* glsl */`
vec2 one(vec3 p, float x, float z, float H, float bend, float R, float lean) { p -= vec3(x, 0, z); vec3 A = vec3(0, -30, 0), B = vec3(bend, H * .55, 0), C = vec3(bend * .2, H, 0); vec2 b = bez(p, A, B, C); float d = b.x - mix(R * .34, R * .13, b.y); vec3 h = rx(rz(p - C, lean), .35); d = min(d, horn(h, R * 1.5, R * .13, R, 3.)); vec3 q = bezAt(A, B, C, .6); vec3 h2 = rx(rz(p - q, -lean * 1.8 - .5 * sign(bend)), .3); d = smin(d, horn(h2, R * 1.2, R * .08, R * .55, 3.), 12.); return vec2(d, 1. + fract(x * .013) * .9); }
vec2 map(vec3 p) { float low = pow(smoothstep(480., 800., abs(p.x)), 1.5) * 230.; vec2 r = vec2((p.y - 60. - 50. * fbm(vec3(p.x * .006, 1., p.z * .006)) + low) * .42, 3.); /* к краям земля уходит вниз, иначе картинка кончается отвесной стенкой */ r = U(r, one(p, -560., -60., 520., -90., 120., .5)); r = U(r, one(p, -250., 40., 360., 70., 90., -.45)); r = U(r, one(p, 60., -80., 620., 60., 140., -.35)); r = U(r, one(p, 330., 30., 400., -80., 95., .55)); r = U(r, one(p, 600., -30., 540., 60., 125., -.5)); float f = 1e3; for (int i = 0; i < 9; i++) { float x = -640. + float(i) * 160., y = 60. + 60. * h11(float(i) + 3.) - pow(smoothstep(440., 800., abs(x)), 1.5) * 230.; f = min(f, ell(p - vec3(x, y, 60.), vec3(120, 90, 90)) - 26. * fbm(p * .03)); } r = U(r, vec2(f * .7, 3.)); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 2.5) { m.c = mix(hex(0xd89a4a), hex(0xa0725a), fract(id)); m.metal = .35; m.spec = .3; } else { m.c = mix(hex(0x2c7a5a), hex(0x7fb858), fbm(p * .02)); } }` },
];

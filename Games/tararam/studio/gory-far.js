// Дальние планы «Струнных гор»: горы-скрипки, утёс-виолончель, арфа, водопад струн, ветряк, облака
import { SUN, GORY, LAND } from './gory-lib.js';
const L = GORY + LAND;
// Солнце за спиной: дальние вещи почти силуэты с горящим правым краем
const BACK = { ...SUN, dir: [.86, .42, .2], key: [2.1, 1.25, .7], sky: [.46, .32, .7], ground: [.4, .18, .24] };
const FIDDLE = /* glsl */`
// Целый инструмент: низ корпуса в нуле, H высота корпуса, всего в полтора раза выше. 1 лак, 2 чёрное дерево, 3 медь, 4 струны, 5 внутри эфов, 6 завиток
vec2 fiddle(vec3 p, float H, float th) {
  vec3 q = p - vec3(0, H * .75, 0); float far = max(abs(q.x) - H * .36, abs(q.y) - H * .82); if (far > 60.) return vec2(far * .9, 0.);
  float d = vio3(p, H, th), fz = th + H * .05; gF = fh2(vec2(abs(p.x) - H * .125, p.y - H * .47), H * .15); d = smax(d, -max(gF, th * .3 - p.z), 2.); vec2 r = vec2(d * .75, gF < 1.5 && p.z < th - 2. ? 5. : 1.);
  float y = p.y / H; float nw = H * mix(.052, .036, sat((y - .6) / .75)); r = U(r, vec2(box(p - vec3(0, H * .985, fz + H * .02), vec3(nw, H * .37, H * .014), 3.), 2.)); r = U(r, vec2(box(p - vec3(0, H * 1.14, th * .4 + H * .02), vec3(nw * .92, H * .22, H * .045), 6.), 1.5));
  r = U(r, vec2(box(p - vec3(0, H * .2, fz + H * .01), vec3(H * mix(.028, .062, sat((y - .06) / .26)), H * .115, H * .016), 4.), 2.));
  vec3 b = p - vec3(0, H * .4, fz + H * .02); r = U(r, vec2(max(box(b, vec3(H * .1, H * .016, H * .055), 3.), H * .03 - length(b.xz - vec2(0, -H * .06))), 1.8));
  if (y > .28 && y < 1.36) { float x = abs(abs(p.x) - H * .02 * mix(1.3, .8, y)) - H * .01; r = U(r, vec2(length(vec2(x, p.z - fz - H * .062 + abs(y - .4) * H * .03)) - max(1.7, H * .0036), 4.)); }
  vec3 s = p - vec3(H * .052, H * 1.46, th * .4 + H * .02); r = U(r, vec2(scroll(s, H * .092, H * .036, H * .17) * .85, 6.));
  for (int i = 0; i < 2; i++) { vec3 e = p - vec3(0, H * (1.335 + float(i) * .05), th * .4 + H * .02); float ex = abs(e.x) - H * .02; r = U(r, vec2(max(length(e.yz) - H * .009, abs(ex - H * .05) - H * .05), 2.)); r = U(r, vec2(ell(vec3(ex - H * .115, e.yz), vec3(H * .024, H * .026, H * .012)) * .8, 2.)); }
  return r;
}
void fiddleMat(float id, vec3 p, float H, inout M m, vec3 c0, vec3 c1, vec3 c2) {
  if (id < 1.2) { vio3(p, H, H * .1); float g = veins(p * 900. / H), e = sat(-gD / (H * .16)); m.c = mix(c0, mix(c1, c2, sat(e * 1.4 - .4)), smoothstep(0., .8, e + (g - .5) * .5)); m.c *= .72 + .5 * g; m.c = mix(m.c, hex(0x35161f), smoothstep(H * .004, H * .0015, abs(gD + H * .024)) * .8); lacquer(m, .9); }
  else if (id < 1.6) { m.c = mix(c0, c1, flame(p, 60. / H)); lacquer(m, .8); } else if (id < 1.9) { m.c = hex(0xe6b070); m.spec = .4; } else if (id < 2.5) { m.c = hex(0x4a2440); lacquer(m, .8); } else if (id < 3.5) { m.c = hex(0xffc860); m.metal = .8; m.spec = 1.; } else if (id < 4.5) { m.c = hex(0xffeede); m.metal = .5; m.spec = 1.; m.glow = .25; } else if (id < 5.5) { m.c = hex(0x2c0f22); m.glow = .6; }
  else { m.c = mix(c0, c2, sat(.25 + abs(gS.x * 2. - 1.) * .5)); lacquer(m, 1.); }
}
// Скала пластами: тело b, пласты толщиной step_ идут складками и торчат по-разному
float fold(vec3 p, float step_, float seed) { return (p.y + p.x * .1 + step_ * (2.6 * noise(vec3(p.x * .0045, p.y * .004, p.z * .004) + seed) + .7 * noise(p * .012 + seed))) / step_; }
float crag(vec3 p, float b, float step_, float out_, float seed) { return b + (noise(p * .0065 + seed * 1.7) - .5) * out_ * 1.7 + (noise(p * .021 + seed) - .5) * out_ * .5 - strat(fold(p, step_, seed), p.x + p.z * .5 + 400., seed) * out_; }
vec3 cragC(vec3 p, float step_, float seed) { float u = fold(p, step_, seed); vec3 c = stratC(u, p.x + p.z * .5 + 400., fbm(vec3(p.x * .012, p.y * .2, p.z * .012)), seed); return mix(c, hex(0x4a2444), .55 * smoothstep(.62, .35, noise(p * .006 + seed))); }
void shrub(vec3 p, inout M m) { float a = fbm(p * .012), b = fbm(p * .05); m.c = mix(hex(0x6a2a40), hex(0xd88a3c), sat(b * 1.5 - .2)); m.c = mix(m.c, hex(0x8a8a3a), smoothstep(.5, .65, a) * .7); m.c = mix(m.c, hex(0xa84060), smoothstep(.45, .33, a) * .7); m.sss = .3; m.rim = 1.2; }`;
const RED = 'hex(0x6e2620), hex(0xc4642a), hex(0xf6b04c)', DARK = 'hex(0x4e1c28), hex(0x96402a), hex(0xd8863a)', HONEY = 'hex(0x8a4424), hex(0xdc8a38), hex(0xffd070)';

const HILL = { ink: 0, paint: .4, foot: 90, dark: '#2a1440', lit: '#ffd890', puff: 40 };
const grow = ({ stamp, rnd }, list) => { for (const [x, y, s] of list) stamp(rnd() < .55 ? 'clump' : 'clumpG', x, y, { scale: s, shade: rnd() * .2 }); };
const shadow = ({ x }, px, py, rx, ry, a) => { x.save(); x.globalAlpha = a; x.globalCompositeOperation = 'source-atop'; x.filter = 'blur(18px)'; x.fillStyle = '#2a1030'; x.beginPath(); x.ellipse(px, py, rx, ry, 0, 0, 7); x.fill(); x.restore(); };
export const FAR = [
  /* ---------- детали ---------- */
  { name: 'vioP', part: 1, w: 470, h: 1020, k: 1.2, deep: 400, pitch: .05, ink: .8, light: SUN, glsl: L + FIDDLE + `vec2 map(vec3 p) { return fiddle(ry(p, -.22), 620., 62.); } void mat(float id, vec3 p, vec3 n, inout M m) { fiddleMat(id, ry(p, -.22), 620., m, ${RED}); }` },
  // Тот же корпус вполоборота: видна полосатая обечайка
  { name: 'vioS', part: 1, w: 470, h: 1020, k: .9, deep: 500, pitch: .05, ink: .8, light: SUN, glsl: L + FIDDLE + `vec2 map(vec3 p) { vec2 r = fiddle(ry(p, .85), 620., 84.); return r; } void mat(float id, vec3 p, vec3 n, inout M m) { vec3 q = ry(p, .85); fiddleMat(id, q, 620., m, ${HONEY}); if (id < 1.2 && abs(q.z) < 76.) { m.c = mix(hex(0x9a4a28), hex(0xf0b058), flame(q.zyx, .16)); lacquer(m, 1.); } }` },
  { name: 'rockA', part: 1, w: 640, h: 1240, k: .9, deep: 700, pitch: .04, ink: .7, fade: 120, light: SUN, glsl: L + FIDDLE + /* glsl */`
vec2 map(vec3 p) { vec3 q = p; q.x -= 46. * sin(p.y * .0042 + 1.2); float w = mix(250., 74., pow(sat(p.y / 1120.), .8)) + 34. * sin(p.y * .012 + 2.); float b = smax(length(q.xz * vec2(1., 1.2)) - w, p.y - 1090. + q.x * .5, 60.); return vec2(crag(p, b, 54., 58., 13.) * .42, 8.); }
void mat(float id, vec3 p, vec3 n, inout M m) { m.c = cragC(p, 54., 13.); lacquer(m, .6); if (n.y > .55) shrub(p, m); }` },
  { name: 'rockB', part: 1, w: 1240, h: 500, k: .9, deep: 700, pitch: .1, ink: .7, fade: 120, light: SUN, glsl: L + FIDDLE + /* glsl */`
vec2 map(vec3 p) { float y = 300. * exp(-p.x * p.x / 150000.) + 90. * exp(-pow((p.x - 330.) / 130., 2.)) + 70. * exp(-pow((p.x + 370.) / 120., 2.)) + 40.; float b = smax(p.y - y, length(p.xz * vec2(.52, 1.)) - 290., 60.); return vec2(crag(p, b, 46., 56., 41.) * .42, 8.); }
void mat(float id, vec3 p, vec3 n, inout M m) { m.c = cragC(p, 46., 41.); lacquer(m, .6); if (n.y > .55) shrub(p, m); }` },
  { name: 'harpS', part: 1, w: 1060, h: 1080, at: [-520, 40], k: .85, deep: 900, pitch: .05, ink: .7, light: SUN, glsl: L + FIDDLE + /* glsl */`
float ny(float x) { return 868. + 66. * sin((x - 20.) / 380. * PI); }
vec2 map(vec3 p) {
  vec2 r = vec2(1e3, 0.);
  vec3 c = p - vec3(-360, 0, 0); float a = atan(c.z, c.x); float col = max(length(c.xz) - 42. + 5. * abs(sin(a * 6.)) - 14. * smoothstep(260., 180., p.y), abs(p.y - 550.) - 400.); r = U(r, vec2(col * .8, 3.)); for (int i = 0; i < 4; i++) { float yy = i < 2 ? 210. + float(i) * 40. : 860. + float(i - 2) * 50.; r = U(r, vec2(tor(c - vec3(0, yy, 0), 44., 13.), 3.2)); }
  vec2 n1 = bez(p, vec3(-370, 960, 0), vec3(-180, 700, 0), vec3(20, 880, 0)), n2 = bez(p, vec3(20, 880, 0), vec3(200, 1050, 0), vec3(420, 820, 0)); float nk = min(n1.x - mix(46., 30., n1.y), n2.x - mix(30., 44., n2.y)); nk = smax(nk, abs(p.z) - 30., 10.); r = U(r, vec2(nk * .85, 1.));
  float sb = cone(p, vec3(430, 850, 0), vec3(-290, 170, 0), 38., 92.); sb = smax(sb, abs(p.z) - 74., 16.); r = U(r, vec2(sb, 1.6)); vec3 q = p - mix(vec3(430, 850, 0), vec3(-290, 170, 0), sat(dot(p - vec3(430, 850, 0), vec3(-720, -680, 0)) / dot(vec3(720, 680, 0), vec3(720, 680, 0)))); r = U(r, vec2(length(q.xy - vec2(0, 0)) - 14. + max(abs(p.z) - 82., 0.), 3.));
  r = U(r, vec2(volute((p - vec3(-428, 972, 0)) * vec3(-1, 1, 1), 74., 30.) * .8, 6.)); r = U(r, vec2(volute((p - vec3(462, 806, 0)) * vec3(1, -1, 1), 60., 26.) * .8, 6.));
  if (p.x > -300. && p.x < 400.) { float id = floor((p.x + 300.) / 44.), x = rep(p.x + 278., 44.), top = ny(p.x), bot = 170. + (p.x + 290.) * .944; r = U(r, vec2(max(length(vec2(x, p.z)) - 2.9, max(p.y - top, bot - p.y)), mod(id, 7.) < .5 ? 3. : 4.)); r = U(r, vec2(sph(vec3(x, p.y - top, p.z - 30.), 7.), 3.)); }
  return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) {
  float g = veins(p.yxz); if (id < 1.8) { m.c = mix(hex(0x7a2c24), hex(0xe08a3a), g * 1.1); if (id > 1.5) m.c = mix(m.c, hex(0xffbe62), sat((60. - abs(p.z)) / 60.) * .3 * flame(p, .05)); lacquer(m, 1.); } else if (id < 3.5) { m.c = mix(hex(0xe8983a), hex(0xffd478), fbm(p * .02)); m.metal = .85; m.spec = 1.; m.gloss = 34.; } else if (id < 4.5) { m.c = hex(0xffeede); m.metal = .4; m.spec = 1.; m.glow = .35; }
  else if (id < 7.) { m.c = mix(hex(0xb05a28), hex(0xffc860), sat(abs(gS.x * 2. - 1.))); m.metal = .5; lacquer(m, 1.); } else { m.c = vec3(.4); }
}` },
  { name: 'millS', part: 1, w: 340, h: 880, at: [-170, 170], k: .85, deep: 800, pitch: .08, ink: .7, light: SUN, glsl: L + FIDDLE + /* glsl */`
float R(float y) { return mix(150., 92., smoothstep(180., 760., y)) + 10. * sin((y - 180.) * .011); }
vec2 map(vec3 p) {
  vec2 r = vec2(1e3, 0.);
  float a = atan(p.z, p.x), rr = R(p.y); float st = abs(fract(a / TAU * 18.) - .5) * 2.; float t = max(length(p.xz) - rr - 5. * pow(sat(1. - pow(st, 6.)), .5), abs(p.y - 470.) - 300.); float f = min(fh2(vec2(p.x - 6., p.y - 560.) , 58.), fh2(vec2(-p.x + 8., p.y - 340.), 64.)); t = smax(t, -max(f, -p.z), 3.); r = U(r, vec2(t * .8, f < 2. && length(p.xz) < rr - 1. ? 5. : 1.));
  for (int i = 0; i < 3; i++) { float yy = i == 0 ? 215. : i == 1 ? 450. : 750.; r = U(r, vec2(tor(p - vec3(0, yy, 0), R(yy) + 4., 9.), 3.)); }
  vec3 c = p - vec3(0, 770, 0); float rf = max(length(c.xz) - mix(134., 12., pow(sat(c.y / 170.), .75)) - 4. * sin(c.y * .22), abs(c.y - 85.) - 85.); r = U(r, vec2(rf * .6, 2.)); r = U(r, vec2(ell(c - vec3(0, 200, 0), vec3(38, 42, 20)) * .8, 2.4)); r = U(r, vec2(sph(c - vec3(0, 246, 0), 11.), 3.)); r = U(r, vec2(cyl(rx(p - vec3(0, 700, 110), 1.5708), 46., 17., 6.), 3.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { float a = atan(p.z, p.x), i = floor(a / TAU * 18.); if (id < 1.5) { m.c = mix(hex(0x8a3626), hex(0xe89444), veins(p + i * 50.) * 1.1) * (.75 + .4 * h11(i + 20.)); lacquer(m, .9); } else if (id < 2.2) { m.c = mix(hex(0x4a1f3c), hex(0x8a3a50), fbm(p * .03)); lacquer(m, .8); } else if (id < 2.6) { m.c = hex(0x5a2440); lacquer(m, 1.); } else if (id < 3.5) { m.c = hex(0xffc860); m.metal = .85; m.spec = 1.; } else if (id < 5.5) { m.c = mix(hex(0xff8a30), hex(0xffd070), noise(p * .03)); m.glow = 1.; } else { m.c = vec3(.4); } }` },
  { name: 'sail', w: 130, h: 470, at: [-50, -10], k: .85, deep: 300, pitch: 0, ink: .7, light: TOPS(), glsl: L + /* glsl */`
vec2 map(vec3 p) { vec2 b = bez(p, vec3(0, 0, 0), vec3(-16, 230, 0), vec3(10, 440, 0)); vec2 r = vec2(b.x - mix(8., 5., b.y), 1.); r = U(r, vec2(box(p - vec3(26, 78, 0), vec3(26, 24, 8), 4.), 2.)); r = U(r, vec2(length(vec2(length(p.xy - vec2(26, 78)) - 9., p.z - 9.)) - 2.4, 3.));
  float x = p.x - mix(50., 14., sat((p.y - 90.) / 340.)), w = 26. * sin(sat((p.y - 90.) / 345.) * PI) + 20.; float hair = max(max(abs(p.x - 24. + (p.y - 90.) * .035) - 25. - 3. * sin(p.y * .05), abs(p.y - 262.) - 172.), abs(p.z - 4. * sin(p.x * .1)) - 2. - .9 * sin(p.x * 1.4)); r = U(r, vec2(hair * .55, 4.)); r = U(r, vec2(box(p - vec3(18, 436, 0), vec3(18, 10, 7), 4.), 2.)); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { m.c = mix(hex(0x7a2c24), hex(0xc8642e), veins(p)); lacquer(m, 1.); } else if (id < 2.5) { m.c = hex(0x43203a); lacquer(m, 1.); } else if (id < 3.5) { m.c = hex(0xffc860); m.metal = .8; } else { float h = noise(vec3(p.x * .7, p.y * .02, 1.)); m.c = mix(hex(0xe8b890), hex(0xfff2dc), h); m.sss = .9; m.rim = .6; } }` },
  { name: 'fallS', part: 1, w: 640, h: 1400, k: .85, deep: 800, pitch: .08, ink: .6, fade: 190, light: SUN, glsl: L + FIDDLE + /* glsl */`
vec2 map(vec3 p) {
  float y = 1240. + 70. * sin(p.x * .012 + 2.) - 60. * exp(-p.x * p.x * .0002); float w = 220. + 40. * sin(p.y * .006); float b = smax(p.y - y, length(vec2(p.x, p.z + 60.) * vec2(1., 1.2)) - w, 60.); b = smax(b, -(length(vec2(p.x * 1. + 20. * sin(p.y * .01), p.z - 150.)) - 122.), 40.); vec2 r = vec2(crag(p, b, 46., 50., 23.) * .5, 8.);
  r = U(r, vec2(scroll((p - vec3(-176, 1262, 60)) * vec3(-1, 1, 1), 92., 44., 120.) * .8, 6.)); r = U(r, vec2(scroll(p - vec3(180, 1236, 60), 80., 40., 120.) * .8, 6.));
  float top = 1200., t = sat((top - p.y) / 260.), z0 = mix(76., 150., t * t), sp = mix(9.6, 13.5, t); if (p.y < top + 30.) { for (float k = 0.; k < 2.; k++) { float x = p.x + 5. * sin(p.y * .012 + k * 2.) + k * 6., i = clamp(floor(x / sp + .5), -8., 8.), h = h11(i * 1.7 + k * 5.); vec2 q = vec2(x - i * sp, p.z - z0 - k * 14. - h * 16. - 5. * sin(p.y * .02 + h * 9.)); r = U(r, vec2(max(length(q) - 3.1 - h, p.y - top - 10.) * .8, 4. + h * .4)); } }
  r = U(r, vec2(cap(p, vec3(-120, 1206, 92), vec3(120, 1206, 92), 17.), 3.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 3.5) { m.c = hex(0xffc860); m.metal = .85; m.spec = 1.; } else if (id < 4.6) { float g = smoothstep(.55, .8, noise(vec3(p.x * .05, p.y * .012, id * 20.))); m.c = mix(hex(0xc8b8e8), hex(0xfff6ea), fract(id) * 2.); m.metal = .55; m.spec = 1.; m.gloss = 20.; m.glow = .2 + .55 * g; } else if (id < 7.) { m.c = mix(hex(0x7a3024), hex(0xe89a44), sat(abs(gS.x * 2. - 1.))); lacquer(m, 1.); } else { m.c = cragC(p, 46., 23.); lacquer(m, .7); if (n.y > .45) shrub(p, m); } }` },
  { name: 'pillarS', part: 1, w: 720, h: 1640, k: .8, deep: 800, pitch: .03, ink: .7, light: SUN, glsl: L + FIDDLE + /* glsl */`
float cx(float y) { return 40. * sin(y * .0035 + .5); }
vec2 map(vec3 p) {
  vec3 q = p; q.x -= cx(p.y); float w = 150. + 90. * exp(-p.y * .004) + 30. * sin(p.y * .0085 + 1.) + 60. * smoothstep(1000., 1250., p.y); float b = max(length(q.xz * vec2(1., 1.25)) - w, p.y - 1330.); b = smax(b, p.y - 1290. - q.x * .2, 50.); vec2 r = vec2(crag(p, b, 58., 44., 31.) * .5, 8.);
  r = U(r, vec2(scroll(q - vec3(140, 1400, 30), 150., 74., 260.) * .7, 6.)); float f = fh2(q.xy - vec2(-10, 660), 150.); r.x = smax(r.x, -max(f, 60. - p.z) * .8, 4.); if (f < 9. && length(q.xz * vec2(1., 1.25)) < w - 34.) r.y = 5.;
  for (float i = 0.; i < 4.; i++) { float x = q.x - 74. - i * 15. - (p.y - 700.) * .02, z = p.z - 236. + i * 10.; r = U(r, vec2(max(length(vec2(x, z)) - 3.4, abs(p.y - 720.) - 440.), 4.)); } r = U(r, vec2(box(q - vec3(96, 1150, 128), vec3(56, 16, 116), 8.), 3.)); r = U(r, vec2(box(q - vec3(96, 290, 128), vec3(56, 16, 116), 8.), 3.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 3.5) { m.c = hex(0xffc860); m.metal = .85; m.spec = 1.; } else if (id < 4.6) { m.c = hex(0xffeede); m.metal = .5; m.spec = 1.; m.glow = .25; } else if (id < 5.5) { m.c = mix(hex(0x2a0f22), hex(0xe87a2c), smoothstep(20., 90., p.z) * .5 * noise(p * .02)); m.glow = .7; } else if (id < 7.) { m.c = mix(hex(0x6a2822), hex(0xe89a44), sat(abs(gS.x * 2. - 1.)) * .8 + .1); lacquer(m, 1.); } else { m.c = cragC(p, 58., 31.); lacquer(m, .7); if (n.y > .5) shrub(p, m); } }` },

  /* ---------- собранные горы ---------- */
  { ...HILL, name: 'ridge', w: 1900, h: 640, k: .5, paint: .5, from: ['rockA', 'rockB', 'vioP', 'vioS', 'clump', 'clumpG'], draw(k) { const { stamp } = k; stamp('rockA', -640, -30, { scale: .5 }); stamp('rockA', 700, -60, { scale: .46 }); stamp('vioP', -430, 60, { scale: .42, rot: .12 }); stamp('vioS', 420, 40, { scale: .4, rot: .1 }); stamp('rockA', 90, -40, { scale: .54, rot: .06 }); stamp('vioP', -110, 80, { scale: .5, rot: -.08 }); stamp('vioP', 850, 10, { scale: .36, rot: -.2, tint: '#ffd8a0' }); stamp('vioS', -820, 30, { scale: .36, rot: .16 }); stamp('rockB', -520, -40, { scale: .62 }); stamp('rockB', 540, -50, { scale: .6 }); stamp('rockB', 40, -20, { scale: .6 }); for (const [x, y, s] of [[-560, 150, .5], [-300, 90, .4], [20, 170, .5], [330, 90, .4], [570, 150, .5], [-60, 110, .4]]) stamp('clump', x, y, { scale: s, shade: .2 }); } },
  { ...HILL, name: 'peaks', w: 1500, h: 1120, k: .75, from: ['rockA', 'rockB', 'vioP', 'vioS', 'clump', 'clumpG', 'pineA', 'pineB'], draw(k) { const { stamp } = k;
    stamp('rockA', 250, 0, { scale: .86, shade: .25 }); stamp('rockA', -530, -40, { scale: .68, shade: .2 }); stamp('pineA', 250, 905, { scale: .2 }); stamp('pineB', -535, 690, { scale: .2 }); stamp('vioS', -330, 150, { scale: .74, rot: .16 }); stamp('vioP', -30, 170, { scale: .92, rot: -.09 }); stamp('vioP', 520, 90, { scale: .66, rot: -.26, tint: '#ffcaa0' });
    stamp('rockB', -380, -40, { scale: .56 }); stamp('rockB', 400, -40, { scale: .54 }); stamp('rockB', 10, -40, { scale: .7 }); grow(k, [[-390, 130, .8], [-530, 80, .7], [-230, 90, .7], [30, 170, .8], [-120, 120, .6], [170, 120, .6], [430, 130, .8], [570, 60, .6], [320, 70, .6]]); stamp('pineA', -270, 100, { scale: .26 }); stamp('pineB', 300, 110, { scale: .27 }); stamp('pineA', 590, 70, { scale: .22 }); } },
  // Два шпиля и струны между ними: мост с флажками
  { ...HILL, name: 'spires', w: 1400, h: 1180, k: .72, seed: 11, from: ['rockA', 'rockB', 'vioS', 'clump', 'clumpG', 'pineA', 'pineB', 'flagS'], draw(k) { const { stamp, x } = k; stamp('vioS', 60, 130, { scale: .8, rot: -.12, shade: .15 }); stamp('rockA', 400, -20, { scale: .94 }); stamp('rockA', -430, -30, { scale: .8, rot: .05 }); stamp('pineB', 372, 988, { scale: .3 }); stamp('pineA', -470, 830, { scale: .24 });
    x.lineCap = 'round'; for (let i = 0; i < 3; i++) { const y0 = 800 - i * 34, y1 = 900 - i * 34; for (const [c, w] of [['#5a2c50', 7], ['#ffe6c8', 3.6]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(-440, y0); x.quadraticCurveTo(-30, 640 - i * 30, 330, y1); x.stroke(); } } for (let i = 1; i < 10; i++) { const t = i / 10, u = 1 - t; stamp('flagS', u * u * -440 + 2 * u * t * -30 + t * t * 330, u * u * 732 + 2 * u * t * 580 + t * t * 832, { scale: .5, rot: 0, tint: ['#ff9a80', '#ffe08a', '#c8a0ff'][i % 3] }); }
    stamp('rockB', -350, -40, { scale: .54 }); stamp('rockB', 350, -40, { scale: .54 }); stamp('rockB', 0, -50, { scale: .5 }); grow(k, [[-430, 100, .7], [-250, 90, .7], [40, 90, .7], [330, 130, .8], [510, 80, .7], [-540, 50, .6]]); stamp('pineA', 90, 80, { scale: .3 }); stamp('pineB', -200, 90, { scale: .28 }); } },
  { ...HILL, name: 'cello', w: 940, h: 1580, k: .85, seed: 3, from: ['rockA', 'rockB', 'vioP', 'clump', 'clumpG', 'pineA', 'pineB', 'fern'], draw(k) { const { stamp } = k; stamp('rockA', 150, 40, { scale: 1, shade: .15 }); stamp('rockA', -250, 0, { scale: .8, shade: .25 }); stamp('pineB', 158, 1090, { scale: .34 }); shadow(k, 10, 700, 300, 520, .5); stamp('vioP', -30, 190, { scale: 1.34, rot: .06 }); stamp('rockB', -10, -30, { scale: .73 }); grow(k, [[-60, 190, 1], [150, 160, .9], [-240, 110, .9], [270, 80, .8], [-300, 50, .7], [60, 80, .8]]); grow(k, [[300, 470, .5], [-340, 560, .45]]); stamp('pineA', 310, 100, { scale: .4 }); stamp('pineB', -300, 100, { scale: .36 }); } },
  { ...HILL, name: 'harp', w: 1240, h: 1260, k: .85, seed: 6, at: [-660, -20], from: ['harpS', 'rockB', 'clump', 'clumpG', 'pineB', 'pineA'], draw(k) { const { stamp } = k; stamp('pineB', 210, 260, { scale: .5, shade: .2 }); stamp('harpS', 0, 60); stamp('rockB', -40, -20, { scale: .98 }); shadow(k, -330, 250, 130, 50, .4); grow(k, [[-330, 250, .8], [-130, 330, .8], [40, 300, .7], [330, 230, .9], [-480, 120, .8], [180, 180, .8], [410, 90, .7]]); stamp('pineA', 420, 160, { scale: .36 }); } },
  { ...HILL, name: 'mill', w: 760, h: 1120, k: .9, seed: 8, from: ['millS', 'rockB', 'clump', 'clumpG', 'pineB'], draw(k) { const { stamp } = k; stamp('rockB', 0, -30, { scale: .6 }); stamp('millS', 0, 0); grow(k, [[-120, 200, .7], [90, 190, .7], [200, 110, .7], [-215, 100, .7], [0, 150, .6]]); stamp('pineB', -190, 150, { scale: .3 }); } },
  { ...HILL, name: 'fall', w: 700, h: 1470, k: .85, seed: 14, from: ['fallS', 'clump', 'clumpG', 'pineA', 'pineB'], draw(k) { const { stamp } = k; stamp('pineA', -40, 1270, { scale: .2 }); stamp('fallS', 0, 0); grow(k, [[-196, 1185, .5], [214, 1170, .5], [-212, 690, .42], [206, 450, .45], [-215, 290, .5], [206, 150, .55]]); stamp('pineB', 216, 1185, { scale: .22 }); } },
  { ...HILL, name: 'pillar', w: 780, h: 1660, k: .85, seed: 17, from: ['pillarS', 'clump', 'clumpG', 'pineB'], draw(k) { const { stamp } = k; stamp('pillarS', 0, 0); grow(k, [[-140, 1285, .8], [60, 1290, .5], [-128, 800, .45], [170, 380, .5], [-180, 70, .9], [20, 30, .9], [190, 50, .8]]); stamp('pineB', -190, 1300, { scale: .36 }); } },
  /* ---------- облака: клубы кистью, от дальних к ближним ---------- */
  ...[['cloudA', 1300, 420, 3, 90], ['cloudB', 860, 300, 8, 60], ['bank', 1700, 360, 5, 130]].map(([name, w, h, seed, n]) => ({ name, w, h, k: .5, seed, ink: 0, paint: .9, grain: .1, foot: h * .55, puff: 60, from: [], draw({ x, rnd, span }) {
    const flat = name === 'bank', list = Array.from({ length: n }, (_, i) => { const u = span(-1, 1), top = flat ? .62 + .3 * Math.sin(u * 7 + 1) * Math.sin(u * 3.1) : (1 - u * u) ** .8, d = i / n; return { px: u * w * .4, py: h * (.12 + top * .52 * (1 - d) + rnd() * .1), r: h * (.12 + .16 * rnd()) * (.75 + .5 * top) * (1 - d * .25), d }; });
    const puff = (px, py, r, c, a, hard) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `hsla(${c} / ${a})`); g.addColorStop(hard, `hsla(${c} / ${a})`); g.addColorStop(1, `hsla(${c} / 0)`); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); };
    for (const { px, py, r, d } of list) { const up = Math.min(1, py / h * 1.3), side = px / w; puff(px, py, r, `${322 - d * 14 + up * 14} 52% ${60 + up * 12}%`, 1, .72); puff(px + r * .2, py + r * .22, r * .82, `${352 + up * 14} 82% ${72 + up * 8}%`, .8, .3); puff(px + r * .36, py + r * .4, r * .56, `${18 + side * 16} 100% ${82 + up * 8}%`, .5 + up * .4, .15); }
  } })),
];
function TOPS() { return { ...SUN, dir: [.4, .55, .7] }; }
export { FIDDLE, L };

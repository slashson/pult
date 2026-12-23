// Рукотворное в «Дудкином бору»: доски с медными уголками и трубки. Полосы 512 в ширину, рисунок сходится сам с собой
const LIB_ALT = /* glsl */`
float X5(float v) { return v / 512. * TAU; }
vec3 wood(vec3 p, float id) { float g = fbmX(vec3(p.x, p.y * 6. + id * 90., p.z * 3.), 512., .03), k = fbmX(p + id * 13., 512., .05); vec3 c = mix(hex(0xb9703e), hex(0x6a3548), sat(g * 1.5 - .3)); c = mix(c, hex(0xe0a25c), smoothstep(.5, .75, k) * .5); return c * (.82 + .36 * h11(id + 3.)); }
vec3 brass(vec3 p) { return mix(hex(0xffbe48), hex(0xe08a3c), fbm(p * .05)); }`;
export const ALT = [
  { name: 'altTop', w: 512, h: 150, at: [0, -104], k: 1.25, tileX: true, pitch: .3, deep: 300, ink: .9, fade: 40, glsl: LIB_ALT + /* glsl */`
float ID; vec2 map(vec3 p) {
  float n = fbmX(p, 512., .05); vec2 r = vec2(1e3, 0.);
  float s = 64., c = floor(p.x / s), x = p.x - (c + .5) * s; ID = mod(c, 8.); float t = (h11(ID + 5.) - .5) * 5., up = (h11(ID + 9.) - .5) * 5.; r = vec2(box(vec3(x, p.y + 9. - up - x * t * .012, p.z - 6. - t * 1.6), vec3(29.5, 8.5, 62.), 4.) - n * 2., 1.); // настил
  float xx = p.x - (floor(p.x / 128.) + .5) * 128.; float b = box(p * vec3(1, 1, 1) - vec3(p.x, -34., 52.), vec3(9., 11., 9.), 4.); r = U(r, vec2(b - n * 2., 2.));                 // балка вдоль
  r = U(r, vec2(box(p - vec3(p.x, -76., 20.), vec3(9., 36., 30.), 3.) - n * 3., 3.));
  vec3 q = vec3(xx, p.y + 34., p.z - 58.); r = U(r, vec2(box(q, vec3(15., 15., 6.), 5.), 4.)); r = U(r, vec2(sph(q - vec3(0, 0, 7.), 5.5), 5.)); // медные накладки
  float w = length(vec2(p.y + 60. + sin(X5(p.x) * 3.) * 5., p.z - 58.)) - 6.5; r = U(r, vec2(w * .9, 5.));                                                     // трубка под балкой
  return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { map(p); if (id < 1.5) { m.c = wood(p.zyx * vec3(1, 1, 1) + vec3(ID * 64., 0, 0), ID); m.c = mix(m.c, hex(0x7fb83a), smoothstep(.56, .7, fbmX(p + 60., 512., .03)) * sat(n.y) * .9); m.spec = .4; m.rim = .8; } else if (id < 2.5) { m.c = wood(p, 11.); m.rim = .7; } else if (id < 3.5) { m.c = wood(p, 17.) * .62; m.rim = .4; } else { m.c = brass(p); m.metal = .85; m.spec = 1.; m.gloss = 40.; } }` },
  { name: 'altSide', w: 512, h: 130, at: [0, -90], k: 1.25, tileX: true, pitch: .15, deep: 300, ink: .9, fade: 36, glsl: LIB_ALT + /* glsl */`
float ID; vec2 map(vec3 p) {
  float n = fbmX(p, 512., .05); float s = 73.142857, c = floor(p.x / s), x = p.x - (c + .5) * s; ID = mod(c, 7.); vec2 r = vec2(box(vec3(x, p.y + 44. - (h11(ID) - .5) * 8., p.z - 8. - (h11(ID + 4.) - .5) * 10.), vec3(34., 46., 40.), 5.) - n * 2.5, 1.);
  float y1 = p.y + 14. + sin(X5(p.x) * 4.) * 2.; r = U(r, vec2(length(vec2(y1, p.z - 52.)) - 7.5, 5.)); float xx = p.x - (floor(p.x / 128.) + .5) * 128.; r = U(r, vec2(length(vec2(length(vec2(y1, p.z - 52.)) - 9., xx)) - 4., 5.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { map(p); if (id < 1.5) { m.c = wood(p.yxz + vec3(ID * 70., 0, 0), ID + 20.); m.rim = .7; } else { m.c = brass(p); m.metal = .85; m.spec = 1.; m.gloss = 40.; } }` },
  { name: 'altUnder', w: 512, h: 130, at: [0, -86], k: 1.25, tileX: true, pitch: -.1, deep: 300, ink: .9, fade: 36, glsl: LIB_ALT + /* glsl */`
vec2 map(vec3 p) {
  float n = fbmX(p, 512., .05); vec2 r = vec2(box(p - vec3(p.x, -40., 10.), vec3(9., 42., 40.), 6.) - n * 4., 1.); float xx = p.x - (floor(p.x / 128.) + .5) * 128.; r = U(r, vec2(box(vec3(xx, p.y + 16., p.z - 20.), vec3(14., 24., 44.), 5.) - n * 2., 2.)); r = U(r, vec2(sph(vec3(xx, p.y - 2., p.z - 60.), 7.), 5.)); return r;
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { m.c = wood(p, 31.) * .8; m.rim = .5; } else if (id < 2.5) { m.c = wood(p.yxz, 33.); m.rim = .7; } else { m.c = brass(p); m.metal = .85; m.spec = 1.; m.gloss = 40.; } }` },
  // Медный уголок
  { name: 'altCorner', w: 110, h: 110, at: [-28, -82], k: 1.4, pitch: .25, deep: 300, ink: 1, glsl: LIB_ALT + /* glsl */`
vec2 map(vec3 p) { float d = box(p - vec3(18., -20., 30.), vec3(30., 26., 40.), 9.); d = min(d, box(p - vec3(4., -44., 30.), vec3(16., 30., 40.), 8.)); d -= fbm(p * .06) * 2.; vec2 r = vec2(d * .9, 5.); r = U(r, vec2(sph(p - vec3(6, -14, 70), 6.), 6.)); r = U(r, vec2(sph(p - vec3(36, -20, 70), 6.), 6.)); r = U(r, vec2(sph(p - vec3(4, -58, 70), 6.), 6.)); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) { m.c = brass(p); if (id < 5.5) m.c = mix(m.c, hex(0x3f9a86), smoothstep(.55, .72, fbm(p * .05 + 8.)) * .6); m.metal = .8; m.spec = 1.; m.gloss = 34.; }` },
  { name: 'altPlank', part: 1, w: 560, h: 74, at: [-280, -37], k: 1, pitch: .1, deep: 200, glsl: LIB_ALT + /* glsl */`vec2 map(vec3 p) { return vec2(box(p, vec3(270., 31., 12.), 6.) - fbm(p * vec3(.01, .06, .05)) * 5., 1.); } void mat(float id, vec3 p, vec3 n, inout M m) { m.c = wood(p, 41.); m.rim = .4; }` },
  { name: 'altPipe', part: 1, w: 560, h: 60, at: [-280, -30], k: 1, pitch: 0, deep: 200, glsl: LIB_ALT + /* glsl */`vec2 map(vec3 p) { float y = length(p.yz) - 14.; float c = length(vec2(length(p.yz) - 15., rep(p.x, 140.))) - 6.; return vec2(min(y, c), 5.); } void mat(float id, vec3 p, vec3 n, inout M m) { m.c = brass(p); m.metal = .8; m.spec = 1.; m.gloss = 34.; }` },
  { name: 'altFill', w: 1024, h: 1024, at: [0, 0], k: 1, tile: true, from: ['altPlank', 'altPipe'], paint: .8, grain: .4, draw({ x, rnd, stamp, span }) {
    x.fillStyle = '#4a2838'; x.fillRect(0, 0, 1024, 1024); for (let r = 0; r < 16; r++) { const y = r * 64 + 32, off = (r * 377) % 512; for (let i = -1; i < 3; i++) { const sh = [.35, .5, .42, .58, .3][(r * 3 + ((i + 2) % 2)) % 5]; stamp('altPlank', off + i * 512, y, { scale: .93, flip: r % 2 ? 1 : -1, shade: sh }); } }
    for (const [y, s] of [[200, 1], [712, .8]]) { x.globalAlpha = .45; x.fillStyle = '#1c1030'; x.fillRect(0, y - 40 * s, 1024, 44 * s); x.globalAlpha = 1; for (let i = 0; i < 3; i++) stamp('altPipe', i * 512 * 1, y, { scale: [1, .5][0] * (512 / 560) * 1.0, shade: .3 }); } } },
];

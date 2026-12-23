// Вата тишины: стёганая земля, подушки стен, колючки, перья
import { thing, SOFT } from './common-lib.js';
const { lo, hi, seam, btn } = SOFT;
const CLOTH = /* glsl */`
void softMat(vec3 p, vec3 q, inout M m) { cloth(m, p, hex(${lo}), hex(${hi})); m.c = mix(m.c, hex(${seam}), smoothstep(5., 0., q.z) * .75); float dash = step(.45, fract((p.x + p.y * .7) * .16)); m.c = mix(m.c, hex(0xf2e8ff), smoothstep(1.6, .8, abs(q.z - 6.5)) * dash * .55); }
void btnMat(float d, inout M m) { m.c = mix(hex(0xf0b765), hex(0xffe0a0), sat(d * .1)); m.spec = .8; m.gloss = 40.; m.rim = 1.; m.c *= smoothstep(1.1, 1.9, length(vec2(abs(d - 3.2), 0.)) + 1.) ; }`;
// Полоса: пол на y = 100, снаружи вверх, сходится через 512
const strip = o => thing({ w: 512, h: 170, at: [0, 0], tileX: true, pitch: .3, deep: 300, fade: 46, k: 1.25, ink: .8, paint: .8, ...o });
const roll = (top, face, r, puff, step_) => /* glsl */`
float B0; vec3 Q;
vec2 map(vec3 p) {
  float w = sin(p.x / 512. * TAU * 4.) * 2.5 + sin(p.x / 512. * TAU * 2. + 1.) * 2.5; float d = smax(p.y - ${top}. - w, p.z - ${face}. - w, ${r}.); d = max(d, -p.z - 70.); B0 = d;
  float v = p.y - p.z; Q = quilt(vec2(p.x, v + 6.), ${step_}.); vec2 o = vec2((d - Q.x * ${puff}.) * .62, 1.);
  float b = length(vec2(Q.y, (d - 3.) * 1.7)) - 7.5; return U(o, vec2(b * .7, 2.));
}
void mat(float id, vec3 p, vec3 n, inout M m) { map(p); if (id < 1.5) softMat(p, Q, m); else { m.c = mix(hex(0xb98a5a), hex(0xffe2a8), smoothstep(0., 7., Q.y)); m.c = mix(m.c, hex(0x5a3a5a), smoothstep(1.7, 1., abs(Q.y - 2.6)) * .8); m.spec = .7; m.gloss = 40.; } }`;
const pillow = (name, body, mat, more) => thing({ name, w: 126, h: 100, at: [-63, -14], pitch: .1, ink: 1.1, glsl: /* glsl */`
float D0; vec3 Q;
float pil(vec3 p, vec3 b) { vec2 q = abs(p.xy) / b.xy; float th = b.z * pow(sat(1. - pow(q.x, 2.5)), .56) * pow(sat(1. - pow(q.y, 2.3)), .56); vec2 e = abs(p.xy) - b.xy * (1. - .1 * pow(clamp(1. - q.yx, 0., 1.), vec2(1.2))); float side = length(max(e, 0.)) + min(max(e.x, e.y), 0.); return max(side, (abs(p.z) - th - 3.) * .55); }
vec2 map(vec3 p) { p.y -= 35.; ${body} }
void mat(float id, vec3 p, vec3 n, inout M m) { map(p); p.y -= 35.; ${mat} }`, ...more });
export const SOFTS = [
  /* ---------- земля ---------- */
  strip({ name: 'softTop', glsl: CLOTH + roll(100, 46, 40, 11, 128) }),
  strip({ name: 'softSide', h: 150, light: { dir: [-.1, .35, .9] }, glsl: CLOTH + roll(100, 40, 44, 11, 128) }),
  strip({ name: 'softUnder', h: 150, light: { dir: [.42, -.7, .55], key: [1.1, .84, .56] }, glsl: CLOTH + roll(100, 36, 46, 12, 128) }),
  thing({ name: 'softC', w: 150, h: 150, at: [-34, -114], pitch: .2, k: 1.5, ink: .9, glsl: CLOTH + /* glsl */`
vec2 map(vec3 p) { vec3 c = p - vec3(34, -36, 0); float d = box(c, vec3(56, 46, 56), 42.); vec2 u = c.xy - vec2(-4, 2); float l = length(u), a = atan(u.y, u.x), f = 1. - pow(abs(sin(a * 2.5 + .5)), .4); d += 15. * exp(-l * l / 150.) + f * 7. * smoothstep(74., 10., l); vec2 r = vec2((d + 3. - fbm(p * .04) * 5.) * .62, 1.); return U(r, vec2(ell(c - vec3(-4, 2, 46), vec3(10, 10, 6)), 2.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { vec3 c = p - vec3(34, -36, 0); vec2 u = c.xy - vec2(-4, 2); float l = length(u), a = atan(u.y, u.x), f = abs(sin(a * 2.5 + .5)); if (id < 1.5) { cloth(m, p, hex(${lo}), hex(${hi})); m.c = mix(m.c, hex(${seam}), smoothstep(.16, .02, f) * smoothstep(80., 20., l) * .7); } else { m.c = mix(hex(0xb98a5a), hex(0xffe2a8), smoothstep(2., 8., l)); m.spec = .7; m.gloss = 40.; } }` }),
  thing({ name: 'softCU', w: 150, h: 150, at: [-34, -36], pitch: .2, k: 1.5, ink: .9, light: { key: [1.1, .84, .56] }, glsl: CLOTH + /* glsl */`
vec2 map(vec3 p) { vec3 c = p - vec3(34, 36, 0); float d = box(c, vec3(56, 46, 56), 42.); vec2 u = c.xy - vec2(-4, 2); float l = length(u), a = atan(u.y, u.x), f = 1. - pow(abs(sin(a * 2.5 + .5)), .4); d += 15. * exp(-l * l / 150.) + f * 7. * smoothstep(74., 10., l); vec2 r = vec2((d + 3. - fbm(p * .04) * 5.) * .62, 1.); return U(r, vec2(ell(c - vec3(-4, 2, 46), vec3(10, 10, 6)), 2.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { vec3 c = p - vec3(34, 36, 0); vec2 u = c.xy - vec2(-4, 2); float l = length(u), a = atan(u.y, u.x), f = abs(sin(a * 2.5 + .5)); if (id < 1.5) { cloth(m, p, hex(${lo}), hex(${hi})); m.c = mix(m.c, hex(${seam}), smoothstep(.16, .02, f) * smoothstep(80., 20., l) * .7); } else { m.c = mix(hex(0xb98a5a), hex(0xffe2a8), smoothstep(2., 8., l)); m.spec = .7; m.gloss = 40.; } }` }),
  // Толща: ромбы из ваты
  thing({ name: 'softD', part: 1, w: 150, h: 150, at: [-75, -75], pitch: 0, k: 1.5, ink: 0, glsl: CLOTH + /* glsl */`
vec3 Q; vec2 map(vec3 p) { Q = quilt(p.xy + vec2(64, 0), 128.); float d = p.z - Q.x * 26.; d = max(d, abs(p.x) + abs(p.y) - 66.); return vec2(d * .5, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { map(p); softMat(p, Q, m); }` }),
  thing({ name: 'softB', part: 1, w: 40, h: 40, at: [-20, -20], pitch: 0, k: 1.5, glsl: /* glsl */`vec2 map(vec3 p) { float d = cyl(rx(p, 1.5708), 4., 11., 3.); d = max(d, -sph(p - vec3(0, 0, 12), 9.)); for (int i = 0; i < 4; i++) { vec2 q = rot(float(i) * PI * .5) * vec2(3.2, 0.); d = max(d, -(length(p.xy - q) - 1.5)); } return vec2(d * .8, 1.); } void mat(float id, vec3 p, vec3 n, inout M m) { m.c = mix(hex(0xd9a56a), hex(0xffe6b0), sat(p.z * .15 + .3)); m.spec = .8; m.gloss = 40.; }` }),
  { name: 't.softFill', w: 512, h: 512, at: [0, 0], k: 1.5, tile: true, from: ['t.softD', 't.softB'], paint: .8, grain: .3, draw({ x, rnd, stamp }) {
    x.fillStyle = '#4a3f78'; x.fillRect(0, 0, 512, 512); const tints = [null, null, '#e8e0ff', null, '#d8d0f4', null], odd = { '1,2': '#ffb8d0', '5,3': '#a8c8ff', '2,6': '#ffd6a0', '6,7': '#c0a8f0' };
    for (let j = 0; j <= 8; j++) for (let i = -1; i <= 4; i++) { const px = i * 128 + (j % 2 ? 64 : 0) + 64, py = j * 64, key = `${(i + 4) % 4 * 2},${j % 8}`; stamp('t.softD', px, py, { tint: odd[key] ?? tints[((i + 4) % 4 * 3 + j % 8 * 5) % 6], shade: .1 }); }
    for (let j = 0; j <= 8; j++) for (let i = 0; i <= 4; i++) stamp('t.softB', i * 128 + (j % 2 ? 64 : 0), j * 64, { scale: .8, shade: .1 }); void rnd; } },
  /* ---------- подушки стен ---------- */
  pillow('pilA', /* glsl */`float d = pil(p, vec3(57, 40, 40)); D0 = d; Q = quilt(p.xy + vec2(0, 0), 52.); vec2 r = vec2((d - Q.x * 3.6 * smoothstep(0., -5., d)) * .8, 1.); float pipe = length(vec2(d + 1., p.z)) - 3.4; r = U(r, vec2(pipe * .6, 2.)); return U(r, vec2((length(vec2(Q.y, (d + 1.) * 1.2)) - 4.5) * .7 + smoothstep(40., 52., abs(p.x)) * 20. + smoothstep(22., 34., abs(p.y)) * 20., 3.));`,
    /* glsl */`if (id < 1.5) { cloth(m, p, hex(${lo}), hex(${hi})); m.c = mix(m.c, hex(${seam}), smoothstep(3., 0., Q.z) * .6); } else if (id < 2.5) { cloth(m, p, hex(0x6d5fa8), hex(0x9a8cd0)); } else { m.c = hex(0xffdf9e); m.spec = .8; m.gloss = 40.; }`),
  pillow('pilB', /* glsl */`float d = pil(p, vec3(58, 39, 38)); D0 = d; float fold = fbm(vec3(p.x * .09, p.y * .02, 3.)); vec2 r = vec2((d - fold * 4.) * .75, 1.); vec3 c = rz(p - vec3(17, 4, 0), .22); float e = max(abs(c.x) - 19., abs(c.y) - 17.); float pa = max(d - fold * 4. - 1.7, e) ; r = U(r, vec2(pa * .7, 2.)); float st = max(max(d - fold * 4. - 3., abs(e + 3.) - 1.1), step(.5, fract((c.x + c.y) * .17)) - .5); return U(r, vec2(max(st, -p.z) * .7, 3.));`,
    /* glsl */`if (id < 1.5) { cloth(m, p, hex(0x7f82be), hex(0xb9bfe6)); float s = smoothstep(.5, .62, abs(fract(p.x * .055 + .5) - .5) * 2.); m.c = mix(m.c, hex(0x5a5aa0), s * .65); } else if (id < 2.5) { vec3 c = rz(p - vec3(17, 4, 0), .22); float k = step(.5, fract(c.x * .07)) + step(.5, fract(c.y * .07)); cloth(m, p, hex(0xb0628c), hex(0xe49ab4)); m.c = mix(m.c, hex(0xf5d0dc), k * .28); } else { m.c = hex(0xfff0d8); }`),
  pillow('pilC', /* glsl */`float d = pil(p, vec3(57, 40, 44)); D0 = d; float a = atan(p.y * 1.4, p.x), l = length(p.xy * vec2(1., 1.4)); float tuft = 13. * exp(-l * l / 190.), rays = pow(abs(sin(a * 4. + .3)), 3.) * 3.5 * exp(-l / 26.); vec2 r = vec2((d + tuft + rays - fbm(p * .05) * 3.) * .7, 1.); r = U(r, vec2(ell(p - vec3(0, 0, 34), vec3(9.5, 9.5, 5.)), 3.)); float pipe = length(vec2(d + 1., p.z)) - 3.2; return U(r, vec2(pipe * .6, 2.));`,
    /* glsl */`if (id < 1.5) { cloth(m, p, hex(0x9488c4), hex(0xd6cbee)); } else if (id < 2.5) { cloth(m, p, hex(0xc98aa8), hex(0xf0b8c8)); } else { m.c = mix(hex(0xc98a48), hex(0xffe0a0), sat(length(p.xy) * .12)); m.spec = .9; m.gloss = 40.; }`),
  // Железная скоба толстой стены
  thing({ name: 'clamp', w: 150, h: 54, at: [-75, -27], pitch: .12, ink: 1.2, glsl: /* glsl */`
vec2 map(vec3 p) { float z = 24. - p.x * p.x * .0045; float d = box(p - vec3(0, 0, z), vec3(66, 12, 6), 4.) - (fbm(p * .09) - .5) * 2.4; vec2 r = vec2(d * .8, 1.); vec3 q = vec3(abs(p.x) - 62., p.y, p.z - 6.); r = U(r, vec2(box(q, vec3(8, 14, 20), 5.), 1.)); vec3 c = vec3(abs(abs(p.x) - 30.) - 14., p.y, p.z - z - 6.); r = U(r, vec2(ell(c, vec3(5.5, 5.5, 5.)), 2.)); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) { float f = fbm(p * .06); m.c = id < 1.5 ? mix(hex(0x3c4672), hex(0x7f8fc0), f) : mix(hex(0x8fa0d0), hex(0xd8e4ff), f); m.metal = .6; m.spec = 1.; m.gloss = 26.; m.rim = 1.2; m.c = mix(m.c, hex(0xa8586a), smoothstep(.58, .75, fbm(p * .05 + 7.)) * .6); }` }),
  thing({ name: 'lock', w: 74, h: 90, at: [-37, -45], pitch: .1, ink: 1.2, glsl: /* glsl */`
vec2 map(vec3 p) { vec2 r = vec2(box(p - vec3(0, -12, 0), vec3(26, 22, 13), 9.) - (fbm(p * .08) - .5) * 2., 1.); vec3 s = p - vec3(0, 12, 0); float a = length(vec2(length(s.xy * vec2(1., .9)) - 17., s.z)) - 5.; r = U(r, vec2(max(a, -s.y - 4.), 2.)); float k = min(length(p.xy - vec2(0, -8)) - 5.5, max(abs(p.x) - 2.6 + (p.y + 8.) * .08, abs(p.y + 16.) - 9.)); r.x = max(r.x, -max(k, 8. - p.z)); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) { float f = fbm(p * .06); m.c = id < 1.5 ? mix(hex(0x46528a), hex(0x8b9ad0), f) : mix(hex(0x8fa0d0), hex(0xd8e4ff), f); m.metal = .6; m.spec = 1.; m.gloss = 26.; m.rim = 1.2; if (id < 1.5 && p.z < 11. && p.z > -5. && length(p.xy - vec2(0, -12)) < 18.) { m.c = hex(0xff3a4a); m.glow = 1.1; } }` }),
  // Прореха: сквозь шов лезет пух
  thing({ name: 'tear', w: 90, h: 60, at: [-45, -30], pitch: .05, ink: .8, glsl: /* glsl */`
vec2 map(vec3 p) { float e = length(p.xy * vec2(.42, 1.) + vec2(0, sin(p.x * .24) * 3.)) - 11.; float hole = max(abs(e) - 2.2, abs(p.z) - 5.); vec2 r = vec2(hole * .6, 1.); float f = max(length((p - vec3(0, 0, -2)) * vec3(.45, 1., 1.)) - 10. - fur(p, 9.), -20.); return U(r, vec2(f * .5, 2.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) m.c = hex(0x4b3f7e); else fluff(m, p, hex(0xe8e4ff), hex(0xffffff)); }` }),
  thing({ name: 'feather', w: 30, h: 70, at: [-15, -35], pitch: 0, ink: .8, paint: .4, glsl: /* glsl */`
vec2 map(vec3 p) { float t = (p.y + 26.) / 56.; float c = p.x - sin(t * 2.4) * 5. + 3.; float w = 10. * pow(sat(sin(pow(sat(t), .75) * PI)), .7); float cut = .95 + .05 * sin((p.y + abs(c) * 1.5) * .5); float d = max(max(abs(c) - w * cut, abs(p.z + abs(c) * .3) - 1.4), abs(t - .5) - .5); float q = max(length(vec2(c, p.z)) - 1.3, abs(p.y) - 32.); return vec2(min(d * .5, q * .7), q < d ? 2. : 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { m.c = id < 1.5 ? mix(hex(0xd8d4ff), hex(0xffffff), sat(p.y * .03 + .6)) : hex(0xfff2d0); m.sss = .5; m.rim = 1.; }` }),
  // Облачко ваты: держит клетки и всё, что висит само по себе
  thing({ name: 'cloud', w: 150, h: 92, at: [-75, -30], pitch: .12, ink: 1, glsl: /* glsl */`
float D0; vec2 map(vec3 p) { float d = ell(p, vec3(40, 24, 26)); d = smin(d, sph(p - vec3(-34, -2, 4), 19.), 7.); d = smin(d, sph(p - vec3(35, -3, 4), 18.), 7.); d = smin(d, sph(p - vec3(-14, 18, 0), 22.), 7.); d = smin(d, sph(p - vec3(16, 15, 6), 20.), 7.); D0 = d; vec2 r = vec2((d - fbm(p * .07) * 4.) * .8, 1.); float s = max(d - 3.6, abs(p.x - 6. + sin(p.y * .12) * 5.) - 1.2); vec3 e = vec3(p.x - 6. + sin(p.y * .12) * 5., rep(p.y, 9.), d - 3.); r = U(r, vec2(max(length(e.yz) - 1.3, abs(e.x) - 6.) + step(p.z, 0.) * 20., 2.)); return r; }
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { cloth(m, p, hex(${lo}), hex(${hi})); m.c = mix(m.c, hex(${seam}), smoothstep(2., .6, abs(p.x - 6. + sin(p.y * .12) * 5.)) * .7); } else m.c = hex(0xfff0d8); }` }),
  /* ---------- колючая вата ---------- */
  ...[['thornA', 150, '3.'], ['thornB', 120, '11.']].map(([name, w, seed], n) => thing({ name, w: w + 20, h: 116, at: [-w / 2 - 10, -26], pitch: .14, ink: 1.2, k: 1.75, glsl: /* glsl */`
vec2 map(vec3 p) {
  float d = 1e3, hw = ${w / 2}.; for (float i = 0.; i < ${n ? '4.' : '5.'}; i++) { float u = (i + .5) / ${n ? '4.' : '5.'} * 2. - 1.; float h = h11(i + ${seed}); d = smin(d, ell(p - vec3(u * (hw - 20.), 0. + h * 8., h * 10. - 5.), vec3(24. + h * 6., 21. + h * 8., 22.)), 8.); } vec2 r = vec2((d - (noise(p * .24) - .4) * 5. - (fbm(p * .05) - .5) * 8.) * .7, 1.);
  float s = 1e3, tp = 0.; for (float i = 0.; i < ${n ? '13.' : '17.'}; i++) { float N = ${n ? '13.' : '17.'}, u = (i + .5) / N * 2. - 1., h = h11(i * 3.1 + ${seed}), z = h11(i * 5.7 + ${seed}) * 30. - 12.; vec3 a = vec3(u * (hw - 14.), 8., z), b = a + vec3(u * 16. + (h - .5) * 20., 40. + 34. * h * (1. - abs(u) * .35) + mod(i, 2.) * 10., 6. + z * .3); float c = cone(p, a, b, 7.4, .8); if (c < s) { s = c; tp = sat((p.y - 26.) / (b.y - 26.)); } } return U(r, vec2(s, 2. + tp * .9));
}
void mat(float id, vec3 p, vec3 n, inout M m) { if (id < 1.5) { fluff(m, p, hex(0x241a4e), hex(0x55439a)); m.c = mix(m.c, hex(0x1a1238), smoothstep(14., -10., p.y) * .7); m.sss = .15; } else { float t = fract(id); m.c = mix(hex(0x3a3f8c), hex(0xbfe4ff), smoothstep(.0, .6, t)); m.c = mix(m.c, hex(0xff3355), smoothstep(.74, .88, t)); m.spec = 1.2; m.gloss = 50.; m.glow = smoothstep(.72, .9, t) * .85; m.rim = 1.6; } }` })),
];

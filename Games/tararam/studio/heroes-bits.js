// Общее для обоих: шарф, манжеты, глаза, брови, пузырь, ореол, тень, шлейф и пламя.
import { HERO, SOFT, FUR } from './heroes-kit.js';

// Шарф лентой: корень сверху, бахрома снизу. Светлый, красится в цвет игрока. Полосы темнее
const SCARF = FUR + /* glsl */`
vec2 map(vec3 p) { float t = -p.y / 112.; float fold = sin(p.x * .5 + p.y * .03) * 1.; float w = 8.6 - smoothstep(.12, .0, t) * 2.4; float d = box(p - vec3(0, -56., 0), vec3(w, 56., 2.4), 2.); d -= .5 * sin(p.y * 1.9 + abs(fract(p.x * .32) - .5) * 5.) * smoothstep(8.4, 5.6, abs(p.x)) + fold * .4;
  float f = 1e3; for (float i = 0.; i < 5.; i++) { float x = (i - 2.) * 3.8; f = min(f, cap(p, vec3(x, -110., 0), vec3(x + (h11(i) - .5) * 3., -124. - h11(i + 3.) * 4., 0.), 1.9)); } return U(vec2(d * .7, 1.), vec2(f, 2.)); }
void mat(float id, vec3 p, vec3 n, inout M m) { float t = -p.y; m.c = vec3(.9); float s = smoothstep(1., .0, abs(t - 92.) - 4.) + smoothstep(1., 0., abs(t - 78.) - 2.4); m.c = mix(m.c, vec3(.16, .12, .24), s); if (id > 1.5) m.c = vec3(.95); m.c *= mix(.2, .92, smoothstep(10.5, 2.5, abs(p.x + 1.5))); m.sss = .3; m.rim = .8; m.spec = .06; }`;
const COLLAR = FUR + /* glsl */`
vec2 map(vec3 p) { vec3 q = rx(p, .42); float a = atan(q.z, q.x); float r = 6.4 + .5 * sin(a * 13. + q.y * .9) + .4 * sin(a * 2. + 1.); float d = length(vec2(length(q.xz) - 14.5, q.y * .86 + sin(a * 2.) * 1.2)) - r; d = min(d, length(vec2(length(q.xz) - 14., (q.y - 5.5) * .9)) - 4.6); return vec2(d * .72, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { m.c = vec3(.9); m.sss = .25; m.rim = .9; m.spec = .06; }`;
const KNOT = /* glsl */`
vec2 map(vec3 p) { float d = ell(p, vec3(8.4, 7.4, 6.)); d -= .45 * sin(p.x * 1.7 + p.y * .5); return vec2(d * .8, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { m.c = vec3(.92); m.sss = .2; m.rim = .9; }`;
const CUFF = FUR + /* glsl */`
vec2 map(vec3 p) { float d = 1e3; for (float i = 0.; i < 7.; i++) { float a = i / 7. * TAU + .3; d = smin(d, sph(p - vec3(cos(a) * 6.4, sin(a) * .6, sin(a) * 5.), 4.2), 1.6); } return vec2((d - (fbm(p * .5) - .5) * 1.6) * .8, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { m.c = mix(hex(0xfff4de), hex(0xdcb8d2), sat(-p.y * .12 + .2)); m.sss = .5; m.rim = .9; m.spec = .04; }`;
const BROW = (r, c, len) => FUR + /* glsl */`
vec2 map(vec3 p) { vec2 b = bez(p, vec3(-${len}., -1.4, 0), vec3(0, 3.4, 2), vec3(${len}., -1.8, 0)); float t = b.y; float d = b.x - ${r} * pow(sat(1. - abs(t - .38) * 1.5), .55); return vec2((d - fur(p, vec3(1, .2, 0), .6) * 1.4) * .75, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { m.c = hex(${c}); m.spec = .4; m.gloss = 16.; m.rim = 1.2; }`;
const TUFT = FUR + /* glsl */`
vec2 map(vec3 p) { float d = 1e3; for (float i = 0.; i < 5.; i++) { float a = (i - 2.) * .5; vec2 b = bez(p, vec3(0, -6, 0), vec3(sin(a) * 12., -12. + abs(a) * 3., 3.), vec3(sin(a) * 19., -24. + abs(i - 2.) * 5., 0.)); d = smin(d, b.x - mix(6., .4, b.y), 2.); } return vec2((d - fur(p, vec3(0, 1, 0), .5) * 1.6) * .8, 1.); }
void mat(float id, vec3 p, vec3 n, inout M m) { m.c = hex(0xfff0d2); m.sss = .4; m.rim = 1.; }`;

const paint = (name, w, h, k, draw, o = {}) => ({ name, w, h, k, at: [-w / 2, -h / 2], paint: 0, puff: 8, draw, ...o });
const radial = (x, r, stops, cx = 0, cy = 0, r0 = 0, fx = cx, fy = cy) => { const g = x.createRadialGradient(fx, fy, r0, cx, cy, r); for (const [at, c] of stops) g.addColorStop(at, c); x.fillStyle = g; };
const disc = (x, cx, cy, rx, ry = rx, rot = 0) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, 7); x.fill(); };
const iris = (name, a, b) => paint(name, 14, 14, 6, ({ x }) => {
  x.fillStyle = '#2b0f33'; disc(x, 0, 0, 5.6, 6.2); radial(x, 5.4, [[0, b], [.75, a], [1, a]], 0, -2, 0); disc(x, 0, 0, 4.9, 5.5);
  x.fillStyle = '#1d0a26'; disc(x, 0, .3, 3.5, 4.1); x.fillStyle = '#fff'; disc(x, -1.7, 2.3, 1.75, 2); x.globalAlpha = .75; disc(x, 1.9, -2.3, .85, .95); x.globalAlpha = 1; });

export const BITS = [
  HERO({ name: 'h.scarf', w: 24, h: 134, at: [-12, -131], light: SOFT, glsl: SCARF }),
  HERO({ name: 'h.collar', w: 50, h: 36, at: [-25, -18], glsl: COLLAR }),
  HERO({ name: 'h.knot', w: 22, h: 20, at: [-11, -10], glsl: KNOT }),
  HERO({ name: 'h.cuff', w: 26, h: 16, at: [-13, -8], glsl: CUFF }),
  HERO({ name: 'h.tBrow', w: 24, h: 12, at: [-12, -6], k: 3, glsl: BROW('2.1', '0x6b2460', 9) }),
  HERO({ name: 'h.rBrow', w: 26, h: 14, at: [-13, -7], k: 3, glsl: BROW('3.7', '0x5e1f45', 9) }),
  HERO({ name: 'h.tuft', w: 44, h: 34, at: [-22, -30], glsl: TUFT }),
  iris('h.tIris', '#0fa98c', '#7dffd0'), iris('h.rIris', '#c9651a', '#ffd36a'),
  // Мыльный пузырь: радужная кромка, два блика
  paint('h.bubble', 172, 172, 2, ({ x }) => {
    const R = 80; radial(x, R, [[0, 'rgba(190,225,255,.05)'], [.62, 'rgba(180,220,255,.09)'], [.86, 'rgba(200,235,255,.2)'], [.97, 'rgba(240,250,255,.62)'], [1, 'rgba(255,255,255,.0)']]); disc(x, 0, 0, R);
    const c = x.createConicGradient ? x.createConicGradient(.6, 0, 0) : null; if (c) { ['#ff8fd0', '#ffd98a', '#9dffb8', '#7fe0ff', '#b79bff', '#ff8fd0'].forEach((q, i, l) => c.addColorStop(i / (l.length - 1), q)); x.strokeStyle = c; for (const [w, r, a] of [[11, 72, .3], [6, 75, .5], [2.4, 78, .95]]) { x.lineWidth = w; x.globalAlpha = a; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } x.globalAlpha = 1; }
    x.save(); x.lineCap = 'round'; x.strokeStyle = 'rgba(255,255,255,.92)'; x.lineWidth = 8; x.beginPath(); x.arc(0, 0, 62, Math.PI * .62, Math.PI * .84); x.stroke(); x.lineWidth = 6; x.beginPath(); x.arc(0, 0, 62, Math.PI * .9, Math.PI * .93); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 66, -Math.PI * .32, -Math.PI * .16); x.stroke(); x.restore();
  }, { paint: .5, grain: .05 }),
  paint('h.halo', 128, 128, .75, ({ x }) => { radial(x, 64, [[0, 'rgba(255,255,255,1)'], [.35, 'rgba(255,255,255,.62)'], [.7, 'rgba(255,255,255,.16)'], [1, 'rgba(255,255,255,0)']]); x.fillRect(-64, -64, 128, 128); }),
  paint('h.shadow', 120, 30, 1, ({ x }) => { x.save(); x.scale(1, .24); radial(x, 58, [[0, 'rgba(18,8,46,.85)'], [.5, 'rgba(18,8,46,.55)'], [1, 'rgba(18,8,46,0)']]); x.fillRect(-60, -62, 120, 124); x.restore(); }),
  // Свет и тень поверх крутящегося клубка: сам шар вертится, а блик стоит
  paint('h.gloss', 84, 84, 2, ({ x }) => { x.beginPath(); x.arc(0, 0, 38, 0, 7); x.clip(); radial(x, 62, [[0, 'rgba(60,14,80,0)'], [.55, 'rgba(60,14,80,0)'], [1, 'rgba(50,10,84,.62)']], -14, 18); x.fillRect(-42, -42, 84, 84); radial(x, 34, [[0, 'rgba(255,250,225,.55)'], [1, 'rgba(255,250,225,0)']], -13, 17); x.fillRect(-42, -42, 84, 84); }),
  // Шлейф лентой: начало сверху плотное, к концу тает прядями
  paint('h.trail', 64, 160, 1.25, ({ x, rnd }) => { for (let i = 0; i < 46; i++) { const px = (rnd() * 2 - 1) * 28, w = 1.5 + rnd() * 6, L = (50 + rnd() * 100) * (1 - Math.abs(px) / 60), g = x.createLinearGradient(0, 78, 0, 78 - L); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(.35, 'rgba(255,255,255,.26)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(px - w, 78); x.quadraticCurveTo(px - w * .7, 78 - L * .6, px, 78 - L); x.quadraticCurveTo(px + w * .7, 78 - L * .6, px + w, 78); x.fill(); } }, { paint: .6, grain: 0 }),
  // Язык пламени: корень снизу
  paint('h.flame', 40, 84, 1.5, ({ x }) => { for (const [s, a] of [[1, .35], [.74, .5], [.46, .9]]) { x.save(); x.globalAlpha = a; x.translate(0, -36); x.scale(s, s); const g = x.createLinearGradient(0, 0, 0, 74); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.18, '#fff'); g.addColorStop(1, 'rgba(255,255,255,.1)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-19, 4, -17, 30, -7, 44); x.bezierCurveTo(-4, 54, -6, 62, 2, 74); x.bezierCurveTo(3, 60, 12, 52, 13, 38); x.bezierCurveTo(19, 22, 14, 4, 0, 0); x.fill(); x.restore(); } }, { paint: .8, grain: 0 }),
];

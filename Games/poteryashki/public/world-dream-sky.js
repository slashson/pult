// Небо «Ночника»: сияние и туманность шейдером на маленьком холсте, поверх чёткие звёзды и пятна проектора
import { alpha, ball, clamp, dice, glow, hash, lin, mix, rad, sheet, TAU } from './world-kit.js';

const VERT = '#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }';
const FRAG = `#version 300 es
precision highp float; out vec4 color;
uniform vec2 size, view; uniform float t, dawn, aspect; uniform int layers; // число лент снаружи: с постоянным драйвер разворачивает цикл и собирает шейдер полсекунды
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return s; }
// Одна из лент сияния на своей высоте: тонкие извилистые гребни и лучи поперёк
float ribbon(vec2 p, float thin) {
  p.y += 1.5 * noise(vec2(p.x * .55 + t * .020, p.y * .25)) + .45 * noise(vec2(p.x * 1.7 - t * .031, 4.));
  float r = 1. - abs(2. * noise(vec2(p.x * .16 + 3., p.y * 1.35 - t * .010)) - 1.); r = smoothstep(thin, 1., r); r *= r;
  return r * (.16 + 1.0 * noise(vec2(p.x * 9. + p.y * 1.2, t * .13)) + .55 * noise(vec2(p.x * 31. + p.y * 2., t * .19))) * (.25 + .75 * smoothstep(.30, .62, noise(vec2(p.x * .42 - t * .017, 11.))));
}
void main() {
  vec2 uv = gl_FragCoord.xy / size, p = vec2(uv.x * aspect + view.x, uv.y + view.y);
  float m = dawn * dawn * dawn, y = p.y;
  // ночь сверху, к полу светлее. Утро трогает только низ
  vec3 top = mix(vec3(.022, .030, .165), vec3(.035, .060, .285), m), mid = mix(vec3(.060, .070, .370), vec3(.130, .130, .520), m);
  vec3 low = mix(vec3(.165, .130, .560), vec3(.560, .300, .740), m), end = mix(vec3(.330, .210, .700), vec3(1., .600, .680), m);
  float g = y - .17 * m; vec3 c = mix(end, low, smoothstep(.16, .42, g)); c = mix(c, mid, smoothstep(.32, .66, g)); c = mix(c, top, smoothstep(.60, 1.15, y));
  // туманность: млечная полоса наискосок
  vec2 q = p * 1.6 + vec2(t * .006, -t * .002);
  float w = fbm(q + 1.7 * fbm(q * 1.2 + t * .008)), dust = fbm(q * 2.7 + 9.), way = exp(-pow((y - .66 - .22 * sin(p.x * 1.1 + .6)) * 3.2, 2.));
  vec3 light = mix(vec3(.12, .20, .95), vec3(.90, .20, .80), smoothstep(.38, .66, dust)) * smoothstep(.36, .82, w) * (.10 + .62 * way) * (1. - .3 * m);
  // северное сияние: стопка лент одна над другой, вместе они складываются в стоячие занавесы
  float e = max(y - .22, .012), thin = mix(-.1, .62, smoothstep(.12, .46, e)); vec3 sum = vec3(0.); // у горизонта ленты шире, иначе видны ступени
  for (int i = 0; i < layers; i++) {
    float k = (float(i) + .5 * hash(gl_FragCoord.xy * .73)) / float(layers), s = (1. + .85 * k) / (e * 1.25 + .12); vec2 at = vec2((p.x - .5 * aspect) * s * .8 + view.x * 2., s * 1.5);
    vec3 a = mix(vec3(.08, 1., .72), vec3(.12, .62, 1.), smoothstep(.12, .42, k)); a = mix(a, vec3(1., .26, .88), smoothstep(.40, .85, k));
    sum += a * ribbon(at, thin) * exp(-k * 1.9);
  }
  float u = p.x * 13. + 3.5 * noise(vec2(p.x * 1.9, t * .04)) + y * 1.5, rays = .42 + .85 * noise(vec2(u, t * .15)) + .45 * noise(vec2(u * 3.1, t * .22)) * smoothstep(.45, .8, y);
  light += sum * .2 * rays * rays * smoothstep(.17, .42, y - .22) * (1. - .55 * smoothstep(.72, 1.05, y)) * (1. - .28 * m);
  c = 1. - (1. - c) * exp(-light * 1.35);
  color = vec4(c + (hash(gl_FragCoord.xy * .37) - .5) / 200., 1.);
}`;

// Один холст WebGL на все уровни: браузер держит их не больше шестнадцати. Собирается он полсекунды, поэтому
// сборка начинается сразу при загрузке игры и идёт в стороне, а готовность спрашиваем только при первом кадре
let shader = null;
function openShader() {
  const c = sheet(2, 2), gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false }); if (!gl) return null;
  const s = { c, gl, at: null, program: null }, part = (type, text) => { const v = gl.createShader(type); gl.shaderSource(v, text); gl.compileShader(v); return v; };
  const start = () => { const p = s.program = gl.createProgram(); gl.attachShader(p, part(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, part(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.flush(); };
  s.finish = () => {
    const p = s.program; s.program = null; if (gl.isContextLost()) return;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return console.warn('Небо «Ночника» без шейдера:', gl.getProgramInfoLog(p));
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    s.at = Object.fromEntries(['size', 'view', 't', 'dawn', 'aspect', 'layers'].map(n => [n, gl.getUniformLocation(p, n)]));
  };
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); s.at = s.program = null; }); c.addEventListener('webglcontextrestored', start); start(); return s;
}
if (typeof document !== 'undefined') shader = openShader();
function shaderSky(ctx, cam, t, dawn, up) {
  if (shader?.program) shader.finish(); if (!shader?.at) return false;
  const { c, gl, at } = shader, H = 300, W = clamp(Math.round(H * cam.w / cam.h), 2, 640);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  gl.viewport(0, 0, W, H); gl.uniform2f(at.size, W, H); gl.uniform2f(at.view, cam.x * .05 / 1080, up / 1080); gl.uniform1f(at.t, t); gl.uniform1f(at.dawn, dawn); gl.uniform1f(at.aspect, cam.w / cam.h); gl.uniform1i(at.layers, 32);
  gl.drawArrays(gl.TRIANGLES, 0, 3); ctx.drawImage(c, 0, 0, cam.w, cam.h); return true;
}

// Без WebGL: градиент, туманность и занавесы сияния нарисованы один раз и медленно ходят
let curtain;
function plainSky(ctx, cam, t, dawn, up) {
  const m = dawn ** 3, y = up;
  ctx.fillStyle = lin(ctx, 0, y - 120, 0, 1080 + y, [0, mix('#050727', '#0a0e45', m)], [.42, mix('#12125a', '#2b2180', m)], [.74, mix('#35268c', '#9e57b8', m)], [1, mix('#663dad', '#ff9ea8', m)]); ctx.fillRect(0, 0, cam.w, cam.h);
  if (!curtain) {
    curtain = sheet(1024, 400); const g = curtain.getContext('2d'), wave = (x, k) => 250 + Math.sin(x * TAU / 1024 * (2 + k) + k * 2) * 46 + Math.sin(x * TAU / 1024 * 5 + k) * 16;
    for (let k = 0; k < 2; k++) for (let x = 0; x < 1024; x += 3) {
      const a = (.25 + .5 * hash(x / 3 | 0, k) ** 2) * (.5 + .5 * Math.sin(x * TAU / 1024 * (3 - k) + k * 3)), b = wave(x, k) - k * 60; if (a < .03) continue;
      g.fillStyle = lin(g, 0, b - 210, 0, b + 14, [0, 'rgba(240,90,220,0)'], [.45, `rgba(110,120,255,${a * .4})`], [.88, `rgba(60,250,205,${a})`], [1, 'rgba(60,250,205,0)']); g.fillRect(x, b - 210, 4, 226);
    }
  }
  const W = 2400, x = ((-cam.x * .05 - t * 7) % W + W) % W; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = .62 + .14 * Math.sin(t * .4);
  for (let i = -1; i * W + x < cam.w; i++) ctx.drawImage(curtain, i * W + x, y - 60, W, 800);
  ctx.globalAlpha = .3 * (1 - m * .4); for (const [k, h, r, a] of [[.2, 300, 700, '#5038e0'], [.75, 220, 800, '#b030b0'], [.5, 480, 640, '#2050e0']]) { ctx.fillStyle = rad(ctx, cam.w * k, h + y, r, alpha(a, .8), alpha(a, 0)); ctx.fillRect(cam.w * k - r, h + y - r, r * 2, r * 2); }
  ctx.restore();
}

export function starShape(g, r, inner = .52, points = 5) { g.beginPath(); for (let i = 0; i < points * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / points, q = i % 2 ? r * inner : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); }
export function star(g, x, y, r, fill, turn = 0, inner) { g.save(); g.translate(x, y); g.rotate(turn); starShape(g, r * .84, inner); g.lineJoin = 'round'; g.lineWidth = r * .34; g.strokeStyle = fill; g.fillStyle = fill; g.stroke(); g.fill(); g.restore(); }

const kept = new Map();
export function bake(key, w, h, draw, k = 1) { // картинка с началом координат в середине
  let c = kept.get(key);
  if (!c) { c = sheet(w * k, h * k); const g = c.getContext('2d'); g.scale(k, k); g.translate(w / 2, h / 2); draw(g, w, h); kept.set(key, c); }
  return c;
}
export const halo = (hex, a = .9) => bake(`halo${hex}${a}`, 128, 128, g => glow(g, 0, 0, 64, hex, a));

const spark = () => bake('spark', 64, 64, g => { glow(g, 0, 0, 22, '#cfe4ff', .9); for (const [a, b] of [[30, 1.5], [1.5, 30]]) { g.fillStyle = rad(g, 0, 0, 30, 'rgba(255,255,255,.95)', 'rgba(190,215,255,0)'); g.beginPath(); g.ellipse(0, 0, a, b, 0, 0, TAU); g.fill(); } ball(g, 0, 0, 3.6, 3.6, '#ffffff'); });
const dot = i => bake(`dot${i}`, 16, 16, g => { glow(g, 0, 0, 8, ['#dfe9ff', '#ffe9c9', '#bff8f0'][i], .7); ball(g, 0, 0, 2.6, 2.6, ['#ffffff', '#fff3da', '#e4fffb'][i]); }, 2);
const PATCH = ['#7ff5e4', '#ff9fe0', '#ffe39a', '#9db4ff'];
// Пятно света от прорези в ночнике: край размыт, внутри чуть темнее, как от настоящей лампы
const patch = i => bake(`patch${i}`, 200, 200, g => {
  glow(g, 0, 0, 100, PATCH[i], .34); g.filter = 'blur(3px)'; star(g, 0, 0, 40, alpha(PATCH[i], .8)); g.filter = 'blur(6px)'; star(g, 0, 2, 25, alpha(mix(PATCH[i], '#ffffff', .55), .75)); g.filter = 'none';
});

export function drawStars(ctx, cam, t, dawn, seed, up) {
  const W = cam.w + 240, fade = 1 - dawn ** 3 * .45, bend = x => ((x - cam.w / 2) / cam.w) ** 2 * 150; // проектор крутится под полом: звёзды идут дугой
  ctx.save();
  for (let i = 0; i < 150; i++) {
    const a = hash(i, seed), deep = .5 + hash(i, seed, 5) * .5, x = ((hash(i, seed, 1) * W + t * 5 * deep - cam.x * .03 * deep) % W + W) % W - 120, y = -80 + a * 800 + bend(x) + up * deep, big = hash(i, seed, 2);
    if (y < -20 || y > 900) continue;
    ctx.globalAlpha = fade * (.45 + .55 * big) * (.6 + .4 * Math.sin(t * (.7 + hash(i, seed, 4) * 1.8) + i * 2.4)) * clamp((860 - y) / 320);
    if (big > .93) { const s = 30 + 26 * hash(i, 6); ctx.drawImage(spark(), x - s / 2, y - s / 2, s, s); } else { const s = 7 + big * 9; ctx.drawImage(dot(i % 5 ? 0 : 1 + i % 2), x - s / 2, y - s / 2, s, s); }
  }
  for (let i = 0; i < 13; i++) { // пятна проектора: крупнее, ближе, плывут заметнее
    const x = ((hash(i, seed, 11) * W * 1.1 + i * 170 + t * 13 - cam.x * .045) % (W + 200) + W + 200) % (W + 200) - 200, y = 40 + hash(i, seed, 12) * 560 + bend(x) * 1.2 + up * 1.1, s = 90 + hash(i, seed, 13) * 110;
    ctx.globalAlpha = (.34 + .16 * Math.sin(t * .6 + i * 1.7)) * (1 - dawn ** 3 * .3) * clamp((800 - y) / 260); if (ctx.globalAlpha < .02) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(.3 * Math.sin(t * .1 + i) + i); ctx.drawImage(patch(i % 4), -s / 2, -s / 2, s, s); ctx.restore();
  }
  ctx.restore();
}

// Падающая звезда: раз в девять секунд, путь зависит только от времени
export function fallingStar(cam, t, seed, every = 9) {
  const n = Math.floor(t / every), p = (t - n * every) / 1.15; if (p >= 1) return null;
  const x = cam.w * (.12 + hash(n, seed, 21) * .6) + p * 720, y = 30 + hash(n, seed, 22) * 190 + p * p * 120 + p * 190; return { x, y, p, a: Math.sin(Math.PI * Math.min(1, p * 1.02)) ** .7, dx: 720, dy: 190 + 240 * p };
}
export function drawFalling(ctx, f) {
  const L = Math.hypot(f.dx, f.dy), ux = f.dx / L, uy = f.dy / L, tail = 330 * Math.min(1, f.p * 3); ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(Math.atan2(uy, ux)); ctx.globalAlpha = f.a;
  ctx.fillStyle = lin(ctx, -tail, 0, 0, 0, 'rgba(120,240,255,0)', 'rgba(150,235,255,.45)', 'rgba(255,255,255,.95)'); ctx.beginPath(); ctx.moveTo(-tail, 0); ctx.quadraticCurveTo(-30, -7, 0, -6); ctx.arc(0, 0, 6, -TAU / 4, TAU / 4); ctx.quadraticCurveTo(-30, 7, -tail, 0); ctx.fill();
  for (let i = 0; i < 9; i++) { const k = hash(i, 31), s = 4 + 5 * hash(i, 32); ctx.globalAlpha = f.a * (1 - k) * .9; ctx.drawImage(dot(1 + i % 2), -k * tail - s, (hash(i, 33) - .5) * 46 * (.3 + k) - s, s * 2, s * 2); }
  ctx.globalAlpha = f.a; ctx.drawImage(halo('#c8fbff'), -46, -46, 92, 92); ctx.rotate(f.p * 5); ctx.drawImage(bake('fallen', 40, 40, g => star(g, 0, 0, 13, '#ffffff'), 1.5), -17, -17, 34, 34); ctx.restore();
}

// ---- планеты ----
export function planet(g, r, { hi, mid, low, bands = [], ring, rim = '#8ff8ff', halo: h = mid, spots = 0, tilt = -.32 }, seed = 1) {
  const q = dice(seed, 61); glow(g, 0, 0, r * 1.75, h, .5);
  const loop = (front) => { if (!ring) return; g.save(); g.rotate(tilt); g.beginPath(); g.rect(-r * 3, front ? 0 : -r * 3, r * 6, r * 3); g.clip(); ring.forEach(([k, w, c, a]) => { g.beginPath(); g.ellipse(0, 0, r * k, r * k * .27, 0, 0, TAU); g.strokeStyle = lin(g, -r * k, 0, r * k, 0, alpha(mix(c, '#ffffff', .4), a), alpha(c, a), alpha(mix(c, '#1a1060', .55), a)); g.lineWidth = r * w; g.stroke(); }); g.restore(); };
  loop(false); ball(g, 0, 0, r, r, rad(g, -r * .38, -r * .42, r * 1.75, [0, hi], [.42, mid], [1, low])); g.save(); g.clip(); g.save(); g.rotate(tilt);
  for (const [y, h2, c, a] of bands) { g.beginPath(); g.ellipse(0, y * r - r * .5, r * 1.25, r * .5 + h2 * r, 0, 0, Math.PI); g.ellipse(0, y * r - r * .5, r * 1.25, r * .5, 0, Math.PI, 0, true); g.fillStyle = alpha(c, a); g.fill(); }
  g.restore(); for (let i = 0; i < spots; i++) { const a = q() * TAU, d = Math.sqrt(q()) * r * .85, s = r * q(.07, .2); ball(g, Math.cos(a) * d, Math.sin(a) * d, s, s * .9, alpha(low, .4)); ball(g, Math.cos(a) * d + s * .14, Math.sin(a) * d + s * .2, s * .8, s * .7, alpha(hi, .35)); }
  g.fillStyle = rad(g, -r * .5, -r * .55, r * 1.9, [0, alpha(low, 0)], [.62, alpha(low, 0)], [1, alpha('#120a48', .75)]); g.fillRect(-r, -r, r * 2, r * 2);
  for (let i = 1; i < 6; i++) { g.strokeStyle = alpha(rim, .22); g.lineWidth = r * .034 * i; g.beginPath(); g.arc(0, 0, r, Math.PI * (.8 + i * .02), Math.PI * (1.8 - i * .02)); g.stroke(); } g.restore(); loop(true);
}
export const PLANETS = {
  saturn: { hi: '#ffe6c4', mid: '#ff9fbe', low: '#8a3fae', halo: '#ff7fd0', bands: [[-.1, .1, '#ffd9b0', .4], [.3, .08, '#c65ac0', .35], [.62, .1, '#ffe0c0', .22]], ring: [[1.55, .16, '#8fe9ff', .75], [1.8, .1, '#c7a9ff', .7], [1.98, .04, '#8fe9ff', .6]] },
  ocean: { hi: '#c9fff4', mid: '#3fc9d8', low: '#2448b8', halo: '#38d8e8', bands: [[-.05, .12, '#e4fffa', .35], [.4, .16, '#2f7fd8', .4], [.8, .1, '#a8f5ee', .3]] },
  plum: { hi: '#e6c8ff', mid: '#9a6bf0', low: '#3c2aa8', halo: '#8a6cff', spots: 9 },
};

// Месяц в ночном колпаке спит
export function moon(g, r) {
  glow(g, 0, 0, r * 2.5, '#ffe9b8', .55); glow(g, 0, 0, r * 1.5, '#fff6da', .4);
  const p = new Path2D(); p.arc(0, 0, r, .62, TAU - 1.05 + .0, false); p.bezierCurveTo(-r * .12, -r * .62, -r * .12, r * .32, r * .814, r * .581); p.closePath();
  g.save(); g.rotate(-.12); g.fillStyle = rad(g, -r * .5, -r * .3, r * 1.7, '#fffdf0', '#ffe9b4', '#f0a9b8'); g.fill(p); g.save(); g.clip(p);
  for (const [x, y, s] of [[-.72, -.35, .1], [-.55, .62, .13], [-.15, .84, .08], [-.82, .18, .07]]) { ball(g, x * r, y * r, s * r, s * r, alpha('#e8a98e', .4)); ball(g, x * r + 2, y * r + 3, s * r * .8, s * r * .76, alpha('#fff2cc', .6)); }
  g.restore(); g.lineCap = 'round'; g.strokeStyle = '#8a4a78'; g.lineWidth = r * .045; g.beginPath(); g.arc(-r * .42, -r * .1, r * .13, .3, Math.PI - .3); g.stroke(); for (const a of [.7, 1.35, 2]) { g.beginPath(); g.moveTo(-r * .42 + Math.cos(a) * r * .14, -r * .1 + Math.sin(a) * r * .14); g.lineTo(-r * .42 + Math.cos(a) * r * .2, -r * .1 + Math.sin(a) * r * .2); g.stroke(); }
  g.beginPath(); g.arc(-r * .3, r * .22, r * .12, .5, Math.PI - .7); g.stroke(); ball(g, -r * .56, r * .18, r * .11, r * .08, alpha('#ff8fa8', .55));
  // колпак
  const cap = new Path2D(`M${-r * .78} ${-r * .66} C${-r * .5} ${-r * 1.5} ${r * .5} ${-r * 1.75} ${r * 1.02} ${-r * .86} C${r * .62} ${-r * 1.12} ${r * .5} ${-r * 1.02} ${r * .44} ${-r * .82} Z`);
  g.fillStyle = lin(g, -r * .7, -r * 1.3, r * .8, -r * .7, '#a9b6ff', '#5f63e6', '#3a34a8'); g.fill(cap); g.save(); g.clip(cap); for (let i = 0; i < 7; i++) star(g, r * (-.5 + i * .22), -r * (.95 + (i % 2) * .28), r * .065, '#ffe9a8', i); g.restore();
  g.save(); g.translate(-r * .17, -r * .76); g.rotate(-.13); g.beginPath(); g.roundRect(-r * .7, -r * .11, r * 1.4, r * .22, r * .11); g.fillStyle = lin(g, 0, -r * .11, 0, r * .11, '#ffffff', '#b9c2ff'); g.fill(); g.restore(); ball(g, r * 1.04, -r * .8, r * .15, r * .15, rad(g, r * .99, -r * .86, r * .25, '#ffffff', '#c2c9ff', '#7f86e8')); g.restore();
}

// Созвездие: пара носков на нитке
const SOCK = [[0, 0], [58, -4], [60, 62], [52, 96], [6, 132], [-34, 128], [-38, 98], [-2, 70]];
const SPOTS = [...SOCK.map(([u, v]) => [u - 120, v - 40]), ...SOCK.map(([u, v]) => [u * .96 + 150, v * .96 + 10])];
const threads = () => bake('socks', 560, 360, g => { // линии готовим заранее: тонкие кривые видеокарта каждый раз сглаживает чуть иначе, и на паузе они дрожали бы
  const n = SOCK.length; g.lineCap = 'round'; g.strokeStyle = 'rgba(150,235,255,.38)'; g.lineWidth = 2; for (const s of [0, n]) { g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(...SPOTS[s + i % n]); g.stroke(); }
  g.strokeStyle = 'rgba(255,168,230,.6)'; g.setLineDash([2, 9]); g.lineWidth = 3; g.beginPath(); g.moveTo(...SPOTS[1]); g.bezierCurveTo(0, -80, 60, 80, ...SPOTS[n]); g.stroke();
}, 1.5);
export function constellation(ctx, x, y, t, a) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = a; ctx.drawImage(threads(), -280, -180, 560, 360);
  SPOTS.forEach(([u, v], i) => { const s = 22 + 16 * hash(i, 41) + 5 * Math.sin(t * 1.3 + i * 2); ctx.globalAlpha = a * (.75 + .25 * Math.sin(t * 1.7 + i)); ctx.drawImage(spark(), u - s / 2, v - s / 2, s, s); }); ctx.restore();
}

export function drawSky(ctx, cam, t, dawn, up) { if (!shaderSky(ctx, cam, t, dawn, up)) plainSky(ctx, cam, t, dawn, up); }

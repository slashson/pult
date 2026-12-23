// Живое на кухне: пламя, пар и подсвеченный воздух. Один маленький WebGL-холст на все уровни, внутри клетки.
// Картинка зависит только от t: на паузе ничего не шевелится. Нет WebGL: те же клетки рисует canvas 2D, попроще.
import { alpha, clamp, lin, rad, sheet } from './world-kit.js';

const W = 640, H = 360, MOST = 7;
const CELLS = { air: [0, 0, 320, 180], steam: [320, 0, 160, 180], curl: [480, 0, 160, 180], hearth: [0, 180, 220, 180], burner: [220, 180, 260, 90], candle: [480, 180, 80, 160] };
export const plain = { on: false }; // для проб: рисовать без WebGL

const VERT = 'attribute vec2 p; varying vec2 u; void main() { u = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
const COMMON = `precision highp float; varying vec2 u; uniform float t;
float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 3; i++) { s += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= .5; } return s / .875; }
float dither() { return (h1(gl_FragCoord.xy * .37) - .5) / 255.; }
`;
const PAINT = {
  // Огонь ступенями, как вырезанный из цветной бумаги: коралл, апельсин, лимон, белое нутро
  hearth: `void main() {
    float x = (u.x - .5) * 2., y = u.y, rise = smoothstep(0., .35, y);
    float n = fbm(vec2(x * 2.1 + 3., y * 1.7 - t * 1.35)), m = fbm(vec2(x * 4.6, y * 3. - t * 2.5));
    x += (n - .5) * .7 * rise;
    float three = max(1. - pow(abs(x) * 1.25, 1.7), max(.72 - pow(abs(x + .52) * 2.2, 1.6), .66 - pow(abs(x - .55) * 2.2, 1.6)));
    float f = three * 1.12 - y * 1.28 + (n - .46) * 1.0 * rise + (m - .5) * .55 * rise;
    f *= smoothstep(1., .8, abs(u.x - .5) * 2.) ; f -= smoothstep(.82, 1., y);
    vec3 c = mix(vec3(.86, .16, .13), vec3(1., .40, .20), smoothstep(.0, .2, f));
    c = mix(c, vec3(1., .66, .20), smoothstep(.24, .31, f)); c = mix(c, vec3(1., .87, .34), smoothstep(.46, .54, f)); c = mix(c, vec3(1., .98, .80), smoothstep(.72, .84, f));
    float a = smoothstep(.0, .07, f);
    gl_FragColor = vec4(c * a, a);
  }`,
  // Венчик газовой горелки: крайние язычки клонятся наружу
  burner: `void main() {
    vec4 best = vec4(0.);
    for (int i = 0; i < 13; i++) {
      float id = float(i), k = (id - 6.) / 6., lively = noise(vec2(id * 7.3, t * 4.2)), tall = (.50 + .30 * lively) * (1. - .22 * abs(k));
      float y = u.y / tall, lean = k * .055 * y * y + (noise(vec2(id * 3.1, t * 5.)) - .5) * .028 * y;
      float cx = .5 + k * .40 + lean, wide = .034 * sqrt(max(0., 1. - y)) * (.62 + 1.1 * y * (1. - y) * 1.6);
      float d = abs(u.x - cx) / max(wide, .0008), a = smoothstep(1.08, .82, d) * step(y, 1.);
      float core = smoothstep(.75, .2, d) * smoothstep(.75, .1, y);
      vec3 c = mix(vec3(.13, .34, 1.), vec3(.36, .72, 1.), smoothstep(.2, .95, y)); c = mix(c, vec3(.80, .97, 1.), core);
      c = mix(c, vec3(1., .62, .30), smoothstep(.72, 1., y) * step(.8, noise(vec2(id * 5.7, t * 1.3))));
      if (a > best.a) best = vec4(c * a, a);
    }
    float bed = smoothstep(.10, .0, u.y) * smoothstep(.5, .43, abs(u.x - .5)); best = max(best, vec4(vec3(.62, .90, 1.) * bed, bed));
    gl_FragColor = best;
  }`,
  candle: `void main() {
    float x = (u.x - .5) * 2., y = u.y, sway = (noise(vec2(t * 1.7, 3.)) - .5) * .55 + (noise(vec2(t * 6., 8.)) - .5) * .14, tall = .80 + .12 * noise(vec2(t * 3.1, 1.));
    x -= sway * y * y; y /= tall;
    float wide = .56 * pow(clamp(y * 3.2 + .12, 0., 1.), .55) * pow(clamp(1. - y, 0., 1.), .72), d = abs(x) / max(wide, .001), a = smoothstep(1.06, .88, d) * step(y, 1.);
    float f = (1. - d) * (1. - y * .72);
    vec3 c = mix(vec3(1., .42, .20), vec3(1., .74, .26), smoothstep(.03, .16, f)); c = mix(c, vec3(1., .94, .55), smoothstep(.22, .34, f)); c = mix(c, vec3(1., 1., .92), smoothstep(.46, .62, f));
    c = mix(c, vec3(.28, .50, 1.), smoothstep(.17, .0, y) * .85);
    gl_FragColor = vec4(c * a, a);
  }`,
  // Пар: клубы со срезанным краем, вверху тают
  steam: `uniform float kind; void main() {
    float y = u.y, x = (u.x - .5) * 2., s = kind * 31.7;
    vec2 q = vec2(x * 1.3 + s, y * 1.9 - t * .42); float w = fbm(q + vec2(0., s));
    x += sin(y * 4.2 - t * .8 + s) * .20 * y + (w - .5) * 1.1 * y;
    float wide = mix(.20, .82, pow(y, .7)), body = clamp(1. - abs(x) / wide, 0., 1.);
    float puffs = fbm(vec2(x * 2.0 + s, y * 2.6 - t * .62) + w * 1.5), f = body * .95 + (puffs - .5) * 1.5;
    float a = smoothstep(.12, .80, f) * .34 + smoothstep(.44, .60, f) * .12;
    a *= smoothstep(.0, .10, y) * smoothstep(1., .38, y) * smoothstep(1., .72, abs(u.x - .5) * 2.);
    vec3 c = mix(vec3(.46, .66, .60), vec3(.86, .88, .80), smoothstep(.3, .8, f));
    gl_FragColor = vec4(c * a, a);
  }`,
  // Воздух: мутный от пара и потому виден свет. L: x, y, r, вид (0 точка, 1 луч); C: цвет; D: направление и раствор луча
  air: `uniform vec4 L[${MOST}]; uniform vec3 C[${MOST}]; uniform vec3 D[${MOST}]; uniform vec2 view, shift; void main() {
    vec2 p = vec2(u.x * view.x, (1. - u.y) * view.y), q = p + shift;
    float fog = fbm(q * vec2(1.5, 2.1) + vec2(t * .035, -t * .05)), wisps = fbm(q * vec2(3.2, 4.4) + vec2(-t * .06, -t * .10) + fog * 1.7), thick = .42 + .78 * fog + .5 * (wisps - .45);
    vec3 sum = vec3(0.);
    for (int i = 0; i < ${MOST}; i++) {
      vec2 d = p - L[i].xy; float r = L[i].z, far = length(d) / max(r, .001);
      if (L[i].w < .5) { float k = clamp(1. - far, 0., 1.); sum += C[i] * (k * k * .85 * thick + .5 * k * k * k * k); }
      else {
        float along = dot(d, D[i].xy), across = dot(d, vec2(-D[i].y, D[i].x)), spread = .24 + max(along, 0.) * D[i].z, e = across / spread;
        float rays = .72 + .5 * noise(vec2(e * 5. + t * .05, 2.)) * noise(vec2(e * 13. - t * .08, 7.));
        sum += C[i] * smoothstep(1., .25, abs(e)) * smoothstep(-.06, .10, along) * pow(clamp(1. - along / r, 0., 1.), 1.3) * thick * rays;
      }
    }
    sum = max(sum + dither(), 0.); gl_FragColor = vec4(sum, max(sum.r, max(sum.g, sum.b)));
  }`,
};

// Холст один на все миры: контекстов в браузере мало. Шейдеры собираются сразу при загрузке, сами по себе, а спрашиваем о них
// уже на уровне: спросить раньше значит ждать около секунды
let shared;
function openGl() {
  if (shared !== undefined) return shared;
  try {
    const canvas = sheet(W, H), gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return shared = null;
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const vert = make(gl.VERTEX_SHADER, VERT), tools = {};
    for (const [name, body] of Object.entries(PAINT)) {
      const p = gl.createProgram(); gl.attachShader(p, vert); const frag = make(gl.FRAGMENT_SHADER, COMMON + body); gl.attachShader(p, frag); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      const at = new Map(); tools[name] = { p, frag, at: k => { if (!at.has(k)) at.set(k, gl.getUniformLocation(p, k)); return at.get(k); } };
    }
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    canvas.addEventListener('webglcontextlost', () => { shared = null; });
    return shared = { canvas, gl, tools, checked: false };
  } catch (e) { console.warn('Кухня без шейдеров:', e.message); return shared = null; }
}

function check(tool) {
  const { gl, tools } = tool; tool.checked = true;
  for (const [name, { p, frag }] of Object.entries(tools)) if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) { console.warn('Кухня без шейдеров:', name, gl.getShaderInfoLog(frag) || gl.getProgramInfoLog(p)); shared = null; return; }
}
openGl();

const ls = new Float32Array(MOST * 4), cs = new Float32Array(MOST * 3), ds = new Float32Array(MOST * 3);
function drawGl({ gl, tools }, t, want, air) {
  gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  for (const name of want) {
    const [x, y, w, h] = CELLS[name], tool = tools[name === 'curl' ? 'steam' : name];
    gl.viewport(x, H - y - h, w, h); gl.useProgram(tool.p); gl.uniform1f(tool.at('t'), t);
    if (name === 'steam' || name === 'curl') gl.uniform1f(tool.at('kind'), name === 'curl' ? 1 : 0);
    if (name === 'air') {
      ls.fill(0); cs.fill(0); ds.fill(0);
      air.lights.slice(0, MOST).forEach((l, i) => { ls.set([l.x / 1080, l.y / 1080, l.r / 1080, l.dir === undefined ? 0 : 1], i * 4); cs.set(l.color.map(v => v * l.power), i * 3); if (l.dir !== undefined) ds.set([Math.cos(l.dir), Math.sin(l.dir), l.spread], i * 3); });
      gl.uniform4fv(tool.at('L'), ls); gl.uniform3fv(tool.at('C'), cs); gl.uniform3fv(tool.at('D'), ds); gl.uniform2f(tool.at('view'), air.w / 1080, 1); gl.uniform2f(tool.at('shift'), air.x / 1080, air.y / 1080);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

// Запасной вид: те же клетки кистью
const tongue = (g, x, y, w, h, lean, fill) => { g.beginPath(); g.moveTo(x - w * .32, y); g.bezierCurveTo(x - w * .75, y - h * .34, x - w * .2 + lean * .4, y - h * .55, x + lean, y - h); g.bezierCurveTo(x + w * .3 + lean * .5, y - h * .6, x + w * .75, y - h * .3, x + w * .32, y); g.closePath(); g.fillStyle = fill; g.fill(); };
const PLAIN = {
  hearth(g, t, w, h) {
    for (const [k, color] of [[1, '#ff5a3a'], [.74, '#ffa032'], [.48, '#ffe06a'], [.26, '#fffbd8']]) for (const [x, s, i] of [[.24, .62, 1], [.76, .58, 2], [.5, .96, 3]]) tongue(g, w * x, h - 2, w * .46 * (.45 + k * .55), h * s * k * (.86 + .12 * Math.sin(t * 7 + i * 2)), Math.sin(t * 4.3 + i * 1.7) * 9 * k, color);
  },
  burner(g, t, w, h) { for (let i = 0; i < 13; i++) { const k = (i - 6) / 6, a = h * (.58 + .16 * Math.sin(t * 9 + i * 2.6)) * (1 - .2 * Math.abs(k)), x = w * (.5 + k * .4); tongue(g, x, h, 20, a, k * 12, '#2f6bff'); tongue(g, x, h, 11, a * .62, k * 5, '#c8f6ff'); } },
  candle(g, t, w, h) { const a = Math.sin(t * 3.1) * 5 + Math.sin(t * 7.7) * 2; for (const [k, color] of [[1, '#ff7a38'], [.82, '#ffc24a'], [.58, '#fff0a0'], [.34, '#ffffff']]) tongue(g, w / 2, h - 3, w * .62 * (.4 + k * .6), h * .86 * k, a * k, color); g.fillStyle = rad(g, w / 2, h - 4, 16, 'rgba(80,130,255,.8)', 'rgba(80,130,255,0)'); g.fillRect(0, h - 24, w, 24); },
  steam(g, t, w, h, kind) { for (let i = 0; i < 9; i++) { const k = ((t * .16 + i / 9 + kind * .37) % 1 + 1) % 1, s = 14 + k * 34, x = w / 2 + Math.sin(k * 5 + i * 2.2 + kind * 2) * 28 * k, y = h - k * (h - 30), a = .34 * Math.min(1, k * 8) * (1 - k); g.fillStyle = rad(g, x, y, s, [0, `rgba(255,250,238,${a})`], [.5, `rgba(240,250,240,${a * .7})`], [1, 'rgba(230,250,240,0)']); g.fillRect(x - s, y - s, s * 2, s * 2); } },
  air(g, t, w, h, air) {
    g.save(); g.scale(w / air.w, h / 1080); g.globalCompositeOperation = 'lighter';
    for (const l of air.lights) {
      const hex = '#' + l.color.map(v => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join(''), p = Math.min(1, l.power);
      if (l.dir === undefined) { g.fillStyle = rad(g, l.x, l.y, l.r, [0, alpha(hex, p * .8)], [.3, alpha(hex, p * .36)], [.62, alpha(hex, p * .1)], [1, alpha(hex, 0)]); g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); }
      else for (const s of [1, .66, .36]) { g.save(); g.translate(l.x, l.y); g.rotate(l.dir); g.fillStyle = lin(g, 0, 0, l.r, 0, alpha(hex, p * .2), alpha(hex, 0)); g.beginPath(); g.moveTo(0, -170 * s); g.lineTo(l.r, (-170 - l.r * l.spread) * s); g.lineTo(l.r, (170 + l.r * l.spread) * s); g.lineTo(0, 170 * s); g.fill(); g.restore(); }
    }
    g.restore();
  },
};
function drawPlain(g, t, want, air) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  for (const name of want) { const [x, y, w, h] = CELLS[name]; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); PLAIN[name === 'curl' ? 'steam' : name](g, t, w, h, name === 'air' ? air : name === 'curl' ? 1 : 0); g.restore(); }
}

export function createFire() {
  const tool = plain.on ? null : openGl(); let brush = null, source = null;
  return {
    // want: какие клетки нужны в этом кадре; air: { lights, w, x, y }
    update(t, want, air) {
      if (tool && !tool.checked) check(tool);
      if (tool && shared === tool && !tool.gl.isContextLost()) { drawGl(tool, t, want, air); source = tool.canvas; return; }
      brush ??= sheet(W, H).getContext('2d'); drawPlain(brush, t, want, air); source = brush.canvas;
    },
    // x, y: середина низа
    put(ctx, name, x, y, w, h, a = 1, flip = false) {
      const [sx, sy, sw, sh] = CELLS[name]; ctx.globalAlpha = a;
      if (flip) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(source, sx + .5, sy + .5, sw - 1, sh - 1, -w / 2, y - h, w, h); ctx.restore(); }
      else ctx.drawImage(source, sx + .5, sy + .5, sw - 1, sh - 1, x - w / 2, y - h, w, h);
      ctx.globalAlpha = 1;
    },
    air(ctx, w, h, a = 1) { const [sx, sy, sw, sh] = CELLS.air; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.drawImage(source, sx + .5, sy + .5, sw - 1, sh - 1, 0, 0, w, h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; },
  };
}

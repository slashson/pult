// Шейдеры поверх готового кадра: сияние, лучи, цветной свет, волны, полётный смаз, цвет, зерно.
// Памяти между кадрами нет: картинка зависит только от холста и параметров render, поэтому на паузе стоит.
import { VERT, PREP, BODY, DOWN, UP, RAYS, LAMP, FINAL, LIGHTS, WAVES } from './post-glsl.js';

// sun: откуда светит главный источник (доли экрана, обычно за краем). ray: цвет лучей, rays: их сила.
// knee: с какой яркости место начинает сиять. dim: насколько темнее мир без ламп. lamp: сила света от lights.
// glow: сила сияния, tint: его оттенок. low: что прибавить в тени, high: на что умножить света, bend: контраст, rich: насыщенность, edge: виньетка.
const THEMES = {
  bath: { sun: [.76, -.3], ray: [.62, .95, 1], rays: .5, glow: 1.05, knee: [.72, 1], tint: [.92, 1, 1], dim: 1, lamp: .55, low: [-.006, .004, .016], high: [1.02, 1.01, .985], bend: .14, rich: 1.06, edge: .1 },
  balcony: { sun: [.66, -.35], ray: [1, .86, .8], rays: .45, glow: 1.6, knee: [.66, .98], tint: [1, .96, .96], dim: 1, lamp: .6, low: [.004, -.004, .016], high: [1.03, 1, .985], bend: .16, rich: 1.06, edge: .1 },
  room: { sun: [.7, -.35], ray: [1, .72, .5], rays: .5, glow: 1.1, knee: [.7, 1], tint: [1, .93, .84], dim: 1, lamp: .55, low: [.008, -.004, .012], high: [1.035, 1, .96], bend: .12, rich: 1.04, edge: .1 },
  kitchen: { sun: [1.12, -.22], ray: [.55, .88, 1], rays: .45, glow: 1.25, knee: [.7, 1], tint: [1, .93, .82], dim: .8, lamp: 1.15, low: [-.008, .006, .006], high: [1.05, 1.005, .93], bend: .24, rich: 1.05, edge: .16 },
  dream: { sun: [.3, -.3], ray: [.55, .66, 1], rays: .6, glow: 1.75, knee: [.68, 1], tint: [.96, .95, 1.06], dim: .8, lamp: 1.2, low: [.006, -.004, .03], high: [1.01, .985, 1.05], bend: .18, rich: 1.03, edge: .16 },
  home: { sun: [.5, -.4], ray: [1, .82, .52], rays: .35, glow: .9, knee: [.68, 1], tint: [1, .93, .8], dim: 1, lamp: .5, low: [.01, 0, .008], high: [1.03, 1, .96], bend: .08, rich: 1.04, edge: .08 },
};
const LEVELS = 5, WAVE_LIFE = .6; // размеров сияния: 1/4, 1/8 … 1/64. При качестве 1 на один меньше и начинаем с 1/8
const num = (v, d = 0) => Number.isFinite(v) ? v : d, unit = v => Math.max(0, Math.min(1, num(v))), side = v => Math.max(-1, Math.min(1, num(v)));

function program(gl, frag, defs = '') {
  const p = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, `#version 300 es\n${defs}${frag}`]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); return p;
}

// Всё, что живёт внутри контекста. После его потери собирается заново
function build(gl) {
  // Мало бит в тёмных переливах дают полосы, поэтому промежуточные картинки не восьмибитные
  const wide = !!gl.getExtension('EXT_color_buffer_float'), FORMAT = wide ? [gl.R11F_G11F_B10F, gl.RGB, gl.UNSIGNED_INT_10F_11F_11F_REV] : [gl.RGB10_A2, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV];
  const kinds = { prep: [PREP], body: [BODY], down: [DOWN], up: [UP], rays: [RAYS], lamp: [LAMP], flat: [FINAL], glow: [FINAL, '#define GLOW\n'], warp: [FINAL, '#define GLOW\n#define WARP\n'] };
  const made = Object.entries(kinds).map(([name, [frag, defs]]) => [name, program(gl, frag, defs)]), progs = {}; // сначала запускаем все сборки, потом спрашиваем: драйвер собирает их разом
  for (const [name, id] of made) {
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn(`post.js, «${name}»:`, gl.getProgramInfoLog(id), ...gl.getAttachedShaders(id).map(s => gl.getShaderInfoLog(s))); return null; }
    const at = {}, n = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); gl.useProgram(id);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(id, i).name.replace('[0]', ''); at[u] = gl.getUniformLocation(id, u); }
    for (const [unitNo, u] of ['src', 'halo', 'lamps', 'body'].entries()) if (at[u]) gl.uniform1i(at[u], unitNo);
    progs[name] = { id, at };
  }
  const sheet = () => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return { tex, w: 0, h: 0 };
  };
  const target = () => Object.assign(sheet(), { fbo: gl.createFramebuffer() });
  gl.activeTexture(gl.TEXTURE0);
  const kit = { progs, src: sheet(), chain: Array.from({ length: LEVELS }, target), rays: target(), lamps: target(), body: target(), w: 0, h: 0, small: false };
  kit.fit = (w, h, small) => {
    if (kit.w === w && kit.h === h && kit.small === small) return true; Object.assign(kit, { w, h, small });
    const size = (s, n) => {
      s.w = Math.max(1, Math.round(w / n)); s.h = Math.max(1, Math.round(h / n));
      gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.texImage2D(gl.TEXTURE_2D, 0, FORMAT[0], s.w, s.h, 0, FORMAT[1], FORMAT[2], null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.tex, 0);
    };
    kit.chain.forEach((s, i) => size(s, (small ? 8 : 4) << i)); size(kit.rays, 8); size(kit.lamps, 8); size(kit.body, small ? 6 : 4);
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  };
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.DITHER); gl.blendFunc(gl.ONE, gl.ONE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); // холст так и хранится, браузеру не придётся его пересчитывать
  return kit.fit(4, 4, false) ? kit : null;
}

// Когда шейдеры считает процессор, игра встанет, поэтому тоже null. Для проб можно разрешить: { soft: true }
export function createPost(source, { soft = false } = {}) {
  const base = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' };
  const canvas = document.createElement('canvas'); let gl = null;
  try {
    gl = canvas.getContext('webgl2', { ...base, failIfMajorPerformanceCaveat: !soft });
    const info = gl?.getExtension('WEBGL_debug_renderer_info'); if (!soft && info && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) { gl.getExtension('WEBGL_lose_context')?.loseContext(); gl = null; }
  } catch { gl = null; }
  if (!gl) return null;
  let kit = build(gl); if (!kit) return null;

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); kit = null; }); // preventDefault просит браузер вернуть контекст
  canvas.addEventListener('webglcontextrestored', () => { kit = build(gl); });

  const place = new Float32Array(LIGHTS * 4), color = new Float32Array(LIGHTS * 3), ring = new Float32Array(WAVES * 4);

  function pass(name, to, from) {
    const p = kit.progs[name]; gl.useProgram(p.id);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fbo : null); gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
    if (from) { gl.bindTexture(gl.TEXTURE_2D, from.tex); if (p.at.px) gl.uniform2f(p.at.px, 1 / from.w, 1 / from.h); }
    return p.at;
  }
  const draw = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  function render({ t = 0, w = source.width, h = source.height, theme = 'bath', dawn = 0, calm = false, quality = 2, lights = [], waves = [], speed = null, haze = 0, flash = 0, sun = null } = {}) {
    if (!kit || gl.isContextLost() || !source.width || !source.height) return false;
    w = Math.max(1, Math.round(num(w, source.width))); h = Math.max(1, Math.round(num(h, source.height)));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const full = quality >= 2, shine = quality >= 1; if (!kit.fit(w, h, shine ? !full : kit.small)) return false;
    const k = THEMES[theme] ?? THEMES.bath, aspect = w / h, day = unit(dawn), { src, chain, rays, lamps, body } = kit;
    t = num(t);

    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source); src.w = source.width; src.h = source.height;

    let n = 0;
    for (const l of lights ?? []) {
      if (n === LIGHTS) break;
      const power = num(l.power, 1), r = num(l.r, .2), x = num(l.x), y = num(l.y); if (power <= 0 || r <= 0 || x * aspect < -r || x * aspect > aspect + r || y < -r || y > 1 + r) continue;
      place.set([x * aspect, y, 1 / r, power], n * 4); const c = l.color ?? [1, .8, .5]; color.set([num(c[0], 1), num(c[1], 1), num(c[2], 1)], n * 3); n++;
    }
    let at;
    if (n) { at = pass('lamp', lamps); gl.uniform1f(at.aspect, aspect); gl.uniform1i(at.count, n); gl.uniform4fv(at.place, place); gl.uniform3fv(at.color, color); draw(); }

    if (shine) {
      const levels = full ? LEVELS : LEVELS - 1;
      at = pass('body', body, src); gl.uniform1f(at.aspect, aspect); draw();
      at = pass('prep', chain[0], src); gl.uniform2f(at.knee, ...k.knee); gl.uniform1f(at.aspect, aspect); if (!full) gl.uniform2f(at.px, 2 / src.w, 2 / src.h); draw();
      for (let i = 1; i < levels; i++) { pass('down', chain[i], chain[i - 1]); draw(); }
      if (full) { at = pass('rays', rays, chain[2]); gl.uniform1f(at.aspect, aspect); gl.uniform2f(at.sun, sun ? num(sun.x, k.sun[0]) : k.sun[0], sun ? num(sun.y, k.sun[1]) : k.sun[1]); gl.uniform3f(at.ray, k.ray[0], k.ray[1] * (1 - day * .1), k.ray[2] * (1 - day * .25)); gl.uniform1f(at.power, k.rays * num(sun?.power, 1)); gl.uniform1f(at.t, calm ? t * .4 : t); draw(); }
      gl.enable(gl.BLEND);
      for (let i = levels - 1; i > 0; i--) { at = pass('up', chain[i - 1], chain[i]); gl.uniform1f(at.gain, .82); draw(); }
      if (full) { at = pass('up', chain[0], rays); gl.uniform1f(at.gain, 1); draw(); }
      gl.disable(gl.BLEND);
    }

    // Искажения: только когда есть что искажать, иначе полная картинка идёт пиксель в пиксель
    let rings = 0, fx = 0, fy = 0, hot = 0;
    if (!calm && shine) {
      for (const v of waves ?? []) { const age = num(v.age, 9) / WAVE_LIFE, power = num(v.power, 1); if (rings === WAVES) break; if (age < 0 || age >= 1 || power <= 0) continue; ring.set([num(v.x) * aspect, num(v.y), age, Math.min(2, power)], rings++ * 4); }
      fx = side(speed?.x); fy = side(speed?.y); hot = unit(haze);
    }
    const bent = rings > 0 || hot > 0 || Math.abs(fx) + Math.abs(fy) > .02;
    at = pass(!shine ? 'flat' : bent ? 'warp' : 'glow', null, src);
    if (shine) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, body.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, chain[0].tex); gl.uniform3f(at.tint, k.glow * k.tint[0], k.glow * k.tint[1], k.glow * k.tint[2]); }
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, lamps.tex); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(at.lamp, n ? k.lamp : 0); gl.uniform1f(at.dim, k.dim + (1 - k.dim) * day); gl.uniform1f(at.aspect, aspect);
    gl.uniform3f(at.low, k.low[0] + day * .012, k.low[1], k.low[2]); gl.uniform3f(at.high, k.high[0] + day * .02, k.high[1] - day * .005, k.high[2] - day * .02);
    gl.uniform3f(at.mood, k.bend, k.rich, k.edge * (1 - day * .5));
    gl.uniform1f(at.flash, calm ? 0 : unit(flash)); gl.uniform1ui(at.seed, calm ? 0 : Math.floor(Math.max(0, t) * 24) >>> 0); // зерно меняется 24 раза в секунду игры
    if (bent) { gl.uniform1f(at.t, t); gl.uniform1i(at.rings, rings); gl.uniform4fv(at.ring, ring); gl.uniform2f(at.fly, fx, fy); gl.uniform1f(at.hot, hot); gl.uniform1i(at.taps, full ? 7 : 4); }
    draw();
    return !gl.isContextLost();
  }

  // Прогнать каждый шейдер один раз и дождаться: иначе драйвер дособирает их на первом кадре игры
  function warm() {
    if (!kit) return false;
    const lights = [{ x: .5, y: .5, r: .3 }], dot = new Uint8Array(4);
    for (const quality of [0, 1, 2]) render({ quality, lights });
    const ok = render({ lights, haze: 1, speed: { x: 1, y: 0 }, waves: [{ x: .5, y: .5, age: .1 }] }); if (ok) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
    return ok;
  }

  return { canvas, render, warm };
}

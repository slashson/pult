// Основа картинки: WebGL2, программы, холсты в памяти, атласы и кисть (Batch), которая складывает всё нарисованное в один список треугольников.
const FULL = `#version 300 es
in vec2 a; out vec2 v; void main() { v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;

export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('Этот браузер не умеет WebGL2');
  const float = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'), aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const G = { gl, canvas, float, unit: 0 };

  G.program = (vs, fs, name = '') => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs ?? FULL], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src.trim()); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) { const log = gl.getShaderInfoLog(s), at = +(/0:(\d+)/.exec(log)?.[1] ?? 1); throw new Error(`Шейдер ${name}: ${log}\n${src.trim().split('\n').slice(Math.max(0, at - 2), at + 1).join('\n')}`); }
    }
    if (!vs) gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Шейдер ${name}: ${gl.getProgramInfoLog(p)}`);
    const u = {}; for (let i = 0; i < (gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0); i++) { const q = gl.getActiveUniform(p, i), n = q.name.replace('[0]', ''); u[n] = { at: gl.getUniformLocation(p, q.name), type: q.type, size: q.size }; }
    return { p, u, name };
  };
  // Значения по именам. Чего в шейдере нет, то пропускаем
  G.use = (prog, values = {}) => { gl.useProgram(prog.p); G.unit = 0; G.set(prog, values); };
  G.set = (prog, values) => {
    for (const k in values) {
      const q = prog.u[k], v = values[k]; if (!q || v === undefined) continue;
      switch (q.type) {
        case gl.SAMPLER_2D: case gl.SAMPLER_2D_ARRAY: gl.activeTexture(gl.TEXTURE0 + G.unit); gl.bindTexture(q.type === gl.SAMPLER_2D ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY, v.tex ?? v); gl.uniform1i(q.at, G.unit++); break;
        case gl.FLOAT: if (q.size > 1) gl.uniform1fv(q.at, v); else gl.uniform1f(q.at, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(q.at, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(q.at, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(q.at, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(q.at, v); break;
      }
    }
  };
  const tri = gl.createVertexArray(), quad = gl.createBuffer(); gl.bindVertexArray(tri); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  G.full = (prog, values) => { G.use(prog, values); gl.bindVertexArray(tri); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  G.target = (w, h, { format = float ? gl.RGBA16F : gl.RGBA8, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE } = {}) => {
    const t = { tex: gl.createTexture(), fb: gl.createFramebuffer(), w: 0, h: 0, free() { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } };
    t.size = (w, h) => {
      if (t.w === w && t.h === h) return; if (t.w) { gl.deleteTexture(t.tex); t.tex = gl.createTexture(); } t.w = w; t.h = h;
      gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    };
    t.size(w, h); return t;
  };
  G.into = (t, clear) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t?.fb ?? null); gl.viewport(0, 0, t?.w ?? canvas.width, t?.h ?? canvas.height); if (clear) { gl.clearColor(...clear); gl.clear(gl.COLOR_BUFFER_BIT); } };
  // Краски сложены с прозрачностью заранее: обычное наложение и сияние (альфа 0) идут одним списком
  G.blend = mode => { if (!mode) return gl.disable(gl.BLEND); gl.enable(gl.BLEND); if (mode === 'max') { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); } else { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, mode === 'add' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); } };
  G.image = (img, { wrap = gl.REPEAT } = {}) => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, p, v); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return tex;
  };
  G.array = (size, layers, levels) => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, size, size, layers);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, p, v); if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return tex;
  };
  return G;
}

/* ---------- атласы ---------- */
const PAGE = 2048;
// Все страницы набора лежат одной стопкой: сколько бы вещей ни было на экране, это один рисунок
export async function loadArt(G, sets) {
  const { gl } = G, art = { map: new Map(), tiles: new Map(), pages: 0 }, bitmap = async (url, premultiply) => { const r = await fetch(url); if (!r.ok) throw new Error(`Нет файла ${url}`); return createImageBitmap(await r.blob(), { premultiplyAlpha: premultiply ? 'premultiply' : 'none', colorSpaceConversion: 'none' }); };
  const info = await Promise.all(sets.map(async s => { const r = await fetch(`art/${s}.json`); if (!r.ok) throw new Error(`Нет атласа ${s}`); return [s, await r.json()]; })), total = info.reduce((n, [, j]) => n + j.pages, 0);
  art.color = G.array(PAGE, total, 5); art.normal = G.array(PAGE / 2, total, 4); let base = 0; const jobs = [];
  for (const [set, j] of info) {
    const from = base; base += j.pages;
    for (let n = 0; n < j.pages; n++) for (const [tex, end, pre, size] of [[art.color, '', true, PAGE], [art.normal, '-n', false, PAGE / 2]]) jobs.push(bitmap(`art/${set}-${n}${end}.webp`, pre).then(b => { gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, from + n, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); }));
    for (const [name, a] of Object.entries(j.art)) {
      if (a.tile) { jobs.push(Promise.all([bitmap(`art/${set}-${name}.webp`, true), bitmap(`art/${set}-${name}-n.webp`, false)]).then(([c, n]) => { art.tiles.set(name, { w: a.w, h: a.h, color: G.image(c), normal: G.image(n) }); c.close(); n.close(); })); continue; }
      art.map.set(name, { ...a, name, page: from + a.p, u0: a.x / PAGE, v0: a.y / PAGE, u1: (a.x + a.w) / PAGE, v1: (a.y + a.h) / PAGE, W: a.w / a.k, H: a.h / a.k }); // W, H: размер в единицах
    }
  }
  await Promise.all(jobs); for (const t of [art.color, art.normal]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
  art.get = name => { const a = art.map.get(name); if (!a) throw new Error(`Нет вещи «${name}» в атласах ${sets.join(', ')}`); return a; };
  art.has = name => art.map.has(name); art.free = () => { gl.deleteTexture(art.color); gl.deleteTexture(art.normal); for (const t of art.tiles.values()) { gl.deleteTexture(t.color); gl.deleteTexture(t.normal); } };
  return art;
}

/* ---------- кисть ---------- */
// Вершина: место 2, место в атласе 2, страница 1, цвет 4 байта, поворот нормали 2, качание, свечение, сон, раскрытие, опора 2
const FLOATS = 14, STRIDE = FLOATS * 4;
const NO = Object.freeze({});
export class Batch {
  constructor(G, art, { max = 24000, still = false } = {}) {
    const { gl } = G; Object.assign(this, { G, art, max, still, n: 0, i: 0 }); this.data = new ArrayBuffer(max * STRIDE); this.f = new Float32Array(this.data); this.c = new Uint32Array(this.data); this.idx = new Uint32Array(max * 2);
    this.vao = gl.createVertexArray(); this.vb = gl.createBuffer(); this.ib = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib);
    if (!still) { gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.idx.byteLength, gl.DYNAMIC_DRAW); }
    [[2, 0], [3, 8], [4, 20, 1], [2, 24], [4, 32], [2, 48]].forEach(([size, at, bytes], k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, size, bytes ? gl.UNSIGNED_BYTE : gl.FLOAT, !!bytes, STRIDE, at); }); gl.bindVertexArray(null);
    this.grow = still; this.white = art?.map.get('white');
  }
  clear() { this.n = this.i = 0; }
  #room(v, i) {
    if (this.n + v <= this.max && this.i + i <= this.idx.length) return true; if (!this.grow) return false;
    this.max *= 2; const d = new ArrayBuffer(this.max * STRIDE); new Uint8Array(d).set(new Uint8Array(this.data)); this.data = d; this.f = new Float32Array(d); this.c = new Uint32Array(d); const x = new Uint32Array(this.max * 2); x.set(this.idx); this.idx = x; return true;
  }
  // Одна вершина. col: 0xAABBGGRR уже умноженный на прозрачность
  vert(x, y, u, v, page, col, tx, ty, sway, glow, sleep, pop, px, py) { const { f } = this, o = this.n++ * FLOATS; f[o] = x; f[o + 1] = y; f[o + 2] = u; f[o + 3] = v; f[o + 4] = page; this.c[o + 5] = col; f[o + 6] = tx; f[o + 7] = ty; f[o + 8] = sway; f[o + 9] = glow; f[o + 10] = sleep; f[o + 11] = pop; f[o + 12] = px; f[o + 13] = py; return this.n - 1; }
  face(a, b, c) { this.idx[this.i++] = a; this.idx[this.i++] = b; this.idx[this.i++] = c; }

  // Вещь из атласа. x, y: где её опорная точка. Всё необязательно:
  // s, sx, sy масштаб; rot по часовой; flip: зеркально; alpha, tint [r,g,b] множитель, add: сияние; glow 0..1 светится сама (не темнеет, сильнее 1: пылает)
  // sleep 1: спит вместе с миром, 0: всегда в цвете; sway: на сколько единиц качается верх; pop 0..1: раскрывается, когда мир проснулся; rows: частей по высоте (для гибкости)
  // m: вместо x, y, rot, s можно дать матрицу [a, b, c, d, e, f] как в canvas
  put(name, x, y, o = NO) {
    const a = typeof name === 'string' ? this.art.get(name) : name, { s = 1, sx = 1, sy = 1, rot = 0, flip = false, sway = 0, glow = 0, sleep = 1, pop = 0, spin = 0, rise = 0, m = null } = o, rows = o.rows ?? (sway ? 4 : 1); if (!this.#room((rows + 1) * 2, rows * 6)) return;
    let A, B, C, D, E, F; if (m) [A, B, C, D, E, F] = m; else { const c = Math.cos(rot), q = Math.sin(rot), kx = s * sx * (flip ? -1 : 1), ky = s * sy; A = c * kx; B = q * kx; C = -q * ky; D = c * ky; E = x; F = y; }
    const col = color(o), l = Math.hypot(A, B) || 1, tx = A / l, ty = B / l, page = a.page + (A * D - B * C < 0 ? 100 : 0), x0 = -a.ox, x1 = a.W - a.ox, first = this.n, tall = a.oy || a.H;
    for (let r = 0; r <= rows; r++) {
      const k = r / rows, yy = -a.oy + a.H * k, v = a.v0 + (a.v1 - a.v0) * k, w = spin ? 1000 + spin * 100 : rise ? -rise : sway * Math.max(0, -yy / tall) ** 1.6; // spin: крутится вокруг опоры, радиан в секунду; rise: всплывает на столько единиц, тает и начинает снова
      this.vert(A * x0 + C * yy + E, B * x0 + D * yy + F, a.u0, v, page, col, tx, ty, w, glow, sleep, pop, E, F); this.vert(A * x1 + C * yy + E, B * x1 + D * yy + F, a.u1, v, page, col, tx, ty, w, glow, sleep, pop, E, F);
      if (r) { const i = first + r * 2; this.face(i - 2, i - 1, i); this.face(i - 1, i + 1, i); }
    }
  }
  // Лента вдоль точек [[x, y], …]: шея, хвост, шарф, струна. width число или функция доли пути 0..1. Картинка: верх вещи это начало ленты. from, to: какой кусок картинки
  ribbon(name, pts, width, o = NO) {
    const a = typeof name === 'string' ? this.art.get(name) : name, n = pts.length; if (n < 2 || !this.#room(n * 2, n * 6)) return; const { glow = 0, sleep = 0, sway = 0, pop = 0, from = 0, to = 1 } = o, col = color(o), first = this.n;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q0 = pts[Math.max(0, i - 1)], q1 = pts[Math.min(n - 1, i + 1)], k = i / (n - 1); let dx = q1[0] - q0[0], dy = q1[1] - q0[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const w = (typeof width === 'function' ? width(k) : width) / 2, v = a.v0 + (a.v1 - a.v0) * (from + (to - from) * k); // вещь стояла вверх ногами к пути: её «вправо» это (dy, -dx)
      this.vert(p[0] + dy * w, p[1] - dx * w, a.u1, v, a.page, col, dy, -dx, sway * k, glow, sleep, pop, pts[0][0], pts[0][1]); this.vert(p[0] - dy * w, p[1] + dx * w, a.u0, v, a.page, col, dy, -dx, sway * k, glow, sleep, pop, pts[0][0], pts[0][1]);
      if (i) { const j = first + i * 2; this.face(j - 2, j - 1, j); this.face(j - 1, j + 1, j); }
    }
  }
  // Полоса земли вдоль ломаной: вещь с tileX повторяется по длине, line: на какой высоте от верха картинки идёт сама ломаная. melt: на скольких единицах растворяются концы, одно число или [начало, конец] (total длина всей полосы, done сколько уже нарисовано)
  strip(name, pts, line, o = NO) {
    const a = this.art.get(name), { sleep = 1, glow = 0, start = 0, s = 1, melt = 0, done = 0, total = 0, prev, next, norms } = o, full = color(o), per = a.W * s, [ma, mb] = Array.isArray(melt) ? melt : [melt, melt], tint = d => ma || mb ? color({ ...o, alpha: (o.alpha ?? 1) * Math.max(0, Math.min(1, ma ? d / ma : 1, mb ? (total - d) / mb : 1)) }) : full; let run = start, gone = done;
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i], q = pts[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .01) continue; const dir = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n0 = norms?.[i] ?? join(pts, i, prev, next), n1 = norms?.[i + 1] ?? join(pts, i + 1, prev, next);
      for (let d = 0; d < L - .01;) { // рвём там, где картинка кончилась и начинается сначала
        const u = ((run + d) % per + per) % per, step = Math.max(.01, Math.min(L - d, per - u, gone + d < ma ? 14 : mb ? Math.max(14, total - gone - d - mb) : 1e9)), e = d + step; if (!this.#room(4, 6)) return; const first = this.n;
        for (const [at, uu] of [[d, u], [e, u + step]]) { const k = at / L, col = tint(gone + at), nx = n0[0] + (n1[0] - n0[0]) * k, ny = n0[1] + (n1[1] - n0[1]) * k, end = at > L - .02, x = end ? q[0] : p[0] + dir[0] * at, y = end ? q[1] : p[1] + dir[1] * at, U = a.u0 + (a.u1 - a.u0) * uu / per; this.vert(x + nx * line * s, y + ny * line * s, U, a.v0, a.page, col, dir[0], dir[1], 0, glow, sleep, 0, x, y); this.vert(x - nx * (a.H - line) * s, y - ny * (a.H - line) * s, U, a.v1, a.page, col, dir[0], dir[1], 0, glow, sleep, 0, x, y); }
        this.face(first, first + 1, first + 2); this.face(first + 1, first + 3, first + 2); d = e;
      }
      run += L; gone += L;
    }
    return run;
  }
  // Неподвижное: отправить один раз
  upload() { const { gl } = this.G; gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(this.data, 0, this.n * STRIDE), gl.STATIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.idx.subarray(0, this.i), gl.STATIC_DRAW); this.count = this.i; gl.bindVertexArray(null); this.data = this.f = this.c = this.idx = null; }
  // Программу и её значения ставит сцена
  draw(from = 0, count = this.count ?? this.i) {
    const { gl } = this.G; if (!count) return; gl.bindVertexArray(this.vao);
    if (!this.still) { gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(this.data, 0, this.n * STRIDE)); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, this.idx.subarray(0, this.i)); }
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4);
  }
  free() { const { gl } = this.G; gl.deleteBuffer(this.vb); gl.deleteBuffer(this.ib); gl.deleteVertexArray(this.vao); }
}
// Нормаль ломаной в точке i: «наружу» слева по ходу (вверх, если идём вправо)
function join(pts, i, prev, next) { // prev, next: соседние точки, если ломаную нарезали на куски
  const a = pts[i - 1] ?? prev ?? pts[0], b = pts[i], c = pts[i + 1] ?? next ?? pts.at(-1), n = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; };
  const u = a !== b ? n(a, b) : n(b, c), v = c !== b ? n(b, c) : u, x = u[0] + v[0], y = u[1] + v[1], k = 2 / Math.max(.7, x * x + y * y); return [x * k, y * k];
}
const byte = v => v <= 0 ? 0 : v >= 1 ? 255 : v * 255 | 0;
function color({ alpha = 1, tint, add = 0 }) { const a = byte(alpha), r = tint ? byte(alpha * tint[0]) : a, g = tint ? byte(alpha * tint[1]) : a, b = tint ? byte(alpha * tint[2]) : a; return ((add ? byte(alpha * (1 - add)) : a) << 24 | b << 16 | g << 8 | r) >>> 0; }
export const rgb = h => { const n = typeof h === 'number' ? h : parseInt(h.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

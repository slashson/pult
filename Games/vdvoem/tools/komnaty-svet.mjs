// Мягкий свет комнат вокруг «Золотого часа»: node Games/vdvoem/tools/komnaty-svet.mjs. Пишет public/komnaty-svet.bin.
// Весь объём комнат разбит на кубики. В каждом: сколько света какого цвета приходит и с какой стороны (сферические гармоники, первая ступень), вместе с отскоком от стен и вещей.
// DARK=1: то же без свечи, только «Час свечи» с ходами рядом, в public/komnaty-temno.bin. Нужен, пока свеча погасла. Пересчитывать вместе с основным.
// TOK=1: «Неоновый час» с ходами рядом, когда выбило свет, в public/komnaty-tok.bin: три слоя без вывески и ламп (горит только кольцо часов), четвёртый: одно тепло цифр и ламп, пятый: одна вывеска. Тоже пересчитывать вместе с основным.
// Прямой свет луны и свечи считает шейдер, здесь от них только отскок. Неон, аквариум и лампы радио целиком здесь: у них мягкие тени.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url'; import { spawnSync } from 'node:child_process'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const here = fileURLToPath(import.meta.url), pub = path.join(path.dirname(here), '../public');
const { makeKomnaty, ROOMS } = await import('../public/komnaty.js'); const { turnBox } = await import('../public/povorot.js'); const { VOLUME, MOON, FLAME, NIGHT, TOKA } = await import('../public/komnaty-chasy.js');
const K = makeKomnaty(0, 0); for (const s of K.solids) if (s.turn) turnBox(s);
const { cell, x0, z0, nx, ny, nz } = VOLUME, lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const boxes = K.solids.filter(s => !s.bed && !s.guard).map(s => { const f = s.turn ? s.flat : s; return { x0: f.x0, x1: f.x1, y0: s.y0, y1: s.y1, z0: f.z0, z1: f.z1, t: s.turn, c: lin(s.color).map(v => Math.min(.8, v * 1.15)), at: [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, Math.hypot(s.x1 - s.x0, s.z1 - s.z0) / 2] }; });
// Кого вообще может встретить луч из этого места: сетка по 6 клеток
const TOK = process.env.TOK; if (isMainThread && TOK === '1') { for (const t of ['dark', 'warm', 'pink']) spawnSync(process.execPath, [here], { stdio: 'inherit', env: { ...process.env, TOK: t } }); process.exit(0); }
const tokOf = l => !TOK ? 1 : TOK === 'warm' ? +(l.room === 'neon' && (l.color === '#ff6a1c' || l.color === '#ff7a2a')) : TOK === 'pink' ? +(l.room === 'neon' && (l.color === '#ff3f8f' || l.color === '#ff8a3a')) : l.room === 'neon' ? +(l.color === '#25d0ff') : l.color === '#ff4a9c' ? 0 : 1, HOLE = TOK === 'warm' || TOK === 'pink' ? 0 : 1;
const DARK = !!process.env.DARK, POWER = DARK || !HOLE ? 0 : FLAME.power, lights = K.lights.map(l => ({ ...l, c: lin(l.color).map(v => v * l.power * (DARK && l.color === '#ff9a45' ? .06 : 1) * tokOf(l)) })).filter(l => l.c[0] + l.c[1] + l.c[2] > 0); // отсвет свечи в ходах гаснет вместе с ней
const hit = { d: 0, n: [0, 0, 0], b: null };
function trace(list, x, y, z, dx, dy, dz, far, any) {
  hit.d = far; hit.b = null;
  for (const b of list) {
    let ox = x, oz = z, ux = dx, uz = dz; const t = b.t; if (t) { const X = x - t.x, Zz = z - t.z; ox = t.x + X * t.c - Zz * t.n; oz = t.z + X * t.n + Zz * t.c; ux = dx * t.c - dz * t.n; uz = dx * t.n + dz * t.c; }
    let a = 1e-4, e = hit.d, ax = -1, s = 0;
    if (Math.abs(ux) < 1e-9) { if (ox < b.x0 || ox > b.x1) continue; } else { const i = 1 / ux, p = (b.x0 - ox) * i, q = (b.x1 - ox) * i, lo = Math.min(p, q); if (lo > a) { a = lo; ax = 0; s = -Math.sign(ux); } e = Math.min(e, Math.max(p, q)); if (a >= e) continue; }
    if (Math.abs(dy) < 1e-9) { if (y < b.y0 || y > b.y1) continue; } else { const i = 1 / dy, p = (b.y0 - y) * i, q = (b.y1 - y) * i, lo = Math.min(p, q); if (lo > a) { a = lo; ax = 1; s = -Math.sign(dy); } e = Math.min(e, Math.max(p, q)); if (a >= e) continue; }
    if (Math.abs(uz) < 1e-9) { if (oz < b.z0 || oz > b.z1) continue; } else { const i = 1 / uz, p = (b.z0 - oz) * i, q = (b.z1 - oz) * i, lo = Math.min(p, q); if (lo > a) { a = lo; ax = 2; s = -Math.sign(uz); } e = Math.min(e, Math.max(p, q)); if (a >= e) continue; }
    if (ax < 0) { if (any) { hit.b = b; hit.d = 0; return true; } continue; }
    hit.d = a; hit.b = b; if (any) return true; hit.n = ax === 1 ? [0, s, 0] : ax === 0 ? (t ? [s * t.c, 0, -s * t.n] : [s, 0, 0]) : (t ? [s * t.n, 0, s * t.c] : [0, 0, s]);
  }
  return !!hit.b;
}
const near = new Map(), around = (x, z) => { const k = `${Math.floor(x / 6)} ${Math.floor(z / 6)}`; if (!near.has(k)) near.set(k, boxes.filter(b => Math.abs(b.at[0] - x) < b.at[2] + 40 && Math.abs(b.at[1] - z) < b.at[2] + 40 && b.x1 > x - 42)); return near.get(k); };
const roomOf = (x, z) => { for (const [n, r] of Object.entries(ROOMS)) if (Math.abs(x - r.x) <= r.r + .1 && Math.abs(z - r.z) <= r.r + .1) return n; return null; };
const inBox = (list, x, y, z) => list.some(b => { let ox = x, oz = z; const t = b.t; if (t) { const X = x - t.x, Q = z - t.z; ox = t.x + X * t.c - Q * t.n; oz = t.z + X * t.n + Q * t.c; } return ox > b.x0 && ox < b.x1 && y > b.y0 && y < b.y1 && oz > b.z0 && oz < b.z1; });
const sample = (V, x, y, z, n, out) => { // освещённость точки со стороны n по прошлому проходу
  const u = Math.max(0, Math.min(nx - 1.001, (x - x0) / cell - .5)), v = Math.max(0, Math.min(ny - 1.001, y / cell - .5)), w = Math.max(0, Math.min(nz - 1.001, (z - z0) / cell - .5)), i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, c = w - k; let S = 0; out[0] = out[1] = out[2] = 0;
  for (let q = 0; q < 8; q++) { const I = i + (q & 1), J = j + (q >> 1 & 1), L = k + (q >> 2), p = ((L * ny + J) * nx + I) * 13, m = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c) * V[p + 12]; S += m; for (let h = 0; h < 3; h++) out[h] += m * Math.max(0, V[p + h * 4] + 2 * (V[p + h * 4 + 1] * n[0] + V[p + h * 4 + 2] * n[1] + V[p + h * 4 + 3] * n[2])); }
  if (S > 1e-4) { out[0] /= S; out[1] /= S; out[2] /= S; } return out;
};
const flame = [FLAME.x, FLAME.y, FLAME.z], fire = lin(FLAME.color), moon = lin(MOON.color), E = [0, 0, 0];
function slab(V, from, to, pass, rays) {
  const out = new Float32Array((to - from) * ny * nx * 13); let seed = 7 + from * 131 + pass * 977; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let k = from; k < to; k++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + .5) * cell, z = z0 + (k + .5) * cell; if (Math.abs(x) < 23 && Math.abs(z) < 23 || DARK && (i < NIGHT.i0 - 12 || i > NIGHT.i0 + NIGHT.nx + 12 || k > NIGHT.k0 + NIGHT.nz + 12) || TOK && (i < TOKA.i0 - 6 || k < TOKA.k0 - 6 || k > TOKA.k0 + TOKA.nz + 6)) continue; const list = around(x, z), room = roomOf(x, z), own = lights.filter(l => room ? l.room === room : Math.hypot(l.x - x, l.z - z) < 34);
    if (!room && !K.walls.some(w => w.roof && x > w.x0 - 3 && x < w.x1 + 3 && z > w.z0 - 3 && z < w.z1 + 3) && Math.min(...Object.values(ROOMS).map(r => Math.max(Math.abs(x - r.x), Math.abs(z - r.z)) - r.r)) > 1) continue;
    for (let j = 0; j < ny; j++) {
      const y = (j + .5) * cell, p = (((k - from) * ny + j) * nx + i) * 13; if (inBox(list, x, y, z)) continue; out[p + 12] = 1; const add = (r, g, b, dx, dy, dz) => { const c = [r, g, b]; for (let h = 0; h < 3; h++) { const q = p + h * 4; out[q] += c[h]; out[q + 1] += c[h] * dx; out[q + 2] += c[h] * dy; out[q + 3] += c[h] * dz; } };
      for (const l of own) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d = Math.hypot(dx, dy, dz) || .01; if (!trace(list, x, y, z, dx / d, dy / d, dz / d, Math.max(0, d - 1.3), true)) { const f = 1 / (d * d + 2.4); add(l.c[0] * f, l.c[1] * f, l.c[2] * f, dx / d, dy / d, dz / d); } }
      const turn = rnd(), tip = rnd();
      for (let q = 0; q < rays; q++) {
        const u = 1 - 2 * ((q + tip) / rays), s = Math.sqrt(1 - u * u), a = (q * .618034 + turn) * 6.283185, dx = s * Math.cos(a), dz = s * Math.sin(a); if (!trace(list, x, y, z, dx, u, dz, 60, false)) { if (room) { const g = VOLUME.dark[room]; add(g[0] / rays * HOLE, g[1] / rays * HOLE, g[2] / rays * HOLE, dx, u, dz); } continue; }
        const b = hit.b, n = hit.n, d = hit.d - .02, X = x + dx * d, Y = y + u * d, Q = z + dz * d, back = [n[0], n[1], n[2]]; if (pass) sample(V, X + n[0] * .5, Y + n[1] * .5, Q + n[2] * .5, back, E); else E[0] = E[1] = E[2] = 0;
        const zone = roomOf(X, Q); if (zone === 'luna' && HOLE) { const m = MOON.way, c = n[0] * m[0] + n[1] * m[1] + n[2] * m[2]; if (c > 0 && !trace(list, X + n[0] * .03, Y + n[1] * .03, Q + n[2] * .03, ...m, 60, true)) for (let h = 0; h < 3; h++) E[h] += moon[h] * MOON.power * c; }
        else if (zone === 'svecha') { const v = flame.map((f, h) => f - [X, Y, Q][h]), l = Math.hypot(...v), c = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) / l; if (c > 0 && !trace(list, X + n[0] * .03, Y + n[1] * .03, Q + n[2] * .03, v[0] / l, v[1] / l, v[2] / l, l - 1.2, true)) for (let h = 0; h < 3; h++) E[h] += fire[h] * POWER * c / (l * l + FLAME.soft); }
        add(b.c[0] * E[0] / rays, b.c[1] * E[1] / rays, b.c[2] * E[2] / rays, dx, u, dz);
      }
    }
  }
  return out;
}
if (!isMainThread) { parentPort.on('message', ({ V, from, to, pass, rays }) => { const r = slab(V && new Float32Array(V), from, to, pass, rays); parentPort.postMessage({ from, r }, [r.buffer]); }); }
else {
  const t0 = Date.now(), n = os.cpus().length, crew = Array.from({ length: n }, () => new Worker(here)), size = nx * ny * nz * 13, passes = +(process.env.PASSES ?? 3), rays = +(process.env.RAYS ?? 48); let V = null;
  for (let pass = 0; pass < passes; pass++) { const all = new Float32Array(new SharedArrayBuffer(size * 4)); let next = 0; await Promise.all(crew.map(w => new Promise(done => { const give = () => { if (next >= nz) { w.off('message', got); done(); return; } const from = next, to = Math.min(nz, next += 4); w.postMessage({ V: V?.buffer, from, to, pass, rays: pass === passes - 1 ? rays * 2 : rays }); }, got = ({ from, r }) => { all.set(r, from * ny * nx * 13); give(); }; w.on('message', got); give(); }))); V = all; console.log(`проход ${pass + 1}: ${((Date.now() - t0) / 1000).toFixed(0)} с`); }
  // Чуть сгладить крупу и заполнить кубики внутри вещей соседями: иначе у подножия темно
  for (let r = 0; r < 4; r++) { const W = V.slice(); for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = ((k * ny + j) * nx + i) * 13, full = V[p + 12] > 0; if (full && r) continue; const s = new Float64Array(12); let m = 0; if (full) { m = 2; for (let h = 0; h < 12; h++) s[h] = V[p + h] * 2; } for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const I = i + a, J = j + b, L = k + c; if (I < 0 || J < 0 || L < 0 || I >= nx || J >= ny || L >= nz) continue; const q = ((L * ny + J) * nx + I) * 13, w = V[q + 12]; if (!w) continue; m += w; for (let h = 0; h < 12; h++) s[h] += V[q + h] * w; } if (m) { for (let h = 0; h < 12; h++) W[p + h] = s[h] / m; if (!full) W[p + 12] = .5; } } V = W; }
  if (DARK) { const { i0, k0, nx: a, nz: c } = NIGHT, out = new Uint8Array(32 + a * ny * 3 * c * 4); out.set(new TextEncoder().encode(K.key.padEnd(32))); let top = 0;
    for (let k = 0; k < c; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < a; i++) for (let h = 0; h < 3; h++) { const p = (((k + k0) * ny + j) * nx + i + i0) * 13 + h * 4, q = 32 + ((k * ny * 3 + h * ny + j) * a + i) * 4, L = V[p]; top = Math.max(top, L); out[q + 3] = Math.min(255, Math.sqrt(L / NIGHT.top) * 255); for (let g = 0; g < 3; g++) out[q + g] = L > 1e-6 ? Math.max(0, Math.min(255, (V[p + 1 + g] / L * .5 + .5) * 255)) : 128; }
    fs.writeFileSync(path.join(pub, 'komnaty-temno.bin'), out); console.log('без свечи: самое яркое', top.toFixed(2), 'предел', NIGHT.top, (out.length / 1e6).toFixed(1), 'МБ'); for (const w of crew) w.terminate(); process.exit(0); }
  if (TOK) { const { i0, k0, nx: a, nz: c } = TOKA, file = path.join(pub, 'komnaty-tok.bin'), size = 32 + a * ny * 5 * c * 4, warm = TOK !== 'dark', out = warm ? new Uint8Array(fs.readFileSync(file)) : new Uint8Array(size), cap = TOK === 'warm' ? TOKA.hot : TOKA.top; out.set(new TextEncoder().encode(K.key.padEnd(32))); let top = 0; const sum = [0, 0, 0];
    for (let k = 0; k < c; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < a; i++) for (let h = 0; h < (warm ? 1 : 3); h++) { const o = (((k + k0) * ny + j) * nx + i + i0) * 13, p = o + h * 4, q = 32 + ((k * ny * 5 + (TOK === 'warm' ? 3 : warm ? 4 : h) * ny + j) * a + i) * 4, L = V[p]; top = Math.max(top, L); if (warm) for (let g = 0; g < 3; g++) sum[g] += V[o + g * 4]; out[q + 3] = Math.min(255, Math.sqrt(L / cap) * 255); for (let g = 0; g < 3; g++) out[q + g] = L > 1e-6 ? Math.max(0, Math.min(255, (V[p + 1 + g] / L * .5 + .5) * 255)) : 128; }
    fs.writeFileSync(file, out); console.log(TOK, 'самое яркое', top.toFixed(2), 'предел', cap, warm ? `цвет ${sum.map(v => (v / sum[0]).toFixed(3))}` : '', (size / 1e6).toFixed(1), 'МБ'); for (const w of crew) w.terminate(); process.exit(0); }
  // Три слоя подряд, по одному на цвет: корень из силы и направление от -1 до 1
  const head = new TextEncoder().encode(K.key.padEnd(32)), bytes = new Uint8Array(32 + nx * ny * 3 * nz * 4); bytes.set(head); let top = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (let h = 0; h < 3; h++) { const p = ((k * ny + j) * nx + i) * 13 + h * 4, q = 32 + ((k * ny * 3 + h * ny + j) * nx + i) * 4, L = V[p]; top = Math.max(top, L); bytes[q + 3] = Math.min(255, Math.sqrt(L / VOLUME.top) * 255); for (let c = 0; c < 3; c++) bytes[q + c] = L > 1e-6 ? Math.max(0, Math.min(255, (V[p + 1 + c] / L * .5 + .5) * 255)) : 128; }
  fs.writeFileSync(path.join(pub, 'komnaty-svet.bin'), bytes); console.log('самое яркое', top.toFixed(2), 'предел', VOLUME.top, (bytes.length / 1e6).toFixed(1), 'МБ', ((Date.now() - t0) / 1000).toFixed(0), 'с'); for (const w of crew) w.terminate();
}

// Свет «Погреба» считается заранее: миллионы лучей солнца идут через окно и кружево, ломаются в банках с сиропом, красятся и падают на полку. Пишет public/pogreb-svet.bin.
// node Games/vdvoem/tools/pogreb-svet.mjs [сколько миллионов лучей солнца]. Гонять после любой перестановки в pogreb.js, только в контейнере. PIC=файл.ppm: карта полки для глаз.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { make, SUN, POLE, OKNO, JUICE, ROOF, SCREEN, LACE, lace, crack, lumps, frost } from '../public/pogreb.js'; import { meet, FACE } from '../public/pogreb-yagody.js';
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = process.env.OUT_BIN ?? path.join(here, '../public/pogreb-svet.bin');
const PX = 16, FLOOR = { w: (POLE.x1 - POLE.x0) * PX, h: (POLE.z1 - POLE.z0) * PX }; // точек карты полки на клетку
const D = { x0: -17, x1: 16, y0: 0, y1: 17, z0: -46, z1: 46, step: .5 }, A = { ...D, y1: 20, step: 1 }; for (const v of [D, A]) { v.nx = Math.round((v.x1 - v.x0) / v.step); v.ny = Math.round((v.y1 - v.y0) / v.step); v.nz = Math.round((v.z1 - v.z0) / v.step); } // D: прямой свет в воздухе, A: отражённый
const SKY_UP = [.30, .52, 1], SNOW = [.62, .76, 1], SUNRGB = [1, .78, .52], SKY = +(process.env.SKY ?? .85); // небо и снег за окном, цвет солнца; SKY: сила неба против солнца

function work({ sun, sky, seed, me, cores }) {
  let s = seed >>> 0; const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const place = make(0, 0), floor = new Float32Array(FLOOR.w * FLOOR.h * 3), direct = new Float32Array(D.nx * D.ny * D.nz * 3), amb = new Float32Array(A.nx * A.ny * A.nz * 6), rgb = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2);
  // n: преломление. Настоящее 1.36, но тогда пятно расходится веером и бледнеет; с 1.2 оно собрано и сочное
  // 0 банка, 2 шар, 3 цилиндр, 4 брусок
  const prims = place.models.flatMap(m => m.type === 'jar' ? [{ kind: 0, ...m, q: JUICE[m.juice], n: m.juice === 'honey' ? 1.27 : m.shot ? 1.26 : 1.2 }] : lumps(m).map(l => l.s === 'ball' ? { ...l, kind: 2, col: rgb(l.color) } : l.s === 'cyl' ? { ...l, kind: 3, col: rgb(l.color) } : { ...l, kind: 4, col: rgb(l.color), r: Math.hypot(l.w, l.d) / 2, c: Math.cos(l.a), n: Math.sin(l.a) }));
  const slabs = [{ ...ROOF, ax: 1, open: (x, y, z) => crack(x, z), col: rgb('#8a6a48') }, { ...SCREEN, ax: 0, open: (x, y, z) => SCREEN.holes.some(h => Math.hypot(y - h[0], z - h[1]) < h[2]), col: rgb('#8a6a48') }];
  const G = 2, gx0 = -20, gz0 = -50, gw = 20, gh = 50, grid = Array.from({ length: gw * gh }, () => []); prims.forEach((p, i) => { p.id = i; for (let gz = 0; gz < gh; gz++) for (let gx = 0; gx < gw; gx++) { const cx = Math.min(gx0 + gx * G + G, Math.max(gx0 + gx * G, p.x)), cz = Math.min(gz0 + gz * G + G, Math.max(gz0 + gz * G, p.z)); if (Math.hypot(cx - p.x, cz - p.z) <= p.r + .01) grid[gz * gw + gx].push(p); } });
  let px = 0, py = 0, pz = 0, dx = 0, dy = 0, dz = 0, er = 0, eg = 0, eb = 0, hit = null, hitT = 0, how = 0, NX = 0, NY = 0, NZ = 0;
  // Ближайшая встреча: how 1 полка, 2 стена или окно, 3 бок банки, 4 крышка, 5 вещь, 6 доска, 7 кружево. NX, NY, NZ: куда смотрит поверхность
  function cast() {
    hit = null; hitT = 1e9; how = 0; if (dy < 0) { hitT = -py / dy; how = 1; } const wall = (t, x, z) => { if (t > 1e-4 && t < hitT) { hitT = t; how = 2; NX = x; NY = 0; NZ = z; } };
    if (dx < 0) wall((OKNO.wall - px) / dx, 1, 0); else if (dx > 0) wall((OKNO.x - px) / dx, -1, 0); if (dz < 0) wall((OKNO.back - pz) / dz, 0, 1); else if (dz > 0) wall((OKNO.z - pz) / dz, 0, -1); if (dy > 0) wall((OKNO.top - py) / dy, 0, 0);
    { const t = (LACE.x - px) / (dx || 1e-9); if (t > 1e-3 && t < hitT) { const y = py + dy * t, z = pz + dz * t; if (y > LACE.y0 - .1 && y < LACE.y1 && z > LACE.z0 && z < LACE.z1 && lace(z, y)) { hitT = t; how = 7; NX = -Math.sign(dx); NY = NZ = 0; } } }
    for (const p of slabs) { let a = 1e-4, b = hitT, ax = 0; for (let k = 0; k < 3; k++) { const o = k ? k > 1 ? pz : py : px, d = k ? k > 1 ? dz : dy : dx, lo = k ? k > 1 ? p.z0 : p.y0 : p.x0, hi = k ? k > 1 ? p.z1 : p.y1 : p.x1; if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) a = 1e9; continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) { const w = u; u = v; v = w; } if (u > a) { a = u; ax = k; } if (v < b) b = v; } if (a < b && a > 1e-4) { if (ax === p.ax) { const m = (a + b) / 2; if (p.open(px + dx * m, py + dy * m, pz + dz * m)) continue; } hitT = a; hit = p; how = 6; NX = ax === 0 ? -Math.sign(dx) : 0; NY = ax === 1 ? -Math.sign(dy) : 0; NZ = ax === 2 ? -Math.sign(dz) : 0; } }
    let gx = Math.floor((px - gx0) / G), gz = Math.floor((pz - gz0) / G); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, tx = Math.abs(G / (dx || 1e-9)), tz = Math.abs(G / (dz || 1e-9)); let nx = ((gx + (dx > 0 ? 1 : 0)) * G + gx0 - px) / (dx || 1e-9), nz = ((gz + (dz > 0 ? 1 : 0)) * G + gz0 - pz) / (dz || 1e-9), t0 = 0;
    for (let k = 0; k < 90 && t0 < hitT; k++) {
      if (gx >= 0 && gz >= 0 && gx < gw && gz < gh) for (const p of grid[gz * gw + gx]) {
        const ox = px - p.x, oz = pz - p.z, a = dx * dx + dz * dz, b = ox * dx + oz * dz;
        if (p.kind === 0) {
          const c = ox * ox + oz * oz - p.r * p.r, q = b * b - a * c; if (q > 0 && c > 0 && b < 0) { const t = (-b - Math.sqrt(q)) / a, y = py + dy * t - p.y; if (t > 1e-4 && t < hitT && y > 0 && y < p.arm + .6) { hitT = t; hit = p; how = 3; } }
          if (dy < 0) { const t = (p.y + p.h - py) / dy; if (t > 1e-4 && t < hitT && Math.hypot(ox + dx * t, oz + dz * t) < p.lid) { hitT = t; hit = p; how = 4; NX = NZ = 0; NY = 1; } }
          const c2 = ox * ox + oz * oz - p.lid * p.lid, q2 = b * b - a * c2; if (q2 > 0 && c2 > 0 && b < 0) { const t = (-b - Math.sqrt(q2)) / a, y = py + dy * t - p.y; if (t > 1e-4 && t < hitT && y > p.neck && y < p.h) { hitT = t; hit = p; how = 4; NX = (ox + dx * t) / p.lid; NZ = (oz + dz * t) / p.lid; NY = 0; } }
        } else if (p.kind === 2) { const k2 = p.r / p.ry, oy = (py - p.y) * k2, ddy = dy * k2, A2 = a + ddy * ddy, B2 = b + oy * ddy, c = ox * ox + oy * oy + oz * oz - p.r * p.r, q = B2 * B2 - A2 * c; if (q > 0 && c > 0) { const t = (-B2 - Math.sqrt(q)) / A2; if (t > 1e-4 && t < hitT) { hitT = t; hit = p; how = 5; NX = (ox + dx * t) / p.r; NY = (py + dy * t - p.y) / p.ry; NZ = (oz + dz * t) / p.r; const l = Math.hypot(NX, NY, NZ); NX /= l; NY /= l; NZ /= l; } } }
        else if (p.kind === 3) { const c = ox * ox + oz * oz - p.r * p.r, q = b * b - a * c; if (q > 0 && c > 0 && b < 0) { const t = (-b - Math.sqrt(q)) / a, y = py + dy * t; if (t > 1e-4 && t < hitT && y > p.y0 && y < p.y1) { hitT = t; hit = p; how = 5; NX = (ox + dx * t) / p.r; NZ = (oz + dz * t) / p.r; NY = 0; } } if (dy < 0) { const t = (p.y1 - py) / dy; if (t > 1e-4 && t < hitT && Math.hypot(ox + dx * t, oz + dz * t) < p.r) { hitT = t; hit = p; how = 5; NX = NZ = 0; NY = 1; } } }
        else { const u = ox * p.c + oz * p.n, w = -ox * p.n + oz * p.c, du = dx * p.c + dz * p.n, dw = -dx * p.n + dz * p.c; let lo = 1e-4, hi = hitT, ax = 0; for (let k = 0; k < 3; k++) { const o = k === 0 ? u : k === 1 ? py : w, d = k === 0 ? du : k === 1 ? dy : dw, l0 = k === 0 ? -p.w / 2 : k === 1 ? p.y0 : -p.d / 2, l1 = k === 0 ? p.w / 2 : k === 1 ? p.y1 : p.d / 2; if (Math.abs(d) < 1e-9) { if (o < l0 || o > l1) lo = 1e9; continue; } let e = (l0 - o) / d, f = (l1 - o) / d; if (e > f) { const g = e; e = f; f = g; } if (e > lo) { lo = e; ax = k; } if (f < hi) hi = f; } if (lo < hi && lo > 1e-4) { hitT = lo; hit = p; how = 5; const m = ax === 0 ? -Math.sign(du) : ax === 2 ? -Math.sign(dw) : 0; NY = ax === 1 ? -Math.sign(dy) : 0; NX = ax === 0 ? m * p.c : ax === 2 ? -m * p.n : 0; NZ = ax === 0 ? m * p.n : ax === 2 ? m * p.c : 0; } }
      }
      if (nx < nz) { t0 = nx; nx += tx; gx += sx; } else { t0 = nz; nz += tz; gz += sz; }
    }
  }
  const refr = (nx, ny, nz, k) => { const c = -(dx * nx + dy * ny + dz * nz), w = 1 - k * k * (1 - c * c); if (w < 0) { dx += 2 * c * nx; dy += 2 * c * ny; dz += 2 * c * nz; return false; } const m = k * c - Math.sqrt(w); dx = k * dx + m * nx; dy = k * dy + m * ny; dz = k * dz + m * nz; return true; };
  const scatter = (nx, ny, nz) => { let x, y, z, l; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 1e-4); l = Math.sqrt(l); x = x / l + nx; y = y / l + ny; z = z / l + nz; l = Math.hypot(x, y, z) || 1; dx = x / l; dy = y / l; dz = z / l; };
  // Внутри банки, от входа до выхода. Отдаёт false, если луч погас. soft: луч наткнулся на ягоду и рассеялся
  let soft = false, CX = 0, CZ = 0;
  const cut = (p, x, z, way) => { CX = x; CZ = z; if (!p.facets) return; const s = 6.283185 / p.facets, a = (Math.floor(Math.atan2(z, x) / s) + .5) * s, u = Math.cos(a), w = Math.sin(a); if ((u * dx + w * dz) * way > .02) { CX = u; CZ = w; } }; // у стопки стенка плоская гранями: пятно за ней распадается на лепестки
  function jar(p) {
    const { q, n } = p, base = p.y + .22, level = p.juice === 'empty' ? base : p.y + p.level, over = p.y + p.neck; let wet = py < level && py > base; if (py <= base) return false; if (wet) { cut(p, (px - p.x) / p.r, (pz - p.z) / p.r, -1); refr(CX, 0, CZ, 1 / n); } er *= .95; eg *= .95; eb *= .95;
    for (let k = 0; k < 9; k++) {
      const ox = px - p.x, oz = pz - p.z, a = dx * dx + dz * dz, b = ox * dx + oz * dz, c = Math.min(-1e-6, ox * ox + oz * oz - p.r * p.r), side = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / Math.max(a, 1e-9); let t = side, what = 0;
      if (dy > 0) { const u = ((wet ? level : over) - py) / dy; if (u < t) { t = u; what = 1; } } else if (dy < 0) { const u = ((wet ? base : level) - py) / dy; if (u < t) { t = u; what = 2; } }
      if (wet) {
        let len = t, berry = false; if (q.fruit) { const g = meet(q.fruit, px, py, -pz, dx, dy, -dz, t, p.y + .2 + p.top, p.wave * 1.7); if (g >= 0) { len = g; berry = true; } }
        er *= Math.exp(-q.sig[0] * len); eg *= Math.exp(-q.sig[1] * len); eb *= Math.exp(-q.sig[2] * len); px += dx * len; py += dy * len; pz += dz * len; if (er + eg + eb < .004) return false;
        if (berry) { if (rnd() > .55) return false; const nx = FACE[0], ny = FACE[1], nz = -FACE[2]; er *= Math.min(1, q.flesh[0] * 1.9); eg *= Math.min(1, q.flesh[1] * 1.9); eb *= Math.min(1, q.flesh[2] * 1.9); scatter(nx, ny, nz); px += nx * .07; py += ny * .07; pz += nz * .07; soft = true; continue; }
      } else { px += dx * t; py += dy * t; pz += dz * t; }
      if (what === 0) { const nx = -(px - p.x) / p.r, nz = -(pz - p.z) / p.r; if (!wet) { px -= nx * .01; pz -= nz * .01; return true; } cut(p, -nx, -nz, 1); if (refr(-CX, 0, -CZ, n)) { px -= nx * .01; pz -= nz * .01; return true; } px += nx * .002; pz += nz * .002; }
      else if (what === 1) { if (!wet) return false; if (refr(0, -1, 0, n)) { wet = false; py += .003; } else py -= .003; }
      else { if (wet) return false; refr(0, 1, 0, 1 / n); wet = true; py -= .003; }
    }
    return false;
  }
  const fw = FLOOR.w, fh = FLOOR.h, Dn = D.nx * D.ny, An = A.nx * A.ny, LACED = [.72, .68, .60];
  // Весь путь одного луча. first: ещё ни разу не рассеялся, он пишется в карту полки и в объём прямого света; дальше только в отражённый
  function run(first, tint) {
    for (let bounce = 0; bounce < 7; bounce++) {
      cast(); const t = Math.min(hitT, 120);
      if (first) { const st = .3; for (let g = rnd() * st; g < t; g += st) { const x = (px + dx * g - D.x0) / D.step, y = (py + dy * g) / D.step, z = (pz + dz * g - D.z0) / D.step; if (x < 0 || z < 0 || y < 0 || x >= D.nx || y >= D.ny || z >= D.nz) continue; const o = ((z | 0) * Dn + (y | 0) * D.nx + (x | 0)) * 3; direct[o] += er * st; direct[o + 1] += eg * st; direct[o + 2] += eb * st; } }
      else { const st = .8; for (let g = rnd() * st; g < t; g += st) { const x = px + dx * g - A.x0, y = py + dy * g, z = pz + dz * g - A.z0; if (x < 0 || z < 0 || y < 0 || x >= A.nx || y >= A.ny || z >= A.nz) continue; const o = ((z | 0) * An + (y | 0) * A.nx + (x | 0)) * 6, r = er * tint[0] * st, h = eg * tint[1] * st, b = eb * tint[2] * st, l = r * .3 + h * .5 + b * .2; amb[o] += r; amb[o + 1] += h; amb[o + 2] += b; amb[o + 3] -= l * dx; amb[o + 4] -= l * dy; amb[o + 5] -= l * dz; } }
      px += dx * hitT; py += dy * hitT; pz += dz * hitT; if (!how) return;
      if (how === 3) { soft = false; if (!jar(hit)) return; if (soft && first) first = false; continue; }
      if (hit?.mirror && how === 5) { const c = 2 * (dx * NX + dy * NY + dz * NZ); dx -= c * NX; dy -= c * NY; dz -= c * NZ; er *= hit.col[0] * 1.1 + .03; eg *= hit.col[1] * 1.1 + .03; eb *= hit.col[2] * 1.1 + .03; px += NX * .02; py += NY * .02; pz += NZ * .02; continue; } // ёлочный шар: зеркало, свет от него цветной
      let r, g, b;
      if (how === 1) { const x = (px - POLE.x0) * PX, z = (pz - POLE.z0) * PX; if (x < 0 || z < 0 || x >= fw || z >= fh) return; if (first) { const o = ((z | 0) * fw + (x | 0)) * 3; floor[o] += er; floor[o + 1] += eg; floor[o + 2] += eb; } r = .60; g = .53; b = .43; NX = NZ = 0; NY = 1; }
      else if (how === 2) { if (px > OKNO.x - .1 || pz > OKNO.z - .1 || py > OKNO.top - .1) return; r = .46; g = .43; b = .38; }
      else if (how === 4) { r = .66; g = .6; b = .46; } else if (how === 7) { [r, g, b] = LACED; if (rnd() < .42) { NX = -NX; } } else [r, g, b] = hit.col; // сквозь нитку кружева немного света проходит
      er *= r; eg *= g; eb *= b; if (Math.max(er * tint[0], eg * tint[1], eb * tint[2]) < .01) return; if (bounce > 1) { if (rnd() > .7) return; er /= .7; eg /= .7; eb /= .7; } px += NX * .02; py += NY * .02; pz += NZ * .02; scatter(NX, NY, NZ); first = false;
    }
  }
  const frame = (a, y) => { const u = ((a % 17) + 17) % 17; return y < OKNO.sill || y > OKNO.top || u < 1.1 || Math.abs(y - 21) < .55 ? 0 : 1 - .72 * frost(a, y); };
  const up = 26, X0 = POLE.x0 - 2, X1 = OKNO.x, Z0 = OKNO.back, Z1 = OKNO.z, kx = SUN[0] / SUN[1], kz = SUN[2] / SUN[1], W = X1 - X0 + up * kx, L = Z1 - Z0 + up * kz; let lit = 0;
  for (let i = 0; i < sun; i++) { // точка на полке, куда луч упал бы, не будь ничего на пути; от неё назад к окну
    const j = i * cores + me, bx = X0 + (j * .7548776662466927 + .5) % 1 * W - up * kx, bz = Z0 + (j * .5698402909980532 + .5) % 1 * L - up * kz; dx = -SUN[0] + (rnd() + rnd() - 1) * .015; dy = -SUN[1] + (rnd() + rnd() - 1) * .015; dz = -SUN[2] + (rnd() + rnd() - 1) * .015; { const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; }
    const t = Math.min((OKNO.x - bx) / SUN[0], (OKNO.z - bz) / SUN[2]); if (t <= 0) continue; px = bx + SUN[0] * t; py = SUN[1] * t; pz = bz + SUN[2] * t; const m = px > OKNO.x - .01 ? frame(pz, py) : frame(px, py); if (!m) continue; px -= SUN[0] * .01; pz -= SUN[2] * .01; er = eg = eb = m; lit++; run(true, SUNRGB);
  }
  const H = OKNO.top - OKNO.sill, S1 = (OKNO.z - OKNO.back) * H, S2 = (OKNO.x - OKNO.wall) * H, white = [1, 1, 1], skyE = SKY * (S1 + S2) / sky * (sun / (W * L)); // небо и снег: рассеянный свет от всего окна
  for (let i = 0; i < sky; i++) { const side = rnd() * (S1 + S2) < S1, y = OKNO.sill + rnd() * H, u = rnd(); px = side ? OKNO.x - .01 : OKNO.wall + u * (OKNO.x - OKNO.wall); pz = side ? OKNO.back + u * (OKNO.z - OKNO.back) : OKNO.z - .01; py = y; { const u = (((side ? pz : px) % 17) + 17) % 17; if (u < 1.1 || Math.abs(py - 21) < .55) continue; } scatter(side ? -1 : 0, 0, side ? 0 : -1); const c = dy < 0 ? SKY_UP : SNOW, k = dy < 0 ? 1 : .55; er = c[0] * k * skyE; eg = c[1] * k * skyE; eb = c[2] * k * skyE; run(false, white); }
  return { floor, direct, amb, lit, per: sun / (W * L) };
}
if (!isMainThread) { const r = work(workerData); parentPort.postMessage(r, [r.floor.buffer, r.direct.buffer, r.amb.buffer]); }
else {
  const t0 = Date.now(), cores = +(process.env.CORES ?? os.cpus().length), sun = Math.round((+process.argv[2] || 40) * 1e6 / cores), sky = Math.round(sun * .25), all = await Promise.all(Array.from({ length: cores }, (_, i) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { sun, sky, seed: 1234567 * (i + 1), me: i, cores } }); w.on('message', ok); w.on('error', no); })));
  const sum = k => { const a = all[0][k]; for (const r of all.slice(1)) for (let i = 0; i < a.length; i++) a[i] += r[k][i]; return a; }, floor = sum('floor'), direct = sum('direct'), amb = sum('amb');
  // Крупинки сглаживаем: берём соседей, похожих по яркости, край пятна остаётся краем
  const smooth = (a, w, h, d, n, passes, tight) => { let src = a; for (let pass = 0; pass < passes; pass++) { const out = new Float32Array(src.length), base = src.reduce((x, y) => x + y, 0) / src.length; for (let z = 0; z < d; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = ((z * h + y) * w + x) * n; let W = 0; const S = [0, 0, 0], me = src[o] + src[o + 1] + src[o + 2]; for (let k = d > 1 ? -1 : 0; k <= (d > 1 ? 1 : 0); k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j, Z = z + k; if (X < 0 || Y < 0 || Z < 0 || X >= w || Y >= h || Z >= d) continue; const q = ((Z * h + Y) * w + X) * n, it = src[q] + src[q + 1] + src[q + 2], e = Math.abs(it - me) / (Math.sqrt((me + it) * .5 + base * .2) * tight + 1e-9), v = Math.exp(-e * e) * (i ? .7 : 1) * (j ? .7 : 1) * (k ? .7 : 1); W += v; S[0] += src[q] * v; S[1] += src[q + 1] * v; S[2] += src[q + 2] * v; } for (let c = 0; c < 3; c++) out[o + c] = S[c] / W; } src = out; } return src; };
  const floor1 = smooth(floor, FLOOR.w, FLOOR.h, 1, 3, 3, 5), direct1 = smooth(direct, D.nx, D.ny, D.nz, 3, 1, 9);
  const per = all.reduce((n, r) => n + r.per, 0), one = per / PX / PX, vox = per * D.step ** 3 / SUN[1], voa = per * A.step ** 3 / SUN[1]; // сколько лучей приходится на точку без преград: это единица
  // Цветной свет сочнее белого: на полке немного, в воздухе сильно, иначе белая дымка съедает лучи от банок
  const juicy = (a, white, colour) => { for (let i = 0; i < a.length; i += 3) { const m = Math.max(a[i], a[i + 1], a[i + 2]), l = Math.min(a[i], a[i + 1], a[i + 2]); if (m > 0) { const k = white + (colour - white) * ((m - l) / m) ** 1.4; a[i] *= k; a[i + 1] *= k; a[i + 2] *= k; } } }; juicy(floor1, .92, 2.5); juicy(direct1, .62, 2.6);
  const half = v => { v = Math.min(60000, Math.max(0, v)); if (v < 6e-8) return 0; let e = Math.floor(Math.log2(v)); if (e < -14) return Math.round(v / 2 ** -24); let m = Math.round((v / 2 ** e - 1) * 1024); if (m === 1024) { m = 0; e++; } return (e + 15) << 10 | m; };
  // Полка: корень из света, 0…255 это 0…6. Воздух: половинные дробные
  const F = new Uint8Array(FLOOR.w * FLOOR.h * 4), Dv = new Uint16Array(direct.length / 3 * 4), Av = new Uint16Array(amb.length / 6 * 4), Bv = new Uint8Array(amb.length / 6 * 4), one1 = half(1);
  for (let i = 0; i < FLOOR.w * FLOOR.h; i++) { for (let k = 0; k < 3; k++) F[i * 4 + k] = Math.min(255, Math.round(Math.sqrt(floor1[i * 3 + k] / one / 6) * 255)); F[i * 4 + 3] = 255; }
  for (let i = 0; i < Dv.length / 4; i++) { for (let k = 0; k < 3; k++) Dv[i * 4 + k] = half(direct1[i * 3 + k] / vox); Dv[i * 4 + 3] = one1; }
  for (let i = 0; i < Av.length / 4; i++) { const o = i * 6, l = amb[o] * .3 + amb[o + 1] * .5 + amb[o + 2] * .2; for (let k = 0; k < 3; k++) { Av[i * 4 + k] = half(amb[o + k] / voa); Bv[i * 4 + k] = Math.round(127.5 + 127.5 * Math.min(1, Math.max(-1, l ? amb[o + 3 + k] / l : 0))); } Av[i * 4 + 3] = one1; Bv[i * 4 + 3] = 255; }
  const head = Buffer.from(JSON.stringify({ floor: [FLOOR.w, FLOOR.h], D, A }).padEnd(1020)), size = Buffer.alloc(4); size.writeUInt32LE(1020); fs.writeFileSync(OUT, Buffer.concat([size, head, ...[Dv, Av, F, Bv].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength))])); console.log('готово', ((Date.now() - t0) / 1000).toFixed(1), 'с,', (fs.statSync(OUT).size / 1e6).toFixed(1), 'МБ, лучей дошло', all.reduce((n, r) => n + r.lit, 0));
  if (process.env.PIC) { const w = FLOOR.w, h = FLOOR.h, out = Buffer.alloc(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) out[((h - 1 - y) * w + x) * 3 + k] = Math.min(255, 255 * (Math.min(1.6, floor1[(y * w + x) * 3 + k] / one) / 1.6) ** (1 / 2.2)); fs.writeFileSync(process.env.PIC, Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), out])); }
}

// Гнутая макушка ёлки на экране: ветки, ствол, звезда, шары, верёвка с петлёй у окна, иголки и ветер полёта. Где что, решает elka.js, здесь только рисуем.
// Макушка это те же ящики, что и у всей мебели: пока ёлка прямая, разницы не видно. Согнулась: считаем углы ящиков заново, это полторы сотни точек, видеокарта и не заметит.
import * as T from './lib/three.js';
const { sin, cos, min, max, abs, hypot, PI, random } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (dt, k) => 1 - Math.exp(-dt * k);
const FACES = [[0, 2, 6, 4], [1, 5, 7, 3], [2, 3, 7, 6], [0, 4, 5, 1], [4, 6, 7, 5], [0, 1, 3, 2]]; // углы ящика: бит 1 это x, 2 это y, 4 это z игры. Обход такой, чтобы грань смотрела наружу
const ROPE = ['#cdae78', '#b08f5a'], NEEDLE = ['#2f7d46', '#3f9457', '#25653a'], PUFF = ['#f4f1ea', '#d8d4ca', '#b9c4bd'];

export function makeView(group, m, { scene }) {
  const { tree, parts, E } = m, root = E.root, still = () => !!globalThis.Pult?.settings?.calm;
  /* ---------- ящики макушки ---------- */
  const SEG = 9, boxes = [], tint = new T.Color(); // ящик: { n узел, c: восемь углов от узла, ball: висит на нитке }
  for (const { s, n } of parts) {
    const x0 = s.x0 - tree.x, x1 = s.x1 - tree.x, z0 = s.z0 - tree.z, z1 = s.z1 - tree.z;
    if (n === 'trunk') { const h = (s.y1 - s.y0) / SEG; for (let i = 0; i < SEG; i++) boxes.push({ n, color: s.color, trunk: true, end: i === 0, c: [0, 1, 2, 3, 4, 5, 6, 7].map(b => [b & 1 ? x1 : x0, s.y0 - root + (i + (b & 2 ? 1 : 0)) * h, b & 4 ? z1 : z0]) }); continue; }
    const y = root + m.NODE[n].s, ball = n === 'p5' && s.x1 - s.x0 === 2 && s.z1 - s.z0 === 2 ? { x: (x0 + x1) / 2, y: s.y1 - y, z: (z0 + z1) / 2, sx: 0, sz: 0, vx: 0, vz: 0, was: null } : null;
    boxes.push({ n, color: s.color, ball, c: [0, 1, 2, 3, 4, 5, 6, 7].map(b => ball ? [b & 1 ? 1 : -1, b & 2 ? 0 : s.y0 - s.y1, b & 4 ? 1 : -1] : [b & 1 ? x1 : x0, (b & 2 ? s.y1 : s.y0) - y, b & 4 ? z1 : z0]) });
  }
  const quads = boxes.reduce((n, b) => n + (b.trunk ? 4 : 6), 0), edges = boxes.reduce((n, b) => n + (b.trunk ? 4 + (b.end ? 4 : 0) : 12), 0), pos = new Float32Array(quads * 12), nor = new Float32Array(quads * 12), col = new Float32Array(quads * 12), lin = new Float32Array(edges * 6), ind = []; let q = 0;
  for (const b of boxes) { tint.set(b.color); FACES.forEach((_, f) => { if (b.trunk && (f === 2 || f === 3)) return; for (let i = 0; i < 4; i++) col.set([tint.r, tint.g, tint.b], (q * 4 + i) * 3); ind.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3); q++; }); }
  const geo = new T.BufferGeometry(), attr = (a, n) => new T.BufferAttribute(a, n), live = a => a.setUsage(T.DynamicDrawUsage), white = new T.DataTexture(new Uint8Array([226, 226, 226, 255]), 1, 1) /* тон одноцветных ящиков комнаты (stage.js, grid): иначе верх светлее низа */; white.colorSpace = T.SRGBColorSpace; white.needsUpdate = true;
  geo.setAttribute('position', live(attr(pos, 3))); geo.setAttribute('normal', live(attr(nor, 3))); geo.setAttribute('uv', attr(new Float32Array(quads * 8), 2)); geo.setAttribute('color', attr(col, 3)); geo.setIndex(ind);
  const rims = new T.BufferGeometry(); rims.setAttribute('position', live(attr(lin, 3))); const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ map: white, vertexColors: true, shadowSide: T.FrontSide })), lines = new T.LineSegments(rims, new T.LineBasicMaterial({ color: '#f4f1ea', transparent: true, opacity: .3 })); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = lines.frustumCulled = false; group.add(mesh, lines);
  const P = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0 })), A = { x: 0, y: 0, z: 0 }, WEIGHT = { trunk: .5, p5: .25, b5: .3, p6: .7, crown: .9, star: 1 };
  function shape(dt, tremble) {
    let q = 0, e = 0; const line = (a, b) => { lin[e++] = a.x; lin[e++] = a.y; lin[e++] = -a.z; lin[e++] = b.x; lin[e++] = b.y; lin[e++] = -b.z; };
    for (const b of boxes) {
      const up = tremble * WEIGHT[b.n]; if (b.ball) { swing(b.ball, dt); b.c.forEach(([x, y, z], i) => { P[i].x = A.x + x + y * b.ball.sx; P[i].y = A.y + y + up; P[i].z = A.z + z + y * b.ball.sz; }); }
      else b.c.forEach(([x, y, z], i) => { if (b.trunk) m.trunk(y, x, z, P[i]); else m.put(b.n, x, y, z, P[i]); P[i].y += up; });
      FACES.forEach((f, k) => { if (b.trunk && (k === 2 || k === 3)) return; const [a, c, d] = [P[f[0]], P[f[1]], P[f[3]]], ux = c.x - a.x, uy = c.y - a.y, uz = -(c.z - a.z), vx = d.x - a.x, vy = d.y - a.y, vz = -(d.z - a.z); let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        for (let i = 0; i < 4; i++) { const p = P[f[i]], j = (q * 4 + i) * 3; pos[j] = p.x; pos[j + 1] = p.y; pos[j + 2] = -p.z; nor[j] = nx; nor[j + 1] = ny; nor[j + 2] = nz; } q++; });
      if (b.trunk) { for (const i of [0, 1, 4, 5]) line(P[i], P[i | 2]); if (b.end) for (const [i, j] of [[0, 1], [1, 5], [5, 4], [4, 0]]) line(P[i], P[j]); } else for (let i = 0; i < 8; i++) for (const d of [1, 2, 4]) if (!(i & d)) line(P[i], P[i | d]);
    }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = rims.attributes.position.needsUpdate = true;
  }
  // Шар висит под веткой и качается, когда её дёрнуло. Место подвеса отдаёт в A
  function swing(b, dt) {
    m.put('p5', b.x, b.y, b.z, A); if (!dt) return; const w = b.was ??= { x: A.x, y: A.y, z: A.z, vx: 0, vz: 0 }, vx = (A.x - w.x) / dt, vz = (A.z - w.z) / dt, ax = clamp((vx - w.vx) / dt, -300, 300), az = clamp((vz - w.vz) / dt, -300, 300); Object.assign(w, { x: A.x, y: A.y, z: A.z, vx, vz });
    b.vx += (ax * .16 - b.sx * 46 - b.vx * 2.2) * dt; b.vz += (az * .16 - b.sz * 46 - b.vz * 2.2) * dt; b.sx = clamp(b.sx + b.vx * dt, -.9, .9); b.sz = clamp(b.sz + b.vz * dt, -.9, .9);
  }

  /* ---------- пачки кубиков ---------- */
  const cube = new T.BoxGeometry(1, 1, 1), lamb = new T.MeshLambertMaterial(), glow = new T.MeshBasicMaterial(), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), W = new T.Vector3(), S = new T.Vector3(), UP = new T.Vector3(0, 0, 1), EU = new T.Euler(), ink = new T.Color();
  const pack = (n, mat, shade) => { const k = new T.InstancedMesh(cube, mat, n); k.frustumCulled = false; k.castShadow = shade; k.receiveShadow = shade; k.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let i = 0; i < n; i++) { k.setColorAt(i, ink.set('#fff')); k.setMatrixAt(i, M.makeScale(1e-4, 1e-4, 1e-4)); } group.add(k); return k; };
  const flush = (k, color) => { k.instanceMatrix.needsUpdate = true; if (color) k.instanceColor.needsUpdate = true; };
  // Палочка от точки до точки, игра
  const stick = (k, i, x0, y0, z0, x1, y1, z1, thick, wide = thick) => { V.set(x1 - x0, y1 - y0, -(z1 - z0)); const l = V.length(); if (l < 1e-4) V.set(0, 1, 0); else V.divideScalar(l); k.setMatrixAt(i, M.compose(W.set((x0 + x1) / 2, (y0 + y1) / 2, -(z0 + z1) / 2), Q.setFromUnitVectors(UP, V), S.set(thick, wide, max(1e-4, l)))); };
  /* ---------- верёвка ---------- */
  const LINKS = 26, RING = 12, WRAP = 4, TORN = 11, rope = pack(LINKS + RING + WRAP + TORN, lamb, true); for (let i = 0; i < rope.count; i++) rope.setColorAt(i, ink.set(ROPE[i % 2])); const tail = Array.from({ length: 7 }, () => ({ x: 0, y: 0, z: 0, wx: 0, wz: 0 })); let hung = false;
  function cord(time, tremble) {
    const r = m.rope, bow = (1 - r.taut) * .22, hum = r.taut * (.5 + .5 * m.hum) * .09 * sin(time * 57), at = u => { const k = 4 * u * (1 - u); return [r.x + (r.ex - r.x) * u - r.lag.x * bow * k + hum * k, r.top + (r.ey - r.top) * u, r.z + (r.ez - r.z) * u - r.lag.z * bow * k]; };
    let a = at(0); for (let i = 0; i < LINKS; i++) { const b = at((i + 1) / LINKS); stick(rope, i, ...a, ...b, .34 - .06 * r.taut); a = b; }
    // Петля лицом к ёлке. Натянули: вытягивается
    const dx = r.ex - r.x, dy = r.ey - r.top, dz = r.ez - r.z, l = hypot(dx, dy, dz) || 1, d = [dx / l, dy / l, dz / l], n0 = [tree.x - r.ex, 0, tree.z - r.ez], dot = n0[0] * d[0] + n0[2] * d[2], n1 = [n0[0] - d[0] * dot, -d[1] * dot, n0[2] - d[2] * dot], nl = hypot(...n1) || 1, n2 = n1.map(v => v / nl), side = [d[1] * n2[2] - d[2] * n2[1], d[2] * n2[0] - d[0] * n2[2], d[0] * n2[1] - d[1] * n2[0]], wide = r.r * (1 - .5 * r.taut), spot = i => { const f = i / RING * 2 * PI, e = r.r * (1 - cos(f)), s = wide * sin(f); return [r.ex + d[0] * e + side[0] * s, r.ey + d[1] * e + side[1] * s, r.ez + d[2] * e + side[2] * s]; };
    a = spot(0); for (let i = 0; i < RING; i++) { const b = spot(i + 1); stick(rope, LINKS + i, ...a, ...b, .36); a = b; } const o = LINKS + RING, t = r.top + .6; // намотана на карниз
    for (const [i, y] of [t + .75, t - .75].entries()) stick(rope, o + i, r.x, y, r.z - .85, r.x, y, r.z + .85, .4); for (const [i, z] of [r.z - .8, r.z + .8].entries()) stick(rope, o + 2 + i, r.x, t - .85, z, r.x, t + .85, z, .4);
    // Обрывок той же верёвки вокруг звезды, конец свисает с макушки
    const w = 1.36, y = 2.62, k = o + WRAP, C = (x, y, z, p) => { m.put('crown', x, y, z, p); p.y += tremble * .95; return [p.x, p.y, p.z]; }, c = [[-w, -w], [w, -w], [w, w], [-w, w]].map(([x, z], i) => C(x, y, z, P[i])); for (let i = 0; i < 4; i++) stick(rope, k + i, ...c[i], ...c[(i + 1) % 4], .36);
    const from = C(-w, y, w * .5, P[4]), edge = C(-2.95, 2.45, w * .8, P[5]); stick(rope, k + 4, ...from, ...edge, .34); let p = edge; tail.forEach((q, i) => { const wave = .05 * (i + 1) * sin(time * 1.3 - i * .4), aim = [p[0] - .02 + wave, p[1] - .55, p[2] + wave * .5]; if (!hung) [q.x, q.y, q.z] = aim; else { const e = .22 + .05 * (6 - i); q.x += (aim[0] - q.x) * e; q.y += (aim[1] - q.y) * e; q.z += (aim[2] - q.z) * e; } const v = [q.x - p[0], q.y - p[1], q.z - p[2]], l = hypot(...v) || 1; [q.x, q.y, q.z] = v.map((x, j) => p[j] + x / l * .55); if (i < 6) stick(rope, k + 5 + i, ...p, q.x, q.y, q.z, i > 3 ? .2 + .03 * (6 - i) : .32); p = [q.x, q.y, q.z]; }); hung = true; flush(rope);
  }
  /* ---------- иголки, пыль, ветер ---------- */
  const NEED = 120, needles = pack(NEED, lamb, false), bits = Array.from({ length: NEED }, () => ({ t: 99, all: 1 })), DUST = 34, dust = pack(DUST, lamb, false), puffs = Array.from({ length: DUST }, () => ({ t: 9 })), AIR = 44, wind = pack(AIR, glow, false), gusts = Array.from({ length: AIR }, () => ({ t: 9 })); let nextBit = 0, nextPuff = 0, nextGust = 0, due = 0, blow = 0;
  for (let i = 0; i < NEED; i++) needles.setColorAt(i, ink.set(NEEDLE[i % 3])); for (let i = 0; i < DUST; i++) dust.setColorAt(i, ink.set(PUFF[i % 3])); for (let i = 0; i < AIR; i++) wind.setColorAt(i, ink.set(i % 4 ? '#ffffff' : '#ffe6a8'));
  const speed = { x: 0, y: 0, z: 0 }; let was = null;
  function shed(n, wild) { for (; n > 0; n--) { const [name, r] = [['p5', 6.2], ['p6', 4], ['crown', 2.4], ['p6', 4.2]][nextBit % 4], a = random() * 2 * PI, d = r * Math.sqrt(random()); m.put(name, cos(a) * d, name === 'crown' ? (random() - .5) * 4 : -.6, sin(a) * d, A); Object.assign(bits[nextBit++ % NEED], { t: 0, all: 2.2 + random() * 2.4, x: A.x, y: A.y, z: A.z, vx: speed.x * .35 * wild + (random() - .5) * 7 * wild, vy: speed.y * .3 * wild + random() * 5 * wild, vz: speed.z * .35 * wild + (random() - .5) * 7 * wild, a: random() * 6, w: (random() - .5) * 9, s: .7 + random() * .6 }); } }
  const puff = (x, y, z, n, v) => { for (; n > 0; n--) { const a = random() * 2 * PI; Object.assign(puffs[nextPuff++ % DUST], { t: 0, x: x + cos(a) * .6, y: y + random() * .4, z: z + sin(a) * .6, vx: cos(a) * v * (.5 + random()), vy: 1.5 + random() * v * .6, vz: sin(a) * v * (.5 + random()), s: .22 + random() * .34 }); } };
  function bitsStep(dt, time) {
    bits.forEach((b, i) => { if (b.t < b.all) { b.t += dt; const k = Math.exp(-dt * 2.4); b.vx *= k; b.vz *= k; b.vy += (-5.5 - b.vy) * ease(dt, 2.6); b.x += (b.vx + sin(time * 2 + i) * .8) * dt; b.y += b.vy * dt; b.z += (b.vz + cos(time * 1.7 + i) * .8) * dt; b.a += b.w * dt; } const s = b.t < b.all ? b.s * min(1, (b.all - b.t) * 2) : 0; if (!s) { needles.setMatrixAt(i, M.makeScale(1e-4, 1e-4, 1e-4)); return; } needles.setMatrixAt(i, M.compose(W.set(b.x, b.y, -b.z), Q.setFromEuler(EU.set(b.a, b.a * .7, b.a * .4)), S.set(.06 * s, .06 * s, .55 * s))); }); flush(needles);
    puffs.forEach((p, i) => { if (p.t < .8) { p.t += dt; p.vy -= 11 * dt; const k = Math.exp(-dt * 3); p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } const s = p.t < .8 ? p.s * (1 - p.t / .8) : 1e-4; dust.setMatrixAt(i, M.compose(W.set(p.x ?? 0, p.y ?? -50, -(p.z ?? 0)), Q.setFromEuler(EU.set(p.t * 5, p.t * 4, i)), S.set(s, s, s))); }); flush(dust);
  }
  // Полёт: воздух расчерчен полосками, они стоят, а деды пролетают мимо
  function air(dt, people) {
    const all = people.map(p => p.hero).filter(o => m.flies(o)); if (dt && all.length) { blow += dt * 26 * all.length; while (blow > 1) { blow--; const o = all[nextGust % all.length], v = hypot(o.vx, o.vy, o.vz) || 1, d = [o.vx / v, o.vy / v, o.vz / v], a = random() * 2 * PI, r = 1.3 + random() * 3.6, side = [d[2], 0, -d[0]], sl = hypot(...side) || 1, up = [-d[1] * d[0], 1 - d[1] * d[1], -d[1] * d[2]], ul = hypot(...up) || 1, f = 5 + random() * 11; Object.assign(gusts[nextGust++ % AIR], { t: 0, x: o.x + d[0] * f + (side[0] / sl * cos(a) + up[0] / ul * sin(a)) * r, y: o.y + .8 + d[1] * f + up[1] / ul * sin(a) * r, z: o.z + d[2] * f + (side[2] / sl * cos(a) + up[2] / ul * sin(a)) * r, d, l: 2.4 + random() * 3.4, w: .035 + random() * .05 }); } }
    gusts.forEach((g, i) => { if (g.t < .34) g.t += dt; const k = g.t < .34 && !still() ? sin(PI * clamp(g.t / .34)) : 0; if (!k) { wind.setMatrixAt(i, M.makeScale(1e-4, 1e-4, 1e-4)); return; } const l = g.l * k / 2; stick(wind, i, g.x - g.d[0] * l, g.y - g.d[1] * l, g.z - g.d[2] * l, g.x + g.d[0] * l, g.y + g.d[1] * l, g.z + g.d[2] * l, g.w * k); }); flush(wind);
  }

  let time = 0; const seen = { n: 0 };
  function draw(dt, people, here) {
    if (!here && dt) return; time += dt; const tremble = still() ? 0 : m.hum * .055 * sin(time * 61) + (m.mode === 'lean' && m.A > 1.3 ? .03 * sin(time * 47) : 0);
    m.put('crown', 0, 0, 0, A); if (dt) { if (was) for (const k of ['x', 'y', 'z']) speed[k] = (A[k] - was[k]) / dt; was = { x: A.x, y: A.y, z: A.z }; }
    for (const e of m.news.splice(0)) { if (e.e === 'gnetsya') shed(34, 1); else if (e.e === 'kachnulas') shed(12, .7); else if (e.e === 'strelyaet') shed(46, 1); else if (e.e === 'derzhit') shed(8, .5); else if (e.e === 'poleteli') { m.put('star', 0, 0, 0, A); puff(A.x, A.y, A.z, 9, 7); } else if (e.e === 'doletel') puff(e.x, e.y, e.z, 12, 8); }
    if (dt) { due += min(60, hypot(speed.x, speed.y, speed.z)) * dt * (m.mode === 'rest' ? .1 : .5) + m.hum * dt * 2.4; if (due > 1) { shed(Math.floor(due), .5); due %= 1; } }
    shape(dt, tremble); cord(time, tremble); bitsStep(dt, time); air(dt, people);
    // Почти прямая, а качается: дед и его тень качаются вместе с ней. Держит нитка: дрожат тоже
    for (const { hero, body, shade } of people) { const s = m.sway(hero); if (s && body) { body.position.x += s.x; body.position.y += s.y; body.position.z -= s.z; if (shade) { shade.position.x += s.x; shade.position.y += s.y; shade.position.z -= s.z; } } else if (tremble && body && (m.rides(hero) || Object.values(m.plates).includes(hero.on?.thing))) body.position.y += tremble; }
  }
  return draw;
}

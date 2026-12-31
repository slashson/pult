// Вода: лужа с волнами, брызги, мокрые следы и то, что налито в стаканы. Экрана не знает: рисует zhivoe-voda-vid.js, раз в кадр зовёт zhivoe.js. Где лужа, решает dvor.js.
// Дедов вода не держит и не толкает, ходят они как ходили.
//   { kind: 'puddle', at: [x, z], blobs: [[dx, dz, r], …], drip: [[x, y, z], …] }   в soft: лужа из слитых кругов. drip: откуда в неё капает
//   liquid: { color, level }                                                       у вещи can: налито до такой доли высоты. Льётся, только если она open или разбилась
// Внутри оси картинки: z наружу, это −z игры. Знак меняем на входе и в news.
const { min, max, abs, sin, cos, hypot, sqrt, exp, PI, floor, ceil, atan2 } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k;

export const WET = {
  cell: .05, level: .022,           // клетка волн и высота воды над полом
  speed: 2.7, calm: 1.5, thick: .03, // как бегут круги, как быстро стихают, насколько быстро пропадает самая мелкая рябь
  press: .05,                       // насколько нога продавливает воду
  g: 24,                            // как падают капли
  soak: 9, dry: [8, 13], stain: 20, // на сколько шагов хватает мокрой подошвы, сколько секунд сохнет след и пятно
  drops: 320, spots: 220, crowns: 6, // сколько всего бывает сразу
  pour: 13, damp: .09,              // как быстро выливается через край и как быстро успокаивается в стакане
};

/* ---------- лужа ---------- */
// Поле высот: каждая клетка тянется к соседям, от этого и бегут круги. Берег их отражает, у берега мельче и волна медленнее
export function makePuddle({ at: [gx, gz], blobs, drip = [] }) {
  const C = WET.cell, B = blobs.map(([dx, dz, r]) => [gx + dx, -(gz + dz), r]), side = (i, s) => s * max(...B.map(b => s * b[i] + b[2])), x0 = side(0, -1) - .15, z0 = side(1, -1) - .15, nx = ceil((side(0, 1) + .15 - x0) / C) + 1, nz = ceil((side(1, 1) + .15 - z0) / C) + 1, n = nx * nz;
  const h = new Float32Array(n), v = new Float32Array(n), lap = new Float32Array(n), depth = new Float32Array(n), k = new Float32Array(n), [L, R, U, D] = [0, 0, 0, 0].map(() => new Int32Array(n));
  // Глубина: круги сливаются, берег неровный. Меньше нуля: сухо, 1: самая середина
  const deep = (x, z) => { let dry = 1; for (const [bx, bz, r] of B) dry *= 1 - clamp(1 - ((x - bx) ** 2 + (z - bz) ** 2) / (r * r)); return min(1, (1 - dry - .17 + .055 * sin(x * 5.3 + z * 2.1) * sin(z * 4.7 - x * 1.9) + .03 * sin(x * 11 - z * 7)) / .5); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) depth[j * nx + i] = deep(x0 + i * C, z0 + j * C);
  const wet = [], shore = []; for (let i = 0; i < n; i++) if (depth[i] > .02) { let edge = false; const next = q => { if (depth[q] > .02) return q; edge = true; return i; }; L[i] = next(i - 1); R[i] = next(i + 1); U[i] = next(i - nx); D[i] = next(i + nx); k[i] = .35 + .65 * min(1, depth[i] * 1.6); wet.push(i); if (edge) shore.push(i); }
  const W = Int32Array.from(wet), S = Int32Array.from(shore), m = { x: x0 + (nx - 1) * C / 2, z: z0 + (nz - 1) * C / 2, reach: hypot(nx, nz) * C / 2 };
  const P = { x0, z0, nx, nz, cell: C, h, v, depth, wet: W, shore: S, mid: m, drip: drip.map(([x, y, z]) => ({ x, y, z: -z, wait: .6 })), high: 0, drift: 0, ruffle: 0, wind: [0, 0], place: null, live: false,
    // Сколько здесь воды: меньше нуля значит сухо
    at(x, z) { const i = (x - x0) / C, j = (z - z0) / C; if (i < 0 || j < 0 || i > nx - 1 || j > nz - 1) return -1; return depth[floor(j + .5) * nx + floor(i + .5)]; },
    // Купол радиусом r: a вверх или вниз. power: ещё и толчок
    dent(x, z, r, a, power = 0) { const i0 = max(0, ceil((x - r - x0) / C)), i1 = min(nx - 1, floor((x + r - x0) / C)), j0 = max(0, ceil((z - r - z0) / C)), j1 = min(nz - 1, floor((z + r - z0) / C)), q = 1 / (r * r); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * nx + i; if (depth[c] <= .02) continue; const d = 1 - ((x0 + i * C - x) ** 2 + (z0 + j * C - z) ** 2) * q; if (d > 0) { h[c] += a * d * d; v[c] += power * d * d; } } P.high = 1; },
    // Удар: посередине яма, вокруг вал, он и разбегается
    boom(x, z, p) { const r = .5 + .35 * p; for (const c of W) { const d = hypot(x0 + (c % nx) * C - x, z0 + floor(c / nx) * C - z); if (d > r * 3.2) continue; h[c] += p * (.075 * exp(-(((d - r * 1.25) / (r * .4)) ** 2)) - .085 * exp(-((d / (r * .8)) ** 2))); v[c] += p * .9 * exp(-(((d - r * 1.5) / (r * .4)) ** 2)); } P.high = 1; },
    step(dt, air, time) {
      // Пол вздрогнул: круги бегут от берега к середине. Дунуло: мелкая волна по ветру, и всю воду сгоняет на ту сторону
      if (air.quakes.length) for (const c of S) { const a = air.tremor(x0 + (c % nx) * C, z0 + floor(c / nx) * C); if (a) { v[c] += a * dt * .15; P.high = 1; } }
      if (P.gale) { const { gale, gw } = P; for (const c of W) { const i = c % nx, j = floor(c / nx), g = (floor(j / 8) * gw + floor(i / 8)) * 3, w = gale[g + 2]; if (w < 1.5) continue; const x = i * C, z = j * C, s = (x * gale[g] + z * gale[g + 1]) / w, side = (x * gale[g + 1] - z * gale[g]) / w; v[c] += min(w, 24) ** 2 * dt * (.0042 * sin(s * 31 - time * 46 + 1.7 * sin(side * 9 + time * 3)) + .0011 * ((x0 + x - m.x) * gale[g] + (z0 + z - m.z) * gale[g + 1]) / (w * m.reach)); } P.high = 1; }
      if (P.high < 2e-4) return; const c = (WET.speed / C) ** 2 * dt, calm = exp(-WET.calm * dt), { thick } = WET, back = P.drift * .06; let top = 0, sum = 0; // back: воды в луже всегда поровну
      for (let q = 0; q < W.length; q++) { const i = W[q]; lap[i] = h[L[i]] + h[R[i]] + h[U[i]] + h[D[i]] - 4 * h[i]; }
      for (let q = 0; q < W.length; q++) { const i = W[q], s = v[i] = (v[i] + lap[i] * k[i] * c) * calm, y = h[i] = clamp(h[i] - back + s * dt + lap[i] * thick, -.09, .2); sum += y; if (y > top) top = y; else if (-y > top) top = -y; } P.drift = sum / W.length; P.high = top;
    } };
  return P;
}

/* ---------- всё мокрое на уровне ---------- */
// air, rnd, news, placeOf: из zhivoe.js. Ничего мокрого нет: отдаёт null
export function makeWet(level, { air, rnd, news, placeOf }) {
  const stuff = level.stuff?.list ?? level.things?.list ?? [], puddles = (level.soft ?? []).filter(s => s.kind === 'puddle').map(s => Object.assign(makePuddle(s), { place: placeOf(level, { x: s.at[0] }) })), cups = stuff.filter(t => t.liquid && t.h).map(cup); if (!puddles.length && !cups.length) return null; const pools = [...puddles]; // pools: всё, во что можно наступить. Сюда же просится лужица из шаров (zhivoe-shary.js)
  const drops = Array.from({ length: WET.drops }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, tint: null, say: null })), spots = [], crowns = [], shoes = new Map(), dents = new Map(), tops = []; let turn = 0, flying = 0, fresh = 0, time = 0;
  { const near = [...puddles.map(p => [p.mid.x, -p.mid.z, p.reach ?? 3]), ...cups.map(c => [c.t.at?.[0] ?? c.t.p?.x ?? 0, c.t.at?.[2] ?? c.t.p?.z ?? 0, 0])]; for (const s of level.solids) if (s.y1 > .05 && s.y1 < 4 && near.some(([x, z, r]) => s.x1 > x - r - 7 && s.x0 < x + r + 7 && s.z1 > z - r - 7 && s.z0 < z + r + 7)) tops.push({ x0: s.x0, x1: s.x1, z0: -s.z1, z1: -s.z0, y: s.y1 }); }
  const say = (look, power, x, y, z) => news.push({ look, power, x, y, z: -z });
  const under = (x, y, z) => { let top = 0; for (const s of tops) if (s.y > top && s.y <= y && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) top = s.y; return top; };

  /* ---------- капли ---------- */
  function drop(x, y, z, vx, vy, vz, r, tint = null, word = null) { const d = drops[turn]; turn = (turn + 1) % drops.length; Object.assign(d, { on: true, x, y, z, vx, vy, vz, r, tint, say: word }); flying++; return d; }
  function fly(dt) {
    flying = 0; for (const d of drops) {
      if (!d.on) continue; const was = d.y; d.vy -= WET.g * dt; const k = exp(-dt * .5); d.vx *= k; d.vz *= k; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y > .9 && d.y - was > 0) { flying++; continue; } const low = under(d.x, was + .02, d.z); if (d.y > low + d.r * .3) { flying++; if (d.y < -9) d.on = false; continue; }
      d.on = false; const pool = !low && !d.tint && pools.find(p => p.live && p.at(d.x, d.z) > .04); if (pool) { pool.dent(d.x, d.z, .07 + d.r * 1.4, -d.r * .5, -d.r * 7); if (d.say) say(d.say, 1, d.x, .02, d.z); } else blot(d.x, low, d.z, d.r * (2.3 + rnd() * 1.2), d.tint, hypot(d.vx, d.vz) > 1.5 ? atan2(d.vx, d.vz) : rnd() * 6.283, 1 + min(1.1, hypot(d.vx, d.vz) * .16));
    }
  }

  /* ---------- мокрое на полу ---------- */
  // kind: 0 клякса, 1 и 2 подошвы. wet: 1 только что, 0 высохло
  function mark(kind, x, y, z, a, w, l, life, tint = null) { const s = { kind, x, y, z, a, w, l, wet: 1, life, tint, seed: rnd(), id: ++fresh }; spots.push(s); if (spots.length > WET.spots) spots.shift(); return s; }
  function blot(x, y, z, r, tint, a, long) { for (let i = spots.length; i--;) { const s = spots[i]; if (s.kind || s.tint !== tint || abs(s.y - y) > .03) continue; const d = hypot(s.x - x, s.z - z); if (d < s.w * .75) { const grow = min(tint ? .52 : .3, sqrt(s.w * s.w + r * r * (tint ? 1.1 : .5))); s.l *= grow / s.w; s.w = grow; s.x += (x - s.x) * .12; s.z += (z - s.z) * .12; s.wet = 1; return s; } } return mark(0, x, y, z, a, r, r * long, tint ? WET.stain : mix(...WET.dry, rnd()) * .7, tint); }

  // Брызги: n капель кольцом, вверх up и в стороны wide, ещё и по ходу (vx, vz)
  function spray(x, y, z, n, up, wide, vx = 0, vz = 0, r = .03, tint = null) { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, q = .35 + .65 * rnd(); drop(x + cos(a) * .12, y + .03, z + sin(a) * .12, cos(a) * wide * q + vx * rnd(), up * (.45 + .6 * rnd()), sin(a) * wide * q + vz * rnd(), r * (.6 + .95 * rnd()), tint); } }
  function crown(x, z, p, tint = null) { crowns.push({ x, z, p, age: 0, life: .34 + .26 * p, seed: rnd(), tint }); if (crowns.length > WET.crowns) crowns.shift(); }
  function splash(P, x, z, p, vx = 0, vz = 0) { P.boom(x, z, p); crown(x, z, p); spray(x, .02, z, floor(8 + 46 * p * p), 4.2 + 4.6 * p, 1.6 + 3.1 * p, vx, vz, .026 + .02 * p); }

  /* ---------- ноги ---------- */
  // balls: шары на костях, по девять на деда, последние два ступни. Стоит на подошве, когда шар ушёл в пол глубже .055
  function walk({ hero: o, events = [] }, limbs, dt) {
    let m = shoes.get(o); if (!m) shoes.set(o, m = { x: o.x, z: o.z, wet: [0, 0], tint: [null, null], down: [false, false], soak: 0, owe: 0 }); const vx = (o.x - m.x) / dt, vz = -(o.z - m.z) / dt, v = hypot(vx, vz), jump = v > 60; m.x = o.x; m.z = o.z; if (jump || o.dead) { m.soak = 0; return; }
    const P = o.y < .25 ? pools.find(p => p.live && p.at(o.x, -o.z) > .05) : null;
    for (const e of events) if (P) { if (e === 'thud') { splash(P, o.x, -o.z, 1); m.soak = 1; say('splash', 9, o.x, 0, -o.z); } else if (e === 'land' && !events.includes('thud')) { const p = clamp(.22 + (o.hit ?? 8) * .02, .25, .6); splash(P, o.x, -o.z, p, vx * .3, vz * .3); m.soak = max(m.soak, .35); say('splash', 3 + 5 * p, o.x, 0, -o.z); } }
    if (P && o.low && v > 1) m.soak = 1; if (P) { m.wet[0] = m.wet[1] = 1; m.tint[0] = m.tint[1] = null; }
    if (limbs) for (let i = 0; i < 2; i++) {
      const b = limbs[7 + i], low = b.y - b.r - o.y; if (m.down[i]) { if (low > -.035 || !o.ground) m.down[i] = false; continue; } if (low > -.055 || !o.ground || o.seat) continue; m.down[i] = true; const Q = o.y < .25 && pools.find(p => p.live && p.at(b.x, b.z) > .04);
      if (Q) { m.wet[i] = 1; m.tint[i] = null; if (v > 1.2) { const p = clamp(v / 8); Q.dent(b.x, b.z, .2, -.022 * p, -.9 * p); spray(b.x, .02, b.z, floor(2 + 6 * p), 1.3 + 2.1 * p, .7 + 1.1 * p, vx * .3, vz * .3, .022); if (p > .5) crown(b.x, b.z, .16 * p); say('puddle', 2 + 4 * p, b.x, 0, b.z); } }
      else { const pool = spots.find(s => !s.kind && s.tint && s.wet > .3 && abs(s.y - o.y) < .1 && hypot(s.x - b.x, s.z - b.z) < s.w * .8); if (pool) { m.wet[i] = .9; m.tint[i] = pool.tint; } if (m.wet[i] < .06 || o.low) continue; // наступил в компот: следы красные
        const s = mark(1 + i, b.x, o.y, b.z, atan2(o.fx, -o.fz), .15, .27, mix(...WET.dry, rnd()), m.tint[i]); s.wet = .35 + .65 * m.wet[i]; m.wet[i] -= 1 / WET.soak; say('wetstep', 1 + 2 * m.wet[i], b.x, o.y, b.z); }
    }
    // С мокрого деда капает
    if (m.soak > 0 && limbs) { m.soak -= dt / 4.5; m.owe += m.soak * 16 * dt; while (m.owe > 1) { m.owe--; const b = limbs[floor(rnd() * 7)]; drop(b.x + (rnd() - .5) * b.r * 1.5, b.y - b.r * .7, b.z + (rnd() - .5) * b.r * 1.5, vx * .5, -.3, vz * .5, .014 + rnd() * .012); } }
  }
  // Всё, что опустилось в воду: шар продавливает её под собой, а где был, там она смыкается
  function press(P, key, x, low, z, r) { let m = dents.get(key); const a = P.at(x, z) > -.3 ? WET.press * clamp((WET.level + .015 - low) / .12) : 0; if (!m) { if (!a) return; dents.set(key, m = { P, x, z, r, a: 0 }); } if (!a && !m.a) return; if (a === m.a && abs(x - m.x) + abs(z - m.z) < .002) return; if (m.a) m.P.dent(m.x, m.z, m.r, m.a); if (a) P.dent(x, z, r, -a); Object.assign(m, { P, x, z, r, a }); }
  // Ящики и мячи: упал в лужу, от него брызги
  const fell = new Map();
  function sink(P, here) { for (const t of level.things?.list ?? []) { if (t.fixed || !t.p || t.place !== here || t.broken || hypot(t.p.x - P.mid.x, -t.p.z - P.mid.z) > P.mid.reach + 1) continue; const half = t.h ? t.h / 2 : t.size ? t.size[1] / 2 : t.r ?? t.reach * .6, r = clamp((t.reach ?? .4) * .62, .1, .55), z = -t.p.z, low = t.p.y - half; press(P, t, t.p.x, low, z, r); const e = fell.get(t) ?? { y: t.p.y, x: t.p.x, z, in: true }, inside = low < .06 && P.at(t.p.x, z) > .05, vy = e.y - t.p.y, go = hypot(t.p.x - e.x, z - e.z); if (inside && !e.in && (vy > .02 || go > .03) && go < .8) { const p = clamp(.15 + (vy + go) * 3 * r, .12, .8); splash(P, t.p.x, z, p); say('splash', 2 + 7 * p, t.p.x, 0, z); } fell.set(t, { x: t.p.x, y: t.p.y, z, in: inside }); } }

  // Ветер над водой: грубая сетка на весь кадр, из каждой восьмой клетки. Чих ещё и срывает брызги
  function gusts(P, dt) {
    const list = air.near(P.mid.x, .2, P.mid.z, P.mid.reach).filter(p => p.kind); const W = air.at(P.mid.x, .3, P.mid.z, []); P.wind[0] = W.x; P.wind[1] = W.z; if (!list.length) { P.gale = null; P.ruffle *= exp(-dt * 2); return; }
    const gw = ceil(P.nx / 8), gh = ceil(P.nz / 8), gale = P.gale ??= new Float32Array(gw * gh * 3); P.gw = gw; let most = 0; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = P.x0 + (i * 8 + 4) * P.cell, z = P.z0 + (j * 8 + 4) * P.cell, w = air.at(x, .12, z, list), s = hypot(w.x, w.z), g = (j * gw + i) * 3; gale[g] = w.x; gale[g + 1] = w.z; gale[g + 2] = s; most = max(most, s); if (s > 8 && P.at(x, z) > .15 && rnd() < s * dt * 1.1) drop(x + (rnd() - .5) * .3, .04, z + (rnd() - .5) * .3, w.x * (.3 + .4 * rnd()), 1.2 + 2.6 * rnd(), w.z * (.3 + .4 * rnd()), .014 + .02 * rnd()); } P.ruffle = max(P.ruffle * exp(-dt * 2), clamp(most / 16));
  }

  /* ---------- в стаканах ---------- */
  function cup(t) { const wall = max(.02, t.r * .05); return { t, r: t.r - wall - .004, h: t.h, base: .028, full: t.h * t.liquid.level, L: t.h * t.liquid.level, color: t.liquid.color, open: !!t.open, sx: 0, sz: 0, wx: 0, wz: 0, kx: 0, kz: 0, ring: 0, was: null, gone: false, owe: 0, told: 0, place: null }; }
  function slosh(c, dt) {
    const { t } = c, p = t.p; if (!p) return; const X = p.x, Y = p.y, Z = -p.z, q = t.q, x = -q.x, y = -q.y, z = q.z, w = q.w; c.told = max(0, c.told - dt);
    if (t.broken) { if (!c.gone && t.broken.age >= (t.broken.pop ?? 0)) { c.gone = true; const n = floor(10 + 40 * min(1, c.L * c.r * c.r * 14)), k = c.L / c.h; if (k > .05) { const b = t.broken.p ?? p, low = under(b.x, b.y + .1, -b.z); spray(b.x, b.y - c.h * .3, -b.z, n, 2.6, 2.4, 0, 0, .034, c.color); blot(b.x, low, -b.z, c.r * (1.1 + k), c.color, 0, 1); say('spill', 8, b.x, b.y, -b.z); } c.L = 0; } return; }
    if (c.gone) { c.gone = false; c.L = c.full; c.was = null; } if (t.fly) c.L += (c.full - c.L) * min(1, dt * 5); const v = t.v ?? { x: 0, y: 0, z: 0 }, was = c.was ??= { x: v.x, y: v.y, z: v.z }, ax = clamp((v.x - was.x) / dt, -90, 90), ay = clamp((v.y - was.y) / dt, -20, 60), az = clamp(-(v.z - was.z) / dt, -90, 90); was.x = v.x; was.y = v.y; was.z = v.z;
    // Гладь отстаёт от стакана и качается, как маятник, тем быстрее, чем стакан уже
    const om = min(17, sqrt(1.84 * 21 / c.r)), tx = clamp(ax / (21 + ay), -1.1, 1.1), tz = clamp(az / (21 + ay), -1.1, 1.1), n = ceil(dt * 200), e = dt / n; for (let i = 0; i < n; i++) { c.wx += ((tx - c.sx) * om * om - c.wx * om * 2 * WET.damp) * e; c.wz += ((tz - c.sz) * om * om - c.wz * om * 2 * WET.damp) * e; c.sx = clamp(c.sx + c.wx * e, -1.2, 1.2); c.sz = clamp(c.sz + c.wz * e, -1.2, 1.2); }
    c.ring *= exp(-dt * 1.9); for (const s of air.quakes) if (s.age <= dt * 1.6) c.ring = max(c.ring, clamp(1.1 - hypot(s.x - X, s.z - Z) / 11)); c.ring = max(c.ring, clamp(hypot(ax, ay, az) * .006));
    // Наклон глади относительно самого стакана
    const nx = c.sx, nz = c.sz, lx = nx * (1 - 2 * (y * y + z * z)) + 2 * (x * y + w * z) + nz * 2 * (x * z - w * y), ly = nx * 2 * (x * y - w * z) + (1 - 2 * (x * x + z * z)) + nz * 2 * (y * z + w * x), lz = nx * 2 * (x * z + w * y) + 2 * (y * z - w * x) + nz * (1 - 2 * (x * x + y * y)), up = max(.06, ly); c.kx = clamp(lx / up, -14, 14); c.kz = clamp(lz / up, -14, 14); const k = hypot(c.kx, c.kz), lip = ly < .1 ? -1 : c.h - .015 - c.r * k * .96;
    if (!c.open || c.L < .004 || c.L <= lip) return; const out = min(c.L, (c.L - lip) * min(1, WET.pour * dt)); c.L -= out; c.owe += out * PI * c.r * c.r / .0009; if (c.owe > 1 && !c.told) { c.told = .35; say('spill', 2 + min(5, c.owe), X, Y, Z); }
    const ex = k > .02 ? -c.kx / k : 0, ez = k > .02 ? -c.kz / k : 0, px = ex * c.r, py = c.h / 2, pz = ez * c.r, turnd = (a, b, d) => [a * (1 - 2 * (y * y + z * z)) + b * 2 * (x * y - w * z) + d * 2 * (x * z + w * y), a * 2 * (x * y + w * z) + b * (1 - 2 * (x * x + z * z)) + d * 2 * (y * z - w * x), a * 2 * (x * z - w * y) + b * 2 * (y * z + w * x) + d * (1 - 2 * (x * x + y * y))], a = turnd(px, py, pz), o = turnd(ex * .8, .9, ez * .8);
    for (let i = 0; c.owe > 1 && i < 9; i++) { c.owe--; const s = .5 + .9 * rnd(); drop(X + a[0] + (rnd() - .5) * .05, Y + a[1], Z + a[2] + (rnd() - .5) * .05, v.x * .7 + o[0] * s + (rnd() - .5) * .7, max(-2, v.y * .5) + o[1] * s * .8, -v.z * .7 + o[2] * s + (rnd() - .5) * .7, .022 + .022 * rnd(), c.color); }
  }

  // Раз в кадр. balls: все шары дедов подряд, limbs: сколько их на деда, если они с костей. n и h: на сколько шагов разбит кадр
  function step(here, people, balls, limbs, dt, n, h, reset) {
    time += dt; const far = (x, z) => min(...people.map(({ hero: o }) => hypot(o.x - x, -o.z - z))); for (const P of puddles) P.live = P.place === here && far(P.mid.x, P.mid.z) < 26; const live = puddles.filter(p => p.live), each = limbs ? balls.length / people.length : 0;
    people.forEach((p, i) => walk(p, each ? balls.slice(i * each, (i + 1) * each) : null, dt));
    for (const P of live) { gusts(P, dt); sink(P, here); for (const e of P.drip) if ((e.wait -= dt) < 0) { e.wait = .7 + rnd() * 2.6; drop(e.x + (rnd() - .5) * .05, e.y, e.z, 0, -.2, 0, .026, null, 'drip'); } }
    for (let s = 1; s <= n; s++) for (const P of live) { const k = s / n; balls.forEach((b, i) => { if (b.r) press(P, i, mix(b.px, b.x, k), mix(b.py, b.y, k) - b.r, mix(b.pz, b.z, k), b.r + .05); }); P.step(h, air, time + s * h); }
    if (flying) fly(dt); for (let i = crowns.length; i--;) if ((crowns[i].age += dt) > crowns[i].life) crowns.splice(i, 1);
    for (let i = spots.length; i--;) { const s = spots[i]; s.wet -= dt / s.life * (reset ? 9 : 1); if (s.wet <= 0) spots.splice(i, 1); }
    for (const c of cups) if (c.t.place === here && c.t.p && far(c.t.p.x, -c.t.p.z) < 30) slosh(c, dt);
  }
  // Стоит ли точка (в осях игры) в луже: там пол не трескается (udar-vid.js)
  const inside = (x, y, z) => y < .25 && pools.some(p => p.at(x, -z) > .1 || p.had?.(x, -z)); // had: вода была здесь мгновение назад, до самого удара
  return { puddles, pools, cups, drops, spots, crowns, step, splash, inside, drop, blot, get flying() { return flying; } };
}

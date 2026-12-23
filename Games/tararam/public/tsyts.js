// Цыц: длинный бледный тип в полосатой пижаме и бесконечном колпаке. Кукла: суставы на пружинках, рукава и шея ленты, колпак и одеяло цепочки с весом.
// act({ x, y, s, pose, face, look: [x, y], t }): x, y это точка под ним на полу (в полёте туда смотрели бы тапки), при s = 1 он ростом 440 без колпака.
// t: секунд с начала позы (без него считает сам). Бросок: подушка уходит из руки при t = THROW, повторяется каждые LOOP секунд.
const HEAD = .64, TAU = Math.PI * 2;
export const THROW = .52, LOOP = 1.25;
const LOUD = { note: .35, drum: .8, boing: .7, bell: 1, gong: 1.2, tararam: 2, slap: .7, five: 1, cage: 1, break: 1, foe: .6, plukh: .6, spring: .6, head: .4 };
const mix = (a, b, k) => a + (b - a) * k, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = k => k * k * (3 - 2 * k), step = (a, b, v) => ease(cl((v - a) / (b - a)));

// Место каждого сустава. x вперёд, y вверх минус, ноль под ногами. hL дальняя рука, hR ближняя. lid: 0 глаз распахнут, 1 закрыт
const REST = { hx: 0, hy: -150, cx: 8, cy: -322, kx: 16, ky: -356, kr: 0, ks: 1, Lx: 64, Ly: -190, Lr: 2.9, Rx: -44, Ry: -186, Rr: 3.3, La: -26, Ra: 26, lx: 26, ly: -26, lr: 0, rx: -20, ry: -26, rr: 0, lid1: .5, lid2: .5, tilt: .16, brow: 0, frown: .3, ear: 0, spin: 0, sq: 0, jaw: 1, belly: 0 };
const POSES = {
  idle: ({ T }) => ({ cy: -322 + 3 * Math.sin(T * 1.7), ky: -354 + 5 * Math.sin(T * 1.7 - .4), kr: .04 * Math.sin(T * .9), mouth: 'mFlat', gripL: 'hOpen', gripR: 'hOpen' }),
  fly: ({ T }) => { const b = Math.sin(T * 2.6), c = Math.sin(T * 2.6 - .8); return { hx: -66, hy: -214 + b * 9, cx: 74, cy: -300 + c * 9, kx: 104, ky: -322 + c * 12, kr: .1 + .05 * b, Lx: 246, Ly: -330 + b * 14, Lr: 1.35, La: -22, Rx: -10, Ry: -190 + c * 16, Rr: 3.5, Ra: 40, lx: -186, ly: -206 + b * 20, lr: 1.05, rx: -204, ry: -150 - b * 22, rr: 1.25, lid1: .42, lid2: .46, tilt: .24, frown: .5, ear: -.35 + .1 * b, mouth: 'mFlat', gripL: 'hPoint', gripR: 'hGrip', belly: -14 }; },
  hush: ({ T, t, calm }) => { const j = calm ? 0 : Math.sin(T * 21) * .012, i = step(0, .35, t); return { hx: -96, hy: -150, cx: -34, cy: -262, kx: 14, ky: -262 + 4 * Math.sin(T * 1.6), kr: .1 + j, ks: mix(1.1, 1.72, i), Lx: -150, Ly: -196, Lr: 3.9, La: 34, Rx: 58, Ry: -120, Rr: -.05 + j * 3, Ra: 118, holdR: [25, 54, 206, i], lx: -62, rx: -128, lid1: .3 + .12 * step(.9, 1, Math.sin(T * .9)), lid2: .52, tilt: .2, frown: .62, brow: .2, ear: .25 + .1 * Math.sin(T * 13) * step(.8, 1, Math.sin(T * 1.3)), mouth: 'mHush', jaw: 1.15, gripL: 'hOpen', gripR: 'hPoint', big: 1.5, belly: 14 }; },
  throw: ({ t }) => { const k = t % LOOP, w = step(0, .34, k) * (1 - step(.4, THROW + .04, k)), f = step(.4, THROW + .06, k) * (1 - step(.8, LOOP, k)); return { hx: -6 - 22 * w + 16 * f, cx: 6 - 52 * w + 66 * f, cy: -318 + 26 * f, kx: 18 - 58 * w + 92 * f, ky: -352 + 8 * w + 34 * f, kr: -.24 * w + .26 * f, Rx: -46 - 78 * w + 236 * f, Ry: -200 - 262 * w - 92 * f, Rr: 3.3 - 3.4 * w - 1.7 * f, Ra: mix(26, -56, w), Lx: 78 + 74 * w - 130 * f, Ly: -210 - 100 * w + 34 * f, Lr: 2.6 - 1.4 * w + 1.4 * f, lx: 36 + 26 * f, rx: -28 - 16 * w, ry: -26 - 20 * f, rr: .5 * f, lid1: .36 - .2 * f, lid2: .5 - .3 * f, tilt: .3, frown: .7, ear: -.2 * f, mouth: k < .38 ? 'mTeeth' : f > .2 ? 'mOpen' : 'mFlat', gripL: 'hOpen', gripR: k < THROW ? 'hGrip' : 'hOpen', pillow: k < THROW ? 1 : 0, belly: 22 * f - 16 * w }; },
  sweep: ({ T, beat }) => { const a = Math.sin(beat * Math.PI), b = Math.cos(beat * Math.PI), c = Math.sin(T * 2.2); return { hx: -58, hy: -210 + c * 10, cx: 56, cy: -306 + c * 8, kx: 86, ky: -332 + 10 * c, kr: .06 + .08 * a, Lx: 196 + 34 * b, Ly: -372 - 74 * a, Lr: .9 - .5 * a, La: -44, Rx: -142 - 30 * a, Ry: -392 + 78 * b, Rr: -.7 + .5 * b, Ra: -52, lx: -170, ly: -196 + c * 22, lr: 1, rx: -176, ry: -138 - c * 20, rr: 1.2, lid1: .22, lid2: .34, tilt: .34, frown: .8, brow: .1, ear: -.3, mouth: 'mTeeth', gripL: 'hOpen', gripR: 'hOpen', belly: -12 }; },
  hit: ({ T, t }) => { const z = Math.exp(-t * 1.6), w = Math.sin(T * 11); return { hx: 12, hy: -140, cx: -26 - 24 * z, cy: -306, kx: -52 - 40 * z, ky: -330 + 5 * w, kr: -.34 - .3 * z + .12 * Math.sin(T * 7), Lx: 118 + 20 * w, Ly: -330 - 60 * z, Lr: .8 + .3 * w, La: -30, Rx: -142 - 14 * w, Ry: -316 - 70 * z, Rr: -.9 - .3 * w, Ra: 30, lx: 52, ly: -26 - 60 * z, lr: -.5 * z, rx: -16, lid1: 0, lid2: .72, tilt: -.2, frown: -.6, brow: .9, ear: .6 * w, mouth: 'mOpen', jaw: .9, gripL: 'hOpen', gripR: 'hOpen', dizzy: 1, belly: 20 }; },
  shake: ({ T, beat, calm }) => { const p = Math.max(0, 1 - (beat % 1) * 2.4), j = calm ? 0 : Math.sin(T * 47) * (2 + 5 * p); return { hx: -4 + j * .4, hy: -118 + 8 * p, cx: 4 - j, cy: -258 + 16 * p, kx: 14 + j * 1.6, ky: -280 + 22 * p, kr: j * .016, Lx: 78 + j, Ly: -372 + 20 * p, Lr: -.5, La: 84, holdL: [100, 128, 44], Rx: -58 + j, Ry: -366 + 20 * p, Rr: .5, Ra: -84, holdR: [-96, 126, 44], lx: 44, rx: -46, lr: .1, rr: -.1, lid1: .94, lid2: .94, tilt: .34, frown: 1, brow: -.35, ear: .2, mouth: 'mTeeth', jaw: 1.05 + .1 * p, gripL: 'hOpen', gripR: 'hOpen', belly: 20 }; },
  fall: ({ T, t }) => { const w = Math.sin(T * 9), v = Math.cos(T * 9); return { spin: t * 5.4, hx: 0, hy: -176, cx: 4, cy: -320, kx: 14, ky: -350, kr: .2 * w, Lx: 150, Ly: -372 + 34 * w, Lr: 1 + .4 * w, La: -26, Rx: -138, Ry: -366 + 34 * v, Rr: -1 + .4 * v, Ra: 26, lx: 92, ly: -70 + 26 * v, lr: -.7, rx: -86, ry: -64 - 26 * w, rr: .7, lid1: 0, lid2: 0, tilt: -.1, frown: -.8, brow: 1, ear: .7 * v, mouth: 'mOpen', jaw: 1.1, gripL: 'hOpen', gripR: 'hOpen' }; },
  dance: ({ beat }) => { const h = beat * Math.PI, a = Math.sin(h), up = Math.abs(Math.cos(h)), side = Math.floor(beat) % 4 < 2 ? 1 : -1, u = Math.max(0, a), v = Math.max(0, -a); return { hx: 30 * a, hy: -142 - 24 * up, cx: -10 * a, cy: -308 - 26 * up, kx: 8 + 10 * a, ky: -340 - 28 * up, kr: .2 * a, Lx: 134 + 14 * a, Ly: -246 - 194 * u - 26 * up, Lr: 1.5 - 1.5 * u, La: -46, Rx: -124 + 14 * a, Ry: -246 - 194 * v - 26 * up, Rr: -1.5 + 1.5 * v, Ra: 46, lx: 34, ly: -26 - 58 * v * up, lr: -.5 * v, rx: -30, ry: -26 - 58 * u * up, rr: .5 * u, lid1: .18 + .7 * step(.6, 1, up), lid2: .18 + .7 * step(.6, 1, up), tilt: -.24, frown: -.7, brow: .7, ear: .4 * a, mouth: 'mSmile', jaw: 1 + .08 * up, gripL: side > 0 ? 'hPoint' : 'hOpen', gripR: 'hOpen', belly: 12 * a }; },
};
const KEYS = Object.keys(REST), SOFT = { hx: 1, hy: 1, cx: 1, cy: 1, kr: .8, ks: .8, kx: .9, ky: .9, spin: 9, lid1: 2, lid2: 2 };

// Цепочка с весом: точки тянутся друг за другом, первая приколота
class Chain {
  constructor(n) { this.n = n; this.p = new Float64Array(n * 2); this.o = new Float64Array(n * 2); }
  set(x, y, dx, dy, L) { for (let i = 0; i < this.n; i++) { this.p[i * 2] = this.o[i * 2] = x + dx * L * i; this.p[i * 2 + 1] = this.o[i * 2 + 1] = y + dy * L * i; } }
  move(dx, dy) { for (let i = 0; i < this.n; i++) { this.p[i * 2] += dx; this.o[i * 2] += dx; this.p[i * 2 + 1] += dy; this.o[i * 2 + 1] += dy; } }
  // (x, y) начало, (ux, uy) куда смотрит начало, stiff: сколько первых звеньев держат это направление, force(i, k) → [ax, ay]
  step(h, x, y, ux, uy, L, stiff, drag, turn, force) {
    const { n, p, o } = this; p[0] = o[0] = x; p[1] = o[1] = y;
    for (let i = 1; i < n; i++) { const a = i * 2, f = force(i, i / (n - 1)), vx = (p[a] - o[a]) * drag, vy = (p[a + 1] - o[a + 1]) * drag; o[a] = p[a]; o[a + 1] = p[a + 1]; p[a] += vx + f[0] * h * h; p[a + 1] += vy + f[1] * h * h; const q = cl(1 - i / (stiff + 1)) * .35; if (q > 0) { p[a] += (x + ux * L * i - p[a]) * q; p[a + 1] += (y + uy * L * i - p[a + 1]) * q; } }
    for (let r = 0; r < 4; r++) for (let i = 1; i < n; i++) { const a = i * 2; let dx = p[a] - p[a - 2], dy = p[a + 1] - p[a - 1]; const l = Math.hypot(dx, dy) || 1, k = (l - L) / l, w = i === 1 ? 1 : .62; p[a] -= dx * k * w; p[a + 1] -= dy * k * w; if (i > 1) { p[a - 2] += dx * k * (1 - w); p[a - 1] += dy * k * (1 - w); } }
    // Предел изгиба: широкая лента не должна ломаться складкой
    let px = ux, py = uy; for (let i = 1; i < n; i++) { const a = i * 2; let dx = p[a] - p[a - 2], dy = p[a + 1] - p[a - 1]; const l = Math.hypot(dx, dy) || 1, m = turn * (i === 1 ? 2.2 : 1); dx /= l; dy /= l; const pl = Math.hypot(px, py) || 1; px /= pl; py /= pl; const g = Math.atan2(px * dy - py * dx, px * dx + py * dy); if (Math.abs(g) > m) { const q = Math.sign(g) * m, c = Math.cos(q), w = Math.sin(q); dx = px * c - py * w; dy = px * w + py * c; } const X = p[a - 2] + dx * L, Y = p[a - 1] + dy * L; o[a] += (X - p[a]) * .8; o[a + 1] += (Y - p[a + 1]) * .8; p[a] = X; p[a + 1] = Y; px = dx; py = dy; }
  }
  points() { const out = []; for (let i = 0; i < this.n; i++) out.push([this.p[i * 2], this.p[i * 2 + 1]]); return out; }
}
// Гладкая кривая по точкам цепочки
function smooth(p, m = 2) { const out = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let j = 0; j < m; j++) { const t = j / m, t2 = t * t, t3 = t2 * t, f = (q, w, e, r) => .5 * (2 * w + (e - q) * t + (2 * q - 5 * w + 4 * e - r) * t2 + (3 * w - q - 3 * e + r) * t3); out.push([f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])]); } } out.push(p.at(-1)); return out; }

export function createTsyts(scene, { calm = false } = {}) {
  const v = {}, vel = {}, cap = new Chain(19), cape = new Chain(12); let now = null, pose = '', since = 0, T = 0, beat = 0, flinch = 0, fresh = true, px = 0, py = 0, noseR = 0, noseV = 0, earV = 0, earR = 0, blink = 0; for (const k of KEYS) { v[k] = REST[k]; vel[k] = 0; }
  const O = { sleep: 0, glow: .3 }, mirrored = new Map(), pic = name => { const a = scene.art.get(name); if (now.face >= 0) return a; let m = mirrored.get(a); if (!m) mirrored.set(a, m = { ...a, u0: a.u1, u1: a.u0, page: a.page + 100 }); return m; };
  // Точка куклы → мир. Кувырок крутит всё вокруг пояса
  const W = (x, y) => { const c = Math.cos(v.spin), q = Math.sin(v.spin), Y = y + 230, a = x * c - Y * q, b = x * q + Y * c - 230; return [now.x + a * now.face * now.s, now.y + b * now.s]; };
  const spun = r => (r + v.spin) * now.face;
  const target = () => { const t = now.t ?? since, p = (POSES[now.pose] ?? POSES.idle)({ T, t, beat, calm }); return p; };
  let P = { mouth: 'mFlat' };

  function advance(h) {
    const want = { ...REST, ...P }; for (const k of KEYS) { const w = 13 * (SOFT[k] ?? 1.35), z = .62; if (k === 'spin') { v.spin = want.spin ? want.spin : v.spin * Math.exp(-h * 9); continue; } vel[k] += ((want[k] - v[k]) * w * w - vel[k] * 2 * z * w) * h; v[k] += vel[k] * h; }
    flinch = Math.max(0, flinch - h * 3.4); const s = now.s, f = now.face, headA = spun(v.kr), up = [Math.sin(headA), -Math.cos(headA)], hs = HEAD * v.ks * s;
    earV += ((v.ear - flinch * .8 - earR) * 260 - earV * 11) * h; earR += earV * h; noseV += ((-v.kr * .3 - vel.kx * .0009 - noseR) * 190 - noseV * 6 + flinch * (calm ? 0 : 14) * Math.sin(T * 40)) * h; noseR += noseV * h; noseR = cl(noseR, -.8, .8);
    // Колпак: сперва торчит, потом падает назад. От удара раскручивается вихрем, от грома встаёт дыбом
    const top = headAt(-4, 258), hitting = now.pose === 'hit', loud = now.pose === 'shake', L = 27 * s * Math.sqrt(v.ks);
    cap.step(h, top[0], top[1], up[0] * .94 - f * .3, up[1], L, hitting ? 0 : loud ? 9 : 3.2, .975, .42, (i, k) => { if (hitting) { const a = T * 15 - k * 7; return [Math.cos(a) * 5200 * s * k * f, -900 * s + Math.sin(a) * 2600 * s * k]; } return [(-f * 420 * (1 - k) + Math.sin(T * 2.1 + k * 5) * 260) * s, (loud ? -700 : 1500) * s * (.4 + k) + (loud && !calm ? Math.sin(T * 50 + i * 3) * 1500 * s : 0)]; });
    const nk = W(v.cx - 16, v.cy + 14), flat = now.pose === 'fly' || now.pose === 'sweep', big = now.pose === 'sweep' ? 1.4 : 1;
    cape.step(h, nk[0], nk[1], flat ? -f * .9 : -f * .32, flat ? -.1 : 1, (flat ? 38 : 25) * s, flat ? 2.5 : 3, .965, flat ? .2 : .24, (i, k) => flat ? [-f * 3100 * s, (Math.sin(T * 8.5 - k * 6.5) * 2300 * k * big - 200) * s] : now.pose === 'fall' ? [Math.sin(T * 7 - k * 5) * 1500 * s, -1900 * s] : [(-f * 330 * k + Math.sin(T * 1.8 - k * 3.4) * 330 * k + (now.pose === 'dance' ? Math.sin(beat * Math.PI) * 1500 * k : 0)) * s, 2100 * s]);
  }
  // Точка головы в координатах лепки (y вверх) → мир
  const headAt = (hx, hy) => { const a = spun(v.kr), k = HEAD * v.ks * now.s, [X, Y] = W(v.kx, v.ky), c = Math.cos(a), q = Math.sin(a), lx = hx * k * now.face, ly = -hy * k; return [X + lx * c - ly * q, Y + lx * q + ly * c]; };
  const face_ = (b, name, hx, hy, o = {}) => { const [x, y] = headAt(hx, hy), k = HEAD * v.ks * now.s; b.put(`z.${name}`, x, y, { ...O, ...o, s: (o.s ?? 1) * k, rot: spun(v.kr) + (o.rot ?? 0) * now.face, flip: (now.face < 0) !== !!o.flip }); };
  const bend = (A, B, push, n = 9) => { const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, k = Math.sign(push) * Math.min(Math.abs(push) * now.s, l * .62) * now.face, C = [(A[0] + B[0]) / 2 - dy / l * k, (A[1] + B[1]) / 2 + dx / l * k], out = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([A[0] * u * u + 2 * C[0] * u * t + B[0] * t * t, A[1] * u * u + 2 * C[1] * u * t + B[1] * t * t]); } return out; };
  const lace = (b, name, pts, k, o) => { const a = pic(`z.${name}`); b.ribbon(a, pts, typeof k === 'function' ? q => k(q) * now.s : a.W * k * now.s, { ...O, ...o }); };

  function arm(b, side, front) {
    const far = side === 'L', [ax, ay] = far ? [v.cx + 34, v.cy + 34] : [v.cx - 32, v.cy + 36], A = W(ax, ay), k = far ? .92 : 1, big = !far && P.big ? mix(1, P.big, cl((v.ks - 1) / .7)) : 1, B0 = W(v[`${side}x`], v[`${side}y`]), hold = P[`hold${side}`], shade = far ? { tint: [.78, .76, .9] } : {};
    let B = B0; if (hold) { const [hx, hy, reach, k1 = 1] = hold, r = spun(v[`${side}r`]), [X, Y] = headAt(hx, hy), m = reach * .56 * big * now.s; B = [mix(B0[0], X - Math.sin(r) * m, k1), mix(B0[1], Y + Math.cos(r) * m, k1)]; }
    lace(b, 'arm', bend(A, B, v[`${side}a`]), q => mix(38, 52 * big, q) * k, shade);
    if (!far && P.pillow) { const r = v.Rr, u = W(v.Rx + Math.sin(r) * 74, v.Ry - Math.cos(r) * 74); b.put('z.pillow', u[0], u[1], { ...O, s: .86 * now.s, rot: spun(r + .2), flip: now.face < 0 }); }
    b.put(`z.${P[`grip${side}`] ?? 'hOpen'}`, B[0], B[1], { ...O, ...shade, s: .56 * k * big * now.s, rot: spun(v[`${side}r`]), flip: (now.face < 0) !== !far });
  }
  function leg(b, side) { const far = side === 'l', A = W(v.hx + (far ? 17 : -17), v.hy + 4), B = W(v[`${side}x`], v[`${side}y`]), shade = far ? { tint: [.78, .76, .9] } : {}; lace(b, 'leg', bend(A, B, far ? -14 : -18, 7), q => mix(54, 62, q), shade); b.put('z.slip', B[0], B[1], { ...O, ...shade, s: .62 * now.s, rot: spun(v[`${side}r`]), flip: now.face < 0 }); }
  function eye(b, x, y, e, lid, side) {
    const d = P.dizzy, [ex, ey] = headAt(x, y), k = HEAD * v.ks * now.s * e; face_(b, 'eye', x, y, { s: e });
    let gx = 0, gy = 0; if (d) { const a = T * 13 * side; gx = Math.cos(a) * 14; gy = Math.sin(a) * 14; } else { const l = now.look ?? [ex + now.face * 400, ey]; const dx = l[0] - ex, dy = l[1] - ey, n = Math.hypot(dx, dy) || 1, m = 15 * cl(n / 90); gx = dx / n * m; gy = dy / n * m; }
    const wide = cl(1 - lid * 1.2); b.put('z.pupil', ex + gx * k, ey + gy * k, { ...O, s: k * mix(1.02, d ? .62 : .72, wide) * (1 + .1 * flinch) });
    const amount = mix(.3, 1.74, cl(lid - flinch * .4 + blink)); face_(b, 'lid', x, y + 39 * e, { s: e * 1.02, sy: amount, rot: v.tilt * side });
  }
  // Колпак позади тела: его начало прикрывает опушка
  function hat(b) {
    const k0 = v.ks * HEAD, pts = smooth(cap.points(), 3); lace(b, 'cap', pts, q => mix(152, 34, q ** .62) * k0 * (q < .06 ? .92 + q * 1.3 : 1)); const e = pts.at(-1), g = pts.at(-6), r = Math.atan2(-(e[0] - g[0]), e[1] - g[1]); b.put('z.tassel', e[0], e[1], { ...O, s: .62 * now.s * Math.sqrt(v.ks), rot: r });
  }
  function head(b) {
    face_(b, 'ear', 66, 122, { s: .72, flip: true, rot: -earR * .8, tint: [.78, .76, .9] });
    const neck = bend(W(v.cx + 2, v.cy + 12), headAt(10, 20), 8, 5); lace(b, 'neck', neck, .84);
    face_(b, 'head', 0, 0); eye(b, 45, 148, .74, v.lid2, 1); eye(b, -17, 146, .92, v.lid1, -1);
    face_(b, P.mouth, 9, 36, { s: P.mouth === 'mSmile' ? .92 : .86, sy: v.jaw, rot: .05 });
    face_(b, 'nose', 22, 140, { s: .84, rot: noseR }); face_(b, 'mask', -5, 233, { s: .86, rot: -.05 }); face_(b, 'brow', 46, 188 + v.brow * 14, { s: .84, rot: -v.frown * .55, flip: true }); face_(b, 'brow', -20, 192 + v.brow * 16, { s: 1.04, rot: v.frown * .55 });
    face_(b, 'rim', -5, 264, { s: .98, rot: -.03 }); face_(b, 'ear', -56, 120, { rot: earR });
  }
  function star(b) { const n = 5; for (let i = 0; i < n; i++) { const a = T * 5 + i / n * TAU, [x, y] = headAt(Math.cos(a) * 150, 236 + Math.sin(a) * 34), z = .7 + .3 * Math.sin(a); b.put('z.star', x, y, { sleep: 0, glow: 1.25, s: (.5 + .22 * z) * now.s, rot: T * 3 + i }); } }

  return {
    act(o) { if (!o) { now = null; fresh = true; return; } if (o.pose !== pose) { pose = o.pose; since = 0; } now = { s: 1, look: null, ...o, face: o.face < 0 ? -1 : 1 }; },
    event(e) { const k = LOUD[e.type]; if (k) flinch = Math.min(1.4, Math.max(flinch, k)); },
    update(dt, ctx = {}) {
      if (dt > 0) T += dt; beat = ctx.beat ?? T * 2; if (!now) return; since += dt; blink = Math.max(0, 1 - Math.abs((T % 3.7) - .1) / .09); if (P.dizzy || now.pose === 'hush') blink = 0;
      P = target(); if (fresh) { fresh = false; for (const k of KEYS) { v[k] = P[k] ?? REST[k]; vel[k] = 0; } px = now.x; py = now.y; const h = headAt(-4, 258), c = W(v.cx - 16, v.cy + 14); cap.set(h[0], h[1], -now.face * .8, .3, 27 * now.s); cape.set(c[0], c[1], -now.face * .5, .85, 36 * now.s); for (let i = 0; i < 90; i++) advance(1 / 90); }
      if (Math.hypot(now.x - px, now.y - py) > 500 * now.s) { cap.move(now.x - px, now.y - py); cape.move(now.x - px, now.y - py); } px = now.x; py = now.y;
      const n = Math.min(8, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) advance(dt / n);
    },
    actors(b) {
      if (!now) return; const c = smooth(cape.points(), 4); lace(b, 'cape', c, q => mix(96, now.pose === 'fly' || now.pose === 'sweep' ? 270 : 250, Math.min(1, q * 1.5) ** .75)); hat(b); const ears = now.pose === 'shake'; if (!ears) arm(b, 'L'); leg(b, 'l'); leg(b, 'r');
      const top = W(v.cx, v.cy), hip = W(v.hx, v.hy + 34); lace(b, 'torso', bend(top, hip, -v.belly - 6, 10), .8);
      const [kx, ky] = W(v.cx + 4, v.cy + 14); const front = now.pose === 'hush' || now.pose === 'shake'; if (!front) arm(b, 'R'); head(b); b.put('z.knot', kx, ky, { ...O, s: .6 * now.s, rot: spun(.1), flip: now.face < 0 }); if (ears) arm(b, 'L'); if (front) arm(b, 'R');
      if (P.dizzy) star(b);
    },
    // Тёмная волна: стена клубящейся ваты слева. x: где её передний край, y0 и y1 верх и низ экрана, t: время
    wave(b, x, y0, y1, t) { wave(b, x, y0, y1, t, calm); },
  };
}

const hash = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function wave(b, x, y0, y1, t, calm) {
  const H = y1 - y0, V = { sleep: 0, glow: .55 }, edge = y => { const u = y / 210; return 58 * Math.sin(u + t * 1.7) + 34 * Math.sin(u * 2.3 - t * 2.6) + 70 * Math.sin((y - y0) / H * Math.PI) - 40; };
  // Мягкая дымка перед кромкой
  for (let i = 0; i < 4; i++) { const y = y0 + H * (i + .5) / 4; b.put('z.soft', x + edge(y) - 30, y, { ...V, s: 1.9 + .2 * Math.sin(t * 1.3 + i * 2), tint: [.2, .16, .36], alpha: .8 }); }
  // Толща: тёмная заливка и медленные клубы
  b.put('z.dark', x - 1330, (y0 + y1) / 2, { ...V, sx: 2200 / 128, sy: (H + 500) / 128 });
  const put = (n, back, size, seed, spd, tone) => { const gap = H / n; for (let i = -1; i <= n + 1; i++) { const q = ((i * gap + t * spd * (calm ? .5 : 1)) % (H + gap * 2) + H + gap * 2) % (H + gap * 2) - gap, y = y0 + q, id = Math.round(i + seed), h = hash(id), br = 1 + .07 * Math.sin(t * 2.3 + h * 9); b.put(h < .5 ? 'z.puffA' : 'z.puffB', x - back + edge(y) + (h - .5) * 70, y, { ...V, s: size * (.85 + h * .4) * br, flip: hash(id + 9) < .5, rot: (h - .5) * .7 + .12 * Math.sin(t * 1.4 + h * 20), tint: tone }); } };
  put(4, 370, 2, 20, -36, [.44, .41, .6]);
  // Глаза в глубине: моргают вразнобой
  for (let i = 0; i < 7; i++) { const h = hash(i + 60), y = y0 + H * ((i + .5) / 7) + Math.sin(t * .9 + i * 2) * 26, X = x - 150 - 190 * hash(i + 80) + edge(y), bl = Math.min(1, Math.abs(((t * .6 + h * 5) % 3) - .12) * 9), s = .75 + .75 * h; for (const k of [-1, 1]) b.put('z.weye', X + k * 46 * s, y + k * 6, { ...V, glow: 1.12, s: s * (k > 0 ? 1 : .84), sy: Math.max(.12, bl), rot: .12 * Math.sin(t + i) }); }
  put(7, 170, 1.25, 0, 52, [.68, .65, .82]);
  // Лапки тянутся вперёд по очереди
  for (let i = 0; i < 6; i++) { const h = hash(i + 30), y = y0 + H * ((i + .3 + h * .4) / 6), a = (t * (.5 + h * .3) + h * 3) % 1.6, r = a < .5 ? ease(a / .5) : 1 - ease(cl((a - .7) / .6)), X = x + edge(y) - 60, reach = 40 + 210 * r, bob = Math.sin(t * 3 + i * 2) * 26, A = [X - 90, y], B = [X + reach, y + bob], pts = []; for (let j = 0; j <= 6; j++) { const k = j / 6; pts.push([mix(A[0], B[0], k), mix(A[1], B[1], k * k) + Math.sin(k * 3 + t * 4 + i) * 9 * k]); } for (let j = 0; j < 6; j++) b.put('z.puffB', pts[j][0] + 12, pts[j][1], { ...V, s: mix(.5, .3, j / 5), flip: j % 2 > 0, rot: .3 * Math.sin(j * 1.7 + i), tint: [.8, .78, .92] }); b.put('z.paw', B[0] - 14, B[1], { ...V, s: .9 + h * .35, rot: Math.atan2(B[1] - pts[4][1], B[0] - pts[4][0]) * .6 + Math.sin(t * 5 + i) * .1, flip: false, sy: i % 2 ? -1 : 1 }); }
  for (let i = 0; i < 9; i++) { const h = hash(i + 7), y = y0 + H * ((i + h) / 9), k = (t * (.7 + h * .5) + h) % 1; b.put('z.wisp', x + edge(y) - 40 + k * 90, y - 30 * k, { ...V, s: (.7 + h * .5) * (1 - k * .5), rot: -.3 + h * .6 + k * .5, alpha: Math.min(1, (1 - k) * 2.2, k * 6) }); }
  put(9, 60, .82, 100, -70, [.86, .83, .95]);
}

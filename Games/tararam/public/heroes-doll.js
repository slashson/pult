// Кукла: берёт позу, считает кости, верёвочки и мимику и складывает список деталей. Рисуется список дважды: тёмная кромка, потом краски.
import { floorAt, floor as found } from './sim-ground.js';
import { Rope, smooth, points } from './heroes-rope.js';
import { POSES, NUM, EASE, CYCLE, reset } from './heroes-pose.js';

const { sin, cos, abs, max, min, PI, hypot, atan2, floor, exp, sign } = Math, TAU = PI * 2, RAD = PI / 180;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = n => { const x = sin(n * 127.1 + 11.7) * 43758.5453; return x - floor(x); };
const HEADS = [-68, -42, -20, 0, 20, 42, 68], BODIES = [-42, -20, 0, 20, 42], nearest = (list, v) => { let n = 0; for (let i = 1; i < list.length; i++) if (abs(list[i] - v) < abs(list[n] - v)) n = i; return n; };

// Мерки. y вверх от таза или от подошв, x вперёд
const LOOK = [
  { id: 't', size: 1.18, hip: 43, neck: [1.5, 27], head: [4, 18], big: 1.1, should: [4.5, 19], hipX: 4.5, hipY: -6, ankle: 13, toe: 21, arm: [14, 31], leg: [17, 38], mid: 58, eye: [8.4, 6.6, 15.2, 10.4], far: [2.7, 3.6, -.8], iris: 1, brow: 16.5, cuff: .72, boot: 1, fist: 1, collar: [.76, 25], knot: [9, 24], ears: [12.5, 17, -3], ball: 1.14 },
  { id: 'r', size: 1.14, hip: 48, neck: [15, 9], head: [7, 17], big: 1, should: [15, 5], hipX: 11, hipY: -20, ankle: 16, toe: 25, arm: [21, 27], leg: [25, 18], mid: 54, eye: [8.2, 6.4, 15.6, 8.6], far: [2.6, 2.3, -1.6], iris: .92, brow: 12, cuff: 1, boot: 1, fist: 1, collar: [1.2, 12], knot: [18, 9], ball: 1.08 },
];
const mul = (m, a, b, c, d, e, f, o) => { const [A, B, C, D, E, F] = m; o[0] = A * a + C * b; o[1] = B * a + D * b; o[2] = A * c + C * d; o[3] = B * c + D * d; o[4] = A * e + C * f + E; o[5] = B * e + D * f + F; return o; };

export class Doll {
  constructor(i, { calm = false } = {}) {
    Object.assign(this, { i, calm, L: LOOK[i], now: reset({}, i), from: reset({}, i), goal: reset({}, i), pose: '', age: 0, turn: 1, clock: i * 1.37, cyc: 0, sq: 0, sqv: 0, tilt: 0, flip: 0, spin: 0, heat: 0, peek: 0, blink: 1 + i, blinks: 0, five: null, ready: false, ops: [], n: 0, M: [1, 0, 0, 1, 0, 0], path: [], pathT: 0, power: 0, bub: 0, whip: 0, hidden: false, lids: '', lift: 0, under: 0, zoom: 1 });
    this.scarf = i ? [new Rope(8, 13), new Rope(7, 10)] : [new Rope(8, 12.5), new Rope(5, 9)]; this.scarfP = [points(22), points(i ? 19 : 13)]; this.limbs = Array.from({ length: 4 }, () => points(8));
    if (!i) { this.ears = [new Rope(6, 17), new Rope(6, 17)]; this.earP = [points(16), points(16)]; this.tail = new Rope(11, 16.5); this.tailA = points(61); this.tailP = points(61); this.shades = Array.from({ length: 4 }, () => points(61)); this.shadeN = 0; }
    else this.puffs = Array.from({ length: 6 }, (_, k) => ({ x: 0, y: 0, vx: 0, vy: 0, a: [2.5, 3.25, 4.0, 1.9, 5.1, .9][k], r: [.95, .9, .75, .8, .62, .5][k] }));
  }
  reset() { this.ready = false; this.pose = ''; this.n = 0; this.path.length = 0; this.sq = this.sqv = this.flip = this.heat = 0; for (const r of [...this.scarf, ...(this.ears ?? []), this.tail]) if (r) r.fresh = true; }
  kick(v) { this.sqv += v; }                       // сплющить (минус) или вытянуть (плюс)

  /* ---------- список деталей ---------- */
  op() { return this.ops[this.n] ? this.ops[this.n++] : (this.ops[this.n++] = { m: [1, 0, 0, 1, 0, 0], name: '', pts: null, width: 0, tint: null, line: true, glow: .2, from: 0, to: 1, alpha: 1 }); }
  // Картинка в местных координатах куклы: x вправо, y вниз
  put(name, x, y, rot = 0, sx = 1, sy = sx, tint = null, line = true) { const o = this.op(), c = cos(rot), s = sin(rot); mul(this.M, c * sx, s * sx, -s * sy, c * sy, x, y, o.m); o.name = name; o.lay = this.lay; o.pts = null; o.tint = tint; o.line = line; o.glow = .5; o.alpha = 1; return o; }
  tape(name, pts, width, tint = null, line = true) { const o = this.op(); o.name = name; o.lay = this.lay; o.pts = pts; o.width = width * this.zoom; o.tint = tint; o.line = line; o.glow = .5; o.from = 0; o.to = 1; o.alpha = 1; return o; }
  at(x, y, out) { const m = this.M; out[0] = m[0] * x + m[2] * y + m[4]; out[1] = m[1] * x + m[3] * y + m[5]; return out; }

  update(dt, h, ctx, pal) {
    if (dt <= 0 && this.ready) return; const { L, i, now, goal } = this, d = this.d ??= { hash: n => hash(n + i * 31) };
    this.clock += dt; const same = h.pose === this.pose; if (!same) { for (const k of NUM) this.from[k] = now[k]; this.age = 0; this.was = this.pose; this.pose = h.pose; }
    this.age += dt; this.hidden = h.pose === 'pipe'; const speed = abs(h.vx);
    /* поворот, наклон, бег */
    const turnTo = h.face < 0 ? -1 : 1; this.turn += cl(turnTo - this.turn, -dt * 17, dt * 17); if (!this.ready) this.turn = turnTo; const T = sin(this.turn * PI / 2), sg = this.turn >= 0 ? 1 : -1;
    const slope = h.ground || h.pose === 'grind' ? cl(h.slope, -.9, .9) : 0; this.tilt += (slope - this.tilt) * min(1, dt * 22);
    this.run = (this.run ?? h.run) + (min(1.1, speed / 620) - (this.run ?? h.run)) * min(1, dt * 16); this.cyc += speed * dt / CYCLE[i](this.run) / L.size;
    if (h.land > (this.felt ?? 0) + .12) this.kick(-5 - 10 * h.land); this.felt = h.land;                   // приземлился, на голову прыгнули, батут
    this.sqv += (-this.sq * 1150 - this.sqv * 24) * dt; this.sq += this.sqv * dt; if (abs(this.sq) > .6) { this.sq = sign(this.sq) * .6; this.sqv = 0; }
    /* поза: из прежней в новую */
    Object.assign(d, { h, t: h.t, beat: ctx.beat, run: this.run, cyc: this.cyc, clock: this.clock, pal, calm: this.calm }); reset(goal, i); POSES[i][h.pose]?.(goal, d);
    if (!i) { // друг сразу за спиной: уши вверх, чтобы не закрывать ему лицо
      const back = pal && pal.pose !== 'pipe' ? (h.x - pal.x) * h.face : 0, near = back > 20 && back < 190 && abs(h.y - pal.y) < 110 ? 1 : 0; this.crowd = (this.crowd ?? 0) + (near - (this.crowd ?? 0)) * min(1, dt * 9); goal.e1 = mix(goal.e1, min(goal.e1, .42), this.crowd); goal.e2 = mix(goal.e2, min(goal.e2, .08), this.crowd);
    }
    const k = this.ready ? cl(this.age / (EASE[h.pose] ?? .1)) : 1, e = 1 - (1 - k) ** 2.2; for (const q of NUM) now[q] = mix(this.from[q], goal[q], e); if (k >= .35 || !this.ready) { now.ha = goal.ha; now.hb = goal.hb; } now.mouth = goal.mouth; now.eyes = goal.eyes;
    this.power += ((h.power ? 1 : 0) - this.power) * min(1, dt * 6); this.bub += ((h.pose === 'bubble' ? 1 : 0) - this.bub) * min(1, dt * (h.pose === 'bubble' ? 12 : 60));
    const hot = { shot: 1, bac: .85, plukh: h.t > .1 ? .8 : 0 }[h.pose] ?? (h.pose === 'ball' ? ss(420, 850, speed) * .7 : 0); this.heat += (max(hot, this.power * ss(90, 420, hypot(h.vx, h.vy)) * .85) - this.heat) * min(1, dt * (hot > this.heat ? 40 : 7));
    if (this.flip > 0) this.flip = max(0, this.flip - dt / .52); if (h.pose !== 'jump' && h.pose !== 'fall') this.flip = 0;
    this.follow(dt, h);
    this.n = this.lay = this.tailN = 0; this.zoom = 1; if (this.hidden) { this.ready = false; return; }
    const curled = h.pose === 'ball' || h.pose === 'shot', col = this.col; this.look(dt, h, now);
    if (curled) this.ball(dt, h, ctx, col, T); else this.body(dt, h, ctx, col, T, sg, now);
    this.ready = true;
  }

  // Моргает сам: полузакрыт, закрыт, полузакрыт
  look(dt, h, o) { this.blink -= dt; if (this.blink < 0) { this.blinks++; this.blink = 1.4 + hash(this.blinks + this.i * 17) * 3.2; if (hash(this.blinks * 3 + this.i) < .25) this.blink = .28; } const b = this.blink; this.lids = o.eyes || (b < .035 || b > .1 && b < .14 ? 'Half' : b <= .1 ? 'Shut' : ''); }

  // Где только что был: из этого шлейф
  follow(dt, h) { const { path } = this, y = h.y - (h.pose === 'ball' || h.pose === 'shot' ? 40 : 54); this.pathT += dt; if (path.length && hypot(h.x - path[0][0], y - path[0][1]) > 400) path.length = 0; if (!path.length || this.pathT > 1 / 61) { this.pathT = 0; if (path.length < 15) path.unshift([h.x, y]); else { const p = path.pop(); p[0] = h.x; p[1] = y; path.unshift(p); } } else { path[0][0] = h.x; path[0][1] = y; } }

  /* ---------- стоит, бежит, летит ---------- */
  body(dt, h, ctx, col, T, sg, o) {
    const { L, i, M } = this, id = L.id, air = !h.ground, st = cl(o.sq + this.sq, -.46, .5), sy = (1 + st) * L.size, sx = (1 + st) ** -.62 * L.size;
    const bub = this.bub, zoom = this.zoom = 1 - (i ? .26 : .37) * bub, th = this.tilt, flip = this.flip > 0 ? (1 - this.flip ** 2) * TAU : 0, rot = (o.rot + flip) * sg, mid = L.mid;
    // вся кукла: место, наклон земли, кувырок вокруг середины, растяжение от подошв
    { const c = cos(th), s = sin(th), cr = cos(rot), sr = sin(rot); let A = [c, s, -s, c, h.x, h.y - this.lift]; if (rot) A = mul(A, cr, sr, -sr, cr, -sr * mid, -mid + cr * mid, []); mul(A, sx * zoom, 0, 0, sy * zoom, 0, bub ? -(52 - 58 * L.size * zoom) * bub : 0, M); }
    const lean = rot + th, byaw = o.byaw * T, yaw = o.yaw * T, front = 1 - min(1, abs(byaw) / 42), br = o.br * T - th * .55, cb = cos(br), sb = sin(br);
    const px = o.x * T, py = -L.hip - o.u, B = (x, y, q) => { q[0] = px + x * cb + y * sb; q[1] = py + x * sb - y * cb; return q; }; // точка на теле: x вправо, y вверх от таза
    const sway = i ? 1 + o.puff * .62 : 1;
    // голова
    const nk = B(L.neck[0] * T * (i ? 1 : 1), L.neck[1] + (i ? o.puff * 9 : 0), [0, 0]), hr = o.hr * T + br * .55 + th * .2, hx = nk[0] + (L.head[0] + o.hx) * T + br * 9, hy = nk[1] - L.head[1] - o.hu, ch = cos(hr), sh = sin(hr), Z = L.big, H = (x, y, q) => { q[0] = hx + (x * ch + y * sh) * Z; q[1] = hy + (x * sh - y * ch) * Z; return q; };
    // верёвочки: корни в мире
    const w = this.w ??= [[0, 0], [0, 0], [0, 0], [0, 0]], fl = h.pose === 'grind' || h.pose === 'bubble' ? null : this.earth(dt, h, ctx.sim);
    if (dt > 0 || !this.ready) this.ropes(dt, h, o, { B, H, lean, T, sg, br, hr, yaw, fl, w, bub });
    /* ---------- порядок: дальнее, тело, ближнее ---------- */
    const shX = -mix(L.should[0], i ? 22 : 8, front) * sg, shX2 = mix(L.should[0] * 1.15, i ? 22 : 8, front) * sg;
    const sA = B(shX * (i ? sway : 1), L.should[1], [0, 0]), sB = B(shX2 * (i ? sway : 1), L.should[1] + 1, [0, 0]);
    const hA = [sA[0] + o.ax * T * (i ? sway : 1), sA[1] - o.au], hB = [sB[0] + o.bx * T * (i ? sway : 1), sB[1] - o.bu];
    if (h.pose === 'five' && this.five && h.t > .05) { const p = this.unat(this.five[0], this.five[1]), q = ss(.05, .13, h.t); hA[0] = mix(hA[0], p[0] - 9 * sg, q); hA[1] = mix(hA[1], p[1] + 2, q); }
    const wide = 6 * (1 - abs(T)), lA = B(-L.hipX * sg * (front > .5 ? 1.3 : 1), L.hipY, [0, 0]), lB = B(L.hipX * sg * (front > .5 ? 1.3 : 1), L.hipY, [0, 0]);
    const fA = this.foot(o.fx * T - wide * sg, o.fu, o.fr * T, h), fB = this.foot(o.gx * T + wide * sg, o.gu, o.gr * T, h), DIM = this.dim, boot = this.turn < -.35 ? 0 : this.turn > .35 ? 2 : 1;
    if (!i) this.tailOps(o, h); this.tailN = this.n;
    this.tape('h.scarf', this.scarfP[0], SCARF, col);
    this.limb(3, sB, hB, L.arm, -1, sg, `h.${id}Arm`, DIM); this.hand(o.hb, sB, hB, o.bw, sg, i ? this.colDim : PAWDIM, DIM, 3);
    this.limb(1, lB, fB, L.leg, 1, sg, `h.${id}Leg`, DIM); this.put(`h.${id}Boot${boot}`, fB[0], fB[1], fB[2], L.boot, L.boot, DIM);
    if (i) this.wool(dt, o, B, sway, br);
    const near = () => { this.limb(0, lA, fA, L.leg, 1, sg, `h.${id}Leg`, null); this.put(`h.${id}Boot${boot}`, fA[0], fA[1], fA[2], L.boot); };
    if (i) near(); else this.lay = 1;
    if (i) this.lay = 1, this.put('h.rBody', ...B(0, 2 + o.puff * 6, [0, 0]), br, .9 * sway * (1 + .03 * this.sq), .9 * (1 + o.puff * .5)); else this.put(`h.tBody${nearest(BODIES, byaw)}`, px, py, br);
    if (!i) this.lay = 2, near();
    if (!i) { this.lay = 3; const e = this.turn >= 0 ? [1, 0] : [0, 1]; for (const n of e) this.tape('h.tEar', this.earP[n], 43, n === e[0] ? DIM : null); }
    this.lay = 4; this.tape('h.scarf', this.scarfP[1], i ? SCARF : 21, col); this.put('h.collar', ...B(L.neck[0] * T * .9, L.collar[1] + (i ? o.puff * 8 : 0), [0, 0]), br * .8, L.collar[0], L.collar[0] * .92, col);
    this.lay = 5; this.head(o, hx, hy, hr, yaw, sg, T);
    this.lay = 6; this.limb(2, sA, hA, L.arm, -1, sg, `h.${id}Arm`, null); this.hand(o.ha, sA, hA, o.ar, sg, i ? col : PAW, null, 2); if (i) this.put('h.rPuff', sA[0] + 1 * sg, sA[1] - 1, br + .4, .78, .7, null, false);
  }
  // Земля вокруг: хвост и шарф ложатся на неё, а не сквозь. Тринадцать проб за кадр, между ними по прямой
  earth(dt, h, sim) {
    if (!sim?.ground) return h.ground ? x => h.y + (x - h.x) * Math.tan(h.slope || 0) : null; const G = this.soil ??= new Float64Array(13), x0 = h.x - 6 * 38; if (dt > 0 || !this.ready) for (let j = 0; j < 13; j++) { const x = x0 + j * 38; G[j] = floorAt(sim, x, h.y - 84, h.y + 300, x, h.y - 84) ? found.y : 1e9; }
    return x => { const u = cl((x - x0) / 38, 0, 11.99), j = floor(u), a = G[j], b = G[j + 1]; return a > 1e8 || b > 1e8 ? (u - j < .5 ? a : b) : mix(a, b, u - j); };
  }
  unat(x, y) { const m = this.M, D = m[0] * m[3] - m[1] * m[2], dx = x - m[4], dy = y - m[5]; return [(dx * m[3] - dy * m[2]) / D, (dy * m[0] - dx * m[1]) / D]; }
  // Подошва в (x, u): вернёт щиколотку и поворот. Носок и пятка не проваливаются
  foot(x, u, r, h) { const { ankle, toe } = this.L, f = abs(r), dig = (r * (this.turn >= 0 ? 1 : -1) > 0 ? sin(min(f, 1.5)) * toe : sin(min(f, 1.5)) * 8) * cl(1 - u / 16); return [x, -u - ankle * cos(min(f, 1.2)) - dig, r]; }
  // Рука или нога: мягкая трубка с локтем
  limb(n, a, b, [width, len], kind, sg, name, tint) {
    const p = this.limbs[n], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, over = max(0, len - l), bend = Math.sqrt(over * (len + l)) * .62; let nx = -dy / l, ny = dx / l; // локоть назад и вниз, колено вперёд
    if (kind > 0 ? nx * sg < 0 : ny + -nx * sg * .5 < 0) { nx = -nx; ny = -ny; } const cx = (a[0] + b[0]) / 2 + nx * bend, cy = (a[1] + b[1]) / 2 + ny * bend, m = p.length - 1;
    for (let j = 0; j <= m; j++) { const t = j / m, u = 1 - t; this.at(u * u * a[0] + 2 * u * t * cx + t * t * b[0], u * u * a[1] + 2 * u * t * cy + t * t * b[1], p[j]); } p.end = atan2(b[1] - cy, b[0] - cx);
    const thin = l > len ? (len / l) ** .4 : 1; this.tape(name, p, width * thin * this.L.size, tint);
  }
  hand(kind, a, b, r, sg, col, dim, n) { const { L } = this, dir = this.limbs[n].end - PI / 2, rot = dir + r * sg, s = L.fist; if (this.i) this.put('h.cuff', b[0] - cos(this.limbs[n].end) * 1, b[1] - sin(this.limbs[n].end) * 1, dir, L.cuff, L.cuff, dim); this.put(`h.${L.id}${kind}`, b[0], b[1], rot, s * sg, s, col); if (!this.i) return; const c = this.ops[this.n - 2]; this.ops[this.n - 2] = this.ops[this.n - 1]; this.ops[this.n - 1] = c; }

  head(o, x, y, r, yaw, sg, T) {
    const { L } = this, id = L.id, n = nearest(HEADS, yaw), a = HEADS[n] * RAD, c = cos(a), s = sin(a), [ex, ey, ez, eh] = L.eye, cr = cos(r), sr = sin(r), Z = L.big, at = (u, v) => [x + (u * cr + v * sr) * Z, y + (u * sr - v * cr) * Z]; const lids = this.lids, dir = sign(T) || 1;
    this.put(`h.${id}Head${n}`, x, y, r, Z); if (o.mouth) this.put(`h.${id}M${o.mouth}${n}`, x, y, r, Z, Z, null, o.mouth === 'Open');
    if (lids === 'Wide') this.put(`h.${id}LWide${n}`, x, y, r, Z, Z, null, false);
    if (lids !== 'Shut' && lids !== 'Joy' && lids !== 'Ouch') for (const q of [-1, 1]) {
      const vx = q * ex * c + (ez + 3.6) * s, fore = cl(cos(a + .26 * q), .42, 1); if (abs(HEADS[n]) > 60 && q * a > 0 && 0) continue; const [gx, gy, g0] = L.far, wide = lids === 'Wide' ? 1.2 : 1, u = vx + o.lx * dir * gx * fore * wide, v = ey + g0 + o.ly * gy * wide + (lids === 'Wide' ? .8 : 0);
      this.put(`h.${id}Iris`, ...at(u, v), r, Z * L.iris * fore * (lids === 'Wide' ? .8 : 1), Z * L.iris * (lids === 'Wide' ? .8 : 1), null, false).glow = .5;
    }
    if (lids && lids !== 'Wide') this.put(`h.${id}L${lids}${n}`, x, y, r, Z, Z, null, false);
    for (const q of [-1, 1]) { const vx = q * (ex + .8) * c + (ez + 1.5) * s, fore = cl(cos(a + .3 * q), .5, 1); this.put(`h.${id}Brow`, ...at(vx, ey + L.brow + o.bh - (lids === 'Shut' || lids === 'Ouch' ? 2 : 0)), r - q * o.ba * .9 + q * .1, -q * fore * (this.i ? .92 : .8), this.i ? .92 : .8, null, false); }
  }

  /* ---------- всё, что болтается ---------- */
  ropes(dt, h, o, { B, H, lean, T, sg, br, hr, yaw, fl, w, bub }) {
    const { L, i } = this, g = bub > .5 ? 200 : 1, time = this.clock, t2 = this.ready ? dt : 0, flat = 1 - abs(T), wind = sin(time * 1.3) * 60 + sin(time * 3.1) * 25;
    // шарф: чистая верёвочка на ветру
    for (const n of [0, 1]) { const r = this.scarf[n], gone = ss(180, 480, hypot(h.vx, h.vy)), p = this.at(...B((i ? -4 : -3) * T + (n ? (i ? 15 : 5) * T * (1 - 1.3 * gone) : 0), L.knot[1] + (i ? (n ? -4 : 6) + o.puff * 8 : n ? -1 : 2), w[0]), w[1]); r.aim(p[0], p[1], k => PI / 2 + sg * (.35 + .25 * k)); const v = min(1, hypot(h.vx, h.vy) / 500); r.step(t2, { k0: 0, k1: 0, bend: .42, g: bub > .5 ? 60 : 1250, d: 5.2, wx: wind - sg * (bub > .5 ? 0 : n ? 210 : 270), wy: bub > .5 ? 0 : -(n ? 250 : 330) * ss(220, 560, abs(h.vx)), floor: fl, shake: 5 + v * 10, time: time + n * 1.7, calmer: .1, len: L.size * this.zoom }); smooth(r.p, this.scarfP[n], 3); }
    if (i) return;
    const c = cos(yaw * RAD), s = sin(yaw * RAD), [ex, ey, ez] = L.ears;
    for (const n of [0, 1]) {
      const q = n ? 1 : -1, nw = (1 - q * T) / 2, e = mix(o.e2, o.e1, nw), r = this.ears[n], p = this.at(...H(q * ex * c + ez * s, ey, w[0]), w[1]), base = -PI / 2 + lean + hr * .8, sp = q * .34 * c * (.4 + flat); r.aim(p[0], p[1], k => base - T * (e + o.ec * (k - .15) * 1.3) + sp + q * .25 * flat * k, L.size * this.zoom);
      const beat = 0; r.step(t2, { k0: 620 * o.ek, k1: 120 * o.ek, g: 260 * g / max(g, 1), d: 7, wx: wind * .3, len: L.size * this.zoom, shake: .8 + min(1, abs(h.vx) / 600) * 9, time: time * 1.4 + n * 2, bend: .36 }); smooth(r.p, this.earP[n], 3);
    }
    // хвост: форма от позы, упругость своя. На пропеллере конец ходит по кругу
    const p = this.at(...B(-8 * T, 1, w[0]), w[1]), len = mix(o.tl, (L.hip + o.u) / 165, cl(o.coil)) * L.size * this.zoom, tb = br * .5 + lean, tw = o.tk; this.spin += dt * (h.pose === 'glide' ? 25 : 2.2 + 5 * abs(this.sq)); this.prop = (this.prop ?? 0) + ((h.pose === 'glide' ? 1 : 0) - (this.prop ?? 0)) * min(1, dt * 14);
    const up = T >= 0 ? k => PI + o.ta + o.tc * (k - .12) * (k < .5 ? .75 : 1) + tb : k => -o.ta - o.tc * (k - .12) * (k < .5 ? .75 : 1) + tb; this.tail.aim(p[0], p[1], up, len);
    this.tail.step(t2, { k0: 420 * tw, k1: 75 * tw, g: 120, d: 5 + tw, wx: 0, len, floor: tw > 2 ? null : fl, pad: 21, shake: 1.5 * (1 - o.coil), time, bend: this.pose === 'bac' ? 9 : .5, snap: this.pose === 'bac' ? .55 : o.coil * .8 }); smooth(this.tail.p, this.tailA, 6);
    this.whip = h.pose === 'bac' ? 1 : max(0, this.whip - dt * 9); if (h.pose === 'bac') this.lash(h.t, p, T, len, tb); else this.swing = 0; this.coils(o.coil, h);
  }
  // Удар хвостом: из-за спины через голову вперёд, конец запаздывает. Тени это тот же взмах чуть раньше
  lash(t, p, T, len, tb) {
    this.swing = 1; const s = T >= 0 ? 1 : -1; for (let g = 0; g < 4; g++) {
      const q = max(0, t - g * .011), k = cl(q / .085), e = k * k * (3 - 2 * k), hit = ss(.085, .16, q), a = mix(.55, PI + .1, e) - .12 * hit, lag = -2.1 * sin(k * PI) - .25 + .6 * hit, L = len * (.92 + .22 * sin(k * PI) + .06 * e), out = g ? this.shades[g - 1] : this.tailA, n = out.length; let x = p[0], y = p[1];
      for (let j = 0; j < n; j++) { out[j][0] = x; out[j][1] = y; const u = j / (n - 1), f = PI + a + lag * u * u, st = 165 * L / (n - 1); x += cos(f) * s * st; y += sin(f) * st; }
    }
    const r = this.tail, A = this.tailA; for (let i = 0; i < r.n; i++) { const a = A[i * 6], q = r.p[i]; q[0] = a[0]; q[1] = a[1]; } r.v.fill(0);
  }
  // Пружина: ось хвоста, вокруг неё виток за витком
  coils(coil, h) {
    const A = this.tailA, P = this.tailP, n = A.length, c = coil * (1 - this.prop), R = 21 * c, prop = this.prop; this.coil = c;
    if (!this.swing && dtShade(this)) { const s = this.shades[this.shadeN++ % 4]; for (let j = 0; j < n; j++) { s[j][0] = P[j][0]; s[j][1] = P[j][1]; } }
    for (let j = 0; j < n; j++) {
      const k = j / (n - 1), a = A[max(0, j - 1)], b = A[min(n - 1, j + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = hypot(tx, ty) || 1; tx /= l; ty /= l; const th = k * TAU * 3.6 - 1.2, r = R * ss(0, .16, k) * (1 + .15 * k), e = ss(.25, .8, k) * prop, f = this.spin;
      P[j][0] = A[j][0] - ty * r * cos(th) + tx * r * .3 * sin(th) + cos(f + k * 1.2) * 62 * e; P[j][1] = A[j][1] + tx * r * cos(th) + ty * r * .3 * sin(th) + sin(f + k * 1.2) * 13 * e; P[j].z = sin(th);
    }
  }
  tailOps(o, h) {
    const P = this.tailP, n = P.length, w = 47 * this.L.size * (1 - .5 * this.coil), DIM = this.dim;
    if (this.whip > .05 || this.prop > .3) for (let g = 1; g < 4; g++) { const s = this.swing ? this.shades[g - 1] : this.shades[(this.shadeN - g + 8) % 4], q = this.tape('h.tTail', s, w * (1 - g * .06), null, false); q.alpha = max(this.whip, this.prop * .8) * [.55, .36, .2][g - 1]; }
    if (this.coil < .06) { this.tape('h.tTail', P, w); return; }
    for (const near of [false, true]) for (let j = 0; j < n - 1;) { if (P[j].z >= 0 !== near) { j++; continue; } let q = j; while (q < n - 1 && P[q].z >= 0 === near) q++; const a = max(0, j - 1), t = this.tape('h.tTail', P.slice(a, q + 1), w, near ? null : DIM); t.from = a / (n - 1); t.to = q / (n - 1); j = q; }
  }
  // Клочья шерсти по краю облака, каждый на своей пружинке
  wool(dt, o, B, sway, br) {
    const w = this.w[2]; for (const [k, q] of this.puffs.entries()) { const R = 1 + o.puff * .7, a = q.a * (this.turn >= 0 ? 1 : 1), cx = cos(a) * 33 * sway * (this.turn >= 0 ? 1 : -1), cy = sin(a) * -1 * -27 * R + 2; const p = this.at(...B(cx, cy, w), this.w[3]);
      if (!this.ready || abs(q.x - p[0]) + abs(q.y - p[1]) > 120) { q.x = p[0]; q.y = p[1]; q.vx = q.vy = 0; } const n = max(1, Math.ceil(dt / .009)), s = dt / n; for (let j = 0; j < n; j++) { q.vx += ((p[0] - q.x) * 900 - q.vx * 16) * s; q.vy += ((p[1] - q.y) * 900 - q.vy * 16) * s; q.x += q.vx * s; q.y += q.vy * s; }
      const u = this.unat(p[0] + cl(q.x - p[0], -13, 13), p[1] + cl(q.y - p[1], -13, 13)); this.put('h.rPuff', u[0], u[1], br + sin(this.clock * 2 + k) * .05, q.r * (1 + o.puff * .5), q.r * (1 + o.puff * .5)); }
  }

  /* ---------- клубок и снаряд ---------- */
  ball(dt, h, ctx, col, T) {
    const { L, i, M } = this, id = L.id, st = cl(this.sq, -.55, .4), grow = this.ready ? min(1, .72 + this.age * 5) : 1, r = 40, fast = h.pose === 'shot' ? 1 : ss(500, 1200, abs(h.vx)) * .4, v = hypot(h.vx, h.vy) || 1, a = fast ? atan2(h.vy, h.vx) : 0, sx = (1 + st) ** -.75, sy = 1 + st;
    const c = cos(a), s = sin(a), kx = 1 + .32 * fast, ky = 1 - .2 * fast; let A = [1, 0, 0, 1, h.x, h.y - (h.pose === 'shot' ? r : r * sy)]; A = mul(A, sx, 0, 0, sy, 0, 0, []); A = mul(A, c, s, -s, c, 0, 0, []); A = mul(A, kx, 0, 0, ky, 0, 0, []); mul(A, c, -s, s, c, 0, 0, M);
    const w = this.w ??= [[0, 0], [0, 0], [0, 0], [0, 0]], breathe = 1 + .02 * sin(ctx.beat * TAU), idle = abs(h.vx) < 90 && h.pose === 'ball'; this.peek += ((idle ? 1 : 0) - this.peek) * min(1, dt * 10);
    for (const n of [0, 1]) { const q = this.scarf[n], p = this.at(-T * (18 + n * 8), -14 + n * 16, w[1]); q.aim(p[0], p[1], () => PI / 2 + T); q.step(this.ready ? dt : 0, { k0: 0, k1: 0, bend: .42, g: 1250, d: 5.2, wx: 0, wy: 0, floor: this.earth(dt, h, ctx.sim), shake: 12 * min(1, v / 500), time: this.clock + n * 1.7, calmer: .1 }); smooth(q.p, this.scarfP[n], 3); this.tape('h.scarf', this.scarfP[n], SCARF, col); }
    if (!i) for (const n of [0, 1]) { const q = this.ears[n], sa = n ? .5 : -.35, e = this.spin0 = h.spin; const p = this.at(sin(sa + (idle ? 0 : 0)) * 22, -cos(sa) * 27, w[1]); q.aim(p[0], p[1], k => -PI / 2 + sa * 1.3 - T * (.3 + .9 * k)); q.step(this.ready ? dt : 0, { k0: 420, k1: 60, g: 200, d: 7, shake: 6, time: this.clock * 1.3 + n, bend: .4 }); smooth(q.p, this.earP[n], 3); if (h.pose === 'ball') this.tape('h.tEar', this.earP[n], 36, n ? this.dim : null); }
    const S = L.ball * grow * breathe; this.put(`h.${id}Ball`, 0, 0, h.spin, S); const g = this.put('h.gloss', 0, 0, 0, i ? 1.02 : 1, i ? 1.02 : 1, null, false); g.glow = .5;
    if (this.peek > .05) { const k = this.peek, y = mix(6, -9, k), by = this.clock % 3.4 < .1; const n = 3 + (T > 0 ? 1 : -1), a = HEADS[n] * RAD, e = L.eye, sc = k * 1.12; if (!by) { this.put(`h.${id}LWide${n}`, 0, y, 0, sc, sc, null, true); for (const q of [-1, 1]) this.put(`h.${id}Iris`, (q * e[0] * cos(a) + (e[2] + 3.6) * sin(a) + sin(this.clock * 1.1) * 2.4) * sc, y - (e[1] + 1.2 + cos(this.clock * .8) * 1.5) * sc, 0, sc * .95 * L.iris, sc * .95 * L.iris, null, false).glow = .5; } else this.put(`h.${id}LShut${n}`, 0, y, 0, sc, sc, null, true); }
    if (!i) { for (const q of [this.tail]) q.fresh = true; } else for (const q of this.puffs) q.x = 1e9;
  }

  /* ---------- краски ---------- */
  // Снаружи тонкий светлый кант цвета игрока, под ним плотный тёмный контур на всю куклу, потом слои снизу вверх, у каждого своя кромка.
  // tone: множитель всех красок, им гасим лампы и темним того, кто дальше
  draw(b, { edge = 2.3, alpha = 1, glow = 0, tone = [1, 1, 1], kant = null, blaze = 0, from = 0, to = this.n } = {}) {
    if (from >= to) return; if (kant) this.rim(b, from, to, edge + 2 + 1.6 * blaze, alpha, kant, 1 + .15 * blaze); this.rim(b, from, to, edge, alpha); const own = this.own ??= [1, 1, 1], P = this.oP ??= { m: null, tint: null, sleep: 0, glow: 0, alpha: 1, from: 0, to: 1 };
    for (let a = from, z; a < to; a = z) {
      const lay = this.ops[a].lay; z = a; while (z < to && this.ops[z].lay === lay) z++; if (a > from) this.rim(b, a, z, edge * .55, alpha * .85);
      for (let k = a; k < z; k++) { const o = this.ops[k]; const c = o.tint; for (let q = 0; q < 3; q++) own[q] = c ? c[q] * tone[q] : tone[q]; P.tint = own; P.glow = max(o.glow, glow); P.alpha = alpha * o.alpha; if (o.pts) { P.from = o.from; P.to = o.to; b.ribbon(o.name, o.pts, o.width, P); } else { P.m = o.m; b.put(o.name, 0, 0, P); } }
    }
  }
  rim(b, a, z, edge, alpha, tint = INK, glow = .5) {
    const O = this.oE ??= { m: [1, 0, 0, 1, 0, 0], tint: INK, sleep: 0, glow: 0, alpha: 1, from: 0, to: 1 }, m = O.m; O.tint = tint; O.glow = glow;
    for (let k = a; k < z; k++) {
      const o = this.ops[k]; if (!o.line) continue; if (o.alpha < .9 && tint !== INK) continue; O.alpha = alpha * o.alpha; if (o.pts) { O.from = o.from; O.to = o.to; b.ribbon(o.name, o.pts, o.width + edge * 2.4, O); continue; }
      m[0] = o.m[0]; m[1] = o.m[1]; m[2] = o.m[2]; m[3] = o.m[3]; for (let q = 0; q < 4; q++) { m[4] = o.m[4] + (q & 1 ? edge : -edge); m[5] = o.m[5] + (q & 2 ? edge : -edge); b.put(o.name, 0, 0, O); }
    }
  }
}
const SCARF = 28, INK = [.11, .035, .15], PAW = [1, .95, .86], PAWDIM = [.7, .6, .72];
function dtShade(d) { if (d.clock - (d.shadeT ?? -1) < 1 / 61) return false; d.shadeT = d.clock; return true; }

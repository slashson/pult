// Предметы, часть первая: ноты, клетки, пружины, струны, труба, пушка, ветер, вата, шипы. Здесь только рисуют: состояние ведёт физика
import { TAU, clamp, mix, ease, wrap, hash, spring, ring, at, on, spot, put, GOOD, WARM, FACE, COLD, as, track, along, tube, ground, face, watch } from './things-kit.js';
import { baby } from './things-bits.js';

const NOTE = { s: 1, sx: 1, sy: 1, rot: 0, alpha: 1, glow: .5, sleep: 0 }, DARK = { glow: .1, sleep: .6 };
const PLUS = (alpha, tint, glow = 1) => ({ alpha, tint, glow, sleep: 0, add: 1 });
export const GOLD = [1, .78, .32], TEALS = [.4, .9, 1], ROSE = [1, .42, .5];
export const TONES = [[1, .45, .4], [1, .68, .28], [1, .9, .35], [.5, .92, .5], [.36, .8, 1], [.66, .56, 1], [1, .5, .8]];
export const halo = (b, x, y, r, tint, alpha) => { const o = PLUS(alpha * .7, tint); o.s = r / 58; b.put('t.glow', x, y, o); };
// Повернуть вещь вдоль направления так, чтобы свет остался сверху
const aim = (x, y, dx, dy, s = 1) => at(x, y, Math.atan2(dy, dx), s, dx < 0 ? -s : s);

/* ---------- на чём висит ---------- */
export function hang(level, x, top, floorNear) { // пол под ногами: стоит; потолок недалеко: верёвка; иначе облачко ваты
  const g = ground(level, x, top + floorNear); if (g.floor < top + floorNear + 24) return { kind: 'stand', floor: g.floor }; if (g.roof > top - 760) return { kind: 'rope', T: track([[x, g.roof - 14], [x, top]]), roof: g.roof }; return { kind: 'cloud', T: track([[x, top - 96], [x, top]]), y: top - 118 };
}
export function rope(b, h, x, top, sway, time) { if (!h?.T) return; const long = top - h.T.P[0].y; tube(b, 't.rope', h.T, 1, GOOD, null); if (h.kind === 'cloud') b.put('t.cloud', x, h.y + 22 + Math.sin(time * 1.3 + x) * 3, { sx: 1.05 + Math.sin(time * 1.7) * .02, glow: .22, sleep: .5 }); }

export const ITEMS = {
  note(b, th, ctx, S, i) {
    const big = !!th.big, o = NOTE, { beat } = ctx;
    if (th.gone) { if (th.hit > .2) return; const k = th.hit / .2; o.sx = (1 + k * .5) * (big ? 1 : .8); o.sy = (1 + k * .9) * (big ? 1 : .8); o.rot = k * .5; o.alpha = 1 - k; o.glow = 1.5; b.put(big ? 't.noteBig' : i & 1 ? 't.note2' : 't.note', th.x, th.y - k * 34, o); return; }
    const ph = beat + th.x * .0016, hop = Math.abs(Math.sin(ph * Math.PI)), sq = hop < .3 ? (.3 - hop) * .45 : 0, side = Math.floor(ph) & 1 ? 1 : -1, s = big ? .86 : .72;
    o.rot = side * hop * .13; o.sx = s * (1 + sq); o.sy = s * (1 - sq + hop * .05); o.alpha = 1; o.glow = big ? .72 : .5; b.put(big ? 't.noteBig' : i & 1 ? 't.note2' : 't.note', th.x, th.y + 6 - hop * (big ? 11 : 8), o);
  },

  cage(b, th, ctx, S) {
    if (th.gone) return; const { time, beat, level } = ctx, H = S.hang ??= hang(level, th.x, th.y - 134, 134), look = watch(ctx, th.x, th.y - 50), near = clamp((420 - look[2]) / 200), swing = Math.sin(time * 1.5 + th.x) * (H.kind === 'stand' ? 0 : .045), jig = near * Math.abs(Math.sin(beat * Math.PI * 2)) * 5;
    rope(b, H, th.x, th.y - 134, swing, time); const m = H.kind === 'stand' ? at(th.x, th.y, 0) : on(at(th.x, th.y - 140, swing), 0, 140), o = GOOD;
    halo(b, th.x, th.y - 50, 105, [1, .8, .45], .3 + near * .18);
    for (const x of [-17, 17]) put(b, 't.fork', on(m, x, -20, 0, .7, .78), as(o, { tint: [.5, .4, .5] })); put(b, 't.cageBase', on(m, 0, -16, 0, .9), o);
    const cry = Math.sin(time * 9) * (1 - near) * .6; baby(b, on(m, Math.sin(time * 1.1) * 3 + cry, -46 - jig, look[0] * .05, .72, .72 * (1 + (near ? Math.sin(beat * TAU) * .05 : Math.sin(time * 2) * .025))), th.voice ?? 0, { mood: near > .3 ? 'hope' : 'sad', look: near ? look : [Math.sin(time * .7) * .4, .7], time });
    const hum = ring(S.shake ?? 9, 4, 60) * 3; for (const [x, k] of [[-38, 1], [38, -1]]) put(b, 't.fork', on(m, x + hum * k, -14, 0, .8, .82), o);
    put(b, 't.cageTop', on(m, 0, -92, 0, .92, .82), o);
  },

  drum(b, th, ctx) {
    const p = th.power2 || .6, k = th.w / 124, t = th.hit, press = t < .05 ? t / .05 : ring(t - .05, 6.5, 30), q = t > 2 ? 0 : press * (.16 + p * .16), idle = Math.abs(Math.sin(ctx.beat * Math.PI)) * .03, m = at(th.x, th.y, (th.dir ?? 0) * .4, k * (1 + q * .55 + idle), 1 - q + idle), look = watch(ctx, th.x, th.y - 40);
    halo(b, th.x, th.y - 34, 90 * k, [1, .55, .35], .2 + (t < .3 ? (1 - t / .3) * .3 : 0)); put(b, 't.drum', on(m, 0, -4), GOOD); const dip = t > 2 ? 0 : press * 13 * p;
    put(b, 't.skin', on(m, 0, -41 + dip, 0, 1, 1 + dip * .02), WARM);
    if (t < .3) { const a = 1 - t / .3, r = PLUS(a * .9, [1, .85, .6]); r.m = on(m, 0, -44, 0, .5 + t * 3.4, (.5 + t * 3.4) * .3); b.put('t.ring', 0, 0, r); }
    face(b, on(m, 0, -20), { gap: 15, s: .86, eyes: t < .5 ? 'joy' : 'open', look, mouth: t < .5 ? 'sing' : 'smile', open: 1, my: 12, ms: .8, time: ctx.time, seed: th.x });
  },

  string(b, th, ctx, S) {
    const T = S.T ??= track(th.pts), { time } = ctx, r = th.riders ?? [], amp = 15 * Math.exp(-th.hit * 2.6), soft = ctx.calm ? .4 : 1;
    const off = (s, x) => { const rim = Math.min(1, s / 70, (T.len - s) / 70); let y = Math.sin(x * .012 + time * 2.2) * 1.6; for (const q of r) if (q) { const d = Math.abs(x - q.x); y += q.d * Math.max(0, 1 - d / 160) + Math.sin(d * .05 - time * 34) * 6.5 * soft * Math.min(1, d / 90) * Math.exp(-d / 330); } if (amp > .2) { const d = Math.abs(x - th.at); y += Math.sin(d * .042 - th.hit * 44) * amp * soft * Math.exp(-d / 460); } return y * rim; };
    const lit = Math.max(th.on, Math.exp(-th.hit * 2)); tube(b, 't.line', T, 1 + lit * .5, PLUS(.3 + lit * .22, [1, .6, .2]), off); tube(b, 't.string', T, .95 + lit * .15, { glow: .75 + lit * .3, sleep: 0 }, off);
    const a = T.P[0], z = T.P.at(-1); legs(b, ctx, S, a, z); const hum = lit * Math.sin(time * 60) * 1.5 * soft; b.put('t.peg', a.x, a.y + hum, { ...GOOD, s: .82 }); b.put('t.peg', z.x, z.y - hum, { ...GOOD, s: .82, flip: true });
    if (lit > .1) for (const q of r) if (q) halo(b, q.x, q.d + yOn(T, q.x), 120, GOLD, .5);
    for (let n = 0, m = Math.min(9, T.len / 170 | 0); n < m; n++) { const p = along(T, wrap(n / m + time * .06) * T.len), k = Math.sin(time * 3 + n * 2.4); if (k > 0) b.put('t.star', p.x, p.y + off(0, p.x), { ...PLUS(k * .8, [1, .92, .65]), s: .34 + k * .16, rot: time + n }); }
  },

  sling(b, th, ctx, S) {
    const T = S.T ??= track(th.pts), a = T.P[0], z = T.P.at(-1), idle = Math.sin(ctx.time * 3 + th.x) * 1.6, off = (s, x) => { const left = Math.max(30, th.at - a.x), right = Math.max(30, z.x - th.at), d = x < th.at ? (x - a.x) / left : (z.x - x) / right, k = clamp(d); return th.bend * k * (1.25 - .25 * k) + idle * Math.sin(clamp(s / T.len) * Math.PI); };
    legs(b, ctx, S, a, z); const lit = Math.max(th.on, Math.exp(-th.hit * 3)); tube(b, 't.line', T, 1.5 + lit * .5, PLUS(.26 + lit * .2, ROSE), off); tube(b, 't.rubber', T, 1.06 - clamp(Math.abs(th.bend) / 300, 0, .3), { glow: .5 + lit * .6, sleep: .1 }, off);
    const pull = clamp(th.bend / 78, -.4, 1) * .16; b.put('t.peg', a.x, a.y, { ...GOOD, s: .95, rot: pull }); b.put('t.peg', z.x, z.y, { ...GOOD, s: .95, rot: -pull, flip: true });
  },

  pipe(b, th, ctx, S) {
    const T = S.T ??= track(th.path), a = T.P[0], z = T.P.at(-1), { time, beat } = ctx, loads = (th.load ?? []).filter(v => v >= 0).map(v => v * T.len), idle = wrap(beat / 8) * (T.len + 300) - 150;
    const fat = s => { let k = 1 + Math.exp(-(((s - idle) / 90) ** 2)) * .045; for (const l of loads) k += Math.exp(-(((s - l) / 74) ** 2)) * .42 - Math.exp(-(((s - l + 130) / 60) ** 2)) * .1; if (th.hit < .5) k += Math.exp(-(((s - T.len) / 120) ** 2)) * ring(th.hit, 6, 26) * .35; return k; };
    const n = Math.max(1, Math.round(T.len / 420)); for (let i = 0; i < n; i++) { const s = (i + .5) / n * T.len, p = along(T, s), k = fat(s) - 1, up = T.over ? -1 : 1, nx = p.dy * up, ny = -p.dx * up, q = 40 + k * 70; b.put('t.valve', p.x + nx * q, p.y + ny * q, { ...GOOD, rot: Math.atan2(nx, -ny), s: 1 + k * .3 }); }
    tube(b, 't.pipe', T, fat, GOOD); const gulp = loads.some(l => l < 110) ? 1 : 0, breathe = Math.sin(beat * Math.PI) * .025, out = th.hit < .7 ? ring(th.hit, 5, 24) * .28 : 0;
    const look = watch(ctx, a.x, a.y), near = clamp((300 - look[2]) / 200); halo(b, a.x - a.dx * 50, a.y - a.dy * 50, 120, [1, .6, .5], .26 + near * .3 + gulp * .4);
    put(b, 't.mouth', on(aim(a.x + a.dx * 6, a.y + a.dy * 6, -a.dx, -a.dy, .98), 0, 0, 0, 1 - gulp * .18 + near * .06, 1 + breathe + gulp * .22 + near * .05), WARM); put(b, 't.mouth', on(aim(z.x - z.dx * 6, z.y - z.dy * 6, z.dx, z.dy, .9), 0, 0, 0, 1 + out, 1 - breathe + out * .8), WARM);
    if (near > .05 && !gulp) for (let i = 0; i < 4; i++) { const k = wrap(time * 1.4 + i / 4), r = (1 - k) * 130 + 40, v = (i - 1.5) * .5, c = Math.atan2(-a.dy, -a.dx) + v; b.put('t.streak', a.x + Math.cos(c) * r, a.y + Math.sin(c) * r, { ...PLUS(Math.sin(k * Math.PI) * near * .6, [1, .95, .8]), rot: c + Math.PI / 2, sx: .7, sy: .3 }); } // засасывает
  },

  cannon(b, th, ctx) {
    const { time } = ctx, full = th.rider >= 0, y = th.y - 65, rush = full ? clamp(1 - th.left / 1.4) : 0, shake = full ? Math.sin(time * 52) * (1.2 + rush * 4) * (ctx.calm ? .3 : 1) : 0, kick = th.hit < 1.5 ? ring(th.hit, 5.5, 22) : 0, dx = Math.sin(th.dir), dy = -Math.cos(th.dir), swell = full ? .05 + Math.abs(Math.sin(time * 9)) * .05 + rush * .08 : 0;
    const X = th.x - dx * kick * 26 + shake, Y = y - dy * kick * 26, flip = th.dir < 0 ? -1 : 1, m = at(X, Y, th.dir, flip * (1 + swell + kick * .1), 1 + swell - kick * .16); halo(b, th.x + dx * 60, y + dy * 60, 125, [1, .6, .3], .24 + swell * 2 + (th.hit < .3 ? .7 : 0)); b.put('t.cart', th.x - dx * kick * 12, th.y - 4, { ...GOOD, s: .9 }); put(b, 't.cannon', m, WARM);
    if (full) { const h = ctx.sim.heroes[th.rider], up = on(m, 0, -97 + Math.sin(time * 5) * 3); face(b, [1, 0, 0, 1, up[4], up[5]], { gap: 14, s: 1.12, look: [dx, dy], mouth: null, time, seed: 3 }); if (h) halo(b, up[4], up[5], 60, GOLD, .25); }
    const e = on(m, 0, -20), look = watch(ctx, th.x, y); face(b, [flip, 0, 0, 1, e[4], e[5]], { gap: 17, s: 1.2, eyes: th.hit < .8 ? 'joy' : 'open', look: full ? [dx, dy] : look, lid: full ? 0 : .3, tint: [1, .72, .3], mouth: null, brow: full ? .35 : 0, time, seed: th.x });
    if (!full && look[2] < 520) { const k = wrap(time * .9); b.put('t.arrow', th.x + dx * 40, y - 150 + ease(Math.abs(k * 2 - 1)) * 18, { ...WARM, rot: Math.PI, s: .62, alpha: clamp((520 - look[2]) / 140) }); }
  },

  wind(b, th, ctx, S) {
    const { time, view } = ctx, d = th.dir ?? 0, dx = Math.sin(d), dy = -Math.cos(d), flat = Math.abs(dx) > .7, long = flat ? th.w : th.h, wide = flat ? th.h : th.w, cx = th.x, cy = th.y - th.h / 2, sx = cx - dx * long / 2, low = cy - dy * long / 2, F = S.floor ??= ground(ctx.level, sx, low - 6), sy = flat ? low : low - clamp(132 - (F.floor - low), 0, 132), nx = -dy, ny = dx, n = Math.max(1, Math.round(wide / 190)), puff = 1 + Math.abs(Math.sin(ctx.beat * Math.PI)) * .06;
    const v = clamp(th.force / 520, .6, 1.8);
    for (let i = 0; i < n; i++) { const u = ((i + .5) / n - .5) * wide, x = sx + nx * u, y = sy + ny * u; if (!flat) tube(b, 't.tin', S['p' + i] ??= track([[x, Math.min(F.floor === Infinity ? sy + 900 : F.floor + 30, sy + 900)], [x, y + 84]]), .9, DARK); b.put('t.vent', x, y + 6, { ...GOOD, rot: d, s: .94, sy: 2 - puff, sx: puff }); halo(b, x, y, 100, TEALS, .28); }
    const m = clamp(long * wide / 15000 | 0, 8, 34); for (let i = 0; i < m; i++) { const q = hash(i + th.x), k = wrap(time * v * (.42 + q * .3) + hash(i * 7.7)), u = (hash(i * 3.1 + 2) - .5) * wide * .92 + Math.sin(k * 7 + i) * 14, r = k * long, x = sx + nx * u + dx * r, y = sy + ny * u + dy * r; if (Math.abs(x - view[0]) > view[2] + 90 || Math.abs(y - view[1]) > view[3] + 130) continue; const a = Math.sin(k * Math.PI); b.put('t.streak', x, y, { ...PLUS(a * .42, [.8, .98, 1]), rot: d + Math.cos(k * 7 + i) * .09, sx: .3 + q * .5, sy: .7 + q * .6 }); }
    for (let i = 0, f = clamp(m * .4 | 0, 4, 12); i < f; i++) { const q = hash(i * 5.3 + th.x), k = wrap(time * v * (.16 + q * .12) + q), u = (hash(i * 9.1) - .5) * wide * .8 + Math.sin(time * 1.6 + i * 2) * 24, r = k * long; b.put('t.seed', sx + nx * u + dx * r, sy + ny * u + dy * r, { rot: d + Math.sin(time * 1.9 + i) * .5, s: .6 + q * .5, alpha: Math.min(1, k * 8, (1 - k) * 6), glow: 1, sleep: 0 }); }
  },

  wall(b, th, ctx, S) {
    if (th.gone) return; const cols = Math.max(1, Math.round(th.w / 86)), rows = Math.max(1, Math.round(th.h / 60)), cw = th.w / cols, ch = th.h / rows, t = th.hit, jolt = t < 1 ? ring(t, 6, 28) : 0, push = jolt * 9 * (th.dir ?? 1), kinds = ['t.pilA', 't.pilB', 't.pilC'], x0 = th.x - th.w / 2, seed = Math.round(th.x * 7 + th.y);
    const deep = { glow: .06, sleep: .66 }; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const q = hash(seed % 97 + r * 1.73 + c * 5.3), k = (r + .5) / rows, x = x0 + (c + .5) * cw + (q - .5) * 7 + push * Math.sin(k * Math.PI), y = th.y - r * ch + 1, br = 1 + Math.sin(ctx.time * 1.4 + q * 6 + r) * .014; b.put(kinds[q * 2.99 | 0], x, y, { sx: (cw + 20) / 114 * (2 - br) * (1 + jolt * .05), sy: (ch + 16) / 78 * br, rot: (q - .5) * .09 + push * .004, flip: q > .5, ...deep }); }
    if (th.hard) { const m = Math.max(2, Math.round(th.h / 120)); for (let i = 0; i < m; i++) b.put('t.clamp', th.x + push * .4, th.y - (i + .5) / m * th.h, { sx: (th.w + 34) / 141, sy: 1.12, rot: (hash(seed + i) - .5) * .08, glow: .16, sleep: .5 }); b.put('t.lock', th.x + push, th.y - th.h * .5 + 6, { s: 1.02, rot: jolt * .3, glow: .3, sleep: .2 }); halo(b, th.x, th.y - th.h * .5 + 14, 54, [1, .2, .24], .2 + .16 * Math.sin(ctx.time * 2.4)); }
    for (let i = 0, n = Math.ceil((th.crack ?? 0) * 5); i < n; i++) b.put('t.tear', th.x + (hash(seed + i * 3) - .5) * th.w * .6, th.y - (.15 + hash(seed + i * 11) * .7) * th.h, { s: .7 + hash(i) * .5, rot: (hash(i + seed) - .5) * 2, ...deep, glow: .3 });
  },

  thorns(b, th, ctx, S) {
    const d = th.dir ?? 0, dx = Math.sin(d), dy = -Math.cos(d), flat = Math.abs(dx) > .7, long = flat ? th.h : th.w, tall = flat ? th.w : th.h, cx = th.x - dx * tall / 2, cy = th.y - th.h / 2 - dy * tall / 2, s = (tall + 18) / 80, n = Math.max(1, Math.round(long / (118 * s))), step = long / n, near = clamp((330 - watch(ctx, th.x, th.y)[2]) / 180), { time, beat } = ctx;
    const o = { glow: .1, sleep: .45 }; for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { if ((i & 1) === pass && n > 1) continue; const q = hash(i * 3 + th.x), u = (i + .5) * step - long / 2, k = 1 + near * .1 * Math.sin(time * 26 + i * 2) * (ctx.calm ? .2 : 1) + Math.max(0, Math.sin(beat * Math.PI + i)) ** 6 * .07; b.put(q > .5 ? 't.thornA' : 't.thornB', cx - dy * u - dx * 0, cy + dx * u, { rot: d, sx: step / 118 * 1.16 * (q > .5 ? .9 : 1.1), sy: s * k, flip: hash(i + 9) > .5, ...o }); }
    for (let i = 0, m = Math.max(3, Math.round(long / 42)); i < m; i++) { const q = hash(i * 5.7 + th.x), a = Math.sin(time * 2.2 + q * 9); if (a < .1) continue; const u = ((i + .5) / m - .5) * long * .94, r = tall * (.86 + q * .24); b.put('t.star', cx - dy * u + dx * r, cy + dx * u + dy * r, { ...PLUS(a, [1, .22, .3]), s: .28 + a * .16, rot: q }); } // красная искра на остриях
  }
};
// Колок высоко над землёй стоит на столбике
function legs(b, ctx, S, a, z) { S.legs ??= [a, z].map(q => { const f = ground(ctx.level, q.x, q.y + 20).floor; return f - q.y > 84 && f - q.y < 520 ? track([[q.x, q.y + 40], [q.x, f + 14]]) : null; }); for (const T of S.legs) if (T) tube(b, 't.beam', T, .74, GOOD); }
const yOn = (T, x) => { let best = T.P[0]; for (const p of T.P) if (Math.abs(p.x - x) < Math.abs(best.x - x)) best = p; return best.y; };

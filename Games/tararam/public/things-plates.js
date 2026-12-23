// Предметы, часть вторая: колокол, ворота, площадки, метроном, гонг
import { TAU, clamp, mix, ease, wrap, hash, spring, ring, at, on, put, GOOD, WARM, FACE, as, track, tube, ground, face, watch } from './things-kit.js';
import { halo, hang, rope, GOLD, TONES, ROSE } from './things-items.js';
import { rgb } from './gl.js';
const PLUS = (alpha, tint) => ({ alpha, tint, glow: 1, sleep: 0, add: 1 }), DARK = { glow: .1, sleep: .6 }, feet = (ctx, th, x, half) => { let k = 0; for (const h of ctx.sim.heroes) if (h.on === th.id && h.ground) k = Math.max(k, clamp(1.4 - Math.abs(h.x - x) / half)); return Math.min(1, k); };
const PIPE = [1, .84, .56], tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

export const PLATES = {
  bell(b, th, ctx, S) {
    const top = th.y - 116, { time, beat } = ctx; S.hang ??= post(ctx.level, th.x, top); const wait = th.on === .5, rung = th.on === 1 && (th.left > 0 || th.hit < 2), pal = !wait && ctx.sim.things.some(q => q !== th && q.type === 'bell' && q.gate === th.gate && q.on === .5);
    const a = (th.hit < 5 ? Math.exp(-th.hit * .85) * Math.sin(th.hit * 8.5) * .62 * (th.swing || 1) : 0) + Math.sin(time * 1.3 + th.x) * .035 + (wait || pal ? Math.sin(beat * TAU) * .1 : 0), lag = th.hit < 5 ? Math.exp(-th.hit * .8) * Math.sin(th.hit * 8.5 - 1.1) * .95 * (th.swing || 1) : a * .5;
    if (S.hang.kind === 'post') { tube(b, 't.tin', S.hang.T, .6, as(GOOD, { tint: PIPE })); b.put('t.eqBase', th.x + 96, S.hang.floor + 6, { ...GOOD, s: .5 }); } else rope(b, S.hang, th.x, top, 0, time);
    const m = at(th.x, top, a, 1, 1), lit = Math.max(wait || pal ? .6 + .4 * Math.sin(beat * TAU) : 0, Math.exp(-th.hit * 1.6)); halo(b, th.x, th.y - 55, 130, GOLD, .22 + lit * .5); put(b, 't.tongue', at(th.x, top, lag), GOOD); put(b, 't.bell', m, { glow: .4 + lit * .7, sleep: .2 });
    const look = watch(ctx, th.x, th.y - 50), near = look[2] < 620; face(b, on(m, 0, -0 + 62), { gap: 15, s: .98, eyes: rung && th.hit < 2.4 ? 'joy' : near || wait || rung ? 'open' : 'shut', look, lid: .12, tint: [1, .75, .3], mouth: th.hit < 1.4 ? 'sing' : 'smile', open: .7 + .5 * Math.abs(Math.sin(th.hit * 17)), my: 19, ms: 1, time, seed: th.x });
    if (th.duo) put(b, 't.bow', on(m, 0, 8, 0, 1.05), WARM);
  },

  gate(b, th, ctx, S) {
    const n = Math.max(2, Math.round(th.w / 22)), cw = th.w / n, warn = th.on > .5 && th.left !== Infinity && th.k < .35 ? 1 - th.k / .35 : 0, { time, beat } = ctx, top = th.y - th.h, open = th.on; halo(b, th.x, th.y - th.h * .5 * (1 - open), 100, GOLD, .12 + warn * .2);
    for (let i = 0; i < n; i++) { const q = hash(i * 7 + th.x), late = clamp(open * 1.35 - q * .35), x = th.x + (i + .5 - n / 2) * cw, shut = th.k < 1 && open > .5 && th.left !== Infinity ? (1 - th.k) * .16 : 0, H = Math.max(30, th.h * (1 - ease(late) * (1 - shut)) + (open > .5 ? Math.sin(time * 40 + i) * warn * 3 : -Math.abs(Math.sin(beat * Math.PI + i)) * 3 * (1 - open))), y = top + H, k = cw / 26; if (H > 124 * k + 24) tube(b, 't.tin', track([[x, top], [x, y - 116 * k]]), cw / 30, as(GOOD, { tint: PIPE })); b.put('t.organ', x, y, { ...GOOD, tint: PIPE, sx: k, sy: Math.min(k, H / 124) }); }
    b.put('t.gateTop', th.x, top + 6, { ...GOOD, sx: (th.w + 78) / 149, sy: .92 }); const look = watch(ctx, th.x, top); face(b, at(th.x, top - 34), { gap: 14, s: .8, eyes: open > .5 ? warn ? 'open' : 'joy' : 'shut', look, tint: [1, .5, .35], mouth: open > .5 ? 'sing' : null, my: 14, ms: .8, open: .7, time, seed: th.x });
    if (th.left !== Infinity && open > .5 && th.k < 1) for (let i = 0; i < 8; i++) b.put('t.star', th.x + (i - 3.5) * 17, top - 84 - Math.sin((i + .5) / 8 * Math.PI) * 16, { ...PLUS(i / 8 < th.k ? 1 : .12, GOLD), s: .42 }); // сколько осталось
  },

  bloom(b, th, ctx, S) {
    const { time, beat } = ctx, half = th.w / 2, k = half / 104, open = th.on, e = spring(open * .5, 9, 14) * open, soon = th.soon ?? 0, tr = soon * Math.sin(time * 46) * .05 * (ctx.calm ? .3 : 1), sink = feet(ctx, th, th.x, half) * 7, y = th.y + 16 + sink, base = S.base ??= (() => { const g = ground(ctx.level, th.x, th.y + 60), end = Math.min(g.floor === Infinity ? th.y + 1000 : g.floor + 20, th.y + 1000), s = hash(th.x) > .5 ? 1 : -1; return { T: track(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [th.x + Math.sin(u * 3.4) * 46 * s * u, mix(th.y + 74, end, u)]; }))  }; })();
    tube(b, 't.stem', base.T, .95, DARK); halo(b, th.x, th.y, half * 1.25, open > .5 ? ROSE : [.7, .4, 1], .14 + open * .26 + soon * .12);
    const o = { glow: .2 + open * .25, sleep: .45 - open * .3 }, petal = (a0, a1, len, wd, s, dy = 0) => { const a = mix(a0, a1, e) + tr * s; b.put('t.petal', th.x, y + dy, { ...o, tint: len < .8 ? [1, .56, .72] : [1, .74, .78], rot: a, sx: mix(.92, wd, clamp(e)) * k, sy: len * k * mix(.92, 1, clamp(e)) }); };
    petal(-.42, -.9, .62, .8, 1); petal(.42, .9, .62, .8, -1); petal(0, -.32, .72, .7, 1); petal(.12, .32, .72, .7, -1); petal(-.3, -1.36, .97, .56, -1); petal(.3, 1.36, .97, .56, 1); petal(-.12, -1.53, 1, .5, 1, -3); petal(.12, 1.53, 1, .5, -1, -3);
    b.put('t.calyx', th.x, y + 2, { ...GOOD, sx: 1.06 * Math.max(.9, k), sy: .95 }); if (open > .4) { const g = (open - .4) / .6; b.put('t.eqCap', th.x, th.y + 1 + sink, { ...WARM, tint: [1, .86, .5], sx: g * 1.32 * k, sy: .72 * g, alpha: g }); }
    face(b, at(th.x, y + 34), { gap: 12, s: .72, eyes: open > .5 ? soon > .1 ? 'open' : 'joy' : 'shut', look: [0, 1], tint: [.6, .95, .4], mouth: soon > .1 && open > .5 ? 'sad' : open > .5 ? 'smile' : null, my: 12, ms: .8, time, seed: th.x });
  },

  mover(b, th, ctx, S) {
    const { time, beat } = ctx, n = Math.max(3, Math.round(th.w / 30)), cw = th.w / n, flap = Math.sin(beat * TAU), tilt = clamp(th.vx / 3000, -.06, .06), bob = 0, m = at(th.x, th.y + bob, 0), w = .74 + clamp(th.w / 900, 0, .3); halo(b, th.x, th.y + 14, th.w * .62, GOLD, .22);
    for (const s of [-1, 1]) b.put('t.wing', th.x + s * (th.w / 2 - 6), th.y + 22, { ...WARM, flip: s < 0, rot: s * (.5 - flap * .55), sx: w, sy: w * (1 - Math.max(0, flap) * .18) }); // машет в бит
    for (let i = 0; i < n; i++) { const x = (i + .5 - n / 2) * cw; put(b, 't.reso', on(m, x, 24, 0, cw / 32, .98 - .5 * i / n), GOOD); } tube(b, 't.beam', S.T = track([[th.x - th.w / 2 - 4, th.y + 25], [th.x + th.w / 2 + 4, th.y + 25]]), 1, GOOD);
    for (let i = 0; i < n; i++) { const x = (i + .5 - n / 2) * cw, f = feet(ctx, th, th.x + x, cw), c = TONES[i % TONES.length], run = Math.max(0, 1 - Math.abs(wrap(beat / 4) * (n + 2) - i - 1)); put(b, 't.bar', on(m, x, f * 5, 0, cw / 29.5, 1), { glow: .34 + f * .9 + run * .3, sleep: .12, tint: c }); }
  },

  crumble(b, th, ctx, S) {
    const n = Math.max(2, Math.round(th.w / 49)), cw = th.w / n, k = cw / 49, fall = th.gone ? th.hit : -1, back = th.gone ? 0 : S.back ?? 9, { time } = ctx, sh = th.on > 0 && !th.gone ? (ctx.calm ? .5 : 1) * (1 + th.on * 3) : 0; if (th.gone && th.hit > 1.2) return; const alpha = th.gone ? clamp((1.2 - th.hit) * 3) : 1;
    const o = { glow: .3, sleep: .2, alpha }; if (!th.gone) { halo(b, th.x, th.y + 10, th.w * .6, [1, .9, .7], .16); tube(b, 't.beam', S.T ??= track([[th.x - th.w / 2 + 6, th.y + 38], [th.x + th.w / 2 - 6, th.y + 38]]), .8, DARK); }
    for (let i = 0; i < n; i++) { const q = hash(i * 5 + th.x), t = Math.max(0, fall - q * .13), pop = back < 1 ? spring(back - i * .05, 8, 20) : 1, x = th.x + (i + .5 - n / 2) * cw + Math.sin(time * 47 + i * 2) * sh + (th.gone ? (q - .5) * 160 * t : 0), y = th.y + Math.sin(time * 39 + i * 1.7) * sh * .8 + th.on * (th.gone ? 0 : 5) + 1500 * t * t + feet(ctx, th, th.x + (i + .5 - n / 2) * cw, cw) * 4, r = (th.gone ? (q - .5) * 9 * t : Math.sin(time * 31 + i) * sh * .008); const m = at(x, y, r, k * pop, pop); put(b, 't.key', m, o); if (th.on > .15) put(b, 't.crack', on(m, (q - .5) * 12, 10, q - .5, 1 + th.on * .3), { alpha: alpha * clamp(th.on * 1.6), glow: .5, sleep: 0 }); if (i % 7 !== 2 && i % 7 !== 6 && i < n - 1) put(b, 't.keyB', on(m, 24.5, 5, 0, .9, .72), o); }
  },

  disc(b, th, ctx, S) {
    const R = th.R, s = R / 129, { beat } = ctx,
      k = 1 + Math.max(0, Math.cos(beat * TAU)) * .012; halo(b, th.x, th.y, R * 1.3, [1, .5, .8], .24); b.put('t.disc', th.x, th.y, { rot: th.a, s: s * k, glow: .3, sleep: .3 }); b.put('t.discS', th.x, th.y, { s, ...PLUS(.75, [1, .85, 1]) });
    for (let i = 0; i < 3; i++) { const a = th.a + i * TAU / 3; b.put('t.star', th.x + Math.cos(a) * R * .94, th.y + Math.sin(a) * R * .94, { ...PLUS(.75, GOLD), s: .42, rot: a }); } const look = watch(ctx, th.x, th.y); face(b, at(th.x, th.y - 6 * s, Math.sin(beat * Math.PI) * .12), { gap: Math.max(14, 9.5 * s), s: .9 * s, look, mouth: 'smile', my: Math.max(14, 9.5 * s), time: ctx.time, seed: th.x });
  },

  eq(b, th, ctx, S) {
    const cell = 30, n = Math.max(2, Math.floor(th.h / cell)), y1 = th.y - th.top, sx = th.w / 93 * .92, down = S.T ??= (() => { const g = ground(ctx.level, th.x, th.y - 10); return track([[th.x, Math.min(g.floor === Infinity ? th.y + 800 : g.floor + 24, th.y + 800)], [th.x, th.y + 6]]); })(); if (down.len > 40) tube(b, 't.tin', down, 1.1, as(DARK, { tint: PIPE }));
    const c = k => k < .5 ? [mix(.3, 1, k * 2), .95, mix(.5, .3, k * 2)] : [1, mix(.9, .36, k * 2 - 1), mix(.3, .56, k * 2 - 1)]; halo(b, th.x, y1 + 20, th.w * 1.2, c(th.top / th.h), .34);
    for (let i = 0; i < n; i++) { const y = th.y - (i + .5) * th.h / n, lit = clamp((y - y1 - 14) / 16), q = c(i / (n - 1)); if (lit > 0) b.put('t.eq', th.x, y, { sx, sy: th.h / n / 27 * .94, tint: q, glow: 1.05, sleep: 0, alpha: 1 }); else b.put('t.eq', th.x, y, { sx: sx * .84, sy: .8, tint: tint(q, .8), alpha: .2, glow: .8, sleep: .1 }); }
    b.put('t.eqBase', th.x, th.y, { ...GOOD, sx: th.w / 100, sy: .8 }); const f = feet(ctx, th, th.x, th.w), cap = { ...WARM, sx: th.w / 105, sy: 1 - f * .1 }; b.put('t.eqCap', th.x, y1, cap); face(b, at(th.x, y1 + 12), { gap: 12, s: .62, eyes: th.on > .85 ? 'joy' : 'open', look: watch(ctx, th.x, y1), mouth: null, time: ctx.time, seed: th.x });
  },

  seesaw(b, th, ctx, S) {
    const g = S.floor ??= Math.min(ground(ctx.level, th.x, th.y + 20).floor, th.y + 200), tall = clamp((g - th.y) / 62, .45, 2.4), m = at(th.x, th.y, th.a), k = th.half * 2 / 300; halo(b, th.x, th.y, th.half * .9, GOLD, .2); b.put('t.pivot', th.x, th.y + 8, { ...GOOD, sx: Math.max(.8, tall * .8), sy: tall * .96 }); put(b, 't.plank', on(m, 0, 0, 0, k, 1), GOOD);
    for (const s of [-1, 1]) put(b, 't.skin', on(m, s * (th.half - 38), 1, 0, .56, .6), WARM); face(b, at(th.x, th.y + 30 * tall, th.a * .4), { gap: 11, s: .7, eyes: th.hit < .6 ? 'joy' : 'open', look: [clamp(th.a * 4, -1, 1), -.4], mouth: 'smile', my: 11, ms: .8, time: ctx.time, seed: th.x });
  },

  checkpoint(b, th, ctx, S) {
    const { time, beat } = ctx, awake = th.on > 0, t = th.hit, hop = awake && t < .6 ? Math.sin(clamp(t / .5) * Math.PI) * 34 : 0, sq = awake && t < 1.4 ? ring(Math.max(0, t - .45), 7, 24) * .16 * (t > .45 ? 1 : 0) : 0, breathe = awake ? 0 : Math.sin(time * 1.6) * .015, lean = awake ? Math.sin(beat * Math.PI) : 0, m = at(th.x, th.y - hop, -lean * .035, 1.1 * (1 + sq - breathe), 1.1 * (1 - sq + breathe)), o = awake ? { glow: th.now ? .32 : .26, sleep: .1 } : { glow: .16, sleep: .6 };
    if (awake) halo(b, th.x, th.y - 90, 150, GOLD, (th.now ? .2 : .1) + (t < .5 ? .5 * (1 - t * 2) : 0)); put(b, 't.metro', m, o); const a = awake ? lean * .46 * Math.min(1, t * 2) : .5 + Math.sin(time * 1.6) * .02; put(b, 't.pend', on(m, 0, -40, a, .96), o);
    face(b, on(m, 0, -62), { gap: 13, s: .92, eyes: awake ? t < 1.2 ? 'joy' : 'open' : 'shut', look: awake ? [lean * .8, .1] : null, mouth: awake ? t < 1.2 ? 'sing' : 'smile' : null, my: 17, time, seed: th.x });
    if (!awake) for (let i = 0; i < 3; i++) { const k = wrap(time * .32 + i / 3); b.put('t.zed', th.x + 34 + k * 46 + Math.sin(k * 7) * 8, th.y - 128 - k * 92, { s: .5 + k * .7, rot: Math.sin(k * 5) * .3, alpha: Math.sin(k * Math.PI), glow: .5, sleep: 0 }); }
  },

  gong(b, th, ctx, S) {
    const { time } = ctx, x = th.x, y = th.y - 166, t = th.hit, hits = th.on, shake = t < 4 ? Math.exp(-t * 1.5) * Math.sin(t * 38) * (ctx.calm ? 2.5 : 8) : 0, wait = hits === .5, s = 1.16, idle = Math.sin(time * 1.2) * .02, near = watch(ctx, x, y); halo(b, x, y, 250, GOLD, .3 + Math.exp(-t * 2) * .6 + (wait ? .2 + .2 * Math.sin(time * 9) : 0));
    b.put('t.gongFrame', x, th.y, { ...GOOD, s: 1.04 }); for (const k of [-1, 1]) tube(b, 't.rope', S['r' + k] ??= track([[x + k * 58, th.y - 300], [x + k * 50, y - 96]]), 1, GOOD); const m = at(x + shake, y, idle + shake * .004, s * (1 + Math.abs(shake) * .003), s); put(b, 't.gong', m, { glow: .42 + Math.exp(-t * 3) * 1.1, sleep: .15 });
    face(b, on(m, 0, -12), { gap: 24, s: 1.5, eyes: hits === 1 || t < .5 ? 'joy' : near[2] < 700 ? 'open' : 'shut', look: near, lid: .1, tint: [1, .75, .3], mouth: hits ? 'sing' : 'smile', open: .7 + .4 * Math.abs(Math.sin(time * 8)), my: 26, ms: 1.1, time, seed: 5 });
    for (const i of [0, 1]) { const k = i ? 1 : -1, struck = hits === 1 || wait && th.who === i, w = struck ? Math.exp(-(S['m' + i] ?? 9) * 2.4) : 0, c = rgb(ctx.colors[i] ?? '#ffffff'), rest = .34 + Math.sin(time * 2 + i) * .03 + (wait && !struck ? Math.abs(Math.sin(time * 7)) * .3 : 0), hit = S['m' + i] ?? 9, a = hit < .12 ? mix(rest, -.75, hit / .12) : hit < .7 ? mix(-.75, rest, ease((hit - .12) / .58)) : rest; b.put('t.mallet', x + k * 176, th.y - 66, { ...WARM, rot: k * a, s: 1, tint: [mix(1, c[0], .55), mix(1, c[1], .55), mix(1, c[2], .55)] }); }
    if (t < .8) for (let i = 0; i < 2; i++) { const k = clamp(t / .7 - i * .15); if (k > 0) b.put('t.ring', x, y, { ...PLUS((1 - k) * .9, GOLD), s: 1.6 + k * 4 }); }
  }
};
function post(level, x, top) {
  const h = hang(level, x, top, 116); if (h.kind === 'rope') return h; const g = ground(level, x + 96, top + 116), f = Math.min(g.floor, top + 700), X = x + 96, pts = [[X, f + 10], [X, top + 18]]; for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI; pts.push([x + 48 + Math.cos(a) * 48, top + 18 - Math.sin(a) * 58]); } pts.push([x, top + 6]); return { kind: 'post', T: track(pts, 8), floor: f };
}

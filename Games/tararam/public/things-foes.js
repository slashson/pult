// Подручные Цыца: недотёпы в пижамах. Куклы собраны из частей, ход и повадки берут из полей физики
import { TAU, clamp, mix, ease, wrap, hash, spring, ring, at, on, spot, put, FOE, FACE, as, tube, track, face, watch } from './things-kit.js';
const COOL = { glow: .2, sleep: .24, tint: [.88, .87, 1] }, BLUE = [.5, .58, 1], LILAC = [.6, .62, 1], AQUA = [.66, .86, 1];
export const SHADE = { tint: [.06, .02, .2], alpha: .5, sx: .95, sy: .17, glow: 1, sleep: 0 };
const PLUS = (alpha, tint) => ({ alpha, tint, glow: 1, sleep: 0, add: 1 });

// Два тапка: шагают по пройденному пути
function slippers(b, m, S, { gap = 15, s = .95, lift = 9, long = 11, still = 0, air = 0, time = 0 }) {
  for (const k of [1, -1]) { const p = S.walk + (k > 0 ? 0 : Math.PI), up = air ? 6 + Math.sin(time * 17 + k) * 5 : Math.max(0, Math.sin(p)) * lift * (1 - still), x = k * gap * (k > 0 ? 1 : .9) + Math.cos(p) * long * (1 - still); put(b, 't.slip', on(m, x - 2, -up, air ? .5 * k + Math.sin(time * 17 + k) * .3 : -Math.max(0, Math.sin(p)) * .3 * (1 - still), s), COOL); }
}
const DOLL = {
  tsyk(b, m, th, S, ctx) {
    const { time } = ctx, stop = th.do !== 'walk' && th.do !== 'chase', run = th.do === 'chase', p = S.walk, bob = stop ? Math.sin(time * 3) * 1.2 : Math.abs(Math.sin(p)) * (run ? 7 : 4), jump = th.do === 'notice' ? Math.sin(clamp(th.dt / .22) * Math.PI) * 20 : 0, sq = th.do === 'notice' ? .12 * Math.sin(clamp(th.dt / .3) * Math.PI) : 0, scared = th.gone;
    slippers(b, on(m, 0, -jump), S, { still: stop ? 1 : 0, air: scared || jump > 4, time }); const c = on(m, 0, -9 - bob - jump, Math.sin(p) * (stop ? .02 : .06) + (run ? .13 : 0), .86 * (1 - sq), .84 * (1 + sq));
    // хвост колпака падает назад и отстаёт, на конце помпон
    const a = on(c, 3, -68), lag = S.lag, w = Math.sin(time * 5 + S.seed) * 3, [ax, ay] = spot(a, 0, 0), pts = []; for (let i = 0; i <= 6; i++) { const k = i / 6, [x, y] = spot(a, -k * 50 - lag[0] * k * k, -Math.sin(k * 2.1) * 26 + k * k * (44 - lag[1]) + w * k); pts.push([x, y]); } const T = track(pts); tube(b, 't.capT', T, s => mix(.86, .4, s / T.len), COOL); put(b, 't.tsyk', c, COOL); const e = pts.at(-1); b.put('t.pom', e[0], e[1], { ...COOL, s: .86, rot: w * .06 });
    face(b, on(c, 9, -43), { gap: 13, s: 1.12, eyes: scared ? 'cross' : 'open', look: S.look, lid: run ? .1 : th.do === 'notice' ? 0 : .46, tint: BLUE, mouth: null, brow: run ? -.4 : th.do === 'notice' ? .34 : 0, time, seed: S.seed });
    if (scared) put(b, 't.sing', on(c, 10, -20, 0, .7), FACE); else if (th.do === 'notice' || run && Math.sin(time * 5) > .2 || th.do === 'wait') { put(b, 't.sing', on(c, 10, -20, 0, .34), FACE); put(b, 't.hush', on(c, 12, -7 - Math.sin(time * 14) * 1.5, .06, 1), as(COOL, { tint: LILAC })); } // «тс-с!»
    else { put(b, 't.smile', on(c, 11, -19, 0, .6), FACE); put(b, 't.paw', on(c, -34 + Math.sin(p) * 7, -14, 0, .9), as(COOL, { tint: LILAC })); put(b, 't.paw', on(c, 35 - Math.sin(p) * 7, -13, 0, .9), as(COOL, { tint: LILAC })); }
  },
  mol(b, m, th, S, ctx) {
    const { time } = ctx, flap = Math.sin(time * 21 + S.seed), scared = th.gone, dip = S.press, c = on(m, 0, -2 + flap * 2, clamp(th.vx * th.face / 1200, -.2, .2), 1 + dip * .16, 1 - dip * .26);
    for (const s of [-1, 1]) put(b, 't.molW', on(c, s * 19, -30, s * (-.06 + flap * .34), s * (.82 + flap * .2), .92), COOL); slippers(b, on(c, 0, 6), S, { gap: 9, s: .56, air: 1, time: time * .3 });
    put(b, 't.mol', c, COOL); for (const s of [-1, 1]) put(b, 't.ant', on(c, s * 9 + 5, -60, s * .1 + Math.sin(time * 4 + s) * .12, s * .8, .8), COOL); face(b, on(c, 5, -26), { gap: 11.5, s: 1.05, eyes: scared ? 'cross' : 'open', look: S.look, lid: scared ? 0 : .5, tint: LILAC, mouth: scared ? 'sing' : 'smile', my: 15, ms: .6, open: .9, time, seed: S.seed });
  },
  ezh(b, m, th, S, ctx) {
    const { time } = ctx, br = S.bristle, p = S.walk, stop = th.do === 'turn' || br > .3, scared = th.gone, shake = br * Math.sin(time * 44) * 1.2, c = on(m, shake, -8 - (stop ? 0 : Math.abs(Math.sin(p)) * 3), Math.sin(p) * .05, 1 - br * .06, 1 + br * .06 + Math.sin(time * 2.4) * .012);
    slippers(b, m, S, { gap: 20, s: .78, lift: 6, long: 8, still: stop ? 1 : 0, air: scared, time }); put(b, 't.ezhP', on(c, -2, -32, Math.sin(p) * .04, mix(.74, 1.06, br), mix(.72, 1.1, br)), { glow: .3 + br * .3, sleep: .12 }); put(b, 't.ezh', c, COOL);
    if (br > .3) for (let i = 0; i < 5; i++) { const a = -Math.PI * (.12 + i * .19), k = Math.sin(time * 9 + i * 2); if (k > 0) { const [x, y] = spot(c, Math.cos(a) * 68, -32 + Math.sin(a) * 60); b.put('t.star', x, y, { ...PLUS(k * br, [1, .3, .36]), s: .5 }); } }
    face(b, on(c, 13, -27), { gap: 12, s: 1, eyes: scared ? 'cross' : 'open', look: S.look, lid: br > .3 ? 0 : .34, tint: BLUE, mouth: scared ? 'sing' : 'sad', my: 13, ms: .8, brow: br > .3 ? -.42 : .3, time, seed: S.seed });
  },
  pod(b, m, th, S, ctx) {
    const { time } = ctx, scared = th.gone, bonk = th.do === 'bonk' ? Math.exp(-th.dt * 9) : 0, wob = th.hit < 1.4 && !scared ? ring(th.hit, 4, 22) * .1 : 0, breathe = Math.sin(time * 2.3) * .018, p = S.walk, c = on(m, -bonk * 12, -9, -bonk * .16 + Math.sin(p) * .03, .92 * (1 + breathe + Math.abs(wob)), .86 * (1 - breathe));
    slippers(b, m, S, { gap: 19, s: 1.05, still: th.vx ? 0 : 1, air: scared, time }); const a = on(c, -10, -108), T = track(Array.from({ length: 6 }, (_, i) => { const k = i / 5; return spot(a, -k * 40 - S.lag[0] * k * k, -Math.sin(k * 2.4) * 10 + k * k * (40 - S.lag[1]) + Math.sin(time * 4 + k) * 2); })); tube(b, 't.capT', T, s => mix(.7, .3, s / T.len), as(COOL, { tint: AQUA })); const e = T.P.at(-1); put(b, 't.pod', c, COOL); b.put('t.pom', e.x, e.y, { ...COOL, s: .74 });
    face(b, on(c, 1, -79), { gap: 10.5, s: .95, eyes: scared ? 'cross' : bonk > .4 ? 'shut' : 'open', look: S.look, lid: .3, tint: LILAC, mouth: scared ? 'sing' : null, my: 15, ms: .7, brow: bonk > .4 ? 0 : -.24, time, seed: S.seed });
    const q = on(m, 45 - bonk * 22, -45 + Math.sin(time * 2.3) * 1.5, .05 - bonk * .14 + wob, .72 * (1 - bonk * .3), .9 * (1 + bonk * .16)); if (!scared) { put(b, 't.podP', q, COOL); for (const [x, y] of [[-27, -14], [-27, 18]]) put(b, 't.paw', on(q, x, y, 0, 1.12), as(COOL, { tint: LILAC })); }
  }
};
const TALL = { tsyk: 78, mol: 66, ezh: 72, pod: 104 };

export function stepFoes(th, S, dt, ctx) {
  S.seed ??= hash(th.x * .7) * 9; S.face ??= th.face; S.lag ??= [0, 0]; S.walk ??= 0; S.bristle ??= 0; S.press ??= 0; S.px ??= th.x; S.look ??= [0, 0]; if (dt <= 0) return; const v = (th.x - S.px) / dt; S.px = th.x;
  if (!th.gone) S.walk += clamp(Math.abs(v), 0, 400) * dt / (th.kind === 'ezh' ? 13 : 17); S.face += clamp(th.face - S.face, -dt * 9, dt * 9); const k = 1 - Math.exp(-dt * 8); S.lag[0] += (clamp(v * th.face * .12, -26, 26) - S.lag[0]) * k; S.lag[1] += ((th.do === 'notice' ? 30 : 0) - S.lag[1]) * k; S.bristle += clamp((th.do === 'bristle' ? 1 : 0) - S.bristle, -dt * 4, dt * 9); S.press = Math.max(0, S.press - dt * 5);
  const w = watch(ctx, th.x, th.y - 50); S.look = [clamp(w[0] * Math.sign(S.face || 1), -1, 1), w[1]];
}
export function drawFoe(b, th, ctx, S) {
  if (!S.look) return; const tall = TALL[th.kind], f = Math.abs(S.face) < .16 ? .16 * (Math.sign(S.face) || 1) : S.face, t = th.hit; let m;
  if (!th.gone) { const born = th.do === 'back' ? spring(th.dt, 9, 18) : 1; m = at(th.x, th.y, 0, f * born, born); }
  else if (th.how === 'stomp') { // сплющился, полежал блином и сдулся
    if (t > .75) return; const k = t < .07 ? t / .07 : 1 - ring(t - .07, 8, 34) * .22, out = clamp((t - .5) / .25), fall = th.kind === 'mol' ? 700 * t * t : 0; m = at(th.x, th.y + fall, 0, f * mix(1, 1.62, k) * (1 - out), Math.max(.05, mix(1, .24, k) * (1 - out)));
  } else if (th.how === 'wave') { if (t > .12) return; const k = 1 + t * 5; m = at(th.x, th.y, 0, f * k, k); } // надулся и лопнул перьями
  else { // улетел кубарем и сверкнул звездой
    const x = th.x + th.kx * t, y = th.y - tall / 2 + th.ky * t + 700 * t * t; if (t > .85) { const k = (t - .85) / .35; if (k < 1) b.put('t.star', x, y, { ...PLUS(1, [.85, .95, 1]), s: Math.sin(k * Math.PI) * 2.2, rot: k * 2 }); return; }
    const s = 1 - ease(clamp((t - .3) / .55)) * .82; m = on(at(x, y, t * 15 * Math.sign(th.kx || 1), f * s, s), 0, tall / 2); for (let i = 1; i < 4; i++) { const q = t - i * .045; if (q > 0) b.put('t.puff', th.x + th.kx * q, th.y - tall / 2 + th.ky * q + 700 * q * q, { s: (.75 - i * .15) * s, alpha: .5 - i * .1, glow: .3, sleep: .3 }); }
  }
  if (!th.gone && th.kind !== 'mol') b.put('t.glow', th.x, th.y + 2, SHADE); DOLL[th.kind](b, m, th, S, ctx);
}

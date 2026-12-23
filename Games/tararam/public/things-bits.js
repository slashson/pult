// Осколки, перья, пух и освобождённые звучики, которые летят хвостиком за героями
import { at, on, put, face, hash, clamp, mix, as, TAU, WARM } from './things-kit.js';
const MAX = 170;

export function createBits() {
  let list = [], seed = 1; const rnd = (a = 0, b = 1) => a + (b - a) * hash(++seed % 99991);
  const add = o => { if (list.length >= MAX) list.shift(); list.push({ x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, s: 1, sx: 1, t: 0, life: 1, g: 0, drag: 0, sway: 0, glow: .15, sleep: .4, wait: 0, ...o, seed: ++seed }); };
  return {
    rnd, add, clear() { list = []; },
    feathers(x, y, n, { w = 60, h = 60, push = 0, up = 220, s = 1 } = {}) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(120, 460); add({ name: 't.feather', x: x + rnd(-w, w) / 2, y: y + rnd(-h, h) / 2, vx: Math.cos(a) * v + push, vy: Math.sin(a) * v - up, rot: rnd(0, TAU), vr: rnd(-7, 7), s: rnd(.42, .8) * s, life: rnd(1.2, 2.2), g: 300, drag: 2.6, sway: 1 }); } },
    puffs(x, y, n, { w = 60, h = 60, push = 0, s = 1, tint = null } = {}) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(60, 260); add({ name: 't.puff', x: x + rnd(-w, w) / 2, y: y + rnd(-h, h) / 2, vx: Math.cos(a) * v + push * .5, vy: Math.sin(a) * v - 60, rot: rnd(0, TAU), vr: rnd(-2, 2), s: rnd(.6, 1.1) * s, life: rnd(.35, .7), drag: 4, grow: 1.1, tint }); } },
    stars(x, y, n, { v = 340, s = .5, tint = null } = {}) { for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(0, .5), q = v * rnd(.6, 1.1); add({ name: 't.star', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, rot: rnd(0, 1), vr: rnd(-4, 4), s: rnd(.6, 1.1) * s, life: rnd(.35, .6), drag: 3.4, plus: 1, glow: 1.4, sleep: 0, tint, fade: 1 }); } },
    step(dt) {
      for (const p of list) { if (p.wait > 0) { p.wait -= dt; continue; } p.t += dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k + p.g * dt; if (p.sway && p.vy > 0) p.x += Math.sin(p.t * 5 + p.seed) * 70 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * k ** .3 * dt; if (p.sway) p.vr += -Math.sin(p.rot - Math.PI / 2 * Math.sign(Math.sin(p.seed))) * dt * 3; }
      list = list.filter(p => p.t < p.life);
    },
    draw(b, plus) { for (const p of list) { if (!!p.plus !== plus || p.wait > 0) continue; const k = p.t / p.life, a = p.fade ? 1 - k : clamp((1 - k) * 3.4), s = p.s * (1 + (p.grow ?? 0) * k) * (p.pop ? Math.min(1, p.t * 9) : 1); b.put(p.name, p.x, p.y, { rot: p.rot, sx: s * p.sx, sy: s, alpha: a, add: plus ? 1 : 0, tint: p.tint, glow: p.glow, sleep: p.sleep }); } },
    get count() { return list.length; }
  };
}

/* ---------- звучики ---------- */
const LOOK = [{ y: -6, gap: 10 }, { y: -7, gap: 11 }, { y: -6, gap: 10 }, { y: -12, gap: 13, my: 0 }, { y: -8, gap: 12, my: 0 }]; // 3 и 4: рот это трубочка и клюв
export function baby(b, m, voice, { mood = 'sad', look = null, open = 0, time = 0, o = WARM, hands = 0 }) {
  put(b, `t.v${voice}`, m, o); const L = LOOK[voice], own = L.my === 0, f = on(m, 0, L.y);
  if (mood === 'sad') face(b, f, { gap: L.gap, s: .84, look: look ?? [0, .7], lid: .22, tint: [1, .86, .8], mouth: own ? null : 'sad', my: 15, ms: .8, brow: .5, time, seed: voice }); else if (mood === 'hope') face(b, f, { gap: L.gap, s: .95, look, mouth: own ? null : 'smile', my: 13, ms: .8, brow: .24, time, seed: voice });
  else face(b, f, { gap: L.gap, s: .9, eyes: open > .5 ? 'joy' : 'open', look, mouth: own ? null : open > .25 ? 'sing' : 'smile', open: .5 + open * .6, my: 13, ms: .74, time, seed: voice });
  if (hands) for (const k of [-1, 1]) put(b, 't.paw', on(m, k * 25, 2 - hands * 8, 0, .62), as(o, { tint: PAW[voice] }));
}
const PAW = [[1, .62, .28], [1, .86, .3], [1, .55, .7], [.32, .82, .72], [.7, .55, 1]];

// Летят за героями гуськом: каждый держится того места, где герой был чуть раньше
export function createChoir() {
  let list = [], trail = [[], []], clock = 0;
  return {
    get list() { return list; },
    clear() { list = []; trail = [[], []]; },
    free(voice, x, y, id, by = 0) { if (!list.some(v => v.id === id)) list.push({ id, voice, x, y, vx: 0, vy: -620, t: 0, by, n: list.length }); },
    step(dt, ctx) {
      const { sim } = ctx; clock += dt; if (dt > 0) sim.heroes.forEach((h, i) => { const q = trail[i] ??= []; q.push([h.x, h.y]); if (q.length > 150) q.shift(); });
      list.forEach((v, n) => {
        v.t += dt; const team = Math.max(1, sim.heroes.length), i = team > 1 ? n % 2 : 0, order = Math.floor(n / team), h = sim.heroes[i], q = trail[i], p = q[Math.max(0, q.length - 1 - Math.round((order + 1) * 11))] ?? [h.x, h.y];
        const sway = Math.sin(clock * 2.1 + n * 1.7), win = sim.phase === 'win', a = clock * 1.6 + n * TAU / Math.max(1, list.length), tx = win ? ctx.view[0] + Math.cos(a) * 260 : p[0] - h.face * (62 + order * 54), ty = (win ? h.y - 330 + Math.sin(a) * 90 : p[1] - 128 - order * 10) + sway * 12;
        if (v.t < .45) { v.vy += 900 * dt; v.vx *= Math.exp(-2 * dt); } else { const k = win ? 34 : 60; v.vx += ((tx - v.x) * k - v.vx * 11) * dt; v.vy += ((ty - v.y) * k - v.vy * 11) * dt; } const l = Math.hypot(v.vx, v.vy); if (l > 2600) { v.vx *= 2600 / l; v.vy *= 2600 / l; }
        v.x += v.vx * dt; v.y += v.vy * dt; if (Math.abs(v.x - h.x) > 2600) { v.x = h.x; v.y = h.y - 200; v.vx = v.vy = 0; }
      });
    },
    draw(b, ctx) {
      const { view, beat, time } = ctx; for (const v of list) {
        if (Math.abs(v.x - view[0]) > view[2] + 80 || Math.abs(v.y - view[1]) > view[3] + 80) continue; const s = mix(1.15, .66, clamp((v.t - .3) * 1.6)), sing = Math.max(0, Math.sin((beat + v.n * .25) * Math.PI * 2)), sp = clamp(Math.hypot(v.vx, v.vy) / 1400), a = clamp(v.vx / 1600, -.5, .5), q = v.t < .45 ? .22 * Math.sin(v.t * 14) : 0;
        baby(b, at(v.x, v.y, a + Math.sin(beat * Math.PI + v.n) * .1, s * (1 - sing * .06 - q - sp * .08), s * (1 + sing * .1 + q + sp * .14)), v.voice, { mood: 'happy', look: [clamp(v.vx / 500, -1, 1), clamp(v.vy / 500, -1, 1)], open: v.t < .7 ? 1 : sing, time });
      }
    }
  };
}

// Предметы и враги на экране: часть кадра. Состояние ведёт физика (sim.things), здесь пружинки, осколки, перья и освобождённые звучики
import { clamp, hash } from './things-kit.js';
import { ITEMS, GOLD, TEALS } from './things-items.js';
import { PLATES } from './things-plates.js';
import { stepFoes, drawFoe } from './things-foes.js';
import { sign } from './things-sign.js';
import { createBits, createChoir } from './things-bits.js';

// Сколько вещь занимает вокруг своей точки: слева и справа, вверх, вниз. Больше не рисуем
const ROOM = { note: [60, 80, 60], cage: [130, 900, 60], drum: [130, 140, 60], bell: [200, 260, 700], gate: [140, 700, 60], bloom: [220, 160, 1000], mover: [240, 160, 160], crumble: [220, 160, 900], disc: [220, 220, 220], eq: [140, 700, 850], seesaw: [260, 200, 220], thorns: [260, 300, 60], sign: [280, 480, 60], checkpoint: [180, 280, 40], gong: [420, 460, 60], cannon: [260, 330, 60], wall: [180, 700, 60], foe: [200, 220, 80] };
const WARMTH = [1, .72, .4], LAMP = { // лампы: [вверх, радиус, цвет, сила]
  cage: th => [50, 270, WARMTH, .5], drum: th => th.hit < .4 ? [40, 330, [1, .5, .35], 1 - th.hit * 2.5] : null, bell: th => th.hit < 1.6 ? [60, 460, GOLD, 1 - th.hit / 1.6] : null, checkpoint: th => th.on ? [90, th.now ? 380 : 220, GOLD, th.now ? .4 : .2] : null, gong: th => [170, 520, GOLD, .5 + Math.exp(-th.hit * 2)], cannon: th => th.hit < .4 ? [90, 500, [1, .6, .3], 1.2 - th.hit * 3] : [80, 240, [1, .55, .35], .3],
  bloom: th => th.on > .3 ? [10, 260, [1, .4, .65], th.on * .4] : null, eq: th => [th.top, 220, [.5, 1, .6], .4], disc: th => [0, 300, [1, .45, .8], .4], sign: th => th.on > .1 ? [250, 380, [1, .84, .55], th.on * .5] : null, string: th => th.on ? [0, 320, GOLD, .7] : null
};

export function createThings(scene, { calm = false } = {}) {
  const bits = createBits(), choir = createChoir(); let keep = new Map(), boxes = new Map(), seen = [], simNow = null, stats = { ms: 0 };
  const side = th => { let s = keep.get(th.id); if (!s) keep.set(th.id, s = { gone: !!th.gone, sign: 0 }); return s; };
  const boxOf = th => { let q = boxes.get(th.id); if (!q) { const pts = th.pts ?? (th.type === 'pipe' ? th.path : null); if (pts) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); q = [Math.min(...xs) - 170, Math.max(...xs) + 170, Math.min(...ys) - 170, Math.max(...ys) + 170]; } else if (th.type === 'disc') { const r = th.R * 1.3 + 40; q = [th.x - r, th.x + r, th.y - r, th.y + r]; } else if (th.type === 'wind') q = [th.x - th.w / 2 - 120, th.x + th.w / 2 + 120, th.y - th.h - 100, th.y + 950]; boxes.set(th.id, q ?? 0); q ??= 0; } return q; };
  const shown = (th, [x, y, w, h]) => {
    if (th.type === 'note') return Math.abs(th.x - x) < w + 60 && Math.abs(th.y - y) < h + 70; const q = boxOf(th); if (q) return q[1] > x - w && q[0] < x + w && q[3] > y - h && q[2] < y + h;
    const r = ROOM[th.type], wide = r[0] + (th.type === 'foe' && th.gone ? 1300 : (th.w ?? 0) / 2), up = Math.max(r[1], (th.h ?? 0) + 160); return Math.abs(th.x - x) < w + wide && th.y - up < y + h && th.y + r[2] > y - h;
  };
  const middle = th => th.y - (th.h ?? 0) / 2;

  function burst(th, S, ctx) { // только что сломалось или открылось
    const { sim } = ctx;
    if (th.type === 'wall') {
      const cols = Math.max(1, Math.round(th.w / 86)), rows = Math.max(1, Math.round(th.h / 60)), d = th.dir || 1; bits.feathers(th.x, middle(th), Math.min(34, 12 + cols * rows * 3), { w: th.w, h: th.h, push: d * 320 }); bits.puffs(th.x, middle(th), 9, { w: th.w, h: th.h, push: d * 300, s: 1.2 });
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const q = hash(r * 7 + c * 3 + th.x); bits.add({ name: ['t.pilA', 't.pilB', 't.pilC'][q * 2.99 | 0], x: th.x + (c + .5 - cols / 2) * th.w / cols, y: th.y - r * th.h / rows, vx: d * (240 + q * 620), vy: -160 - hash(q * 90) * 520, vr: d * (2 + q * 9), s: .82, life: 1.05, g: 1900, drag: .5, glow: .1, sleep: .5 }); }
      if (th.hard) { for (let i = 0; i < 3; i++) bits.add({ name: 't.clamp', x: th.x, y: th.y - (i + .5) / 3 * th.h, vx: d * bits.rnd(300, 800), vy: -bits.rnd(300, 700), vr: d * bits.rnd(6, 14), s: .9, life: 1.1, g: 2300 }); bits.add({ name: 't.lock', x: th.x, y: middle(th), vx: d * 520, vy: -760, vr: 11, life: 1.2, g: 2300 }); }
    } else if (th.type === 'cage') {
      const y = th.y; bits.add({ name: 't.cageTop', x: th.x, y: y - 92, vx: 120, vy: -900, vr: 7, s: .9, life: 1.1, g: 2100 }); bits.add({ name: 't.cageBase', x: th.x, y: y - 16, vx: -60, vy: -180, vr: -3, s: .9, life: .9, g: 2100 });
      for (let i = 0; i < 5; i++) bits.add({ name: 't.fork', x: th.x + (i - 2) * 18, y: y - 14, vx: (i - 2) * 260, vy: -420 - hash(i) * 340, vr: (i - 2) * 6, s: .8, life: .95, g: 2100 }); choir.free(th.voice ?? 0, th.x, y - 50, th.id);
    } else if (th.type === 'foe') {
      const d = Math.sign(th.kx) || 0; S.press = 1; if (th.how === 'wave') { bits.feathers(th.x, th.y - 44, 15, { w: 50, h: 50 }); bits.puffs(th.x, th.y - 44, 5); bits.add({ name: 't.pom', x: th.x, y: th.y - 70, vy: -620, vx: bits.rnd(-160, 160), vr: 6, life: 1.1, g: 1900 }); }
      else { bits.feathers(th.x, th.y - 44, 6, { push: d * 260, s: .8 }); if (th.how === 'stomp') bits.puffs(th.x, th.y - 6, 6, { w: 90, h: 6, s: .7 }); if (th.kind === 'pod') bits.add({ name: 't.podP', x: th.x + th.face * 34, y: th.y - 50, vx: -d * 180 + th.face * 120, vy: -560, vr: 6, life: 1.1, g: 1900 }); if (th.kind === 'ezh') for (let i = 0; i < 5; i++) bits.stars(th.x + (i - 2) * 16, th.y - 60, 1, { v: 260, s: .4, tint: [1, .4, .5] }); }
    } else if (th.type === 'crumble') bits.puffs(th.x, th.y + 20, 5, { w: th.w, h: 20, s: .7 });
  }

  const part = {
    choir, stats,
    level() { keep = new Map(); boxes = new Map(); bits.clear(); choir.clear(); seen = []; simNow = null; },
    event(e, ctx) {
      const { sim } = ctx, th = e.id === undefined ? null : sim.things[sim.index(e.id)], S = th && side(th);
      if (e.type === 'crack' && th?.type === 'wall') { bits.feathers(e.x, e.y, 5, { w: 20, h: 40, s: .8 }); bits.puffs(e.x, e.y, 3, { s: .6 }); }
      else if (e.type === 'shield') bits.feathers(e.x, e.y, 4, { w: 20, h: 50, s: .7 }); else if (e.type === 'bloom' && th) bits.stars(th.x, th.y, 5, { v: 240, s: .5, tint: e.on ? [1, .6, .8] : [.7, .6, 1] });
      else if (e.type === 'gong') { const g = sim.things.find(q => q.type === 'gong'); if (g) { const s = side(g); if (e.n === 2 && sim.heroes.length > 1) s.m0 = s.m1 = 0; else s['m' + (e.hero ?? 0)] = 0; } }
      else if (e.type === 'wipe' || e.type === 'rewind') for (const q of keep.values()) q.walk = q.walk ?? 0;
    },
    update(dt, ctx) {
      const { sim, view } = ctx; if (simNow !== sim) { simNow = sim; for (const th of sim.things) if (th.type === 'cage' && th.gone) choir.free(th.voice ?? 0, sim.heroes[0].x, sim.heroes[0].y - 160, th.id); }
      seen = []; for (let i = 0; i < sim.things.length; i++) {
        const th = sim.things[i], on = shown(th, view); if (on) { th.type === 'note' ? seen.push(i) : seen.push(i); } if (th.type === 'note') continue; if (!on && !(th.gone && !keep.get(th.id)?.gone)) continue; const S = side(th);
        if (th.gone !== S.gone) { S.gone = th.gone; if (th.gone && on || th.gone && th.type === 'cage') burst(th, S, ctx); else S.back = 0; } if (dt <= 0) continue; if (S.back !== undefined) S.back += dt; for (const k of ['m0', 'm1']) if (S[k] !== undefined) S[k] += dt;
        if (th.type === 'foe') stepFoes(th, S, dt, ctx); else if (th.type === 'sign') S.grow = (S.grow ?? 0) + (th.on - (S.grow ?? 0)) * (1 - Math.exp(-dt * 7)); else if (th.type === 'cage') S.shake = (S.shake ?? 9) + dt;
      }
      if (dt > 0) { bits.step(dt); choir.step(dt, ctx); } part.ctx = ctx;
    },
    actors(b) {
      const { ctx } = part; if (!ctx) return; const { things } = ctx.sim, late = []; for (const i of seen) { const th = things[i]; if (th?.type === 'wind') ITEMS.wind(b, th, ctx, side(th), i); else if (th?.type === 'sign') sign(b, th, ctx, side(th)); } // доски и ветер позади всего
      for (const i of seen) { const th = things[i]; if (!th) continue; if (th.type === 'note' || th.type === 'foe') { late.push(i); continue; } if (th.type === 'wind' || th.type === 'sign') continue; const S = side(th); (ITEMS[th.type] ?? PLATES[th.type])?.(b, th, ctx, S, i); }
      for (const i of late) { const th = things[i]; if (th.type === 'note') ITEMS.note(b, th, ctx, null, i); else drawFoe(b, th, ctx, side(th)); } bits.draw(b, false); choir.draw(b, ctx);
    },
    fx(b) { if (part.ctx) bits.draw(b, true); },
    light(add) {
      const { ctx } = part; if (!ctx) return; let n = 0; const { things } = ctx.sim; for (const i of seen) { const th = things[i], f = LAMP[th?.type]; if (!f || th.gone || n >= 10) continue; const l = f(th); if (l) { add(th.type === 'string' ? th.at : th.x, th.y - l[0], l[1], l[2], l[3] * .32); n++; } }
      for (const v of choir.list) if (n < 11) { add(v.x, v.y, 210, WARMTH, .14); n++; }
    }
  };
  return part;
}

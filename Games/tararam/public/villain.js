// Где и что делает Цыц: пролетает в начале уровня, ведёт волну погони, в финале идёт за sim.boss. Сама кукла в tsyts.js
import { createTsyts, THROW } from './tsyts.js';
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = k => k * k * (3 - 2 * k), INTRO = 3.7;

export function createVillain(scene, { calm = false } = {}) {
  const doll = createTsyts(scene, { calm }); let age = 0, on = false, pillow = null, tide = null, clock = 0, was = '', level = null;
  return {
    level(l) { level = l; age = 0; on = false; pillow = null; tide = null; was = ''; doll.act(null); },
    event(e, ctx) { doll.event(e); if (e.type === 'boss' && e.how === 'come') pillow = null; },
    update(dt, ctx) {
      const { sim, view, beat } = ctx; clock += dt; age += dt; const lead = sim.heroes.reduce((a, b) => b.x > a.x ? b : a), look = [lead.x, lead.y - 60]; let show = null; tide = null;
      if (sim.boss) {
        const b = sim.boss; show = { x: b.x, y: b.y, s: .6, pose: b.pose, face: b.pose === 'dance' ? -1 : b.face, look, t: b.pose === 'throw' ? b.t + THROW - .16 : b.t };
        if (b.pose === 'throw' && was !== 'throw' && b.aim) pillow = { x0: b.x - 60, y0: b.y - 170, x1: b.aim.x, y1: b.aim.y, t: 0 }; was = b.pose;
      } else if (sim.chase) {
        const q = sim.chase, x = q.x; if (x > view[0] - view[2] - 500) { tide = x; if (!q.off) show = { x: x - 40, y: view[1] - 40 + Math.sin(clock * 1.7) * 70, s: .95, pose: 'sweep', face: 1, look }; }
      } else if (!level.run && age < INTRO) { // влетел сверху справа, шикнул и умчался дальше
        const a = ease(cl((age - .35) / .9)), z = ease(cl((age - 2.55) / 1.1)), x = view[0] + view[2] * (1.5 - .92 * a + 1.3 * z), y = view[1] + view[3] * (-.55 + .66 * a - 1.1 * z * z), stay = age > 1.05 && age < 2.55;
        show = { x, y, s: .92, pose: stay ? 'hush' : 'fly', face: z > 0 ? 1 : -1, look: stay ? look : null };
      }
      if (show) doll.act(show); else if (on) doll.act(null); on = !!show; doll.update(dt, ctx); if (pillow && (pillow.t += dt / .34) >= 1) pillow = null;
    },
    actors(b, ctx) { if (on && tide === null) doll.actors(b); if (pillow) { const { x0, y0, x1, y1, t } = pillow; b.put('z.pillow', x0 + (x1 - x0) * t, y0 + (y1 - y0) * t * t - Math.sin(t * Math.PI) * 60, { s: .7, rot: t * 9, sleep: 0, glow: .3 }); } },
    fx(b, ctx) { if (tide === null) return; const [, y, , h] = ctx?.view ?? scene.view; doll.wave(b, tide, y - h - 60, y + h + 60, clock); if (on) doll.actors(b); },
  };
}

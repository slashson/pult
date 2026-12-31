// Картинка к «Вверх ногами»: мосты раскатываются рулоном, стенки сворачиваются к потолку, стрелки зовут наверх.
import * as T from './lib/three.js';
import { AT } from './chernovik-pravila.js';
import { KIND, heap, stand, stickers } from './chernovik-look.js';
import { burst } from './chernovik-iskry.js';
import { H, WALL } from './ideya-potolok.js';
const { sqrt, sin, max, min } = Math;
export function makeView(group, m) {
  stand(group); const t = m.T, X = t.X - AT, Z = t.Z, z = t.zone, own = f => { const h = heap(); f(h); const q = h.mesh(); group.add(q); return q; }, tag = (pic, opt) => { const s = stickers().put(pic, { zone: z, own: 1, ...opt }).mesh(); group.add(s); return s; };
  const bridges = m.bridges.map(b => { const L = b.to - b.from, strip = own(h => h.set(t.color, z).box(-1.3, 1.3, -.16, 0, 0, L, KIND.plain, { off: '' })), roll = own(h => h.set(t.color, z).post(0, -1.32, 1.32, 0, 1, 18, KIND.plain, { axis: 'x' })); strip.position.set(X, 0, -(Z + b.from)); roll.position.set(X, 0, 0); return { b, L, strip, roll }; });
  const walls = m.walls.map(q => { const sheet = own(h => { for (let i = 0; i < 10; i++) h.set(i % 2 ? '#f3ecda' : t.color, z).box(-5 + i, -4 + i, -WALL, 0, 0, .3, KIND.plain, { off: '' }); }), roll = own(h => h.set(t.color, z).post(0, -5.05, 5.05, 0, 1, 18, KIND.plain, { axis: 'x' })); sheet.position.set(X, H, -(Z + q.w + .05)); roll.position.set(X, 0, -(Z + q.w + .2)); return { q, sheet, roll }; });
  const buttons = m.buttons.map((b, i) => { const base = own(h => h.set('#e9dfc8', z).post(0, 0, .1, 0, 1.25, 26, KIND.card)), top = own(h => h.set('#d8503f', z).post(0, .1, .3, 0, 1, 26, KIND.plain)), num = tag(`c${i + 1}`, { at: [0, .315, -.05], w: 1.25 }), mark = tag(`c${i + 1}`, b.up ? { at: [X, .02, Z + b.opens.from - 1.1], w: 1.5, tint: '#d8503f' } : { at: [0, 0, 0], w: 1.7, up: true, tint: '#d8503f' }); if (!b.up) { mark.position.set(X, H - .5, -(Z + b.opens.w - .03)); mark.rotation.z = Math.PI; } const all = new T.Group(); all.add(base, top, num); group.add(all); all.position.set(X + b.u, b.up ? H : 0, -(Z + b.w)); if (b.up) all.rotation.z = Math.PI; return { b, top, num, mark, dip: 0 }; });
  const pads = m.pads.map(p => { const g = new T.Group(), disc = own(h => h.set(t.color, z).post(0, 0, .06, 0, 1.15, 30, KIND.plain)), ring = tag('ring', { at: [0, .075, 0], w: 2.1 }), arrows = [0, 1, 2].map(() => tag('up', { at: [0, 0, 0], w: .78, up: true, tint: t.color })); g.add(disc, ring, ...arrows); group.add(g); g.position.set(X + p.u, p.up ? H : 0, -(Z + p.w)); if (p.up) g.rotation.z = Math.PI; return { p, ring, arrows }; });
  let clock = 0; return dt => {
    clock += dt; for (const e of m.news.splice(0)) { const x = e.x - AT; if (e.e === 'knopka') burst(x, e.up ? H - .4 : .3, e.z, { color: '#d8503f', up: e.up ? 1 : 6, n: 14 }); else if (e.e === 'perevorot') burst(x, e.up ? H - .3 : .3, e.z, { color: t.color, up: e.up ? 0 : 9, n: 18 }); else if (e.e === 'gotovo') for (const s of [-3, 0, 3]) burst(X + s, .5, e.z, { color: t.color, up: 12, wide: 6, n: 24, life: 1.8 }); }
    for (const { b, L, strip, roll } of bridges) { strip.visible = b.k > .02; strip.scale.z = max(.001, b.k); const r = .1 + .48 * sqrt(max(0, 1 - b.k)); roll.visible = b.k < .995; roll.scale.set(1, r, r); roll.position.set(X, r - .16, -(Z + b.from + L * b.k)); roll.rotation.x = -b.k * L / r; }
    for (const { q, sheet, roll } of walls) { sheet.visible = q.k > .02; sheet.scale.y = max(.001, q.k); const r = .1 + .42 * sqrt(max(0, 1 - q.k)); roll.visible = q.k < .995; roll.scale.set(1, r, r); roll.position.y = H - WALL * q.k - r * .3; roll.rotation.x = q.k * WALL / r; }
    for (const q of buttons) { q.dip += ((q.b.on ? 1 : 0) - q.dip) * min(1, dt * 14); q.top.position.y = -.15 * q.dip; q.num.position.y = -.15 * q.dip; q.mark.visible = !q.b.on; }
    for (const { p, ring, arrows } of pads) { ring.rotation.y = clock * .7; arrows.forEach((a, i) => { a.visible = !p.up || m.live; const k = (clock * .55 + i / 3) % 1; a.position.y = .3 + k * 2.6; a.scale.setScalar(sin(k * 3.1416) * (1 + p.glow * .6) + .001); }); }
  };
}

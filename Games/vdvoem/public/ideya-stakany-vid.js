// Картинка к «Двум стаканам»: бумажные стаканы, пунктир дуги, круг прицела и звёзды.
import * as T from './lib/three.js';
import { AT, arcY } from './chernovik-pravila.js';
import { KIND, both, heap, stand, stickers } from './chernovik-look.js';
import { burst } from './chernovik-iskry.js';
import { A, B, RING } from './ideya-stakany.js';
const { sin, cos, max, min, PI, abs } = Math, DOTS = 30;
export function makeView(group, m) {
  stand(group); const t = m.T, X = t.X - AT, Z = t.Z, z = t.zone, add = (h, mat) => { const q = h.mesh(mat); group.add(q); return q; }, tag = (pic, opt) => { const s = stickers().put(pic, { zone: z, own: 1, ...opt }).mesh(); group.add(s); return s; };
  // Бумажный стаканчик: стенка расширяется кверху, край загнут, внутри темно
  const cup = c => { const h = heap(), r = A.r, H = A.h; h.set(c, z).post(0, 0, H, 0, r * .84, 26, KIND.plain, { r1: r, off: 'ud', smooth: true }); h.set('#f3ecda', z).post(0, H * .38, H * .62, 0, r * .926, 26, KIND.plain, { r1: r * .965, off: 'ud', smooth: true }); h.set('#4a3c34', z).post(0, .02, .03, 0, r * .84, 26, KIND.dark, { smooth: true }); const g = new T.Group(), body = h.mesh(both()), lip = heap(), pts = Array.from({ length: 31 }, (_, i) => [cos(i / 30 * 2 * PI) * r, H, sin(i / 30 * 2 * PI) * r]); lip.set('#f3ecda', z).cord(pts, .07, KIND.plain, 7); g.add(body, lip.mesh()); group.add(g); return g; };
  const one = cup(t.color), two = cup(t.color), back = cup('#5b9a6a'); one.position.set(X + A.u, 0, -(Z + A.w)); back.position.set(X + m.C.u, 0, -(Z + m.C.w)); const gun = new T.Group(); gun.add(two); two.position.y = -A.h * .5; group.add(gun); gun.position.set(X + B.u, B.y, -(Z + B.w));
  tag('arrow-l', { at: [X + m.C.u, .02, Z + m.C.w - 2.1], w: 1.5, tint: '#5b9a6a', turn: PI / 2 }); const ring = tag('ring', { at: [0, 0, 0], w: RING.r * 2.15, tint: t.color }), steps = tag('steps', { at: [X + RING.u, .02, Z + RING.w], w: RING.r * 1.7, tint: t.color }); ring.position.set(X + RING.u, .025, -(Z + RING.w));
  const dots = Array.from({ length: DOTS }, (_, i) => add(heap().set(i % 2 ? t.color : '#3b3f4c', z).ball(0, 0, 0, .11, KIND.glow, { n: 8 }))), land = tag('target', { at: [0, 0, 0], w: 2.6, tint: '#c8433a' }), stars = m.stars.map(() => { const s = stickers().put('star', { at: [0, -.9, 0], w: 1.8, up: true, zone: z, own: 1 }).mesh(); group.add(s); return s; });
  let clock = 0, lit = 0; return (dt, people) => {
    clock += dt; for (const e of m.news.splice(0)) { const x = e.x - AT; if (e.e === 'gotovo') for (const s of [-3, 0, 3]) burst(X + s, .5, e.z, { color: t.color, up: 12, wide: 6, n: 24, life: 1.8 }); else if (e.e === 'zvezda') burst(x, e.y, e.z, { color: '#f2c23c', more: '#ffffff', up: 5, wide: 7, n: 26 }); else if (e.e === 'plyuh') burst(x, 1.1, e.z, { color: t.color, up: 6, wide: 3, n: 10 }); else if (e.e === 'vyletel') burst(x, e.y, e.z, { color: '#ffffff', up: 5, wide: 4, n: 16 }); }
    const { aim, S } = m, f = m.shape(), q = m.muzzle(), lift = Math.atan2(f.up, Math.hypot(f.vx, f.vz)), kick = S.puff * S.puff; gun.rotation.set(0, -aim.yaw, 0); gun.rotation.order = 'YXZ'; gun.rotation.x = -(PI / 2 - lift); two.scale.set(1 + kick * .22, 1 - kick * .3, 1 + kick * .22); const k = S.back * S.back; back.scale.set(1 + k * .2, 1 - k * .25, 1 + k * .2);
    const eaten = people.some(p => p.hero.held?.by === m && !p.hero.held.back); one.scale.y += ((eaten ? .7 : 1) - one.scale.y) * min(1, dt * 18); one.scale.x = one.scale.z = 1 + (1 - one.scale.y) * .5;
    lit += ((aim.by ? 1 : .35) - lit) * min(1, dt * 7); dots.forEach((d, i) => { const s = f.t * ((i + (clock * 1.6) % 1) / DOTS); d.position.set(q.x - AT + f.vx * s, q.y + arcY(f.up, s) + .3, -(q.z + f.vz * s)); d.scale.setScalar(lit * (1 - .35 * i / DOTS)); }); land.position.set(q.x - AT + f.vx * f.t, .03, -(q.z + f.vz * f.t)); const inside = q.z + f.vz * f.t > Z + 30 && abs(q.x + f.vx * f.t - t.X) < 6; land.visible = inside; land.scale.setScalar(lit * (1 + .06 * sin(clock * 6)));
    ring.rotation.y = clock * .5; ring.scale.setScalar(1 + (aim.by ? .05 : .03 * sin(clock * 3))); steps.visible = !aim.by; m.stars.forEach((s, i) => { const v = stars[i]; v.visible = s.got < 1 || s.spin % 100 < 0; v.position.set(s.x - AT, s.y + sin(clock * 2 + i) * .15, -s.z); v.rotation.y = sin(clock * 1.4 + i * 2) * .5; }); stars.forEach((v, i) => { if (m.stars[i].got) v.visible = false; });
  };
}

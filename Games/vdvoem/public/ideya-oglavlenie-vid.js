// Картинка к «Оглавлению»: названия на листах, кружки «в начало» на страницах, деревянная линейка, которая выезжает под ноги и щёлкает, и клочки бумаги следом за летящим.
import * as T from './lib/three.js';
import { AT } from './chernovik-pravila.js';
import { KIND, heap, stand, stickers } from './chernovik-look.js';
import { burst } from './chernovik-iskry.js';
import { MID, ROW } from './ideya-oglavlenie.js';
const { min, max, exp, cos, abs, atan2 } = Math;
export function makeView(group, m) {
  stand(group); const S = stickers(), H = heap();
  for (const r of m.rows) { const x = r.x - AT; H.set(r.color, r.zone).box(x - 3.9, x - 3.5, 0, .1, r.z - ROW / 2 + .12, r.z + ROW / 2 - .12, KIND.crayon); S.put(`n-${r.key}`, { at: [x + .2, .02, r.z], w: 5.2, zone: r.zone, own: 1 }); }
  for (const s of m.sheets) { const x = s.X - AT - s.side * MID; S.put('n-oglavlenie', { at: [x, .02, s.Z + 5.3], w: 7.6, zone: s.zone, own: 1 }); S.put('h-oglavlenie', { at: [x, .02, s.Z + 3.2], w: 8.4, zone: s.zone, own: .4 }); }
  for (const h of m.homes) S.put('home', { at: [h.x - AT, .02, h.z], w: 2, zone: 0, tint: h.color, own: 1 });
  group.add(H.mesh(), S.mesh());
  // Линейка: лежит под строкой, на которой стоят. Крутится вокруг дальнего от деда конца
  const rulers = [0, 1].map(() => { const g = new T.Group(), q = heap().set('#dcb670', 0).box(-.3, 7.2, 0, .12, -.56, .56, KIND.wood, { off: '' }); q.set('#3a3d48', 0); for (let i = 0; i < 28; i++) q.box(i * .25, i * .25 + .03, .12, .126, .56 - (i % 4 ? .22 : .42), .56, KIND.dark); g.add(q.mesh()); group.add(g); return { g, t: 9, x: 0, z: 0, way: 1, in: 0 }; });
  const trail = [0, 0], draw = (dt, people) => {
    for (const e of m.news.splice(0)) { const x = e.x - AT; if (e.e === 'lineyka') { const q = rulers[e.i]; Object.assign(q, { t: 0, x, z: e.z }); burst(x, .2, e.z, { color: e.color, more: '#ffffff', n: 26, up: 9, wide: 6 }); } else burst(x, .1, e.z, { color: e.color, more: '#f3ecda', n: 18, up: 5, wide: 7, life: .8 }); }
    rulers.forEach((q, i) => {
      const o = people[i]?.hero, w = m.wait(i), r = w > 0 && o ? m.spot(o) : null; q.t += dt; if (r) { q.x = o.x - AT; q.z = r.name ? r.z : o.z; q.way = r.name ? -Math.sign(r.x - AT) || 1 : 1; } q.in += ((r ? 1 : q.t < .7 ? 1 : 0) - q.in) * min(1, dt * (r ? 16 : 7));
      q.g.visible = q.in > .03 || dt === 0; const flick = q.t < .9 ? exp(-q.t * 5.5) * cos(q.t * 46) * .55 : 0; q.g.position.set(q.x + q.way * (6.4 - q.in * .2 + (1 - q.in) * 3), .03 + abs(flick) * .2, -q.z); q.g.rotation.set(0, q.way > 0 ? Math.PI : 0, 0); q.g.children[0].rotation.z = max(-.02, flick + .02); q.g.scale.setScalar(max(.001, min(1, q.in * 1.4)));
      const f = m.flights[i]; if (f && o) { trail[i] += dt; while (trail[i] > .03) { trail[i] -= .03; burst(o.x - AT, o.y + .4, o.z, { color: f.r.color, more: '#f7f1e2', n: 1, up: 1, wide: 2, size: .22, life: 1.5 }); } }
    });
  };
  return draw;
}

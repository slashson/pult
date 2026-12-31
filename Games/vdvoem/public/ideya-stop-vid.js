// Картинка к «Стоп-времени»: капли чернил, секундомеры и волна, после которой мир застывает чертежом синей ручкой.
import * as T from './lib/three.js';
import { AT } from './chernovik-pravila.js';
import { KIND, U, heap, stand, stickers } from './chernovik-look.js';
import { burst } from './chernovik-iskry.js';
import { LOW, R, TOP } from './ideya-stop.js';
const { sin, max, min, PI, exp } = Math;
export function makeView(group, m) {
  stand(group); const t = m.T, X = t.X - AT, Z = t.Z, z = t.zone, tag = (pic, opt) => stickers().put(pic, { zone: z, own: 1, ...opt }).mesh();
  // Сверху стоят перья: из них капает. Капля в полёте вытянута, застыла: сплющилась в ступеньку
  const nib = heap(); for (const [u, w] of m.rows) { nib.set('#5d6270', z).post(X + u, TOP + .6, TOP + 3.4, Z + w, .1, 8, KIND.plain, { r1: .75, smooth: true }); nib.set(t.color, z).post(X + u, TOP + 3.4, TOP + 12, Z + w, .75, 12, KIND.plain, { smooth: true }); } group.add(nib.mesh());
  const drops = m.drops.map(d => { const q = heap().set('#27408f', z).ball(0, 0, 0, 1, KIND.plain, { n: 22, drop: .0 }).mesh(); group.add(q); return { d, q, flat: 0 }; }), clocks = m.clocks.map(c => { const g = new T.Group(), base = heap().set('#b9862f', z).post(0, 0, .22, 0, 1.55, 34, KIND.plain, { smooth: true }).set('#8d8f98', z).box(-.25, .25, .02, .3, 1.5, 2.0, KIND.plain).mesh(), face = tag('dial', { at: [0, .235, 0], w: 2.8 }), hand = heap().set('#c8433a', z).box(-.045, .045, .25, .3, -.3, 1.12, KIND.glow).post(0, .25, .33, 0, .13, 12, KIND.dark).mesh(); g.add(base, face, hand); group.add(g); g.position.set(c.x - AT, 0, -c.z); return { c, g, hand }; });
  return dt => {
    const { S } = m; for (const e of m.news.splice(0)) { const x = e.x - AT; if (e.e === 'gotovo') for (const s of [-3, 0, 3]) burst(X + s, .5, e.z, { color: t.color, up: 12, wide: 6, n: 24, life: 1.8 }); else if (e.e === 'stop') burst(x, .5, e.z, { color: '#ffffff', more: '#5a6fb8', up: 7, wide: 6, n: 18 }); }
    if (S.at) U.frost.value.set(S.at.x, S.at.y, -S.at.z, S.wave); if (S.wave <= 0) U.frost.value.w = 0;
    for (const r of drops) { const { d, q } = r; r.flat += ((S.stop ? 1 : 0) - r.flat) * min(1, dt * 13); const k = r.flat, edge = min(1, max(0, (d.y - LOW) / 1.5), max(0, (TOP + .6 - d.y) / 1.2)), wide = (.62 + (R * 1.12 - .62) * k) * edge, high = (1.15 + (.56 - 1.15) * k) * edge; q.visible = edge > .02; q.position.set(d.x - AT, d.y - .14 * k, -d.z); q.scale.set(max(.001, wide), max(.001, high), max(.001, wide)); }
    for (const { c, g, hand } of clocks) { hand.rotation.y = -S.hand; g.position.y = -.12 * c.dip; g.scale.y = 1 - .2 * c.dip; }
  };
}

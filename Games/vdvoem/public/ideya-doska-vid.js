// Картинка к «Подкидной доске»: доска на бочонке, силомер с лампочками, которые загораются вслед за летящим, флажки и звёзды.
import * as T from './lib/three.js';
import { AT } from './chernovik-pravila.js';
import { KIND, heap, stand, stickers } from './chernovik-look.js';
import { burst } from './chernovik-iskry.js';
import { ARM, AXLE, END, POST, SWAY, WIDE } from './ideya-doska.js';
const { sin, cos, min, max, PI, abs, asin, floor } = Math;
export function makeView(group, m) {
  stand(group); const t = m.T, X = t.X - AT, Z = t.Z, z = t.zone, H = heap(), S = stickers();
  // Бочонок под доской
  const B = heap().set('#b9743c', z).post(0, -WIDE - .1, WIDE + .1, 0, AXLE.y - .16, 24, KIND.wood, { axis: 'z', smooth: true }); B.set('#5a4030', z); for (const w of [-.8, 0, .8]) B.post(0, w - .09, w + .09, 0, AXLE.y - .11, 24, KIND.plain, { axis: 'z', smooth: true }); const barrel = B.mesh(); barrel.position.set(X, AXLE.y - .16, -(Z + AXLE.w)); group.add(barrel);
  // Доска крутится вокруг оси, на краях мишени
  const plank = new T.Group(), P = heap(), P2 = stickers(); for (let i = 0; i < 12; i++) P.set(i % 2 ? '#f6efdc' : t.color, z).box(-ARM + i * ARM / 6, -ARM + (i + 1) * ARM / 6, -.2, 0, -WIDE, WIDE, KIND.plain, { off: '' }); for (const s of [-1, 1]) P2.put('target', { at: [s * END, .014, 0], w: 1.9, tint: '#2f3a5c', zone: z, own: 1 }); plank.add(P.mesh(), P2.mesh()); plank.position.set(X, AXLE.y, -(Z + AXLE.w)); group.add(plank);
  // Силомер: полоса с делениями, цифры и лампочки по бокам
  const y1 = POST.top, zz = Z + POST.w; H.set('#efe3c6', z).box(X - 1.25, X + 1.25, 0, y1, zz - .3, zz + .3, KIND.card, { off: '' }); H.set('#3a3d48', z); for (let y = 1; y < y1; y++) H.box(X - 1.1, X - 1.1 + (y % 5 ? .5 : 1), y - .04, y + .04, zz - .34, zz - .3, KIND.dark, { off: '' }); for (const y of [5, 10, 15, 20]) [...String(y)].forEach((d, i, a) => S.put(`d${d}`, { at: [X + .42 + (i - (a.length - 1) / 2) * .5, y - .4, zz - .36], w: .62, up: true, tint: '#3a3d48', zone: z }));
  S.put('star', { at: [X, y1 + .1, zz - .02], w: 3.4, up: true, zone: z, own: 1 });
  // Флажки
  for (const s of [-1, 1]) { const line = []; for (let i = 0; i <= 12; i++) { const k = i / 12; line.push([X + s * (1.2 + k * 5.6), y1 - 1.4 - k * 13 - sin(k * PI) * 2.4, zz + .1]); } H.set('#6d6f7c', z).cord(line, .045, KIND.dark); line.slice(1, -1).forEach(([x, y, w], i) => H.set(['#cf5a4a', '#e0a23a', '#4f8bd6', '#6f9a56'][i % 4], z).box(x - .34, x + .34, y - .82, y - .02, w - .02, w + .02, KIND.plain, { off: '' })); H.set('#8a6a48', z).post(X + s * 6.8, 0, y1 - 14.2, zz + .1, .16, 8, KIND.wood); }
  group.add(H.mesh(), S.mesh());
  const many = 24, bulbs = new T.InstancedMesh(new T.SphereGeometry(.23, 12, 8), new T.MeshBasicMaterial(), many * 2), M = new T.Matrix4(), C = new T.Color(), lit = new Array(many).fill(0); for (let i = 0; i < many; i++) for (const s of [0, 1]) { bulbs.setMatrixAt(i * 2 + s, M.makeTranslation(X + (s ? 1.5 : -1.5), .9 + i * (y1 - 1.6) / (many - 1), -zz + .1)); bulbs.setColorAt(i * 2 + s, C.set('#b8ad97')); } bulbs.frustumCulled = false; group.add(bulbs);
  const stars = m.stars.map(() => { const g = new T.Group(); g.add(stickers().put('star', { at: [0, -.6, 0], w: 1.3, up: true, zone: z, own: 1 }).mesh()); group.add(g); return { g, k: 1 }; }), mark = new T.Group(); mark.add(heap().set('#d0463c', z).box(-1.35, 1.35, -.07, .07, -.05, .05, KIND.crayon, { off: '' }).mesh()); group.add(mark); let clock = 0, was = 0;
  return (dt, people) => {
    clock += dt; for (const e of m.news.splice(0)) { const x = e.x - AT; if (e.e === 'gotovo') for (const s of [-3, 0, 3]) burst(X + s, y1 - 4, zz - 1, { color: t.color, more: '#e8c35a', up: 9, wide: 8, n: 26, life: 2.4 }); else if (e.e === 'dosk') burst(x, e.y + .1, e.z, { color: '#d8c39a', more: '#ffffff', n: e.hard ? 20 : 8, up: e.hard ? 6 : 3, wide: 6, life: .7 }); else if (e.e === 'podkinul') burst(x, e.y + .2, e.z, { color: t.color, more: '#ffffff', n: 16 + e.n * 3, up: 12, wide: 3, life: .8 }); else if (e.e === 'zvezda') burst(x, e.y, e.z, { color: '#f2c23c', more: '#ffffff', n: 18, up: 5, wide: 5 }); }
    plank.rotation.z = -m.S.a * asin(SWAY / ARM); const high = m.S.high, on = m.done ? many : floor(max(0, high - .5) / (y1 - 1) * many);
    for (let i = 0; i < many; i++) { const to = m.done ? .35 + .65 * (sin(clock * 9 + i * .7) > 0 ? 1 : 0) : i < on ? 1 : 0; if (!m.done && i < on && lit[i] < .1 && i > was) { m.news.push({ e: 'lampa', x: t.X, z: zz, n: i }); } lit[i] += (to - lit[i]) * min(1, dt * (to ? 30 : 4)); const c = C.set('#b8ad97').lerp(new T.Color(i > many * .8 ? '#ff5d3a' : i > many * .5 ? '#ffb02e' : '#ffe07a'), lit[i]); bulbs.setColorAt(i * 2, c); bulbs.setColorAt(i * 2 + 1, c); } bulbs.instanceColor.needsUpdate = true; was = on;
    const top = m.S.best; mark.visible = top > 2 || dt === 0; mark.position.set(X, min(y1, max(.3, top)), -(zz - .4));
    stars.forEach((s, i) => { const q = m.stars[i]; s.k += ((q.got ? 0 : 1) - s.k) * min(1, dt * 12); s.g.visible = s.k > .02 || dt === 0; s.g.position.set(q.x - AT, q.y + sin(clock * 2 + i) * .12, -q.z); s.g.rotation.y = sin(clock * 1.3 + i) * .5; s.g.scale.setScalar(max(.001, s.k)); });
  };
}

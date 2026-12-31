// Картинка к «Кто большой»: стена с норкой, коробок со щелью, две кнопки и пузырьки воздуха, которые перетекают из одного деда в другого.
import * as T from './lib/three.js';
import { AT } from './chernovik-pravila.js';
import { KIND, heap, stand, stickers } from './chernovik-look.js';
import { burst } from './chernovik-iskry.js';
import { BIG, GAP, HOLE, WALL } from './ideya-rost.js';
import { real } from './inoe.js';
const { sin, cos, max, min, PI } = Math;
export function makeView(group, m) {
  stand(group); const t = m.T, X = t.X - AT, Z = t.Z, z = t.zone, tag = (pic, opt) => stickers().put(pic, { zone: z, own: 1, ...opt }).mesh(), H = heap(), { w, d, h } = WALL, { BOX } = m;
  // Стена сложена из книжных корешков: по ним видно, какая она высокая
  { const tones = ['#c98f5e', '#7f9cc4', '#d9b36a', '#b56a5a', '#8fa878', '#a58bb5']; let u = -6, i = 0; while (u < 5.9) { const wide = min(6 - u, 1 + i * 7 % 5 * .22), tall = h - .25 + (i * 5 % 4) * .28; if (u + wide > -1.2 && u < 1.2) { H.set('#efe3c4', z); if (u < -HOLE.half - .3) H.box(X + u, X - HOLE.half - .3, 0, h, Z + w - .12, Z + w, KIND.paper); u = 1.2; i++; continue; } H.set(tones[i % 6], z).box(X + u + .03, X + u + wide - .03, 0, tall, Z + w - .16, Z + w + d + .16, KIND.card); H.set('#f3ecda', z).box(X + u + .16, X + u + wide - .16, tall * .68, tall * .8, Z + w - .2, Z + w - .15, KIND.plain); u += wide; i++; } }
  // Ободок норки
  H.set('#8a5a34', z).cord(Array.from({ length: 13 }, (_, i) => { const a = PI * i / 12; return [X + cos(a) * (HOLE.half + .1), .3 + sin(a) * (HOLE.h - .18), Z + w - .1]; }), .075, KIND.plain).cord([[X + HOLE.half + .1, 0, Z + w - .1], [X + HOLE.half + .1, .32, Z + w - .1]], .075, KIND.plain).cord([[X - HOLE.half - .1, 0, Z + w - .1], [X - HOLE.half - .1, .32, Z + w - .1]], .075, KIND.plain); group.add(H.mesh());
  group.add(tag('mouse', { at: [X + 1.75, .1, Z + w - .24], w: 1.5, up: true, tint: '#3b3f4c' }));
  const plates = m.plates.map(p => { const g = new T.Group(), base = heap().set('#8d8f98', z).post(0, 0, .06, 0, p.r, 34, KIND.card), top = heap().set(p.big ? '#cf5a4a' : '#7fa06a', z).post(0, .06, .24, 0, p.r * .84, 34, KIND.plain); const cap = top.mesh(); g.add(base.mesh(), cap); if (p.big) { const l = tag('ton', { at: [0, .26, 0], w: p.r * 1.25, tint: '#ffffff' }); cap.add(l); } group.add(g); g.position.set(p.x - AT, 0, -p.z); if (!p.big) g.scale.setScalar(.42); return { p, cap }; });
  // Воздух: пузырьки бегут от сдувшегося к раздувшемуся
  const N = 16, bubble = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshLambertMaterial({ color: '#9fc3e8' }), N), M = new T.Matrix4(), P = new T.Vector3(), S = new T.Vector3(), Q = new T.Quaternion(), NIL = new T.Matrix4().makeScale(0, 0, 0); bubble.frustumCulled = false; for (let i = 0; i < N; i++) bubble.setMatrixAt(i, NIL); group.add(bubble); let clock = 0;
  return (dt, people) => {
    clock += dt; for (const e of m.news.splice(0)) { const x = e.x - AT; if (e.e === 'gotovo') for (const s of [-3, 0, 3]) burst(X + s, .5, e.z, { color: t.color, up: 12, wide: 6, n: 24, life: 1.8 }); else if (e.e === 'sdul') burst(x, e.y + .4, e.z, { color: '#9fc3e8', n: 12, up: 5, wide: 5 }); else if (e.e === 'knopka') burst(x, .4, e.z, { color: '#cf5a4a', n: 10 }); }
    const { A } = m, on = A.give !== null && people.length > 1; for (let i = 0; i < N; i++) { if (!on || A.k < .05) { bubble.setMatrixAt(i, NIL); continue; } const a = real(people[A.give].hero), b = real(people[1 - A.give].hero), k = (i / N + clock * .8) % 1, far = max(.4, 1 - Math.abs(k - .5) * 1.2), up = sin(k * PI) * (1.1 + .2 * Math.hypot(a.x - b.x, a.z - b.z) * .4), size = (.05 + .1 * k) * far * A.k; bubble.setMatrixAt(i, M.compose(P.set(a.x - AT + (b.x - a.x) * k + sin(i * 4.1 + clock * 3) * .12, a.y + .4 + (b.y + BIG * .7 - a.y - .4) * k + up, -(a.z + (b.z - a.z) * k) + cos(i * 2.7 + clock * 3) * .12), Q, S.setScalar(size))); } bubble.instanceMatrix.needsUpdate = true;
    for (const q of plates) q.cap.position.y = -.14 * q.p.dip;
  };
}

// Стрелка прицела: плоская, цвета игрока, со светлой обводкой. Чем дольше замах, тем длиннее, толще и горячее.
import * as T from './lib/three.js';
import { clamp, mesh, paint } from './kit.js';

export function arrows(table, calm) {
  const pool = [], hot = new T.Color(0xffd21f), blaze = new T.Color(0xff7a10), tone = new T.Color(), c = new T.Color(), curl = paint(128, 128, x => { x.lineCap = 'round'; for (const [w, color] of [[24, '#3b1a66'], [13, '#e7a6ff']]) { x.strokeStyle = color; x.lineWidth = w; x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 11, r = 6 + i * .72; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.stroke(); } });
  const FACES = [0, 1, 2, 0, 2, 3, 4, 5, 6], curlGeo = new T.PlaneGeometry(1.7, 1.7);
  function make() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(14 * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(14 * 3), 3)); g.setIndex([...FACES, ...FACES.map(i => i + 7)]);
    const m = mesh(table, g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })), s = mesh(m, curlGeo, new T.MeshBasicMaterial({ map: curl, transparent: true, depthWrite: false, side: T.DoubleSide }), 0, .12, 0); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; s.rotation.x = -Math.PI / 2; s.renderOrder = 6; return { m, s, p: g.attributes.position, c: g.attributes.color };
  }
  for (let i = 0; i < 9; i++) pool.push(make()); let used = 0; const edge = new T.Color();
  function one(x, y, z, a, from, power, color, line, time, swirl, grow = 1) {
    const k = pool[used] ?? (pool[used] = make()); used++; const full = clamp((power - .82) / .18), shaky = calm ? 0 : full, long = (1.5 + 4.3 * power) * grow, w = .26 + .42 * power, hw = w + .42 + .34 * power, head = 1.05 + .75 * power, b = .15 + .05 * power, tail = from, neck = tail + Math.max(.3, long - head), tip = neck + head;
    k.m.visible = true; k.m.position.set(x, y, z); k.m.rotation.y = -(a + shaky * Math.sin(time * 71) * .035); k.s.visible = swirl; if (swirl) { k.s.position.set(tip + 1.1, .06, 0); k.s.rotation.z = calm ? 0 : time * 5; }
    const put = (o, h, t, n, e, W, H) => { [[t, -W], [n, -W], [n, W], [t, W], [n, -H], [e, 0], [n, H]].forEach(([px, pz], i) => k.p.setXYZ(o + i, px, h, pz)); }; put(0, 0, tail - b, neck - b, tip + b * 2.1, w + b, hw + b * 1.7); put(7, .03, tail, neck, tip, w, hw);
    edge.set(line); for (let i = 0; i < 7; i++) { const front = i === 0 || i === 3 ? 0 : 1; c.set(color); if (front) c.lerp(tone.copy(hot).lerp(blaze, full * (.5 + .5 * Math.sin(time * 17))), clamp(power * 1.5 - .5)); k.c.setXYZ(i, edge.r, edge.g, edge.b); k.c.setXYZ(i + 7, c.r, c.g, c.b); } k.p.needsUpdate = k.c.needsUpdate = true;
  }
  return { start() { used = 0; }, one, end() { for (let i = used; i < pool.length; i++) pool[i].m.visible = false; } };
}

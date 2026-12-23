// Бар вокруг стола: пол с ковром, табуреты, стойка с бутылками и кот. Всё неподвижное склеено в три сетки.
import * as T from './lib/three.js';
import { FLOOR } from './numbers.js';
import { TAU, halo, mesh, paint, parts, rand, std } from './kit.js';

export function bar(root) {
  const scene = new T.Group(); root.add(scene);
  const W = 130, H = 90, K = 16; // пол целиком на одной картинке: плитка, ковёр и пятна света
  const ground = paint(W * K, H * K, (x, w, h) => {
    x.fillStyle = '#1d1422'; x.fillRect(0, 0, w, h); const t = 5 * K; for (let i = 0; i * t < w; i++) for (let j = 0; j * t < h; j++) { const k = rand(-4, 4); x.fillStyle = (i + j) % 2 ? `rgb(${70 + k} ${50 + k} ${76 + k})` : `rgb(${50 + k} ${36 + k} ${60 + k})`; x.fillRect(i * t, j * t, t - 2, t - 2); }
    x.translate(w / 2, h / 2); const ring = (r, color, width) => { x.beginPath(); x.arc(0, 0, r * K, 0, TAU); if (width) { x.lineWidth = width * K; x.strokeStyle = color; x.stroke(); } else { x.fillStyle = color; x.fill(); } };
    ring(21.4, 'rgb(0 0 0 / .35)'); ring(21, '#23304f'); ring(20, '#c08a4a', .35); ring(18.6, '#31466e', 1.6); ring(17.2, '#c08a4a', .2); ring(10, '#1b2540');
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; x.save(); x.rotate(a); x.translate(18.6 * K, 0); x.rotate(Math.PI / 4); x.fillStyle = i % 2 ? '#d9a860' : '#a5475a'; x.fillRect(-.5 * K, -.5 * K, K, K); x.restore(); }
    for (const [px, pz, r, c] of [[-31, -12, 17, '255 150 70'], [31, -12, 17, '255 150 70'], [-32, 11, 17, '255 130 60'], [32, 11, 17, '255 130 60'], [0, -19, 26, '255 150 80']]) { const g = x.createRadialGradient(px * K, pz * K, 0, px * K, pz * K, r * K); g.addColorStop(0, `rgb(${c} / .34)`); g.addColorStop(1, `rgb(${c} / 0)`); x.fillStyle = g; x.fillRect(-w / 2, -h / 2, w, h); }
  });
  const floor = mesh(scene, new T.PlaneGeometry(W, H), new T.MeshStandardMaterial({ map: ground, roughness: .55 }), 0, FLOOR, 0); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;

  const wood = parts(), brass = parts(), glow = parts(), cyl = (a, b, h, n = 20) => new T.CylinderGeometry(a, b, h, n), box = (w, h, d) => new T.BoxGeometry(w, h, d), GOLD = 0xd79a45, WOOD = 0x6e3c24;
  wood.add(cyl(1, 1.4, 10), WOOD, [0, -6, 0]).add(cyl(4.4, 5, .8, 40), WOOD, [0, FLOOR + .4, 0]);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .22, x = Math.cos(a) * 16.4, z = Math.sin(a) * 16.4; wood.add(cyl(2.1, 2.2, .8, 28), 0x1f7f86, [x, FLOOR + 5, z]); brass.add(new T.TorusGeometry(2.15, .14, 8, 32), GOLD, [x, FLOOR + 4.7, z], [Math.PI / 2, 0, 0]).add(cyl(.3, .3, 5, 12), GOLD, [x, FLOOR + 2.4, z]).add(cyl(1.4, 1.6, .25, 24), GOLD, [x, FLOOR + .15, z]); }
  for (const [x, z] of [[-31, -12], [31, -12], [-32, 11], [32, 11]]) { wood.add(cyl(5, 5, .7, 40), 0x7d452a, [x, FLOOR + 6, z]).add(cyl(.6, .9, 6, 16), WOOD, [x, FLOOR + 3, z]); glow.add(cyl(.35, .35, 1, 12), 0xffd9a0, [x, FLOOR + 6.9, z]); }

  /* стойка: у зрителя она в самом верху кадра */
  const Z = -21.5, TOP = FLOOR + 6.4; wood.add(box(100, 6, 4.4), 0x3c2838, [0, FLOOR + 3, Z]).add(box(102, .6, 6), 0x7a4a34, [0, TOP, Z + .2]).add(box(110, 18, 1), 0x2c1e34, [0, FLOOR + 9, Z - 7]);
  for (let i = -12; i <= 12; i++) wood.add(box(3.1, 4, .3), 0x4c3244, [i * 4, FLOOR + 3.4, Z + 2.3]);
  brass.add(cyl(.18, .18, 100, 10), GOLD, [0, FLOOR + 1.4, Z + 3.6], [0, 0, Math.PI / 2]); glow.add(box(100, .16, .16), 0xff8a3a, [0, TOP - .5, Z + 2.9]);
  const flask = new T.LatheGeometry([[0, 0], [.55, 0], [.6, .1], [.6, 1.7], [.24, 2.3], [.22, 3.1], [.3, 3.12], [.3, 3.3], [0, 3.3]].map(p => new T.Vector2(...p)), 14), cup = new T.LatheGeometry([[0, 0], [.6, 0], [.7, 1.6], [.62, 1.6], [.5, .2], [0, .2]].map(p => new T.Vector2(...p)), 16);
  const colors = [0x2f9e8f, 0xd9822b, 0xa8426f, 0x6d9b3a, 0xb8433b, 0x4a6fb5]; for (let i = 0; i < 34; i++) { const x = -42 + i * 2.55 + rand(-.4, .4); if (Math.abs(x + 19) < 5.4 || Math.abs(x) < 4) continue; if (i % 4 === 3) wood.add(cup, 0xc9b9a0, [x, TOP + .3, Z + rand(-.6, .8)]); else { const s = rand(.8, 1.05), z = Z + rand(-1.2, .3), c = colors[i % 6]; wood.add(flask, c, [x, TOP + .3, z], [0, 0, 0], s); wood.add(cyl(.615, .615, .8, 14), 0xe9d6ae, [x, TOP + .3 + .9 * s, z], [0, 0, 0], s); } }
  brass.add(cyl(.5, .6, 2.4), GOLD, [0, TOP + 1.5, Z]).add(box(5.6, .8, .9), GOLD, [0, TOP + 2.8, Z]); for (const [i, c] of [[-1, 0xff5a4a], [0, 0xf4e9d0], [1, 0x35b6c4]]) { brass.add(cyl(.16, .16, .9, 10), GOLD, [i * 2, TOP + 2.2, Z + .6]); wood.add(cyl(.28, .2, 1.3, 12), c, [i * 2, TOP + 3.7, Z + .2]); }

  const still = (p, mat) => { const m = mesh(scene, p.build(), mat); m.receiveShadow = true; return m; };
  still(wood, new T.MeshStandardMaterial({ vertexColors: true, roughness: .45 })).castShadow = true; still(brass, new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .8 })); still(glow, new T.MeshBasicMaterial({ vertexColors: true }));
  for (const [x, z] of [[-31, -12], [31, -12], [-32, 11], [32, 11]]) { const s = new T.Sprite(new T.SpriteMaterial({ map: halo(), color: 0xff9a4a, transparent: true, opacity: .7, depthWrite: false, blending: T.AdditiveBlending })); s.scale.setScalar(9); s.position.set(x, FLOOR + 7.6, z); scene.add(s); }

  /* кот: лежит на стойке, а когда на столе лапа, его там уже нет */
  const ball = new T.SphereGeometry(1, 20, 14), cone = new T.ConeGeometry(.5, .9, 4), FUR = 0xf08c36, DARK = 0xb0581e, CREAM = 0xfff1df, ink = 0x2a1512, body = parts();
  body.add(ball, FUR, [0, 1.25, 0], [0, 0, 0], [3, 1.35, 1.4]).add(ball, FUR, [2.4, 2, .7], [0, 0, 0], [1.35, 1.15, 1.1]).add(ball, CREAM, [2.4, 1.65, 1.5], [0, 0, 0], [.62, .42, .42]).add(ball, 0xff9aa2, [2.4, 1.9, 1.88], [0, 0, 0], [.15, .11, .1]);
  for (const s of [-1, 1]) body.add(cone, FUR, [2.4 + s * .8, 3.15, .6], [0, Math.PI / 4, -s * .2]).add(new T.TorusGeometry(.24, .06, 6, 12, Math.PI), ink, [2.4 + s * .52, 2.12, 1.72], [-.2, 0, 0]).add(ball, CREAM, [2.4 + s * .65, .5, 1.7], [0, 0, 0], [.5, .34, .7]);
  for (const x of [-1.9, -1, -.1, .8]) body.add(new T.TorusGeometry(1.32, .16, 8, 20, Math.PI), DARK, [x, 1.25, 0], [0, Math.PI / 2, 0], [1.03, 1.05 - Math.abs(x) * .06, 1]);
  const cat = new T.Group(), fur = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }); cat.position.set(-19, TOP + .3, Z + .8); mesh(cat, body.build(), fur); scene.add(cat);
  const tail = new T.Group(); tail.position.set(-2.6, .9, .6); cat.add(tail); mesh(tail, parts().add(ball, FUR, [0, 0, 0], [0, 0, 0], .36).add(new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0, 0], [-1, 0, 1.3], [-1.2, -.5, 2.5], [-1.1, -1.8, 2.9], [-.5, -3, 2.8]].map(p => new T.Vector3(...p))), 16, .34, 8), FUR).add(ball, CREAM, [-.5, -3, 2.8], [0, 0, 0], .42).build(), fur);

  const map = paint(1024, 1024, (x, w, h) => { const n = 8; for (let i = 0; i < n; i++) { const k = rand(-12, 12); x.fillStyle = `rgb(${172 + k} ${118 + k * .8} ${76 + k * .5})`; x.fillRect(0, i * h / n, w, h / n); for (let j = 0; j < 46; j++) { x.strokeStyle = `rgb(84 40 16 / ${rand(.04, .18)})`; x.lineWidth = rand(1, 3); const y = i * h / n + rand(4, h / n - 4), b = rand(-6, 6); x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + b, w * .7, y - b, w, y); x.stroke(); } x.fillStyle = 'rgb(52 24 12 / .8)'; x.fillRect(0, i * h / n, w, 4); } });
  return {
    group: scene, map, rough: .45, deep: .9, floor: FLOOR, kind: 'floor', drops: [], rim: std(GOLD, .28, { metalness: .8 }), line: 0xfffaf0, tilt: .019, paw: 'cat',
    light: { back: 0x1c1220, fog: [62, 110], sky: 0xfff0e0, ground: 0x584070, hemi: .85, lamp: 0xfff1dd, power: 2500, from: [-6, 28, 9], accent: [0xffc48c, 130, 0, 4, Z + 7] },
    draw(time, { cat: away }) { cat.visible = !away; tail.rotation.z = Math.sin(time * 1.6) * .16; },
  };
}

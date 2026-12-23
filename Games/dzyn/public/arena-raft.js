// Плот: море на закате, острова, бочки и акулы, которые ходят кругами
import * as T from './lib/three.js';
import { TAU, halo, mesh, paint, parts, rand, std } from './kit.js';
import { water } from './water.js';

export function raft(scene) {
  const group = new T.Group(); scene.add(group); const FLOOR = -1.9, sea = water(group, FLOOR, { deep: '#14587c', light: '#3f9fae', sun: '#ff7a3c', foam: '#fff1dc', high: .55 });
  const still = parts(), ball = new T.IcosahedronGeometry(1, 1), cyl = (a, b, h, n = 10) => new T.CylinderGeometry(a, b, h, n), SAND = '#f0c98a', ROCK = '#7d5a62';
  still.add(ball, SAND, [-25, FLOOR - .6, -17], [0, 0, 0], [9, 2.2, 5]).add(ball, '#5fae5c', [-27, FLOOR + 1, -18], [0, 0, 0], [5, 1.6, 3]).add(ball, ROCK, [27, FLOOR - .2, -19], [0, .4, 0], [6, 3, 4]).add(ball, ROCK, [32, FLOOR - .4, -15], [0, 1, 0], [4, 2.2, 3]).add(ball, ROCK, [-31, FLOOR - .6, 12], [0, 1, 0], [4, 2, 3]).add(ball, ROCK, [33, FLOOR - .6, 13], [0, 2, 0], [4, 2.2, 3]);
  for (const [x, z, lean] of [[-22, -17.5, .22], [-28.5, -16.5, -.2]]) { for (let i = 0; i < 5; i++) still.add(cyl(.32, .4, 1.5), i % 2 ? '#8a5a3c' : '#a06c48', [x - lean * i * i * .25, FLOOR + 1.6 + i * 1.3, z], [0, 0, lean * i * .35]); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, c = Math.cos(a), s = Math.sin(a); still.add(ball, i % 2 ? '#3f9b57' : '#57b562', [x - lean * 6 + c * 1.7, FLOOR + 8 - .3, z + s * 1.7], [0, -a, -.35], [2, .16, .55]); } }
  still.add(cyl(1.3, 1.7, 6, 16), '#f7ead2', [27, FLOOR + 5, -19]).add(cyl(1.42, 1.55, 1.6, 16), '#e0583f', [27, FLOOR + 5, -19]).add(cyl(1.7, 1.7, .4, 16), '#4b3a52', [27, FLOOR + 8.1, -19]).add(cyl(.9, .9, 1.2, 12), '#ffe08a', [27, FLOOR + 8.8, -19]).add(new T.ConeGeometry(1.5, 1.2, 16), '#e0583f', [27, FLOOR + 10, -19]);
  mesh(group, still.build(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true }));
  const sun = new T.Sprite(new T.SpriteMaterial({ map: halo(), color: 0xffd070, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); sun.position.set(27, FLOOR + 8.8, -18.5); sun.scale.setScalar(9); group.add(sun);
  const drift = new T.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), barrel = parts().add(new T.CylinderGeometry(.95, .95, 2.4, 14), '#a9693c', [0, 0, 0], [0, 0, Math.PI / 2]).add(new T.CylinderGeometry(1.02, 1.02, .22, 14), '#4a4552', [-.7, 0, 0], [0, 0, Math.PI / 2]).add(new T.CylinderGeometry(1.02, 1.02, .22, 14), '#4a4552', [.7, 0, 0], [0, 0, Math.PI / 2]).build(), barrels = [[-19, 9, .4], [20, -10, 1.6], [17, 13, 2.4]].map(([x, z, a]) => { const m = mesh(group, barrel, drift, x, FLOOR + .2, z); m.rotation.y = a; return m; });
  const finShape = new T.Shape([[-1.1, 0], [1.1, 0], [-.7, 1.7]].map(p => new T.Vector2(...p))), fin = new T.ExtrudeGeometry(finShape, { depth: .2, bevelEnabled: true, bevelSize: .08, bevelThickness: .08, bevelSegments: 1 }), skin = std(0x4d6076, .5), fins = [0, 1, 2].map(i => ({ m: mesh(group, fin, skin), r: 15.4 + i * 1.3, a: i * 2.2, v: .22 + i * .05 }));

  const map = paint(1024, 1024, (x, w) => { // девять брёвен и верёвки
    const n = 11, h = w / n; for (let i = 0; i < n; i++) { const k = rand(-12, 12), g = x.createLinearGradient(0, i * h, 0, (i + 1) * h), c = d => `rgb(${196 + k + d} ${152 + k + d} ${104 + k * .7 + d})`; g.addColorStop(0, c(-74)); g.addColorStop(.22, c(-6)); g.addColorStop(.5, c(14)); g.addColorStop(.8, c(-14)); g.addColorStop(1, c(-86)); x.fillStyle = g; x.fillRect(0, i * h, w, h + 1); for (let j = 0; j < 13; j++) { x.strokeStyle = `rgb(92 58 34 / ${rand(.1, .3)})`; x.lineWidth = rand(1, 3); const y = i * h + rand(12, h - 12); x.beginPath(); x.moveTo(rand(0, w * .5), y); x.lineTo(rand(w * .5, w), y + rand(-4, 4)); x.stroke(); } }
    for (const at of [.2, .8]) for (let i = 0; i < n; i++) for (let j = -1; j < 2; j++) { x.strokeStyle = j ? '#d8c08c' : '#f0dcae'; x.lineWidth = 8; x.beginPath(); x.moveTo(at * w + j * 10, i * h + 4); x.lineTo(at * w + j * 10 + 5, (i + 1) * h - 4); x.stroke(); }
  });
  return {
    group, map, rough: .75, shine: .4, deep: 1.5, floor: FLOOR, kind: 'water', drops: ['#ffffff', '#bff0ea', '#58b8b4'], rim: std(0xe2c98f, .9), line: 0xfffaf0, tilt: .016, paw: 'tentacle',
    light: { back: 0x2b7f8a, fog: [70, 135], sky: 0xffc79a, ground: 0x2a6a80, hemi: 1.05, lamp: 0xffd9a8, power: 2300, from: [9, 27, 6], accent: [0xff8a4a, 260, 16, 8, -16] },
    draw(t) { sea(t); barrels.forEach((m, i) => { m.position.y = FLOOR + .25 + Math.sin(t * 1.1 + i * 2) * .3; m.rotation.x = Math.sin(t * .8 + i) * .3; }); for (const f of fins) { const a = f.a + t * f.v; f.m.position.set(Math.cos(a) * f.r * 1.12, FLOOR - .25 + Math.sin(t + f.a) * .25, Math.sin(a) * f.r); f.m.rotation.y = -a - Math.PI / 2; } },
  };
}

// Кто бьёт по столу: кот, щупальце, белый медведь, голубь. Удар вдоль +x, кончик у нуля, ширина как у полосы в правилах.
import * as T from './lib/three.js';
import { mesh, parts, std } from './kit.js';

const ball = new T.SphereGeometry(1, 20, 14), LONG = 34, arm = r => new T.CapsuleGeometry(r, LONG, 8, 24), lie = [0, 0, Math.PI / 2];
function pawOf(fur, dark, toe, pad, claw, stripes) {
  const p = parts().add(arm(1.4), fur, [-LONG / 2 - 1.2, 0, 0], lie).add(ball, toe, [-.4, 0, 0], [0, 0, 0], [1.75, 1.4, 1.75]); if (stripes) for (let i = 0; i < 7; i++) p.add(new T.TorusGeometry(1.35, .15, 8, 28), dark, [-3.8 - i * 2.2, 0, 0], [0, Math.PI / 2, 0]);
  for (const z of [-1, 0, 1]) p.add(ball, toe, [.8, -.2, z * 1.12], [0, 0, 0], [.9, .75, .64]).add(ball, pad, [1.1, .4, z * 1.08], [0, -z * .2, 0], [.36, .28, .3]).add(new T.ConeGeometry(.18, .8, 8), claw, [1.8, -.25, z * 1.12], [0, 0, -Math.PI / 2 - .25]); return p.add(ball, pad, [-.3, 1.12, 0], [0, 0, 0], [.7, .36, .8]);
}
const make = {
  cat: () => pawOf('#f08c36', '#b0581e', '#fff1df', '#ff9aa2', '#fffdf4', true),
  bear: () => pawOf('#eef4fc', '#ccd9ec', '#ffffff', '#39415c', '#2a2f45', false),
  tentacle: () => { // толстое у края, сужается к концу, сверху присоски
    const p = parts(); for (let i = 0; i < 30; i++) { const u = i / 29, x = 1.1 - i * 1.15, r = .75 + Math.min(1, i / 5) * .95, z = Math.sin(i * .55) * .16 * Math.min(1, i / 4); p.add(ball, i % 2 ? '#8d4fc0' : '#9c5ccd', [x, 0, z], [0, 0, 0], [1.05, r * .9, r]); if (i < 22) for (const s of [-1, 1]) p.add(new T.TorusGeometry(.3 * r / 1.5, .12, 8, 14), '#ffc6e4', [x, r * .78, z + s * r * .42], [Math.PI / 2 - s * .35, 0, 0]); } return p;
  },
  pigeon: () => { // клюёт: шея, голова, клюв
    const p = parts().add(arm(1.35), '#7f8fb8', [-LONG / 2 - 1.4, 0, 0], lie).add(ball, '#94a4cc', [-1, .1, 0], [0, 0, 0], [1.75, 1.6, 1.7]).add(new T.ConeGeometry(.62, 1.9, 12), '#ffb23c', [1.1, -.1, 0], [0, 0, -Math.PI / 2 - .12]).add(ball, '#fff', [.42, .25, 0], [0, 0, 0], [.4, .3, .5]);
    for (let i = 0; i < 3; i++) p.add(new T.TorusGeometry(1.35, .24, 8, 28), ['#3fae92', '#9a5fc0', '#3fae92'][i], [-3 - i * .55, 0, 0], [0, Math.PI / 2, 0]); for (const s of [-1, 1]) p.add(ball, '#ff8a2a', [-.6, .85, s * 1.12], [0, 0, 0], .5).add(ball, '#14101c', [-.45, 1.05, s * 1.32], [0, 0, 0], .28).add(ball, '#fff', [-.32, 1.22, s * 1.42], [0, 0, 0], .09); return p;
  },
};
export const paws = table => { const all = {}; for (const [id, f] of Object.entries(make)) { const g = all[id] = new T.Group(); mesh(g, f().build(), std(0xffffff, id === 'tentacle' ? .35 : .85, { vertexColors: true })).castShadow = true; g.visible = false; table.add(g); } return all; };

// Клочки бумаги и капли чернил, которые разлетаются: одна пачка на всю карту. burst зовут картинки идей.
import * as T from './lib/three.js';
import { AT } from './chernovik-pravila.js';
const MANY = 220, live = [], M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), NIL = new T.Matrix4().makeScale(0, 0, 0); let next = 0;
// at: точка карты (x от середины, z вглубь). flat: клочки, иначе круглые капли. up: сила вверх, wide: в стороны
export function burst(x, y, z, { n = 16, color = '#cf5a4a', more = '#f3ecda', up = 7, wide = 5, size = .16, life = 1.1, spin = 9 } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * wide; live[next = (next + 1) % MANY] = { x, y, z, vx: Math.cos(a) * r, vy: up * (.45 + Math.random() * .75), vz: Math.sin(a) * r, t: 0, life: life * (.7 + Math.random() * .6), size: size * (.6 + Math.random() * .8), a: Math.random() * 6, b: Math.random() * 6, sa: (Math.random() - .5) * spin, sb: (Math.random() - .5) * spin, color: Math.random() < .6 ? color : more }; } }
let paper = null; export const shine = k => { if (paper) paper.emissiveIntensity = k; }; // вечером и ночью клочки светятся своим цветом, иначе они чёрные. Зовут картинки идей в half
export function makeSparks() {
  paper = new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0 }); paper.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor;'); };
  const mesh = new T.InstancedMesh(new T.BoxGeometry(1, .08, .7), paper, MANY), c = new T.Color(); mesh.frustumCulled = false; mesh.castShadow = true; for (let i = 0; i < MANY; i++) { mesh.setMatrixAt(i, NIL); mesh.setColorAt(i, c.set('#ffffff')); }
  return { mesh, step(dt) { let any = false; for (let i = 0; i < MANY; i++) { const q = live[i]; if (!q) continue; any = true; q.t += dt; if (q.t > q.life) { live[i] = null; mesh.setMatrixAt(i, NIL); continue; } const drag = Math.exp(-dt * 1.7); q.vx *= drag; q.vz *= drag; q.vy = Math.max(-5, q.vy - 15 * dt); q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.sa * dt; q.b += q.sb * dt; const k = q.size * Math.min(1, (q.life - q.t) * 5); mesh.setMatrixAt(i, M.compose(P.set(q.x, q.y, -q.z), Q.setFromEuler(E.set(q.a, q.b, 0)), S.set(k, k, k))); mesh.setColorAt(i, c.set(q.color)); } if (any) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } } };
}
export const local = x => x - AT;

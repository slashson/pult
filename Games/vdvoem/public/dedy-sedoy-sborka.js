// Седой дед целиком: шея, руки, носки и порядок сборки. Голова: dedy-sedoy.js, одежда: dedy-sedoy-odezhda.js, кисти: dedy-kisti.js.
// clay и wet это глина из dedy.js: матовая и блестящая. hang(точка) говорит, за какой костью идёт всё, что лепим дальше.
import * as T from './lib/three.js';
import { KIND } from './dedy-skin.js';
import { makeHand } from './dedy-kisti.js';
import { golova, volosy, brovi } from './dedy-sedoy.js';
import { gotov, rubashka, rukav, vorotnik, karman, shtany, remen, tapki, platok } from './dedy-sedoy-odezhda.js';
import { soak } from './dedy-ten.js';

const V = (x, y, z) => new T.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hill = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2), dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647, blend = (a, b, t) => new T.Color(a).lerp(new T.Color(b), clamp(t));
const both = fn => { fn(1); fn(-1); }, HY = 8.8; // HY: высота середины головы

// Цвета
const L = { skin: '#eab491', deep: '#9c5236', blush: '#d9694c', eye: '#66756a', hair: ['#6f7276', '#9a9da0', '#c4c6c7', '#e9e8e4'], browC: ['#6b6863', '#a5a19a', '#d0ccc4'], shirt: '#7593c6', shirtDark: '#47639b', trousers: '#474c5a' };

// Труба вокруг оси y из точек fn(u, v) с бугорками bumps, без шва
function tube(nu, nv, fn, bumps) {
  const p = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(i / nu, j / nv); p.push(q.x, q.y, q.z); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); smooth(g, nu, nv);
  const at = g.attributes.position, n = g.attributes.normal, v = V(0, 0, 0); for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); const k = bumps(v); at.setXYZ(i, v.x + n.getX(i) * k, v.y + n.getY(i) * k, v.z + n.getZ(i) * k); } return smooth(g, nu, nv);
}
function smooth(g, nu, nv) { // нормали заново, шов сшит
  g.computeVertexNormals(); const n = g.attributes.normal, p = g.attributes.position, near = (a, b) => Math.abs(p.getX(a) - p.getX(b)) + Math.abs(p.getY(a) - p.getY(b)) + Math.abs(p.getZ(a) - p.getZ(b)) < 1e-4;
  for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; if (!near(a, b)) continue; const m = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); } return g;
}

export function lepiSedogo({ clay, wet, joints, palms, hang, only, fine, rig }) {
  const rnd = dice(203993185), q = n => Math.max(3, Math.round(n * fine));
  /* ---------- что за какой костью идёт ---------- */
  const byBody = p => { const a = soft(2.8, 3.8, p.y), b = soft(3.7, 5, p.y); return ['hips', 1 - a, 'spine', a * (1 - b), 'chest', a * b]; };
  const byNeck = p => { const a = soft(5.9, 6.6, p.y), b = soft(6.4, 7.1, p.y); return ['chest', 1 - a, 'neck', a * (1 - b), 'head', a * b]; };
  const byFoot = s => p => { const i = s > 0 ? 1 : 0, t = soft(.6, 1.1, p.z); return ['foot' + i, 1 - t, 'toe' + i, t]; }, bySock = s => p => { const i = s > 0 ? 1 : 0, k = soft(.4, .9, p.y); return ['foot' + i, 1 - k, 'shin' + i, k]; };
  const byArm = (s, a, e, w) => { const i = s > 0 ? 1 : 0, u = e.clone().sub(a).normalize(), f = w.clone().sub(e).normalize(), m = u.clone().add(f).normalize(), q = V(0, 0, 0); joints['arm' + i] = ['chest', a]; joints['fore' + i] = ['arm' + i, e]; joints['hand' + i] = ['fore' + i, w]; return p => { const k = soft(-.42, .42, q.copy(p).sub(e).dot(m)), h = soft(-.2, .1, q.copy(p).sub(w).dot(f)); return ['arm' + i, 1 - k, 'fore' + i, k * (1 - h), 'hand' + i, k * h]; }; };

  /* ---------- голова ---------- */
  both(s => { const i = s > 0 ? 1 : 0; joints['brow' + i] = ['head', V(s * .9, 9.9, 2.289)]; joints['eye' + i] = joints['lid' + i] = ['head', V(s * .82, 9.1, 1.7581)]; }); joints.tooth = ['head', V(.513, HY - 1.46, 2.2)]; // золотой зуб отдельной костью: его отдирают
  const o = { clay, wet, hang, only, L, fine, rnd, HY }, now = () => [clay.p.length / 3, wet.p.length / 3], from = now(); golova(o); const skin = now(); volosy(o); brovi(o); const hair = now();
  const calm = [[clay, from[0], skin[0], 1, .4], [clay, skin[0], hair[0], 1, .6], [wet, from[1], hair[1], 1, .2]]; // голове мягкой тени меньше: в её цвете уже есть своя

  /* ---------- рубашка, шея, руки ---------- */
  gotov(fine); rubashka({ clay, wet, hang, by: { body: byBody }, L, fine, rnd }); karman({ wet, hang, by: byBody, fine });
  hang(byNeck); clay.add(tube(q(48), q(24), (u, v) => { const a = u * Math.PI * 2; return V(Math.sin(a) * 1.02, mix(6.75, 5.5, v), .05 + Math.cos(a) * 1.02); }, p => .05 * Math.sin(p.y * 13 + Math.sin(p.x * 3)) + (p.z > .5 ? .1 * hill(p.x, 0, 0, 0, .16, 1) + .08 * hill(Math.abs(p.x), 0, .45, 0, .1, 1) : .03 * Math.sin(p.x * 9))), p => blend(L.skin, L.deep, .42 + .2 * Math.sin(p.y * 13)), null, KIND.skin);
  vorotnik({ clay, hang, by: p => { const k = .35 * soft(6, 6.6, p.y); return ['chest', 1 - k, 'neck', k]; }, L, fine });
  const arm = (s, elbow, wrist, handUp, palm, curl) => {
    const a = V(s * 1.5, 5.52, -.06), e = V(...elbow), w = V(...wrist), cuff = e.clone().lerp(w, .42), byThis = byArm(s, a, e, w), i = s > 0 ? 1 : 0; hang(byThis); rukav({ clay, s, a, e, w, end: cuff, by: byThis, hang, L, fine });
    const f = V(...handUp).normalize(), n = V(...palm), side = f.clone().cross(n.addScaledVector(f, -n.dot(f)).normalize()).normalize(), byFinger = p => { const y = p.clone().sub(w).dot(f), g = soft(.46, .74, y), t = soft(.95, 1.2, y); return ['hand' + i, 1 - g, 'grip' + i, g * (1 - t), 'tips' + i, g * t]; };
    joints['grip' + i] = ['hand' + i, w.clone().addScaledVector(f, .6)]; joints['tips' + i] = ['grip' + i, w.clone().addScaledVector(f, 1.08).addScaledVector(n, curl * .25)]; palms[i] = { f: f.clone(), n: n.clone(), side: side.clone() }; // пальцы гнутся вокруг side
    makeHand({ clay, wet, s, e, w, f, n, curl, fine, skin: L.skin, deep: L.deep, blush: L.blush, rnd, hang, arm: byThis, fingers: byFinger, watch: s > 0, ring: s < 0 });
  };
  if (rig) both(s => arm(s, [s * 2.5, 4.2, -.1], [s * 2.55, 3.15, .55], [s * .05, -1, .25], [-s, 0, .1], .45)); // для движений руки просто опущены
  else { arm(-1, [-2.72, 4.35, .35], [-3.05, 5.35, 1.45], [-.25, 1, .15], [.25, 0, 1], .35); arm(1, [2.5, 4.2, -.1], [2.55, 3.15, .55], [.05, -1, .25], [-1, 0, .1], .45); }

  /* ---------- брюки, платок, носки, тапки ---------- */
  remen({ clay, wet, hang, by: only('hips'), L, fine }); calm.push(...shtany({ clay, wet, hang, L, fine, rig }));
  joints.rag = ['hips', V(-1.0404, 2.41, -1.2503)]; platok({ clay, hang, fine });
  both(s => { hang(bySock(s)); clay.add(tube(q(36), 14, (u, v) => { const a = u * Math.PI * 2; return V(Math.sin(a) * .42, mix(.95, .3, v), Math.cos(a) * .45); }, p => .02 * Math.sin(Math.atan2(p.x, p.z) * 22) + .03 * Math.sin(p.y * 15)), '#8d939c', new T.Matrix4().makeTranslation(s, 0, 0), KIND.cloth); });
  tapki({ clay, hang, foot: byFoot, L, fine, rnd });
  soak([clay, wet], calm);
}

// Два деда. Вылеплены кодом: голова с носом, скулами и складками кожи, тонкие пряди, руки, одежда.
// Здесь только общее: скелет, глина и сборка. Седой: dedy-sedoy-sborka.js (голова dedy-sedoy.js, одежда dedy-sedoy-odezhda.js). Бородатый: ded-boroda.js. Кисти обоих: dedy-kisti.js, поры и ткань: dedy-skin.js.
// Без { rig: true } это стоячие модельки, как на обложке. С ним внутри кости (group.userData.bones), движения лежат в anim-sedoy.js и anim-borodatyy.js.
// Меряем в своих единицах: пол 0, макушка около 12, лицом к +z. Рост в игре задаёт view.js.
import * as T from './lib/three.js';
import { KIND, makeSkin } from './dedy-skin.js';
import { lepiSedogo } from './dedy-sedoy-sborka.js';
import { lepiBorodu } from './ded-boroda.js';
import { take } from './zapas.js';

const V = (x, y, z) => new T.Vector3(x, y, z), known = new Map(), ink = c => { if (typeof c !== 'string') return c; if (!known.has(c)) known.set(c, new T.Color(c)); return known.get(c); };

// Кости. 0 это сторона, где x < 0, 1 где x > 0. В покое повёрнутых нет: +y вверх, +z вперёд
export const BONES = ['root', 'hips', 'spine', 'belly', 'chest', 'neck', 'head', 'beard', ...['arm', 'fore', 'hand', 'leg', 'shin', 'foot', 'toe'].flatMap(k => [k + 0, k + 1]), 'jaw', 'hair', 'rag', ...['lid', 'eye', 'brow', 'grip', 'tips'].flatMap(k => [k + 0, k + 1]), 'tooth', 'nose'];
function skeleton(joints) {
  const own = {}; for (const name of BONES) { const [up, at] = joints[name], b = new T.Bone(); b.name = name; b.position.copy(at); if (up) { b.position.sub(joints[up][1]); own[up].add(b); } own[name] = b; b.userData.home = b.position.clone(); }
  own.root.updateMatrixWorld(true); return [own, new T.Skeleton(BONES.map(n => own[n]))];
}

// Всё складываем в одну сетку с цветом и видом поверхности в вершинах: дед рисуется за два вызова
class Clay {
  p = []; n = []; c = []; k = []; ix = []; w = []; wi = []; bind = null; // bind(точка) = [кость, вес, ...]: за чем идёт то, что лепим сейчас
  add(g, color, m, kind = KIND.plain) {
    if (m) g.applyMatrix4(m); const from = this.p.length / 3, p = g.attributes.position, n = g.attributes.normal, v = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const c = ink(typeof color === 'function' ? color(v, i) : color), [a, b] = typeof kind === 'function' ? kind(v) : [kind, 0]; this.p.push(v.x, v.y, v.z); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); this.c.push(c.r, c.g, c.b); this.k.push(a, b); if (this.bind) this.hang(v); }
    if (g.index) for (const i of g.index.array) this.ix.push(from + i); else for (let i = 0; i < p.count; i++) this.ix.push(from + i); g.dispose(); return this;
  }
  hang(v, bind = this.bind, i = 0) { const q = bind(v, i); let sum = 0; for (let i = 1; i < 8; i += 2) sum += q[i] ?? 0; for (let i = 0; i < 8; i += 2) { this.wi.push(q[i + 1] ? BONES.indexOf(q[i]) : 0); this.w.push((q[i + 1] ?? 0) / sum); } }
  done() { const f = a => new Float32Array(a); return { bare: { position: [f(this.p), 3], normal: [f(this.n), 3], color: [f(this.c), 3], kind: [f(this.k), 2], ...this.bind && { skinIndex: [new Uint16Array(this.wi), 4], skinWeight: [f(this.w), 4] } }, index: new (this.ix.some(i => i >= 65535) ? Uint32Array : Uint16Array)(this.ix) }; }
}
function dress({ bare, index }, material) { const g = new T.BufferGeometry(); for (const k in bare) g.setAttribute(k, new T.BufferAttribute(...bare[k])); g.setIndex(new T.BufferAttribute(index, 1)); const m = new (bare.skinIndex ? T.SkinnedMesh : T.Mesh)(g, material); m.castShadow = m.receiveShadow = true; return m; }

// who: 0 седой, 1 бородатый. fine: подробность, в игре .3, на обложке 1.3
// Лепится долго, поэтому вылепленное лежит в запасе (zapas.js) одними числами: поменялся этот файл или те, что он зовёт, лепится заново
function lepi(who, fine, rig) {
  // Места костей: общие тут, руки, пальцы, веки, глаза и брови ставит тот, кто лепит. palms: куда смотрит ладонь, пальцы гнутся вокруг side
  const joints = { root: ['', V(0, 0, 0)], hips: ['root', V(0, 2.45, 0)], spine: ['hips', V(0, 3.2, 0)], belly: ['spine', V(0, 3.8, .5)], chest: ['spine', V(0, 4.4, 0)], neck: ['chest', V(0, 6.1, -.05)], head: ['neck', V(0, 6.7, -.1)], beard: ['head', V(0, 7.1, 1.6)], jaw: ['head', V(0, 8.3, -.2)], hair: ['head', V(0, 10, -.3)], rag: ['hips', V(.6, 2.4, -1.3)], tooth: ['head', V(0, 7.4, 2.2)], nose: ['head', V(0, 8.5, 2.3)] }, palms = []; // tooth: золотой зуб седого, nose: нос бородатого. У второго деда на этой кости ничего нет
  for (const [i, s] of [[0, -1], [1, 1]]) { joints['leg' + i] = ['hips', V(s * .8, 2.3, .02)]; joints['shin' + i] = ['leg' + i, V(s * .91, 1.35, .04)]; joints['foot' + i] = ['shin' + i, V(s * .97, .45, .03)]; joints['toe' + i] = ['foot' + i, V(s * 1.12, .16, .85)]; }
  const clay = new Clay(), wet = new Clay(), hang = fn => { if (rig) clay.bind = wet.bind = fn; }, only = name => () => [name, 1]; // hang: за какой костью идёт всё, что лепим дальше
  (who === 0 ? lepiSedogo : lepiBorodu)({ clay, wet, joints, palms, hang, only, fine, rig });

  return { parts: [clay.done(), wet.done()], joints: Object.fromEntries(Object.entries(joints).map(([k, [up, at]]) => [k, [up, [...at]]])), palms: palms.map(q => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, [...v]]))) };
}
export function makeDed(who, fine = 1, { rig = false } = {}) {
  const made = take(`${who} ${fine} ${rig}`, 'dedy.js', () => lepi(who, fine, rig)), joints = Object.fromEntries(Object.entries(made.joints).map(([k, [up, at]]) => [k, [up, V(...at)]])), palms = made.palms.map(q => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, V(...v)])));
  const group = new T.Group(), parts = [dress(made.parts[0], makeSkin({ roughness: .74 }, who)), dress(made.parts[1], new T.MeshStandardMaterial({ vertexColors: true, roughness: .16 }))]; group.add(...parts);
  if (rig) { const [bones, bony] = skeleton(joints); group.add(bones.root); for (const m of parts) { m.bind(bony, new T.Matrix4()); m.frustumCulled = false; } group.userData.bones = bones; group.userData.palms = palms; }
  return group;
}

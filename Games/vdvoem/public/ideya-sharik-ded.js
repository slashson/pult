// Надувной дед для «Шарика» и «Дедобола». Копия его сетки, где у каждой вершины туловища записано, куда она уйдёт, если туловище раздуть в шар: рубашка, карманы и подтяжки натягиваются сами.
// Кости те же, поэтому голова, руки и ноги живут как всегда, только стоят на шаре. Саму сетку деда не трогаем: пока он надут, она на слое, которого никто не видит.
import * as T from './lib/three.js';
import { makeSkin } from './dedy-skin.js';
const { sin, cos, min, max, hypot, abs } = Math, smooth = (a, b, v) => { const k = min(1, max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
// Всё в единицах модельки, где рост 12. BALL: середина и радиус шара. MID: откуда раздувается, WIDE: какое туловище было. HOLES: где из шара торчат шея, рукава и штанины: дырки не растут. ring: где кончается жёсткий край дырки и где начинается сам шар
export const BALL = { y: 4.3, r: 9 }, LEGS = [['shin', .55], ['foot', .45]], FEET = 6.65; // LEGS: штанины под шаром вытягиваются, иначе ног не видно. FEET: на сколько ниже оказались подошвы
const MID = [0, 4.1, 0], WIDE = [2, 2.35, 1.7], HOLES = { neck: { at: [0, 6.2, -.05], ring: [1.25, 2.3] }, arm0: { at: [-1.75, 5.5, -.1], ring: [.95, 1.9] }, arm1: { at: [1.75, 5.5, -.1], ring: [.95, 1.9] }, leg0: { at: [-.85, 2.2, 0], ring: [.8, 1.6] }, leg1: { at: [.85, 2.2, 0], ring: [.8, 1.6] } }, TORSO = ['hips', 'spine', 'belly', 'chest'], HIDE = 1 << 30;
const aim = (x, y, z) => { const a = (x - MID[0]) / WIDE[0], b = (y - MID[1]) / WIDE[1], c = (z - MID[2]) / WIDE[2], l = hypot(a, b, c) || 1e-4; return [a / l, b / l, c / l, l]; }, SEATS = Object.values(HOLES).map(h => ({ ...h, dir: aim(...h.at) }));
// Куда уйдёт точка туловища
function blown([x, y, z]) {
  const [a, b, c, l] = aim(x, y, z); let u = [a, b, c], sum = 0, stay = [0, 0, 0]; const ws = SEATS.map(s => 1 - smooth(s.ring[0], s.ring[1], hypot(x - s.at[0], y - s.at[1], z - s.at[2]))), all = ws.reduce((p, q) => p + q, 0), k = all > 1 ? 1 / all : 1;
  let d = [0, 0, 0]; SEATS.forEach((s, i) => { const w = ws[i] * k; if (!w) return; sum += w; for (const j of [0, 1, 2]) { d[j] += s.dir[j] * w; stay[j] += ([x, y, z][j] - s.at[j]) * w; } }); u = u.map((v, j) => v * (1 - sum) + d[j]); const n = hypot(...u) || 1, R = BALL.r + (min(l, 1.6) - 1) * .8 * (1 - sum) - .25 * sum; return u.map((v, j) => v / n * R + stay[j] + (j === 1 ? BALL.y : 0));
}
export const HOLE = Object.fromEntries(Object.entries(HOLES).map(([n, h]) => { const p = blown(h.at); return [n, p.map((v, i) => v - h.at[i])]; })); // на сколько уехала каждая дырка, туда же едет и кость
const PUFF_V = '\nattribute vec4 puff; attribute vec3 puffN; uniform vec4 puffK;', PUFF_P = `\ntransformed += (puff.xyz + (position + puff.xyz - vec3(0., ${BALL.y.toFixed(2)}, 0.)) * vec3(puffK.y, -puffK.y, puffK.y) * puff.w + puffN * puff.w * puffK.z * sin(position.y * 2.1 + position.x * 1.3 + puffK.w)) * puffK.x;`;
const made = new WeakMap(); // надутый дед один на всю карту: его берут и «Шарик», и «Дедобол»
export function balloon(ded, kind) {
  if (made.has(ded)) return made.get(ded); const mesh = ded.children.find(q => q.isSkinnedMesh && q.geometry.attributes.kind), bones = ded.userData.bones; if (!mesh || !bones) return null; const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.attributes.skinIndex, W = g.attributes.skinWeight, names = mesh.skeleton.bones.map(b => TORSO.includes(b.name)), D = new Float32Array(P.count * 4), M = new Float32Array(P.count * 3), e = .02;
  for (let i = 0; i < P.count; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (names[I.getComponent(i, k)]) w += W.getComponent(i, k); const p = [P.getX(i), P.getY(i), P.getZ(i)], n = [N.getX(i), N.getY(i), N.getZ(i)]; if (w < .01) { M.set(n, i * 3); continue; }
    const q = blown(p), J = [0, 1, 2].map(a => { const s = [...p]; s[a] += e; return blown(s).map((v, j) => (v - q[j]) / e); }), cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], C = [cr(J[1], J[2]), cr(J[2], J[0]), cr(J[0], J[1])], m = [0, 1, 2].map(j => C[0][j] * n[0] + C[1][j] * n[1] + C[2][j] * n[2]), l = hypot(...m) || 1; // наклон поверхности после раздувания
    D.set([(q[0] - p[0]) * w, (q[1] - p[1]) * w, (q[2] - p[2]) * w, w], i * 4); M.set(n.map((v, j) => v * (1 - w) + m[j] / l * w), i * 3);
  }
  const geo = new T.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) geo.setAttribute(k, a); geo.setIndex(g.index); geo.setAttribute('puff', new T.BufferAttribute(D, 4)); geo.setAttribute('puffN', new T.BufferAttribute(M, 3));
  const u = { value: new T.Vector4() }, mat = makeSkin({ roughness: mesh.material.roughness }, kind), skin = mat.onBeforeCompile, deep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  mat.onBeforeCompile = (s, r) => { skin(s, r); s.uniforms.puffK = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + PUFF_V).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, puffN, min(1., puffK.x)));').replace('#include <begin_vertex>', '#include <begin_vertex>' + PUFF_P); }; mat.customProgramCacheKey = () => 'sharik-ded';
  deep.onBeforeCompile = s => { s.uniforms.puffK = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + PUFF_V).replace('#include <begin_vertex>', '#include <begin_vertex>' + PUFF_P); }; deep.customProgramCacheKey = () => 'sharik-ten';
  const twin = new T.SkinnedMesh(geo, mat); twin.bind(mesh.skeleton, mesh.bindMatrix); twin.customDepthMaterial = deep; twin.frustumCulled = false; twin.castShadow = twin.receiveShadow = true; twin.visible = false; const old = [mesh, ...mesh.children.filter(q => q.isSkinnedMesh)], seen = new Map(); mesh.add(twin); let on = false;
  const home = n => bones[n].userData.home, moved = Object.keys(HOLE); let who = null; // who: чья идея его сейчас надула, другой сдувать его нечего
  const me = {
    twin, u,
    // k: насколько надут, 0..1 и чуть больше. sq: сплющен. shake: дрожь, clock: её время. by: какая идея просит
    set(k, sq = 0, shake = 0, clock = 0, by = 'sharik') {
      const now = k > .004; if (now) who = by; else if (who !== by) return; else who = null; if (now !== on) { on = now; twin.visible = on; for (const q of old) if (on) { seen.set(q, q.layers.mask); q.layers.mask = HIDE; } else if (seen.has(q)) q.layers.mask = seen.get(q); if (!on) { for (const n of moved) bones[n].position.copy(home(n)); for (const [n] of LEGS) for (const i of [0, 1]) bones[n + i].position.copy(home(n + i)); } }
      if (!on) return; u.value.set(k, sq, shake, clock * 17 % (Math.PI * 2)); for (const n of moved) { const h = HOLE[n], c = HOLES[n].at, y = c[1] + h[1] - BALL.y; bones[n].position.copy(home(n)); bones[n].position.x += (h[0] + (c[0] + h[0]) * sq) * k; bones[n].position.y += (h[1] - y * sq) * k; bones[n].position.z += (h[2] + (c[2] + h[2]) * sq) * k; } for (const [n, l] of LEGS) for (const i of [0, 1]) { bones[n + i].position.copy(home(n + i)); bones[n + i].position.y -= l * k; }
    },
    warm(v) { twin.visible = v || on; },
  }; made.set(ded, me); return me;
}

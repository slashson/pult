// Как выглядит живое: здесь ткань, верёвки и сборка всего вместе, мелочь рисует zhivoe-vesch.js. Как оно движется, решает zhivoe.js, где стоит: dvor.js.
// Считается один раз в кадр, сколько бы половин экрана потом ни рисовали. Одинаковое уходит в видеокарту одной пачкой.
import * as T from './lib/three.js';
import { makeLive } from './zhivoe.js';
import { MEN, makeTrinkets } from './zhivoe-vesch.js';
import { crisp, sheetArt, smooth } from './zhivoe-uzory.js';
import { makeBigView } from './zhivoe-tolsto-vid.js';
import { makeBallsView } from './zhivoe-shary-vid.js';
import { makeQuillView } from './zhivoe-pero-vid.js';
import { makePaperView } from './zhivoe-gazeta-vid.js';
import { makeSoapView } from './zhivoe-mylo-vid.js';
import * as Dal from './zhivoe-vdali.js';
import { makeWetView } from './zhivoe-voda-vid.js';
import { BEHIND, makeShadow } from './zhivoe-ten.js';

const { min, max, abs, sin, cos, hypot, exp, PI, atan2 } = Math, SUN = new T.Vector3(-5, 10, 7).normalize(); // как в stage.js
const UP = new T.Vector3(0, 1, 0), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), Q = new T.Quaternion(), M = new T.Matrix4(), ONE = new T.Vector3(1, 1, 1), NIL = new T.Matrix4().makeScale(0, 0, 0);

// Шары на костях деда: [кость, сдвиг x, y, z в единицах модели, радиус в клетках]. По ним ложится ткань
const LIMBS = [['head', 0, 2.55, .15, .32], ['chest', 0, .9, 0, .25], ['hips', 0, .1, 0, .24], ['fore0', 0, -.5, 0, .1], ['fore1', 0, -.5, 0, .1], ['grip0', 0, 0, 0, .1], ['grip1', 0, 0, 0, .1], ['foot0', 0, 0, .3, .13], ['foot1', 0, 0, .3, .13]];
function limbs(ded) { const b = ded?.userData.bones; if (!b) return null; ded.updateWorldMatrix(true, false); b.root.updateMatrixWorld(true); return LIMBS.map(([n, x, y, z, r]) => { A.set(x, y, z).applyMatrix4(b[n].matrixWorld); return [A.x, A.y, A.z, r]; }); }

/* ---------- ткань ---------- */
// Простыня просвечивает: солнце с той стороны видно и с этой, а дед за ней виден мягкой тенью, поэтому за бельём он не теряется
const CLOTH = {
  vertex: s => `attribute float crease; varying float vCrease; varying vec3 vAt;\n${s}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrease = crease;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;')
    .replace('#include <shadowmap_vertex>', T.ShaderChunk.shadowmap_vertex.replaceAll('shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias', `vec3(${SUN.toArray().map(v => (v * .16).toFixed(4))})`)), // своей же тенью не закрывается: ищем тень чуть ближе к солнцу
  fragment: s => `varying float vCrease; varying vec3 vAt;\n${BEHIND}\n${s}`.replace('#include <lights_lambert_pars_fragment>', T.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float raw = dot( geometryNormal, directLight.direction ), dotNL = max(raw, 0.) + max(-raw, 0.) * .62;'))
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 yarn = vMapUv * 2048. / 3.2; float close = 1. - smoothstep(.35, 1.1, max(fwidth(yarn.x), fwidth(yarn.y))), weave = (sin(yarn.x * 6.2832) * sin(yarn.y * 6.2832)) * .5 + .5; diffuseColor.rgb *= 1. - .10 * close * weave;
      float dip = (gl_FrontFacing ? 1. : -1.) * vCrease; diffuseColor.rgb *= 1. - .42 * smoothstep(.0, .045, dip) + .10 * smoothstep(.0, .03, -dip);
      diffuseColor.rgb *= mix(vec3(1.), vec3(.19, .18, .26), behind(vAt));`),
};
function drape(scene, live, shade) {
  const nets = live.nets.filter(S => S.kind === 'laundry'); if (!nets.length) return () => {}; const items = nets.flatMap(S => S.pieces), { texture, rects } = sheetArt(items);
  const mat = new T.MeshLambertMaterial({ map: texture, side: T.DoubleSide, shadowSide: T.DoubleSide, ...crisp }); mat.onBeforeCompile = s => { s.uniforms.dolls = shade.dolls; s.uniforms.dollAt = shade.dollAt; s.vertexShader = CLOTH.vertex(s.vertexShader); s.fragmentShader = smooth(CLOTH.fragment(s.fragmentShader)); };
  const all = nets.map(S => {
    const g = new T.BufferGeometry(), uv = new Float32Array(S.n * 2), ix = S.pieces.flatMap(t => t.tri); for (const t of S.pieces) { const r = rects.get(t); for (let i = 0; i < t.last - t.first; i++) { uv[(t.first + i) * 2] = r.x + t.uv[i * 2] * r.w; uv[(t.first + i) * 2 + 1] = r.y + t.uv[i * 2 + 1] * r.h; } }
    const at = new T.BufferAttribute(S.v, 3), n = new T.BufferAttribute(S.n3, 3), k = new T.BufferAttribute(S.crease, 1); for (const a of [at, n, k]) a.setUsage(T.DynamicDrawUsage); g.setAttribute('position', at); g.setAttribute('normal', n); g.setAttribute('crease', k); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix);
    const mesh = Dal.fence(new T.Mesh(g, mat), Dal.orb()); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return { S, mesh, dirty: [at, n, k] };
  });
  // Верёвка и прищепки
  const cord = cords(scene, nets.map(S => ({ S, ids: Array.from({ length: S.rope.count }, (_, i) => S.rope.first + i) })), .022, '#d9d2c0'), pins = nets.flatMap(S => S.pieces.flatMap(t => t.pins.map(q => ({ S, q, at: null })))), peg = new T.InstancedMesh(pegShape(), new T.MeshLambertMaterial({ vertexColors: true }), pins.length); peg.castShadow = true; scene.add(Dal.fence(peg, Dal.orb()));
  function clip(dt) {
    pins.forEach((e, i) => {
      const { S, q } = e, j = q.node * 3; if (q.on) { e.at = null; A.set(S.v[j], S.v[j + 1] - .03, S.v[j + 2]); Q.setFromAxisAngle(UP, i * 1.7 % .5 - .25); } // держит
      else { e.at ??= { p: new T.Vector3(S.v[j], S.v[j + 1], S.v[j + 2]), v: new T.Vector3((i * 13 % 7 - 3) * .7, 4 + i % 3, (i * 5 % 7 - 3) * .7), a: 0, w: 9 + i % 5 }; const { p, v } = e.at; if (dt) { v.y -= 24 * dt; p.addScaledVector(v, dt); e.at.a += e.at.w * dt; if (p.y < .05) { p.y = .05; if (v.y < -1) v.y *= -.35; else v.y = 0; v.x *= .6; v.z *= .6; e.at.w *= .5; } } A.copy(p); Q.setFromAxisAngle(B.set(1, .3, .5).normalize(), e.at.a); } // отлетела, скачет по полу
      peg.setMatrixAt(i, M.compose(A, Q, ONE));
    }); peg.instanceMatrix.needsUpdate = true; Dal.hug(peg, .3);
  }
  return (here, dt, first) => { for (const { S, mesh, dirty } of all) { mesh.visible = S.place === here; if (S.live || first) { for (const a of dirty) a.needsUpdate = true; Dal.fit(mesh.geometry.boundingSphere, S.v, .1); } } cord(here, first); peg.visible = nets[0].place === here; if (peg.visible) clip(dt); };
}
// Прищепка: две дощечки и пружинка
function pegShape() { const parts = [[[.045, .17, .022], [0, -.02, .02], '#d8a860'], [[.045, .17, .022], [0, -.02, -.02], '#c89550'], [[.05, .02, .062], [0, .02, 0], '#9aa3ad']], P = [], N = [], K = [], c = new T.Color(); for (const [s, at, color] of parts) { const g = new T.BoxGeometry(...s).toNonIndexed(); g.translate(...at); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); c.set(color); for (let i = 0; i < 36; i++) K.push(c.r, c.g, c.b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); return g; }

/* ---------- верёвки ---------- */
// Из коротких палочек: каждая от точки до точки
function cords(scene, list, r, color) {
  const n = list.reduce((s, q) => s + q.ids.length - 1, 0), g = new T.CylinderGeometry(r, r, 1, 6, 1, true), mesh = new T.InstancedMesh(g, new T.MeshLambertMaterial({ color }), n); mesh.castShadow = true; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(Dal.fence(mesh, Dal.orb()));
  return (here, first) => { let i = 0, any = false; for (const { S, ids } of list) { const on = S.place === here; any ||= on; if (!on || !S.live && !first) { i += ids.length - 1; continue; } for (let k = 1; k < ids.length; k++, i++) { const a = ids[k - 1] * 3, b = ids[k] * 3; A.set(S.v[a], S.v[a + 1], S.v[a + 2]); B.set(S.v[b], S.v[b + 1], S.v[b + 2]); C.subVectors(B, A); const l = C.length() || 1e-3; Q.setFromUnitVectors(UP, C.multiplyScalar(1 / l)); mesh.setMatrixAt(i, M.compose(A.add(B).multiplyScalar(.5), Q, C.set(1, l * 1.03, 1))); } } mesh.visible = any; mesh.instanceMatrix.needsUpdate = true; Dal.hug(mesh, 1); };
}

export function makeAlive(scene, level) {
  const live = level.alive = makeLive(level), men = { value: Array.from({ length: MEN }, () => new T.Vector4()) }, shade = makeShadow(), parts = [drape(scene, live, shade), makeTrinkets(scene, level, live, men, cords), makeWetView(scene, level, live), makeBigView(scene, live, shade), makeBallsView(scene, level, live), makeQuillView(scene, live), makePaperView(scene, live, shade), makeSoapView(scene, live)]; const homes = new Set([...live.nets, ...live.lamps, ...live.big?.lines ?? [], ...live.yards, live.soap].map(q => q?.place)), fences = []; scene.traverse(m => { if (m.userData.fence) fences.push(m); }); let first = 3, shown = 0; // men: шары на костях дедов, их видят все шейдеры живого
  // deds: модели дедов по порядку people, с костями. Нет их: ткань ложится на простые шары
  return (here, people, dt, deds = []) => {
    const bones = people.map((p, i) => limbs(deds[i])); live.step(here, people, dt, bones.every(Boolean) ? bones : null); men.value.forEach((v, i) => { const b = live.balls[i]; if (b) v.set(b.x, b.y, b.z, b.r); else v.w = 0; }); for (const i of [0, 1]) shade.pose(i, bones[i] && deds[i], people[i]?.hero);
    for (const draw of parts) draw(here, dt, first > 0); if (first) first--; if (shown < 9 && homes.has(here) && ++shown === 9) for (const m of fences) m.frustumCulled = true; // за границей кадра больше не рисуем: zhivoe-vdali.js
  };
}

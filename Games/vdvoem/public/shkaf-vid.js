// Ящики шкафа на экране. Где какой, решает shkaf.js, здесь только рисуем: те же одноцветные кубики, что и вся комната, но их двигают.
// Ящик: короб, на нём ручка-кольцо, внутри стопка белья. Белья не видно, пока ящик задвинут, а выехал: светлое пятно, на него и садиться. Кольца тусклые, а у того, чья очередь, блестит, как крюки для зуба.
import * as T from './lib/three.js';
const { sin, abs, exp, min, max, PI } = Math, FACES = [[0, 2, 6, 4], [1, 5, 7, 3], [2, 3, 7, 6], [0, 4, 5, 1], [4, 6, 7, 5], [0, 1, 3, 2]], LOOK = [[-1, 0, 0], [1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1], [0, 0, 1]]; // углы ящика: бит 1 это x, 2 это y, 4 это z игры, как в elka-vid.js. LOOK: куда смотрит грань на экране, там z наоборот
const WOOD = '#ab7a45', KNOB = '#aab2ba', LINEN = ['#e3d6b4', '#c9d3d6', '#dcc0a8', '#cfd8bd', '#d9cbdc', '#e6dcc4'], DULL = [.42, .34, .2], GOLD = [1.25, .88, .25], RING = { r: .62, tube: .11, y: .2 };

export function makeView(group, m) {
  const parts = m.all.map((d, i) => { const { x0, x1, y0, y1 } = d.open, z0 = d.shut, z1 = z0 + d.deep; // стоит задвинутым, дальше весь едет на out
    return [[x0, x1, y0, y1, z0, z1, WOOD, true], [d.x - .7, d.x + .7, d.y - .15, d.y + .55, z0 - .16, z0, KNOB, true], [x0 + .7, x1 - .7, y1 - .1, y1 + .06, z0 + .7, z1, LINEN[i % LINEN.length], false]]; });
  const verts = parts.flat().length * 24, pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), col = new Float32Array(verts * 3), ind = [], lin = new Float32Array(parts.length * 2 * 24 * 3), rest = [], edge = [], tint = new T.Color(); let v = 0, e = 0;
  parts.forEach((list, i) => { for (const [x0, x1, y0, y1, z0, z1, color, rim] of list) { const at = b => [b & 1 ? x1 : x0, b & 2 ? y1 : y0, b & 4 ? z1 : z0]; tint.set(color);
    FACES.forEach((f, k) => { ind.push(v, v + 1, v + 2, v, v + 2, v + 3); for (const b of f) { const [x, y, z] = at(b); pos.set([x, y, -z], v * 3); nor.set(LOOK[k], v * 3); col.set([tint.r, tint.g, tint.b], v * 3); rest.push([i, y, -z]); v++; } });
    if (rim) for (let b = 0; b < 8; b++) for (const q of [1, 2, 4]) if (!(b & q)) for (const c of [b, b | q]) { const [x, y, z] = at(c); lin.set([x, y, -z], e * 3); edge.push([i, y, -z]); e++; } } });
  const geo = new T.BufferGeometry(), rims = new T.BufferGeometry(), live = a => new T.BufferAttribute(a, 3).setUsage(T.DynamicDrawUsage), white = new T.DataTexture(new Uint8Array([226, 226, 226, 255]), 1, 1); white.colorSpace = T.SRGBColorSpace; white.needsUpdate = true; // тон одноцветных ящиков комнаты (stage.js, grid)
  geo.setAttribute('position', live(pos)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(verts * 2), 2)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setIndex(ind); rims.setAttribute('position', live(lin));
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ map: white, vertexColors: true, shadowSide: T.FrontSide })), lines = new T.LineSegments(rims, new T.LineBasicMaterial({ color: '#f4f1ea', transparent: true, opacity: .3 })); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = lines.frustumCulled = false; group.add(mesh, lines);
  // Кольцо висит на верхней точке, ящик дёрнуло: качнулось, зуб тянет: вытянулось к седому
  const hoop = new T.TorusGeometry(RING.r, RING.tube, 8, 28); hoop.translate(0, -RING.r, 0); const rings = new T.InstancedMesh(hoop, new T.MeshPhongMaterial({ color: '#ffffff', specular: '#fff0c0', shininess: 46, emissive: '#5a3f0c' }), m.all.length); rings.castShadow = true; rings.frustumCulled = false; group.add(rings);
  const swing = m.all.map(() => ({ a: 0, v: 0, lit: 0 })), M = new T.Matrix4(), Q = new T.Quaternion(), X = new T.Vector3(1, 0, 0), P = new T.Vector3(), ONE = new T.Vector3(1, 1, 1), ink = new T.Color(); m.all.forEach((d, i) => rings.setColorAt(i, ink.setRGB(...DULL)));
  const was = m.all.map(() => NaN); let time = 0;
  // Упёрся: дёрнулся вперёд и присел на полозьях. Точки ящика считаем, только когда он сдвинулся
  return function draw(dt, people) {
    let moved = false; time += dt; const men = people.map(p => p.hero).filter(o => o.kind === 0 && !o.dead && o.tooth), now = m.next(), at = m.all.map((d, i) => { const j = d.jolt > .004 ? d.jolt : 0, z = d.out + .16 * j * sin(j * 13), y = -.09 * j * abs(sin(j * 9)), key = z + y * 1000; if (key !== was[i]) { was[i] = key; moved = true; } return [y, z]; });
    m.all.forEach((d, i) => { const q = swing[i], bit = men.some(o => o.tooth.state === 'pull' && o.tooth.target?.t === d.t), aimed = men.some(o => (o.tooth.aim ?? o.tooth.target)?.t === d.t), h = min(dt, .03); q.v += ((bit ? 1.35 : .1) - q.a) * (bit ? 420 : 60) * h - q.v * (bit ? 30 : 3.2) * h - (d.v ?? 0) * 2.2 * h; if (d.jolt > .9 && dt) q.v -= 3.4 * d.jolt * h * 60; q.a = max(0, q.a + q.v * h); if (q.a === 0) q.v = abs(q.v) * .4;
      const want = d === now ? 1 + (aimed ? .5 : .28 * max(0, sin(time * 2.6)) ** 6) : 0; q.lit += (want - q.lit) * (1 - exp(-dt * 7)); ink.setRGB(...DULL.map((c, k) => c + (GOLD[k] - c) * q.lit)); rings.setColorAt(i, ink);
      rings.setMatrixAt(i, M.compose(P.set(d.x, d.y + RING.y + at[i][0], -(d.shut - at[i][1]) + .2), Q.setFromAxisAngle(X, -q.a), ONE)); }); rings.instanceMatrix.needsUpdate = rings.instanceColor.needsUpdate = true;
    if (!moved) return; for (let i = 0; i < verts; i++) { const [k, y, z] = rest[i]; pos[i * 3 + 1] = y + at[k][0]; pos[i * 3 + 2] = z + at[k][1]; } for (let i = 0; i < e; i++) { const [k, y, z] = edge[i]; lin[i * 3 + 1] = y + at[k][0]; lin[i * 3 + 2] = z + at[k][1]; }
    geo.attributes.position.needsUpdate = rims.attributes.position.needsUpdate = true;
  };
}

// Локация на экране: свет, тени и стены. Всё непрозрачное: увидеть деда за стеной помогает не прозрачность, а камера (eye.js)
import * as T from './lib/three.js';

const COLOR = { floor: '#4b6470', edge: '#2f414b', step: '#c98a4b', walls: '#6f8fae', roofs: '#c96f5a', tower: '#8d78b8', gaps: '#4fa08a', poles: '#c9a44b', beams: '#5b8fc0', hill: '#7fa35a', tube: '#b0654a', tunnel: '#7c8794', yard: '#55707d', rail: '#8fa3b0', lane: '#b98a55' };
export const BACK = '#10131c';

// Клетка на полу: по ней видно, как далеко прыгать
function grid() {
  const el = document.createElement('canvas'); el.width = el.height = 128; const c = el.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#e2e2e2'; c.fillRect(0, 0, 64, 64); c.fillRect(64, 64, 64, 64);
  const t = new T.CanvasTexture(el); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Все ящики локации в одной сетке: видеокарте это одна вещь вместо двухсот. Одна картинка на две клетки, и клетки соседних плит сходятся
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
function walls(solids) {
  const P = [], N = [], U = [], C = [], I = [], L = [], tint = new T.Color();
  for (const s of solids) {
    const lo = [s.x0, s.y0, -s.z1], hi = [s.x1, s.y1, -s.z0]; tint.set(COLOR[s.look] ?? '#888');
    for (const n of SIDES) {
      if (n[1] < 0 && s.y0 <= 0) continue; // низ на полу никто не видит
      const a = n.findIndex(Boolean), [u, v] = [[2, 1], [0, 2], [0, 1]][a], at = (i, j) => { const p = []; p[a] = n[a] > 0 ? hi[a] : lo[a]; p[u] = i ? hi[u] : lo[u]; p[v] = j ? hi[v] : lo[v]; return p; }, q = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], base = P.length / 3;
      const e = [0, 1, 2].map(k => q[1][k] - q[0][k]), f = [0, 1, 2].map(k => q[3][k] - q[0][k]), up = (e[(a + 1) % 3] * f[(a + 2) % 3] - e[(a + 2) % 3] * f[(a + 1) % 3]) * n[a] > 0;
      for (const p of q) { P.push(...p); N.push(...n); U.push(p[u] / 2, p[v] / 2); C.push(tint.r, tint.g, tint.b); } I.push(...(up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(i => base + i));
    }
    if (s.look === 'floor') continue; const c = i => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]; for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) L.push(...c(i), ...c(i | b));
  }
  const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('uv', f(U, 2)); g.setAttribute('color', f(C, 3)); g.setIndex(I); const lines = new T.BufferGeometry(); lines.setAttribute('position', f(L, 3)); return [g, lines];
}

export function makeStage(scene, renderer, level, { shadows = true } = {}) {
  scene.background = new T.Color(BACK); scene.add(new T.HemisphereLight('#cfd8ff', '#4a3a34', 1.6)); const sun = new T.DirectionalLight('#ffe2b0', 2.1), way = new T.Vector3(-5, 10, 7).normalize(); scene.add(sun, sun.target);
  const [g, lines] = walls(level.solids), mesh = new T.Mesh(g, new T.MeshLambertMaterial({ map: grid(), vertexColors: true, shadowSide: T.FrontSide })); mesh.receiveShadow = mesh.castShadow = true; mesh.add(new T.LineSegments(lines, new T.LineBasicMaterial({ color: '#f4f1ea', transparent: true, opacity: .3 }))); scene.add(mesh);
  if (level.lamps.length) { const bulbs = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: '#ffdf9e' }), level.lamps.length), m = new T.Matrix4(); level.lamps.forEach((l, i) => bulbs.setMatrixAt(i, m.makeScale(...l.size).setPosition(l.x, l.y, -l.z))); scene.add(bulbs); }
  // В трубе и туннеле светят две ближайшие лампы, дальняя гаснет плавно. Снаружи они погашены, но на месте: материалы не пересобираются
  const lamps = [0, 1].map(() => { const l = new T.PointLight('#ffdcae', 0, 9, .7); scene.add(l); return l; }); let glow = 0;
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.001; sun.shadow.normalBias = .06; }
  const box = sun.shadow.camera, right = new T.Vector3(), top = new T.Vector3(); let wide = 0;
  // Тени считаем только вокруг того, на что смотрит камера. Сдвигаем целыми точками карты: иначе край тени дрожит на ходу
  // Отдаёт, насколько мы в туннеле: 0 снаружи, 1 внутри
  function light(x, y, z, far, dt, roofed) {
    const size = Math.min(70, 17 + far * .9), step = Math.ceil(size / 6) * 6; if (step !== wide) { wide = step; Object.assign(box, { left: -step, right: step, top: step, bottom: -step, near: 1, far: 160 }); box.updateProjectionMatrix(); }
    right.set(0, 1, 0).cross(way).normalize(); top.copy(way).cross(right); const t = wide * 2 / 2048, p = sun.target.position.set(x, y, -z), a = p.dot(right), b = p.dot(top); p.addScaledVector(right, Math.round(a / t) * t - a).addScaledVector(top, Math.round(b / t) * t - b); sun.position.copy(p).addScaledVector(way, 80);
    const near = level.lamps.map(l => [Math.hypot(l.x - x, l.y - y, l.z - z), l]).sort((a, b) => a[0] - b[0]).slice(0, 2), dark = roofed && near[0]?.[0] < 5.5; glow += ((dark ? 1 : 0) - glow) * (1 - Math.exp(-dt * 6));
    lamps.forEach((lamp, i) => { const [d, l] = near[i] ?? [9]; const k = Math.max(0, 1 - d / 5.6); lamp.intensity = glow * (l?.power ?? 0) * k * k * (3 - 2 * k); if (l) lamp.position.set(l.x, l.y - .06, -l.z); }); return glow;
  }
  return { light, sun };
}

// Столешница любой формы: кольца, куски после треска, бортики. Форма берётся прямо из edge(), поэтому видимый край и есть край.
import * as T from './lib/three.js';
import * as N from './numbers.js';
import { TAU, mesh, paint, rand } from './kit.js';

const PIECES = 12, SEG = 192;
let cracks; const cracked = () => cracks ??= paint(1024, 1024, (x, w) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, w); x.lineCap = 'round'; for (let i = 0; i < 46; i++) { let a = i / 46 * TAU + rand(-.05, .05), r = w * .11; x.beginPath(); x.moveTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); while (r < w * .58) { r += rand(12, 30); a += rand(-.045, .045); x.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); } x.lineWidth = rand(4, 9); x.strokeStyle = '#fff'; x.stroke(); } });

// Расстояние от середины до края в сторону a
export function reach(arena, r, a) { if (arena.shape !== 'square') return r; const c = Math.cos(a), s = Math.sin(a); let lo = r * .5, hi = r * 1.5; for (let i = 0; i < 26; i++) { const t = (lo + hi) / 2; if (N.edge(arena, r, 0, c * t, s * t).d < 0) lo = t; else hi = t; } return (lo + hi) / 2; }

// Плита между двумя краями: стенки стоят ровно на них, фаска уходит внутрь. Рисунок ложится сверху, бока берут цвет кромки
function slab(outer, inner, from, to, y, deep, c = .05) {
  const whole = to - from >= TAU, n = whole ? SEG : Math.max(4, Math.round(SEG * (to - from) / TAU)), pos = [], uv = [], low = y - deep;
  const at = (i, k) => { const a = from + (to - from) * i / n, o = outer(a), h = inner ? inner(a) : 0, [r, z] = [[h + (inner ? c : 0), y], [o - c, y], [o, y - c], [o, low], [h, low], [h, y - (inner ? c : 0)]][k]; return [Math.cos(a) * r, z, Math.sin(a) * r]; };
  const tri = (...p) => { for (const q of p) { pos.push(...q); uv.push(q[0], -q[2]); } }, quad = (a, b, c, d) => tri(a, b, c, a, c, d);
  for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) { if (!inner && k > 3) continue; const m = (k + 1) % 6; quad(at(i, k), at(i + 1, k), at(i + 1, m), at(i, m)); }
  if (!whole) for (const [i, turn] of [[0, 1], [n, 0]]) for (let k = 1; k < 5; k++) { const p = [at(i, 0), at(i, k), at(i, k + 1)]; tri(...(turn ? p : p.reverse())); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
const ribbon = (f, half) => { const p = [], ix = []; for (let i = 0; i <= SEG; i++) { const a = i / SEG * TAU, r = f(a); for (const d of [-half, half]) p.push(Math.cos(a) * (r + d), 0, Math.sin(a) * (r + d)); if (i < SEG) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
const loop = (f, y, thick) => new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 96 }, (_, i) => { const a = i / 96 * TAU, r = f(a); return new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); }), true), 192, thick, 8, true);

// look: { top: материал столешницы (карта на 20×20), deep: толщина, rim: материал ободка, line: цвет линии «здесь будет край» }
export function board(table, arena, look, splash) {
  const group = new T.Group(); table.add(group); group.visible = false; const deep = look.deep ?? .9, hole = arena.hole ?? 0, loose = [];
  look.map.repeat.set(1 / 20, 1 / 20); look.map.offset.set(.5, .5); const crack = cracked(); crack.repeat.set(1 / 24, 1 / 24); crack.offset.set(.5, .5);
  const breakable = (geo, mat, ring, a) => { geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(new T.Vector3()); geo.translate(-c.x, -c.y, -c.z); const m = mesh(group, geo, mat, c.x, c.y, c.z); m.castShadow = true; m.visible = false; const p = { m, c, ring, out: rand(1.2, 3.4), nx: Math.cos(a), nz: Math.sin(a), sx: rand(-2.2, 2.2), sz: rand(-2.2, 2.2), wet: false }; loose.push(p); return p; };
  const rings = N.RINGS.map((r, i) => {
    const next = N.RINGS[i + 1] ?? 0, outer = a => reach(arena, r, a), inner = next ? a => reach(arena, next, a) : hole ? () => hole : null, mat = new T.MeshStandardMaterial({ map: look.map, roughness: look.rough ?? .5, metalness: look.metal ?? 0, emissive: 0xffc070, emissiveMap: crack, emissiveIntensity: 0, envMapIntensity: look.shine ?? .7 });
    const m = mesh(group, slab(outer, inner, 0, TAU, 0, deep), mat); m.castShadow = m.receiveShadow = true;
    const rim = mesh(group, loop(a => outer(a) - .1, -.3, .13), look.rim), line = next ? mesh(group, ribbon(inner, .13), new T.MeshBasicMaterial({ color: look.line, side: T.DoubleSide }), 0, .05, 0) : null;
    for (let j = 0; j < PIECES; j++) { const a = j / PIECES * TAU, b = a + TAU / PIECES; breakable(slab(outer, inner, a + .012, b - .012, 0, deep), mat, i, (a + b) / 2); }
    return { m, mat, rim, line, t: 0 };
  });
  let lid = null, collar = null; if (hole) { lid = mesh(group, slab(() => hole, null, 0, TAU, .02, .5), look.lid); lid.receiveShadow = true; collar = mesh(group, loop(() => hole + .06, -.1, .12), look.rim); } // крышка, когда дыра закрыта
  const lidFall = lid && breakable(slab(() => hole, null, 0, TAU, 0, .5), look.lid, N.RINGS.length - 1, 0); if (lidFall) Object.assign(lidFall, { lid: true, out: 0 });
  const walls = (arena.walls ?? []).flatMap(([a, half]) => [0, 1, 2].map(k => { const from = a - half + k * half * 2 / 3, g = slab(() => 10.55, () => 10.15, from + .004, from + half * 2 / 3 - .004, .95, 1.5), still = mesh(group, g, look.wall); still.castShadow = true; const p = breakable(g.clone(), look.wall, 0, from + half / 3); p.out = 4.5; return still; }));
  return {
    group, rings,
    draw(dt, time, { ring, last, cracking, radius, open }, calm) {
      rings.forEach((r, i) => {
        const gone = i < ring || !radius, warn = !gone && (i === ring || ring >= last) ? cracking : 0, heat = warn ? .8 + .2 * Math.sin(time * 14) : gone ? Math.max(0, 1 - r.t * 1.2) : 0; r.t = gone ? r.t + dt : 0; r.m.visible = !gone; r.rim.visible = !gone && i === ring; if (r.line) r.line.visible = warn > 0 && i === ring && ring < last;
        r.m.position.y = warn && !calm ? Math.sin(time * 60) * .04 * warn : 0; r.mat.emissiveIntensity = heat * 1.4; r.mat.color.setRGB(1, 1 - heat * .82, 1 - heat * .8);
      });
      const center = rings.at(-1); if (lid) { lid.visible = !open && center.m.visible; collar.visible = center.m.visible && open; } walls.forEach(w => { w.visible = ring === 0 && radius > 0; });
      for (const p of loose) { // куски уходят из-под ног сразу
        const t = rings[p.ring].t; p.m.visible = t > 0 && t < 2.6 && !(p.lid && open); if (!p.m.visible) { p.wet = false; continue; }
        p.m.position.set(p.c.x + p.nx * p.out * t, p.c.y - 2 * t - 17 * t * t, p.c.z + p.nz * p.out * t); p.m.rotation.set(p.sx * t, 0, p.sz * t); if (!p.wet && p.m.position.y < look.floor) { p.wet = true; splash(p.m.position.x, p.m.position.z); }
      }
    },
  };
}

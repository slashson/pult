// Раскладка неподвижного: земля из многоугольников, кромки, декорации мира. Один раз на уровень.
import { Batch } from './gl.js';

const CHUNK = 800;
const noise = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

// Слой собирает вещи, раскладывает по кускам вдоль x и рисует только те, что на экране
class Layer {
  constructor(id, kind, o) { Object.assign(this, { id, kind, f: 1, fy: o.f ?? 1, wide: 700, items: [] }, o); }
  put(name, x, y, o) { this.items.push([x, b => b.put(name, x, y, o)]); return this; }
  ribbon(name, pts, width, o) { this.items.push([pts[0][0], b => b.ribbon(name, pts, width, o)]); return this; }
  strip(name, pts, line, o) { for (let i = 0, run = o?.start ?? 0; i + 1 < pts.length; i += 8) { const part = pts.slice(i, i + 9), start = run; this.items.push([part[0][0], b => b.strip(name, part, line, { ...o, start })]); for (let j = 1; j < part.length; j++) run += Math.hypot(part[j][0] - part[j - 1][0], part[j][1] - part[j - 1][1]); } return this; }
  build(G, art) {
    const batch = this.batch = new Batch(G, art, { max: 4096, still: true }); this.x0 = Math.min(0, ...this.items.map(q => q[0])); const parts = []; for (const it of this.items) (parts[Math.floor((it[0] - this.x0) / CHUNK)] ??= []).push(it);
    this.starts = []; for (let i = 0; i < parts.length; i++) { this.starts.push(batch.i); parts[i]?.forEach(([, fn]) => fn(batch)); } this.starts.push(batch.i); this.items = null; batch.upload();
  }
  range([x, , w]) { const n = this.starts.length - 1, a = Math.max(0, Math.min(n, Math.floor((x - w - this.wide - this.x0) / CHUNK))), b = Math.max(a, Math.min(n, Math.ceil((x + w + this.wide - this.x0) / CHUNK))); return [this.starts[a], this.starts[b] - this.starts[a]]; }
}

export function layout(G, art, world, level) {
  let seed = [...level.id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) >>> 0; const rnd = () => noise(++seed % 99991);
  const look = world.look, out = { lights: [], far: [], near: [], fills: [] }, play = (id, o) => out[id] = new Layer(id, 'play', { wide: 900, ...o });
  play('back', look.back ?? {}); play('edge', look.ground ?? {}); play('mid', look.ground ?? {}); play('front', look.front ?? {});

  /* ---------- земля ---------- */
  const byMat = new Map(), edges = [];
  for (const s of level.solids) { const m = world.terrain[s.mat] ? s.mat : 'main'; if (!byMat.has(m)) byMat.set(m, []); byMat.get(m).push(s.pts); edges.push(...runs(s.pts, m)); }
  for (const [m, polys] of byMat) { const T = world.terrain[m], mesh = fill(G, polys); out.fills.push({ ...mesh, tile: T.fill, deep: T.deep, tone: T.tone }); }
  const order = { under: 0, side: 1, top: 2 };
  for (const e of [...edges].sort((a, b) => order[a.kind] - order[b.kind])) { const T = world.terrain[e.mat]; if (T[e.kind]) { const [name, line, s = 1] = T[e.kind]; out.edge.strip(name, wrap(e), line, { start: noise(e.pts[0][0] * .013) * 1000, s }); } }
  for (const l of level.ledges) { const T = world.terrain[l.mat] ?? world.terrain.main; if (T.ledge) { const [name, line, s = 1] = T.ledge; out.mid.strip(name, l.pts, line, { start: noise(l.pts[0][0] * .013) * 1000, s }); } }

  /* ---------- то, что видит художник мира ---------- */
  const floors = edges.filter(e => e.kind === 'top').map(walk), roofs = edges.filter(e => e.kind === 'under').map(walk), walls = edges.filter(e => e.kind === 'side').map(walk);
  const w = {
    level, art, look, rnd, floors, roofs, walls, ledges: level.ledges.map(l => walk({ ...l, kind: 'ledge' })), back: out.back, mid: out.mid, front: out.front, edge: out.edge, bounds: level.bounds, ref: level.start.y - 200,
    span: (a, b) => a + (b - a) * rnd(), pick: a => a[Math.floor(rnd() * a.length)], chance: p => rnd() < p,
    // Слой за землёй (f < 1) или перед ней (f > 1). Свои координаты: x от w.left(f) до w.right(f), y 0 это середина экрана у начала уровня, вниз плюс
    layer: (id, o) => { const l = new Layer(id, o.f > 1 ? 'near' : 'far', o); (o.f > 1 ? out.near : out.far).push(l); return l; }, left: f => level.bounds.x0 * f - 1500, right: f => level.bounds.x1 * f + 1500,
    light: (x, y, r, color, power = 1) => out.lights.push({ x, y, r, color, power }),
    inside: (x, y) => level.solids.some(s => within(s.pts, x, y)),
    // Свободно ли место вокруг для большой вещи: рядом нет предметов, на которые она налезет
    clear: (x, r) => !level.things.some(t => t.type !== 'note' && Math.abs(t.x - x) < r),
  };
  world.build(w);
  for (const l of [...out.far, out.back, out.edge, out.mid, out.front, ...out.near]) l.build(G, art);
  out.free = () => { for (const l of [...out.far, out.back, out.edge, out.mid, out.front, ...out.near]) l.batch.free(); for (const f of out.fills) f.free(); };
  return out;
}

// Обход многоугольника делим на пол, стены и потолок по наклону. Наружу слева по ходу
function runs(pts, mat) {
  const n = pts.length, kind = i => { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, up = (b[0] - a[0]) / l; return up > .55 ? 'top' : up < -.55 ? 'under' : 'side'; }, kinds = pts.map((_, i) => kind(i)), out = [];
  let s = 0; while (s < n && kinds[s] === kinds[(s + n - 1) % n]) s++; if (s === n) return [{ kind: kinds[0], mat, pts: [...pts, pts[0]], loop: true }];
  for (let c = 0; c < n;) { const i = (s + c) % n, k = kinds[i], list = [pts[i]]; while (c < n && kinds[(s + c) % n] === k) { list.push(pts[(s + c + 1) % n]); c++; } out.push({ kind: k, mat, pts: list }); }
  return out;
}
// Концы полосы загибаются за угол: травинки свисают, а не обрываются
function wrap(e) {
  if (e.loop || e.kind !== 'top') return e.pts; const p = e.pts, a = p[0], b = p[1], y = p.at(-1), x = p.at(-2), u = (q, r) => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [(r[0] - q[0]) / l, (r[1] - q[1]) / l]; }, d = u(b, a), g = u(x, y);
  return [[a[0] + d[0] * 20 + g[1] * 0, a[1] + d[1] * 20 + 22], [a[0] + d[0] * 11, a[1] + d[1] * 11 + 5], ...p, [y[0] + g[0] * 11, y[1] + g[1] * 11 + 5], [y[0] + g[0] * 20, y[1] + g[1] * 20 + 22]];
}
function walk(e) {
  const { pts } = e, at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const len = at.at(-1);
  return { ...e, len, at(d) { let i = 1; while (i < pts.length - 1 && at[i] < d) i++; const a = pts[i - 1], b = pts[i], k = Math.max(0, Math.min(1, (d - at[i - 1]) / (at[i] - at[i - 1] || 1))); return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, slope: Math.atan2(b[1] - a[1], b[0] - a[0]) }; } };
}
export function within(pts, x, y) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [p, q] = pts[j]; if (b > y !== q > y && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; }

function fill(G, polys) {
  const { gl } = G, v = [], idx = []; for (const p of polys) { const base = v.length / 2; for (const [x, y] of p) v.push(x, y); for (const i of ears(p)) idx.push(base + i); }
  const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  return { draw() { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0); }, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteBuffer(ib); } };
}
// Разрезать многоугольник на треугольники, отрезая уши
export function ears(p) {
  const n = p.length, idx = [...Array(n).keys()], out = [], area = p.reduce((s, a, i) => { const b = p[(i + 1) % n]; return s + a[0] * b[1] - b[0] * a[1]; }, 0); if (area < 0) idx.reverse();
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), has = (a, b, c, q) => cross(a, b, q) >= 0 && cross(b, c, q) >= 0 && cross(c, a, q) >= 0;
  for (let guard = 0; idx.length > 3 && guard < n * 3; guard++) {
    let cut = -1; for (let i = 0; i < idx.length; i++) { const l = idx.length, a = p[idx[(i + l - 1) % l]], b = p[idx[i]], c = p[idx[(i + 1) % l]]; if (cross(a, b, c) <= 1e-6) continue; if (idx.some(j => p[j] !== a && p[j] !== b && p[j] !== c && has(a, b, c, p[j]))) continue; cut = i; break; }
    if (cut < 0) cut = 0; const l = idx.length; out.push(idx[(cut + l - 1) % l], idx[cut], idx[(cut + 1) % l]); idx.splice(cut, 1);
  }
  if (idx.length === 3) out.push(...idx); return out;
}

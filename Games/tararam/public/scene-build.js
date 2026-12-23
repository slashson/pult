// Раскладка неподвижного: земля из многоугольников, кромки, декорации мира. Один раз на уровень.
import { Batch } from './gl.js';

const CHUNK = 800;
const noise = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

// Слой собирает вещи, раскладывает по кускам вдоль x и рисует только те, что на экране
class Layer {
  constructor(id, kind, o) { Object.assign(this, { id, kind, f: 1, fy: o.f ?? 1, wide: 700, items: [] }, o); }
  put(name, x, y, o) { if (this.lift) y += this.lift(x); this.items.push([x, b => b.put(name, x, y, o)]); return this; }
  ribbon(name, pts, width, o) { this.items.push([pts[0][0], b => b.ribbon(name, pts, width, o)]); return this; }
  // Длинную полосу режем на куски не длиннее 700: кусок ищут по его началу, и длинный пропадал бы, когда начало уже за краем экрана
  strip(name, list, line, o) {
    const pts = [list[0]]; for (let i = 1; i < list.length; i++) { const p = list[i - 1], q = list[i], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 350); for (let k = 1; k < n; k++) pts.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); pts.push(q); }
    const far = pts.map(() => 0); for (let i = 1; i < pts.length; i++) far[i] = far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); const total = far.at(-1), nrm = soften(pts, far, o?.ends ?? 0);
    for (let i = 0; i + 1 < pts.length;) { let j = i + 1; while (j + 1 < pts.length && j - i < 8 && far[j + 1] - far[i] <= 700) j++; const part = pts.slice(i, j + 1), norms = nrm.slice(i, j + 1), at = far[i], prev = pts[i - 1], next = pts[j + 1]; this.items.push([part[0][0], b => b.strip(name, part, line, { ...o, start: (o?.start ?? 0) + at, done: at, total, prev, next, norms })]); i = j; }
    return this;
  }
  build(G, art) {
    const batch = this.batch = new Batch(G, art, { max: 4096, still: true }); this.x0 = Math.min(0, ...this.items.map(q => q[0])); const parts = []; for (const it of this.items) (parts[Math.floor((it[0] - this.x0) / CHUNK)] ??= []).push(it);
    this.starts = []; for (let i = 0; i < parts.length; i++) { this.starts.push(batch.i); parts[i]?.forEach(([, fn]) => fn(batch)); } this.starts.push(batch.i); this.items = null; batch.upload();
  }
  range([x, , w]) { const n = this.starts.length - 1, a = Math.max(0, Math.min(n, Math.floor((x - w - this.wide - this.x0) / CHUNK))), b = Math.max(a, Math.min(n, Math.ceil((x + w + this.wide - this.x0) / CHUNK))); return [this.starts[a], this.starts[b] - this.starts[a]]; }
}

export function layout(G, art, world, level) {
  let seed = [...level.id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) >>> 0; const rnd = () => noise(++seed % 99991);
  const look = world.look, out = { lights: [], far: [], near: [], fills: [] }, play = (id, o) => out[id] = new Layer(id, 'play', { wide: 900, ...o });
  play('back', look.back ?? {}); play('edge', look.ground ?? {}); play('mid', { shade: .35, ...look.ground }); play('front', { shade: .1, ...look.front });

  /* ---------- земля ---------- */
  const byMat = new Map(), edges = [], RANK = { alt: 0, main: 1, soft: 2 }, rank = q => RANK[world.terrain[q.mat] ? q.mat : 'main'] ?? 0; // кто поверх кого: ящик alt врыт в землю, вата лежит на ней
  for (const s of [...level.solids].sort((a, b) => rank(a) - rank(b))) { const m = world.terrain[s.mat] ? s.mat : 'main'; if (!byMat.has(m)) byMat.set(m, []); byMat.get(m).push(s.pts); edges.push(...runs(s.pts, m).flatMap(e => clip(e, level.solids.filter(q => q !== s && rank(q) >= rank(s))))); }
  for (const [m, polys] of byMat) { const T = world.terrain[m], mesh = fill(G, polys); out.fills.push({ ...mesh, tile: T.fill, deep: T.deep, tone: T.tone }); }
  const order = { under: 0, side: 1, top: 2 }; for (const e of edges) e.rank = rank(e);
  for (const e of [...edges].sort((a, b) => a.rank - b.rank || order[a.kind] - order[b.kind])) { const T = world.terrain[e.mat]; if (T[e.kind]) { const [name, line, s = 1] = T[e.kind]; out.edge.strip(name, T.wrap === false ? e.pts : wrap(e), line, { ends: T.wrap === false || e.kind !== 'top' || e.loop || e.cutA || e.cutB ? 0 : 3, start: noise(e.pts[0][0] * .013) * 1000, s, melt: e.loop ? 0 : e.kind === 'top' ? [e.cutA ? 70 : 0, e.cutB ? 70 : 0] : 46 }); } }
  // Углы закрывают клочья: на стыке полос рисунок не сходится сам
  for (const e of edges) { const T = world.terrain[e.mat], name = e.kind === 'top' ? T.corner : e.kind === 'under' ? T.cornerU : null; if (!name || e.loop) continue; const s = T.cornerS ?? 1, vary = T.cornerS ? 0 : .25, a = e.pts[0], b = e.pts.at(-1), k = e.kind === 'top'; if (!e.cutA) out.edge.put(name, ...a, { flip: !k, s: s * (1 - vary * .4 + noise(a[0] * .37) * vary) }); if (!e.cutB) out.edge.put(name, ...b, { flip: k, s: s * (1 - vary * .4 + noise(b[0] * .37) * vary) }); }
  for (const l of level.ledges) { const T = world.terrain[l.mat] ?? world.terrain.main; if (T.ledge) { const [name, line, s = 1, end] = T.ledge, a = l.pts[0], b = l.pts.at(-1); out.mid.strip(name, l.pts, line, { start: noise(a[0] * .013) * 1000, s }); if (end) out.mid.put(end, ...a, { s, flip: true }).put(end, ...b, { s }); } }

  /* ---------- то, что видит художник мира ---------- */
  const floors = edges.filter(e => e.kind === 'top').map(walk), roofs = edges.filter(e => e.kind === 'under').map(walk), walls = edges.filter(e => e.kind === 'side').map(walk);
  const land = relief(level, floors), w = {
    level, art, look, rnd, floors, roofs, walls, ledges: level.ledges.map(l => walk({ ...l, kind: 'ledge' })), back: out.back, mid: out.mid, front: out.front, edge: out.edge, bounds: level.bounds, ref: level.start.y - 200,
    span: (a, b) => a + (b - a) * rnd(), pick: a => a[Math.floor(rnd() * a.length)], chance: p => rnd() < p,
    // Слой за землёй (f < 1) или перед ней (f > 1). Свои координаты: x от w.left(f) до w.right(f), y 0 это середина экрана у начала уровня, вниз плюс
    layer: (id, o) => { const l = new Layer(id, o.f > 1 ? 'near' : 'far', o); if (world.follow !== false && l.f <= 1) l.lift = x => land(l.f, l.fy, x); /* ближний план сцена сама держит у края экрана */ (o.f > 1 ? out.near : out.far).push(l); return l; }, left: f => level.bounds.x0 * f - 1500, right: f => level.bounds.x1 * f + 1500,
    light: (x, y, r, color, power = 1, always = false) => out.lights.push({ x, y, r, color, power, always }), // горит, когда мир вокруг проснулся; always: всегда
    inside: (x, y) => level.solids.some(s => within(s.pts, x, y)),
    // Свободно ли место вокруг для большой вещи: рядом нет предметов, на которые она налезет
    clear: (x, r) => !level.things.some(t => t.type !== 'note' && Math.abs(t.x - x) < r),
  };
  world.build(w);
  for (const l of [...out.far, out.back, out.edge, out.mid, out.front, ...out.near]) l.build(G, art);
  out.free = () => { for (const l of [...out.far, out.back, out.edge, out.mid, out.front, ...out.near]) l.batch.free(); for (const f of out.fills) f.free(); };
  return out;
}

// Нормали вдоль полосы сглажены на сотню единиц: на крутой кочке нижний край полосы шёл бы складкой. ends: столько точек по концам загнуто за угол, их не трогаем
function soften(pts, far, ends) {
  const R = 130, seg = []; for (let i = 1; i < pts.length; i++) { const x = pts[i][0] - pts[i - 1][0], y = pts[i][1] - pts[i - 1][1], l = Math.hypot(x, y); seg.push(l < .01 ? null : [y / l, -x / l]); }
  return pts.map((_, i) => { if (i < ends || i >= pts.length - ends) return null; let x = 0, y = 0;
    for (let j = Math.max(0, i - 40); j < Math.min(seg.length, i + 40); j++) { if (!seg[j] || far[j] > far[i] + R || far[j + 1] < far[i] - R) continue; const a = Math.max(far[j], far[i] - R), b = Math.min(far[j + 1], far[i] + R), w = (b - a) * (1.05 - Math.abs((a + b) / 2 - far[i]) / R); x += seg[j][0] * w; y += seg[j][1] * w; }
    const l = Math.hypot(x, y); return l < 1e-3 ? null : [x / l, y / l]; });
}
// Высота пола вдоль пути: от старта в обе стороны держимся того пола, что ближе к прежнему. Дали и ближние кусты идут за рельефом: уровень спустился на полсотни клеток, и горы спустились с ним.
// Отдаёт land(f, fy, x): насколько сдвинуть вещь слоя, x в координатах слоя
function relief(level, floors) {
  const STEP = 128, { bounds, start } = level, x0 = Math.floor(bounds.x0 / STEP) - 16, count = Math.ceil(bounds.x1 / STEP) + 16 - x0, first = Math.max(0, Math.min(count - 1, Math.round(start.x / STEP) - x0)), path = [];
  const under = (x, was) => { let best = null; for (const { pts } of floors) { if (x < pts[0][0] || x > pts.at(-1)[0]) continue; for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1]; if (x < p[0] || x > q[0] || q[0] === p[0]) continue; const y = p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); if (best === null || Math.abs(y - was) < Math.abs(best - was)) best = y; } } return best ?? was; };
  path[first] = under(start.x, start.y); for (let i = first + 1; i < count; i++) path[i] = under((x0 + i) * STEP, path[i - 1]); for (let i = first - 1; i >= 0; i--) path[i] = under((x0 + i) * STEP, path[i + 1]);
  const even = path.map((_, i) => { let sum = 0; for (let k = -6; k <= 6; k++) sum += path[Math.max(0, Math.min(count - 1, i + k))]; return sum / 13 - start.y; });
  return (f, fy, x) => { const u = Math.max(0, Math.min(count - 1.001, x / f / STEP - x0)), i = Math.floor(u); return (even[i] + (even[i + 1] - even[i]) * (u - i)) * fy; };
}
// Обход многоугольника делим на пол, стены и потолок по наклону. Наружу слева по ходу
function runs(pts, mat) {
  const n = pts.length, kind = i => { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, up = (b[0] - a[0]) / l; return up > .55 ? 'top' : up < -.55 ? 'under' : 'side'; }, kinds = pts.map((_, i) => kind(i)), out = [];
  let s = 0; while (s < n && kinds[s] === kinds[(s + n - 1) % n]) s++; if (s === n) return [{ kind: kinds[0], mat, pts: [...pts, pts[0]], loop: true }];
  for (let c = 0; c < n;) { const i = (s + c) % n, k = kinds[i], list = [pts[i]]; while (c < n && kinds[(s + c) % n] === k) { list.push(pts[(s + c + 1) % n]); c++; } out.push({ kind: k, mat, pts: list }); }
  return out;
}
// Кромку, которая спряталась в соседнем куске земли, не рисуем
function clip(e, others) {
  const near = others.filter(o => { const xs = o.pts.map(p => p[0]), ys = o.pts.map(p => p[1]), ax = e.pts.map(p => p[0]), ay = e.pts.map(p => p[1]); return Math.max(...xs) >= Math.min(...ax) && Math.min(...xs) <= Math.max(...ax) && Math.max(...ys) >= Math.min(...ay) - 6 && Math.min(...ys) <= Math.max(...ay) + 6; }); if (!near.length) return [e];
  const out = []; let cur = null, hid = false;
  for (let i = 0; i + 1 < e.pts.length; i++) {
    const a = e.pts[i], b = e.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 30)), nx = (b[1] - a[1]) / (L || 1) * 5, ny = -(b[0] - a[0]) / (L || 1) * 5;
    for (let j = 0; j < n; j++) { const at = t => [a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n], m = at(j + .5); if (near.some(o => within(o.pts, m[0] + nx, m[1] + ny))) { if (cur) { cur.cutB = true; cur = null; } hid = true; continue; } if (!cur) { cur = { ...e, loop: false, cutA: hid, pts: [at(j)] }; out.push(cur); } if (j === n - 1 || near.length) cur.pts.push(at(j + 1)); }
  }
  return out.length === 1 && !hid ? [e] : out;
}
// Концы полосы загибаются за угол: травинки свисают, а не обрываются
function wrap(e) {
  if (e.loop || e.kind !== 'top') return e.pts; if (e.cutA || e.cutB) return e.pts; const p = e.pts, a = p[0], b = p[1], y = p.at(-1), x = p.at(-2), u = (q, r) => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [(r[0] - q[0]) / l, (r[1] - q[1]) / l]; }, d = u(b, a), g = u(x, y);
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

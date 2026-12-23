// Земля: отрезки из многоугольников и полок, разложенные по корзинам вдоль x. Здесь же два вопроса, на которых держится вся физика:
// floorAt: где пол под ногами; touch: во что упёрлось тело. Тело это столбик с круглыми концами: полуширина r, высота tall, подошвы в (x, y).
const BIN = 128, FLOOR = -.636, STEEP = -.35, CEIL = .35; // граница пола 50,5°

const cross = (ax, ay, bx, by) => ax * by - ay * bx;
export const area = pts => {
  let s = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += cross(pts[j][0], pts[j][1], pts[i][0], pts[i][1]); return s / 2;
};
export const boxOf = pts => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};
export function inside(pts, x, y) {
  let odd = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

export function makeSeg(ax, ay, bx, by, more) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
  const s = { ax, ay, bx, by, dx, dy, len, nx: dy / len, ny: -dx / len, k: dx ? dy / dx : 0, x0: Math.min(ax, bx), x1: Math.max(ax, bx), y0: Math.min(ay, by), y1: Math.max(ay, by), ledge: false, thing: -1, mat: 'main', id: null, ...more };
  s.floor = s.ledge || s.ny < FLOOR; s.steep = !s.floor && s.ny < STEEP; s.ceil = s.ny > CEIL;
  return s;
}

// Куски отрезка, которые спрятаны внутри соседних многоугольников, выбрасываем: иначе о швы спотыкаются
function visible(a, b, own, shapes) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy); if (len < .01) return [];
  const nx = dy / len, ny = -dx / len, x0 = Math.min(a[0], b[0]) - 1, x1 = Math.max(a[0], b[0]) + 1, y0 = Math.min(a[1], b[1]) - 1, y1 = Math.max(a[1], b[1]) + 1;
  const near = shapes.filter(s => s !== own && s.box.x0 <= x1 && s.box.x1 >= x0 && s.box.y0 <= y1 && s.box.y1 >= y0); if (!near.length) return [[a, b]];
  const cuts = [0, 1];
  for (const { pts } of near) for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [px, py] = pts[j], ex = pts[i][0] - px, ey = pts[i][1] - py, d = cross(dx, dy, ex, ey);
    if (Math.abs(d) > 1e-6) {
      const t = cross(px - a[0], py - a[1], ex, ey) / d, u = cross(px - a[0], py - a[1], dx, dy) / d;
      if (t > 0 && t < 1 && u >= -.001 && u <= 1.001) cuts.push(t);
    }
    const t = ((px - a[0]) * dx + (py - a[1]) * dy) / (len * len); if (t > 0 && t < 1 && Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py) < .5) cuts.push(t);
  }
  cuts.sort((p, q) => p - q); const out = [];
  for (let i = 1; i < cuts.length; i++) {
    const t0 = cuts[i - 1], t1 = cuts[i]; if ((t1 - t0) * len < .05) continue;
    const m = (t0 + t1) / 2, mx = a[0] + dx * m + nx * .3, my = a[1] + dy * m + ny * .3;
    if (near.some(s => inside(s.pts, mx, my))) continue;
    const last = out.at(-1);
    if (last && last[2] === t0) {
      last[1] = [a[0] + dx * t1, a[1] + dy * t1]; last[2] = t1;
    } else out.push([[a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1], t1]);
  }
  return out;
}

// blocks: твёрдые предметы, которые не двигаются, но могут исчезнуть (вата, ворота, пластинка): { pts, thing }
export function buildGround(level, blocks = []) {
  const shapes = level.solids.map(s => {
    const pts = area(s.pts) < 0 ? [...s.pts].reverse() : s.pts; return { pts, mat: s.mat ?? 'main', box: boxOf(pts) };
  }), segs = [];
  for (const s of shapes) s.pts.forEach((a, i) => {
    for (const [p, q] of visible(a, s.pts[(i + 1) % s.pts.length], s, shapes)) segs.push(makeSeg(p[0], p[1], q[0], q[1], { mat: s.mat }));
  });
  level.ledges.forEach((l, n) => {
    for (let i = 1; i < l.pts.length; i++) segs.push(makeSeg(l.pts[i - 1][0], l.pts[i - 1][1], l.pts[i][0], l.pts[i][1], { ledge: true, mat: l.mat ?? 'alt', id: l.id ?? `ledge${n}` }));
  });
  for (const b of blocks) b.pts.forEach((a, i) => {
    const q = b.pts[(i + 1) % b.pts.length]; segs.push(makeSeg(a[0], a[1], q[0], q[1], { thing: b.thing, mat: 'soft' }));
  });
  const from = Math.floor(Math.min(...segs.map(s => s.x0), 0) / BIN) - 1, count = Math.floor(Math.max(...segs.map(s => s.x1), 0) / BIN) + 3 - from;
  const floors = Array.from({ length: count }, () => []), body = Array.from({ length: count }, () => []);
  for (const s of segs) for (let i = Math.floor(s.x0 / BIN) - from, e = Math.floor(s.x1 / BIN) - from; i <= e; i++) (s.floor ? floors : body)[i].push(s);
  return { segs, floors, body, from, count };
}

const bin = (g, x) => { const i = Math.floor(x / BIN) - g.from; return i < 0 ? 0 : i >= g.count ? g.count - 1 : i; };
const alive = (sim, s) => s.thing < 0 || sim.things[s.thing].solid;

/* ---------- пол ---------- */
export const floor = { y: 0, k: 0, seg: null, plate: null }; // ответ floorAt: читать сразу, следующий вызов его затрёт

// Самый высокий пол в точке x между top и bottom. (ox, oy) подошвы шаг назад: на полку встают только сверху. skip: полка, с которой спрыгивают
export function floorAt(sim, x, top, bottom, ox, oy, skip = null) {
  const list = sim.ground.floors[bin(sim.ground, x)]; let found = false;
  for (let i = 0; i < list.length; i++) {
    const s = list[i]; if (x < s.x0 || x > s.x1 || !alive(sim, s)) continue;
    const y = s.ay + (x - s.ax) * s.k; if (y < top || y > bottom) continue;
    if (s.ledge && (s.id === skip || oy > s.ay + (ox - s.ax) * s.k + 3)) continue;
    bottom = y; floor.y = y; floor.k = s.k; floor.seg = s; floor.plate = null; found = true;
  }
  for (let i = 0; i < sim.plates.length; i++) { // ездящие и живые площадки
    const p = sim.plates[i]; if (x < p.x0 || x > p.x1) continue;
    const y = p.y + (x - p.x) * p.k, lift = Math.max(0, p.dy); if (y < top - Math.max(0, -p.dy) || y > bottom + lift || p.id === skip) continue;
    if (oy > p.oy + (ox - p.ox) * p.ok + 4) continue;
    bottom = y; floor.y = y; floor.k = p.k; floor.seg = null; floor.plate = p; found = true;
  }
  return found;
}

/* ---------- тело ---------- */
export const hit = { nx: 0, ny: 0, depth: 0, px: 0, py: 0, corner: false, seg: null }; // ответ touch

function test(s, x, y, r, tall, low) {
  const top = y - tall + r, bot = y - r; let best = r - .02, found = false;
  const see = (cx, cy, qx, qy, corner) => {
    const ex = cx - qx, ey = cy - qy, d = Math.hypot(ex, ey); if (d >= best || qy > low) return;
    if ((cx - s.ax) * s.nx + (cy - s.ay) * s.ny < -.5) return; // с изнанки не держит
    best = d; found = true; hit.nx = d > .001 ? ex / d : s.nx; hit.ny = d > .001 ? ey / d : s.ny; hit.depth = r - d;
    hit.px = qx; hit.py = qy; hit.corner = corner; hit.seg = s;
  };
  const along = (cy) => {
    const t = ((x - s.ax) * s.dx + (cy - s.ay) * s.dy) / (s.len * s.len), k = t < 0 ? 0 : t > 1 ? 1 : t;
    see(x, cy, s.ax + s.dx * k, s.ay + s.dy * k, k === 0 || k === 1);
  };
  along(bot); if (top < bot) along(top);
  see(x, s.ay < top ? top : s.ay > bot ? bot : s.ay, s.ax, s.ay, true); see(x, s.by < top ? top : s.by > bot ? bot : s.by, s.bx, s.by, true);
  return found ? hit.depth : 0;
}

// Самое глубокое касание тела со стеной, потолком или кручей. low: ниже этой черты не считаем (ступеньки под ногами)
const save = { ...hit };
export function touch(sim, x, y, r, tall, low = Infinity) {
  const g = sim.ground, a = bin(g, x - r), b = bin(g, x + r); let depth = 0;
  const see = s => {
    if (s.x0 > x + r || s.x1 < x - r || s.y0 > y || s.y1 < y - tall) return;
    const d = test(s, x, y, r, tall, low); if (d > depth) { depth = d; Object.assign(save, hit); }
  };
  for (let i = a; i <= b; i++) { const list = g.body[i]; for (let n = 0; n < list.length; n++) if (alive(sim, list[n])) see(list[n]); }
  for (let i = 0; i < sim.posts.length; i++) see(sim.posts[i]);
  if (depth) Object.assign(hit, save);
  return depth > 0;
}
export const roomFor = (sim, x, y, r, tall) => !touch(sim, x, y, r, tall, y - 18);

// Стена вплотную к боку: 1 справа, -1 слева, 0 нет
export function wallAt(sim, x, y, reach, tall) {
  const g = sim.ground; let side = 0, best = reach;
  for (let i = bin(g, x - reach), e = bin(g, x + reach); i <= e; i++) for (const s of g.body[i]) {
    if (Math.abs(s.ny) > CEIL || s.y1 < y - tall * .8 || s.y0 > y - 26 || !alive(sim, s)) continue;
    const cy = Math.max(s.y0, Math.min(s.y1, y - tall / 2)), wx = Math.abs(s.dy) > .01 ? s.ax + s.dx * (cy - s.ay) / s.dy : s.ax, d = (x - wx) * Math.sign(s.nx);
    if (d > 0 && d < best) { best = d; side = -Math.sign(s.nx); }
  }
  return side;
}

// Здесь можно появиться: не внутри твёрдого и ни во что не упираясь
export const buried = (level, x, y) => level.solids.some(s => inside(s.pts, x, y));
export const vacant = (sim, x, y) => !buried(sim.level, x, y - 50) && !buried(sim.level, x, y - 6) && !touch(sim, x, y, 28, 100);

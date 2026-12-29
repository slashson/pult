// Где у предмета поверхность перед дедом: сюда анимации кладут ладони, плечо или лоб.
// Всё в осях тела деда и в единицах модели (рост 12, клетка 10): z вперёд, y вверх, ноль у ступней.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], FAR = -60;
// Луч вперёд из точки x, y: где он встретит предмет. { kind, p, axes, half } ящик, { kind, p, r } шар, { kind, p, axis, r, half } бочка
function hit(b, x, y) {
  const o = [x - b.p[0], y - b.p[1], FAR - b.p[2]];
  if (b.kind === 'ball') { const q = b.r ** 2 - o[0] ** 2 - o[1] ** 2; if (q < 0) return null; const s = Math.sqrt(q); return { z: b.p[2] - s, n: [o[0] / b.r, o[1] / b.r, -s / b.r] }; }
  if (b.kind === 'box') {
    let from = -Infinity, to = Infinity, n = null; for (let i = 0; i < 3; i++) { const a = b.axes[i], e = dot(a, o), f = a[2]; if (Math.abs(f) < 1e-6) { if (Math.abs(e) > b.half[i]) return null; continue; } const s = f > 0 ? 1 : -1, near = (-b.half[i] * s - e) / f, far = (b.half[i] * s - e) / f; if (near > from) { from = near; n = a.map(v => -v * s); } to = Math.min(to, far); }
    return from <= to ? { z: FAR + from, n } : null;
  }
  const a = b.axis, e = dot(a, o), f = a[2], u = o.map((v, i) => v - a[i] * e), v = [0, 0, 1].map((w, i) => w - a[i] * f), A = dot(v, v), B = dot(u, v), C = dot(u, u) - b.r ** 2; let best = null; // бочка: бок, потом донца
  if (A > 1e-9) { const D = B * B - A * C; if (D < 0) return null; const t = (-B - Math.sqrt(D)) / A; if (Math.abs(e + f * t) <= b.half) best = { z: FAR + t, n: u.map((w, i) => (w + v[i] * t) / b.r) }; } else if (C > 0) return null;
  if (!best && Math.abs(f) > 1e-6) { const s = f > 0 ? -1 : 1, t = (b.half * s - e) / f, w = u.map((q, i) => q + v[i] * t); if (dot(w, w) <= b.r ** 2) best = { z: FAR + t, n: a.map(q => q * s) }; }
  return best;
}
// Предмет t (things.js) в осях тела деда: c и n это косинус и синус поворота модели. В картинке z смотрит наружу
export function shapeOf(t, o, c, n) {
  const own = (x, y, z) => [x * c + z * n, y, x * n - z * c], { x, y, z, w } = t.q, turn = (a, b, e) => { const i = 2 * (y * e - z * b), j = 2 * (z * a - x * e), k = 2 * (x * b - y * a); return own(a + w * i + y * k - z * j, b + w * j + z * i - x * k, e + w * k + x * j - y * i); };
  const p = own((t.p.x - o.x) * 10, (t.p.y - o.y) * 10, (t.p.z - o.z) * 10); if (t.shape === 'ball') return { kind: 'ball', p, r: t.r * 10, top: p[1] + t.r * 10 };
  if (t.shape === 'box') { const axes = [turn(1, 0, 0), turn(0, 1, 0), turn(0, 0, 1)], half = t.size.map(v => v * 5); return { kind: 'box', p, axes, half, top: p[1] + axes.reduce((s, a, i) => s + Math.abs(a[1]) * half[i], 0) }; }
  const axis = turn(0, 1, 0), r = t.r * 10, half = t.h * 5; return { kind: 'can', p, axis, r, half, top: p[1] + Math.abs(axis[1]) * half + Math.sqrt(Math.max(0, 1 - axis[1] ** 2)) * r };
}
// Точка под ладонь. Промахнулся мимо края: поджимаем к середине предмета и чуть отступаем от ребра
export function face(b, x, y) {
  let h = hit(b, x, y); if (!h) { const [cx, cy] = b.p, dx = x - cx, dy = y - cy; let a = 0, z = 1; for (let i = 0; i < 12; i++) { const m = (a + z) / 2; if (hit(b, cx + dx * m, cy + dy * m)) a = m; else z = m; } a = Math.max(0, a - .35 / (Math.hypot(dx, dy) || 1)); x = cx + dx * a; y = cy + dy * a; h = hit(b, x, y); if (!h) return null; }
  return { x, y, z: h.z, nx: h.n[0], ny: h.n[1], nz: h.n[2] };
}
// До ближайшей точки до плеч. Большой шар нависает: у пояса он дальше, над макушкой ближе
export function closest(b, high = 8) { let z = Infinity; for (let y = 1; y <= high; y++) z = Math.min(z, hit(b, 0, y)?.z ?? Infinity); return z; }
// Предмет для проб без игры: probe({ kind: 'box', size: [13, 13, 13], gap: 4.4, yaw: .1, mass: 60 }) отдаёт то же, что s.shove в игре
export function probe({ kind = 'box', size = [13, 13, 13], r = 7, h = 13, gap = 4.4, yaw = 0, side = 0, lie = false, mass = 60, effort = mass / 400, speed = 50, stuck = 0, both = false, time = 1 } = {}) {
  const c = Math.cos(yaw), n = Math.sin(yaw), b = kind === 'box' ? { kind, axes: [[c, 0, -n], [0, 1, 0], [n, 0, c]], half: size.map(v => v / 2), p: [side, size[1] / 2, 0] } : kind === 'ball' ? { kind, r, p: [side, r, 0] } : { kind, r, half: h / 2, axis: lie ? [c, 0, -n] : [0, 1, 0], p: [side, lie ? r : h / 2, 0] };
  b.p[2] = gap - closest(b); const top = kind === 'box' ? size[1] : kind === 'ball' || lie ? r * 2 : h;
  return { time, mass, shape: kind, top, effort, speed, stuck, both, roll: kind === 'ball' || lie ? speed : 0, gap, face: (x, y) => face(b, x, y) };
}
